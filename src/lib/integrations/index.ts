import "server-only";

/**
 * Integration architecture.
 *
 * VyaparSaathi sits in front of the accounting system: it turns raw orders into
 * approved quotations and confirmed orders. Connectors move those records in and
 * out. Each connector reports `configured` only when its credentials exist; no
 * connector is active in this build. See README → Integrations.
 */

export type ConnectorId = "whatsapp" | "tally" | "busy" | "zoho";

/** Inbound channel: delivers customer messages into the AI Order Desk inbox. */
export interface InboundChannel {
  id: ConnectorId;
  /** Verify the provider's signature on a webhook request. */
  verify(req: Request, rawBody: string): Promise<boolean>;
  /** Convert a provider payload into inbox messages (text and/or media references). */
  parse(rawBody: string): Promise<{ senderPhone: string; senderName?: string; text?: string; mediaId?: string; mime?: string }[]>;
}

/** Accounting sink: receives confirmed orders as sales vouchers / invoices. */
export interface AccountingSink {
  id: ConnectorId;
  pushOrder(order: { number: string; date: string; customerName: string; customerGstin: string | null; placeOfSupply: string | null; lines: { name: string; hsn: string | null; qty: number; unit: string; rate: number; gstRate: number }[]; total: number }): Promise<{ externalId: string }>;
}

export function connectorStatus(): Record<ConnectorId, { configured: boolean; envVars: string[] }> {
  const has = (...k: string[]) => k.every((v) => !!process.env[v]);
  return {
    whatsapp: { configured: has("WHATSAPP_VERIFY_TOKEN", "WHATSAPP_APP_SECRET", "WHATSAPP_ACCESS_TOKEN"), envVars: ["WHATSAPP_VERIFY_TOKEN", "WHATSAPP_APP_SECRET", "WHATSAPP_ACCESS_TOKEN"] },
    tally: { configured: has("TALLY_CONNECTOR_URL"), envVars: ["TALLY_CONNECTOR_URL"] },
    busy: { configured: has("BUSY_CONNECTOR_URL"), envVars: ["BUSY_CONNECTOR_URL"] },
    zoho: { configured: has("ZOHO_CLIENT_ID", "ZOHO_CLIENT_SECRET", "ZOHO_ORG_ID"), envVars: ["ZOHO_CLIENT_ID", "ZOHO_CLIENT_SECRET", "ZOHO_ORG_ID"] },
  };
}
