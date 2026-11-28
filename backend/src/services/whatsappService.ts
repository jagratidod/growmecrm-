/**
 * WhatsApp Cloud API Service
 * Handles outbound messaging to Meta Graph API for WhatsApp Business
 */

export interface WhatsAppSendResult {
  success: boolean;
  messageId?: string;
  error?: string;
  mock?: boolean;
}

export interface WhatsAppButtonOption {
  id: string;
  title: string;
}

export async function sendWhatsAppTextMessage(
  orgId: any,
  toPhone: string,
  messageText: string
): Promise<WhatsAppSendResult> {
  const cleanPhone = toPhone.replace(/\D/g, '');
  if (!cleanPhone) {
    return { success: false, error: 'Invalid recipient phone number' };
  }

  const token = process.env.WHATSAPP_ACCESS_TOKEN || process.env.META_ACCESS_TOKEN;
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  const graphVersion = process.env.META_GRAPH_VERSION || 'v21.0';

  // If live credentials are not set in .env (e.g., local dev or testing mode)
  if (!token || !phoneNumberId) {
    console.log(`[WhatsApp Outbound Mock] To: +${cleanPhone} | Msg: "${messageText}"`);
    return {
      success: true,
      messageId: `mock-wa-${Date.now()}`,
      mock: true,
    };
  }

  try {
    const url = `https://graph.facebook.com/${graphVersion}/${phoneNumberId}/messages`;
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to: cleanPhone,
        type: 'text',
        text: { preview_url: false, body: messageText },
      }),
    });

    const data: any = await response.json();

    if (!response.ok) {
      console.error('[WhatsApp API Error Response]:', data);
      return {
        success: false,
        error: data?.error?.message || 'Failed to send WhatsApp message via Meta Cloud API',
      };
    }

    const messageId = data?.messages?.[0]?.id || `wa-${Date.now()}`;
    return { success: true, messageId };
  } catch (error: any) {
    console.error('[WhatsApp Network Error]:', error);
    return { success: false, error: error.message || 'WhatsApp network dispatch failed' };
  }
}

/**
 * Send interactive buttons or formatted options to WhatsApp user
 */
export async function sendWhatsAppChoicesMessage(
  orgId: any,
  toPhone: string,
  headerText: string,
  options: string[]
): Promise<WhatsAppSendResult> {
  if (!options || !options.length) {
    return sendWhatsAppTextMessage(orgId, toPhone, headerText);
  }

  // Format options nicely as numbered text options (universal compatibility)
  const formattedBody = `${headerText}\n\n` + options.map((opt, i) => `${i + 1}️⃣ ${opt}`).join('\n');
  return sendWhatsAppTextMessage(orgId, toPhone, formattedBody);
}
