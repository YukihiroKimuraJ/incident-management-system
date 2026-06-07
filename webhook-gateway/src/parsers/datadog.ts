import type { WebhookParser, ParsedIncident } from './types';

// Datadog sends webhook alerts with this shape (simplified).
// Real payloads have many more fields — we extract what we need.
// Docs: https://docs.datadoghq.com/integrations/webhooks/

interface DatadogPayload {
  title?: string;
  body?: string;
  alert_type?: string;        // "error", "warning", "info", "success"
  priority?: string;           // "P1", "P2", etc.
  tags?: string;               // comma-separated tags like "service:payment-api,env:prod"
  alert_transition?: string;   // "Triggered", "Recovered"
}

// Map Datadog alert types to our severity levels
function mapSeverity(alertType?: string, priority?: string): 1 | 2 | 3 | 4 {
  // Check priority first (more specific)
  if (priority === 'P1') return 1;
  if (priority === 'P2') return 2;

  // Fall back to alert type
  switch (alertType) {
    case 'error': return 2;
    case 'warning': return 3;
    case 'info': return 4;
    default: return 3;
  }
}

// Extract service name from Datadog tags (format: "service:name")
function extractService(tags?: string): string {
  if (!tags) return 'unknown';
  const match = tags.match(/service:([^,]+)/);
  return match ? match[1] : 'unknown';
}

export const datadogParser: WebhookParser = {
  parse(body: unknown): ParsedIncident | null {
    const payload = body as DatadogPayload;

    // Skip "Recovered" alerts — those aren't new incidents
    if (payload.alert_transition === 'Recovered') return null;

    if (!payload.title) return null;

    return {
      title: payload.title,
      description: payload.body || '',
      severity: mapSeverity(payload.alert_type, payload.priority),
      service: extractService(payload.tags),
    };
  },
};
