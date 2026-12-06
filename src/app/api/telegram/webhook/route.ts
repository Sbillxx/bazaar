import { NextResponse } from 'next/server';
import { handleIncomingMessage } from '@/lib/telegram-bot';

export async function POST(req: Request) {
  try {
    const update = await req.json().catch(() => null);
    if (update?.message) {
      await handleIncomingMessage(update.message);
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('[TelegramWebhook] Error handling update:', err);
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}

export async function GET(req: Request) {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  if (!token) {
    return NextResponse.json({ error: 'TELEGRAM_BOT_TOKEN belum diset' }, { status: 400 });
  }

  const url = new URL(req.url);
  if (url.searchParams.get('setup') === '1') {
    const customBase = url.searchParams.get('baseUrl');
    const webhookUrl = `${customBase || url.origin}/api/telegram/webhook`;
    const res = await fetch(
      `https://api.telegram.org/bot${token}/setWebhook?url=${encodeURIComponent(webhookUrl)}`
    );
    const data = await res.json();
    return NextResponse.json({ webhookUrl, telegramResponse: data });
  }

  return NextResponse.json({
    status: 'Telegram Webhook endpoint ready',
    hint: 'Panggil ?setup=1 di URL production Vercel untuk mendaftarkan webhook ke Telegram.',
  });
}
