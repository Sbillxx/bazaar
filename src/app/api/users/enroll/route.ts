import { NextResponse } from 'next/server';
import { execute, queryOne } from '@/lib/db';
import { verifyAuth } from '@/lib/auth';

export async function POST(req: Request) {
  try {
    const auth = verifyAuth(req);
    if (!auth || auth.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Admin privileges required' }, { status: 403 });
    }

    const body = await req.json();
    const userId = String(body?.userId || '').trim();
    if (!userId) {
      return NextResponse.json({ error: 'userId wajib diisi' }, { status: 400 });
    }

    const activeEvent = await queryOne('SELECT id, name FROM events WHERE isActive = 1 LIMIT 1');
    const eventId = body?.eventId || activeEvent?.id || 'qini-164';

    await execute(
      `INSERT IGNORE INTO event_participants (userId, eventId, createdAt) VALUES (?, ?, ?)`,
      [userId, eventId, new Date()]
    );

    return NextResponse.json({
      success: true,
      eventId,
      eventName: activeEvent?.name || eventId,
    });
  } catch (error: any) {
    console.error('Enroll alumni error:', error);
    return NextResponse.json({ error: 'Gagal mendaftarkan alumni ke edisi aktif' }, { status: 500 });
  }
}
