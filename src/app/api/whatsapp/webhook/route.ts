import { NextResponse } from 'next/server';
import { handleIncomingWhatsappMessage, isWaBotEnabled } from '@/lib/whatsapp-bot';

const getBridgeSecret = () => process.env.WA_BRIDGE_SECRET || 'bazaar-wa-local-secret';

export async function GET() {
  return NextResponse.json({
    ok: true,
    enabled: isWaBotEnabled(),
    bridgeConfigured: Boolean(process.env.WA_BRIDGE_URL),
    mode: 'wa-bridge',
  });
}

export async function POST(req: Request) {
  try {
    const incomingSecret = req.headers.get('x-wa-secret');
    if (incomingSecret !== getBridgeSecret()) {
      return NextResponse.json({ error: 'Unauthorized bridge' }, { status: 401 });
    }

    const body = await req.json();
    const { jid, text, title } = body || {};

    if (!jid || !text) {
      return NextResponse.json({ ok: true, reply: null });
    }

    const reply = await handleIncomingWhatsappMessage({ jid, text, title });
    return NextResponse.json({ ok: true, reply });
  } catch (err: any) {
    console.error('[WhatsAppWebhook] Error:', err);
    return NextResponse.json({ error: err?.message || 'Webhook error' }, { status: 500 });
  }
}
