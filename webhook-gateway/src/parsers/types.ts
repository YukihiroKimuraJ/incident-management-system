// Common interface that all webhook parsers must produce.
// This decouples the webhook format from our internal model.
// Adding a new monitoring tool = writing one new parser.

export interface ParsedIncident {
  title: string;
  description: string;
  severity: 1 | 2 | 3 | 4;
  service: string;
}

// Each parser implements this interface
export interface WebhookParser {
  parse(body: unknown): ParsedIncident | null;
}
