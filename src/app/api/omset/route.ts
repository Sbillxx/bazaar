import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { query, queryOne, execute } from '@/lib/db';
import { verifyAuth } from '@/lib/auth';
import {
  formatDateIndo,
  getEventDayDateStr,
  getTodayWibDateStr,
} from '@/lib/event-days';

export async function GET(req: Request) {
  try {
    const auth = verifyAuth(req);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const activeEvent = await queryOne('SELECT * FROM events WHERE isActive = 1 LIMIT 1');
    const eventId = activeEvent?.id || 'qini-164';

    if (auth.role === 'ADMIN') {
      const omsets = await query(
        `
        SELECT o.*, u.username, u.name, u.standName, u.phone, u.origin
        FROM daily_omsets o
        JOIN users u ON o.userId = u.id
        WHERE o.eventId = ?
        ORDER BY u.standName ASC, o.dayIndex ASC
        `,
        [eventId]
      );
      return NextResponse.json({ event: activeEvent, omsets });
    }

    const myOmsets = await query(
      `SELECT id, eventId, userId, dayIndex, dayLabel, updatedAt FROM daily_omsets WHERE eventId = ? AND userId = ? ORDER BY dayIndex ASC`,
      [eventId, auth.id]
    );
    return NextResponse.json({ event: activeEvent, omsets: myOmsets });
  } catch (error: any) {
    console.error('Get omset error:', error);
    return NextResponse.json({ error: 'Gagal memuat data omset' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const auth = verifyAuth(req);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const { dayIndex, dayLabel, amount, notes, userId: bodyUserId } = body;

    if (!dayIndex || amount === undefined || amount === null) {
      return NextResponse.json(
        { error: 'Hari ke- dan nominal omset wajib diisi' },
        { status: 400 }
      );
    }

    const targetUserId = auth.role === 'ADMIN' && bodyUserId ? bodyUserId : auth.id;
    const activeEvent = await queryOne('SELECT * FROM events WHERE isActive = 1 LIMIT 1');
    const eventId = activeEvent?.id || 'qini-164';
    const parsedAmount = Math.max(0, parseFloat(amount) || 0);
    const parsedDay = parseInt(dayIndex, 10);
    const label = dayLabel || `Hari ${parsedDay}`;

    if (auth.role !== 'ADMIN') {
      const dayDateStr = getEventDayDateStr(activeEvent?.startDate, parsedDay);
      const todayWib = getTodayWibDateStr();
      if (dayDateStr && todayWib < dayDateStr) {
        return NextResponse.json(
          {
            error: `Omset ${label} baru dapat diisi mulai tanggal ${formatDateIndo(dayDateStr)}.`,
          },
          { status: 400 }
        );
      }

      const existing = await queryOne(
        'SELECT id FROM daily_omsets WHERE eventId = ? AND userId = ? AND dayIndex = ?',
        [eventId, targetUserId, parsedDay]
      );
      if (existing) {
        return NextResponse.json(
          {
            error: `Omset ${label} sudah disimpan dan terkunci (tidak dapat diubah lagi).`,
          },
          { status: 400 }
        );
      }
    }

    const now = new Date();
    const id = crypto.randomUUID();

    await execute(
      `
      INSERT INTO daily_omsets (id, eventId, userId, dayIndex, dayLabel, amount, notes, updatedAt)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      ON DUPLICATE KEY UPDATE
        dayLabel = VALUES(dayLabel),
        amount = VALUES(amount),
        notes = VALUES(notes),
        updatedAt = VALUES(updatedAt)
      `,
      [id, eventId, targetUserId, parsedDay, label, parsedAmount, notes || null, now]
    );

    const saved = await queryOne(
      'SELECT * FROM daily_omsets WHERE eventId = ? AND userId = ? AND dayIndex = ?',
      [eventId, targetUserId, parsedDay]
    );

    return NextResponse.json({
      success: true,
      omset: {
        id: saved.id,
        dayIndex: saved.dayIndex,
        dayLabel: saved.dayLabel,
        updatedAt: saved.updatedAt,
      },
      message: `Omset ${label} berhasil disimpan!`,
    });
  } catch (error: any) {
    console.error('Save omset error:', error);
    return NextResponse.json({ error: 'Gagal menyimpan omset harian' }, { status: 500 });
  }
}
