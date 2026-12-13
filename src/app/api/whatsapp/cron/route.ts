import { NextResponse } from 'next/server';
import { checkAndSendScheduledTimersWA } from '@/lib/whatsapp-bot';

export async function GET(req: Request) {
  try {
    const secret = process.env.CRON_SECRET?.trim();
    if (secret) {
      const authHeader = req.headers.get('authorization');
      const urlSecret = new URL(req.url).searchParams.get('secret');
      if (authHeader !== `Bearer ${secret}` && urlSecret !== secret) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
      }
    }

    await checkAndSendScheduledTimersWA();

    return NextResponse.json({
      ok: true,
      checkedAt: new Date().toISOString(),
    });
  } catch (err: any) {
    console.error('[WhatsAppCron] Error:', err);
    return NextResponse.json({ error: err?.message || 'Cron error' }, { status: 500 });
  }
}
