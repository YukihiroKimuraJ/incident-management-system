"""
Firehose event producer for Django.

This module sends incident events to Kinesis Firehose for analytics.
It's designed to be added to the Django incidents app.

HOW IT WORKS:
  Django signals (post_save) automatically fire when a model is saved.
  We listen for Incident saves and send an event to Firehose.

  This is the "observer pattern" — the Incident model doesn't know
  about analytics. The signal handler observes changes and reacts.

SETUP:
  1. pip install boto3
  2. Copy this file to incidents/signals.py
  3. Import it in incidents/apps.py ready() method
  4. Set AWS credentials (env vars or IAM role on ECS)
"""

import json
import uuid
import logging
from datetime import datetime, timezone

import boto3
from botocore.exceptions import ClientError
from django.conf import settings

logger = logging.getLogger(__name__)

# Firehose client — initialized once, reused across requests.
# boto3 handles connection pooling internally.
_firehose_client = None


def get_firehose_client():
    """Lazy-initialize the Firehose client.

    Lazy initialization means we only create the client when first needed,
    not at import time. This prevents errors during testing or when
    AWS credentials aren't configured.
    """
    global _firehose_client
    if _firehose_client is None:
        _firehose_client = boto3.client(
            'firehose',
            region_name=getattr(settings, 'AWS_REGION', 'ap-northeast-1'),
        )
    return _firehose_client


def send_incident_event(incident, event_type):
    """Send an incident event to Firehose.

    Args:
        incident: Django Incident model instance
        event_type: One of 'created', 'updated', 'acknowledged', 'resolved'
    """
    stream_name = getattr(settings, 'FIREHOSE_STREAM_NAME', None)

    if not stream_name:
        logger.debug("FIREHOSE_STREAM_NAME not configured, skipping event")
        return

    # Build the event payload — must match the Glue table schema
    event = {
        'event_id': str(uuid.uuid4()),
        'event_type': event_type,
        'incident_id': incident.id,
        'title': incident.title,
        'severity': incident.severity,
        'status': incident.status,
        'service': incident.service,
        'commander': (
            incident.commander.username if incident.commander else None
        ),
        'created_at': _format_timestamp(incident.created_at),
        'acknowledged_at': _format_timestamp(incident.acknowledged_at),
        'resolved_at': _format_timestamp(incident.resolved_at),
        'mttr_seconds': _calculate_mttr(incident),
        'event_timestamp': datetime.now(timezone.utc).isoformat(),
    }

    try:
        client = get_firehose_client()

        # PutRecord sends a single record to Firehose.
        # For high-volume systems, use PutRecordBatch (up to 500 records/call).
        # Firehose buffers records and writes to S3 in batches automatically.
        client.put_record(
            DeliveryStreamName=stream_name,
            Record={
                # Firehose expects bytes. Newline-delimited JSON is the convention
                # so each record is on its own line in S3.
                'Data': json.dumps(event).encode('utf-8') + b'\n'
            }
        )

        logger.info(
            f"Sent {event_type} event for incident #{incident.id} to Firehose"
        )

    except ClientError as e:
        # Don't crash the request if analytics fails — log and continue.
        # Analytics is non-critical; the incident should still be saved.
        logger.error(
            f"Failed to send event to Firehose: {e.response['Error']['Message']}"
        )


def _format_timestamp(dt):
    """Convert datetime to ISO format string, or None if not set."""
    if dt is None:
        return None
    return dt.isoformat()


def _calculate_mttr(incident):
    """Calculate MTTR in seconds, or None if not resolved."""
    if incident.resolved_at and incident.created_at:
        delta = incident.resolved_at - incident.created_at
        return int(delta.total_seconds())
    return None


# ============================================================
# Django Signal Handler
# ============================================================
# This is meant to be connected in the app's ready() method.
# It automatically sends events whenever an Incident is saved.

def incident_post_save(sender, instance, created, **kwargs):
    """Signal handler: fires after every Incident.save().

    Django signals are the observer pattern — they let you react to
    model events without modifying the model itself.

    Args:
        sender: The model class (Incident)
        instance: The actual incident object that was saved
        created: True if this is a new record, False if updated
    """
    if created:
        event_type = 'created'
    elif instance.status == 'resolved':
        event_type = 'resolved'
    elif instance.status == 'acknowledged':
        event_type = 'acknowledged'
    else:
        event_type = 'updated'

    send_incident_event(instance, event_type)
