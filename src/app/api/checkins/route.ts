import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { query, queryOne, execute } from '@/lib/db';
import { verifyAuth } from '@/lib/auth';

export async function GET(req: Request) {
  try {
    const auth = verifyAuth(req);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const activeEvent = await queryOne('SELECT id, name FROM events WHERE isActive = 1 LIMIT 1');
    const eventId = activeEvent?.id || 'qini-164';

    if (auth.role === 'ADMIN') {
      const checkins = await query(
        `
        SELECT c.*, u.username, u.name, u.standName, u.phone
        FROM checkins c
        JOIN users u ON c.userId = u.id
        WHERE c.eventId = ?
        ORDER BY c.checkedInAt DESC
        `,
        [eventId]
      );
      return NextResponse.json({ eventId, checkins });
    }

    const myCheckin = await queryOne(
      'SELECT * FROM checkins WHERE eventId = ? AND userId = ?',
      [eventId, auth.id]
    );
    return NextResponse.json({ eventId, checkin: myCheckin });
  } catch (error: any) {
    console.error('Get checkins error:', error);
    return NextResponse.json({ error: 'Gagal memuat data check-in' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const auth = verifyAuth(req);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));
    const targetUserId = auth.role === 'ADMIN' && body.userId ? body.userId : auth.id;
    const activeEvent = await queryOne('SELECT id FROM events WHERE isActive = 1 LIMIT 1');
    const eventId = activeEvent?.id || 'qini-164';

    const eligibleBooking = await queryOne(
      `SELECT id FROM bookings WHERE eventId = ? AND userId = ? AND status IN ('dp', 'lunas', 'confirmed') LIMIT 1`,
      [eventId, targetUserId]
    );

    if (!eligibleBooking) {
      return NextResponse.json(
        { error: 'Check-in hanya dapat dilakukan setelah memiliki minimal 1 tenda/stand berstatus DP atau Lunas.' },
        { status: 400 }
      );
    }

    const existing = await queryOne(
      'SELECT * FROM checkins WHERE eventId = ? AND userId = ?',
      [eventId, targetUserId]
    );

    if (existing) {
      return NextResponse.json({
        success: true,
        alreadyCheckedIn: true,
        checkin: existing,
        message: 'Tenant sudah tercatat check-in.',
      });
    }

    const id = crypto.randomUUID();
    const now = new Date();
    await execute(
      `INSERT INTO checkins (id, eventId, userId, checkedInAt, note) VALUES (?, ?, ?, ?, ?)`,
      [id, eventId, targetUserId, now, body.note || null]
    );

    const checkin = await queryOne('SELECT * FROM checkins WHERE id = ?', [id]);
    return NextResponse.json({
      success: true,
      checkin,
      message: 'Check-in berhasil dicatat!',
    });
  } catch (error: any) {
    console.error('Checkin error:', error);
    return NextResponse.json({ error: 'Gagal melakukan check-in' }, { status: 500 });
  }
}
