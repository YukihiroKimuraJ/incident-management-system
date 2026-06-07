import { Hono } from 'hono';
import { logger } from 'hono/logger';
import { cors } from 'hono/cors';
import { serve } from '@hono/node-server';
import { parsers } from './parsers';

// ============================================================
// Create the Hono app
// ============================================================
// Hono is like Express but lighter and type-safe.
// - app.use() = middleware (runs on every request)
// - app.get/post() = route handlers
// - c (Context) = the request/response object

const app = new Hono();

// Middleware
app.use('*', logger());     // Logs every request (method, path, status, duration)
app.use('*', cors());       // Allow cross-origin requests

// Django API URL — where we forward parsed incidents
const DJANGO_API_URL = process.env.DJANGO_API_URL || 'http://localhost:8000/api/v1';

// ============================================================
// Health check
// ============================================================
// Every production service needs a health endpoint.
// Load balancers and container orchestrators (ECS, K8s) use this
// to know if the service is alive.

app.get('/health', (c) => {
  return c.json({ status: 'ok', service: 'webhook-gateway' });
});

// ============================================================
// List supported webhook sources
// ============================================================

app.get('/webhooks', (c) => {
  return c.json({
    supported_sources: Object.keys(parsers),
    usage: 'POST /webhooks/:source with the webhook payload as JSON body',
  });
});

// ============================================================
// Webhook ingestion endpoint
// ============================================================
// POST /webhooks/:source
//
// :source is a route parameter — it matches any string.
// /webhooks/datadog  → source = "datadog"
// /webhooks/pagerduty → source = "pagerduty"
//
// This single endpoint handles ALL monitoring tools.
// The source parameter selects which parser to use.

app.post('/webhooks/:source', async (c) => {
  const source = c.req.param('source');

  // 1. Check if we have a parser for this source
  const parser = parsers[source];
  if (!parser) {
    return c.json(
      {
        error: `Unknown webhook source: ${source}`,
        supported: Object.keys(parsers),
      },
      400
    );
  }

  // 2. Parse the request body
  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: 'Invalid JSON body' }, 400);
  }

  // 3. Log the raw payload (valuable for debugging webhook issues)
  console.log(`[webhook] Received from ${source}:`, JSON.stringify(body).slice(0, 500));

  // 4. Run the source-specific parser
  const incident = parser.parse(body);

  if (!incident) {
    // Parser returned null — this means the webhook was valid but
    // doesn't need an incident (e.g., a "resolved" alert)
    return c.json({
      status: 'skipped',
      reason: 'Webhook parsed but no incident needed (e.g., recovery event)',
    });
  }

  // 5. Forward the parsed incident to Django API
  try {
    const res = await fetch(`${DJANGO_API_URL}/incidents/`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(incident),
    });

    if (!res.ok) {
      const errorText = await res.text();
      console.error(`[webhook] Django API error: ${res.status}`, errorText);
      return c.json(
        { error: 'Failed to create incident in Django API', detail: errorText },
        502  // 502 = Bad Gateway (upstream service error)
      );
    }

    const created = await res.json();
    console.log(`[webhook] Incident #${created.id} created from ${source}`);

    return c.json({
      status: 'created',
      incident_id: created.id,
      title: created.title,
      severity: created.severity,
    }, 201);

  } catch (err) {
    // Network error — Django API is probably down
    const message = err instanceof Error ? err.message : 'Unknown error';
    console.error(`[webhook] Failed to reach Django API:`, message);
    return c.json(
      { error: 'Cannot reach Django API', detail: message },
      503  // 503 = Service Unavailable
    );
  }
});

// ============================================================
// Generic webhook endpoint (auto-detect source)
// ============================================================
// Some monitoring tools don't let you customize the webhook URL path.
// This endpoint tries all parsers and uses the first match.

app.post('/webhooks', async (c) => {
  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: 'Invalid JSON body' }, 400);
  }

  // Try each parser until one succeeds
  for (const [source, parser] of Object.entries(parsers)) {
    const incident = parser.parse(body);
    if (incident) {
      console.log(`[webhook] Auto-detected source: ${source}`);

      try {
        const res = await fetch(`${DJANGO_API_URL}/incidents/`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(incident),
        });

        if (!res.ok) {
          const errorText = await res.text();
          return c.json({ error: 'Failed to create incident', detail: errorText }, 502);
        }

        const created = await res.json();
        return c.json({
          status: 'created',
          detected_source: source,
          incident_id: created.id,
        }, 201);

      } catch (err) {
        const message = err instanceof Error ? err.message : 'Unknown error';
        return c.json({ error: 'Cannot reach Django API', detail: message }, 503);
      }
    }
  }

  return c.json({ status: 'skipped', reason: 'No parser matched this payload' });
});

// ============================================================
// Start the server
// ============================================================

const port = Number(process.env.PORT) || 3001;

console.log(`Webhook gateway starting on port ${port}`);
console.log(`Django API: ${DJANGO_API_URL}`);
console.log(`Supported sources: ${Object.keys(parsers).join(', ')}`);

serve({ fetch: app.fetch, port });
