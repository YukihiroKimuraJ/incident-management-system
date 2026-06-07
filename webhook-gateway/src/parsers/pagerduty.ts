import type { WebhookParser, ParsedIncident } from './types';

// PagerDuty V3 webhook payload (simplified).
// PagerDuty sends an array of events — each event wraps an incident.
// Docs: https://developer.pagerduty.com/docs/webhooks/v3-overview/

interface PagerDutyPayload {
  event?: {
    event_type?: string;       // "incident.triggered", "incident.resolved", etc.
    data?: {
      title?: string;
      urgency?: string;        // "high", "low"
      service?: {
        name?: string;
      };
      priority?: {
        summary?: string;      // "P1", "P2", etc.
      };
      description?: string;
    };
  };
}

function mapSeverity(urgency?: string, priority?: string): 1 | 2 | 3 | 4 {
  if (priority?.startsWith('P1')) return 1;
  if (priority?.startsWith('P2')) return 2;
  if (urgency === 'high') return 2;
  return 3;
}

export const pagerdutyParser: WebhookParser = {
  parse(body: unknown): ParsedIncident | null {
    const payload = body as PagerDutyPayload;
    const event = payload.event;

    // Only create incidents for "triggered" events
    if (!event || event.event_type !== 'incident.triggered') return null;

    const data = event.data;
    if (!data?.title) return null;

    return {
      title: data.title,
      description: data.description || '',
      severity: mapSeverity(data.urgency, data.priority?.summary),
      service: data.service?.name || 'unknown',
    };
  },
};
