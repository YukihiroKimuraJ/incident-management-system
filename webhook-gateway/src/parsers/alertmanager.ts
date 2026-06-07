import type { WebhookParser, ParsedIncident } from './types';

// Prometheus Alertmanager webhook payload (simplified).
// Alertmanager sends a batch of alerts in one request.
// We only process the first "firing" alert.
// Docs: https://prometheus.io/docs/alerting/latest/configuration/#webhook_config

interface AlertmanagerPayload {
  status?: string;              // "firing" or "resolved"
  alerts?: Array<{
    status?: string;
    labels?: Record<string, string>;
    annotations?: Record<string, string>;
    startsAt?: string;
  }>;
  commonLabels?: Record<string, string>;
}

function mapSeverity(severity?: string): 1 | 2 | 3 | 4 {
  switch (severity?.toLowerCase()) {
    case 'critical': return 1;
    case 'major':
    case 'high':
    case 'error': return 2;
    case 'warning': return 3;
    default: return 4;
  }
}

export const alertmanagerParser: WebhookParser = {
  parse(body: unknown): ParsedIncident | null {
    const payload = body as AlertmanagerPayload;

    // Skip "resolved" batches
    if (payload.status === 'resolved') return null;

    // Get the first firing alert
    const alert = payload.alerts?.find((a) => a.status === 'firing');
    if (!alert) return null;

    const labels = alert.labels || {};
    const annotations = alert.annotations || {};
    const alertName = labels.alertname || 'Unknown Alert';

    return {
      title: `[Alertmanager] ${alertName}`,
      description: annotations.description || annotations.summary || '',
      severity: mapSeverity(labels.severity),
      service: labels.service || labels.job || labels.namespace || 'unknown',
    };
  },
};
