import { NextResponse } from 'next/server';
import { verifyAuth } from '@/lib/auth';
import { broadcastToWatchers, buildOmsetReminderMessage } from '@/lib/telegram-bot';

export async function POST(req: Request) {
  try {
    const auth = verifyAuth(req);
    if (!auth || auth.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Admin privileges required' }, { status: 403 });
    }

    const body = await req.json().catch(() => ({}));
    const dayIndex = body.dayIndex ? parseInt(body.dayIndex, 10) : undefined;
    const msg = await buildOmsetReminderMessage(dayIndex);
    await broadcastToWatchers(msg);

    return NextResponse.json({
      success: true,
      message: 'Reminder omset harian berhasil dikirim ke bot Telegram!',
    });
  } catch (error: any) {
    console.error('Send omset reminder error:', error);
    return NextResponse.json(
      { error: 'Gagal mengirim reminder omset ke bot Telegram' },
      { status: 500 }
    );
  }
}
