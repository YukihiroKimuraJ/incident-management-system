import type { WebhookParser } from './types';
import { datadogParser } from './datadog';
import { pagerdutyParser } from './pagerduty';
import { alertmanagerParser } from './alertmanager';

// Registry of all supported webhook sources.
// To add a new monitoring tool:
// 1. Create a new parser file (e.g., grafana.ts)
// 2. Add it to this map
// 3. POST to /webhooks/grafana
// That's it — no other code changes needed.

export const parsers: Record<string, WebhookParser> = {
  datadog: datadogParser,
  pagerduty: pagerdutyParser,
  alertmanager: alertmanagerParser,
};

export type { ParsedIncident, WebhookParser } from './types';
