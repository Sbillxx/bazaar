import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { query, queryOne, execute } from '@/lib/db';
import { verifyAuth } from '@/lib/auth';
import { addDaysToDateStr } from '@/lib/event-days';

export async function GET() {
  try {
    const events = await query('SELECT * FROM events ORDER BY createdAt DESC');
    const activeEvent = events.find((e: any) => e.isActive) || events[0] || null;
    return NextResponse.json({ events, activeEvent });
  } catch (error: any) {
    console.error('Get events error:', error);
    return NextResponse.json({ error: 'Gagal memuat data event' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const auth = verifyAuth(req);
    if (!auth || auth.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Admin privileges required' }, { status: 403 });
    }

    const body = await req.json();
    const { name, startDate, endDate, daysCount, activateId } = body;

    if (activateId) {
      await execute('UPDATE events SET isActive = 0');
      await execute('UPDATE events SET isActive = 1 WHERE id = ?', [activateId]);
      const activeEvent = await queryOne('SELECT * FROM events WHERE id = ?', [activateId]);
      return NextResponse.json({ success: true, activeEvent });
    }

    if (!name) {
      return NextResponse.json({ error: 'Nama event wajib diisi' }, { status: 400 });
    }

    const trimmedName = String(name).trim();
    // Extract trailing edition number if any (e.g. "Qini Nasional ke-164" or "164")
    const numMatch = trimmedName.match(/(\d+)\s*$/);
    const editionNum = numMatch ? numMatch[1] : null;

    // Check if an event with same name or same edition number already exists -> activate instead of duplicating
    const allEvents = await query('SELECT * FROM events ORDER BY createdAt DESC');
    const existing = (allEvents || []).find((ev: any) => {
      if (String(ev.name).trim().toLowerCase() === trimmedName.toLowerCase()) return true;
      if (editionNum) {
        const m = String(ev.name).trim().match(/(\d+)\s*$/);
        if (m && m[1] === editionNum && ev.isActive) return true;
      }
      return false;
    });

    if (existing) {
      await execute('UPDATE events SET isActive = 0');
      await execute('UPDATE events SET isActive = 1 WHERE id = ?', [existing.id]);
      const activeEvent = await queryOne('SELECT * FROM events WHERE id = ?', [existing.id]);
      return NextResponse.json({ success: true, activeEvent, reused: true });
    }

    const id = crypto.randomUUID();
    const now = new Date();
    const days = parseInt(daysCount, 10) || 4;
    const computedEnd =
      endDate ||
      (startDate && /^\d{4}-\d{2}-\d{2}$/.test(startDate)
        ? addDaysToDateStr(startDate, days - 1)
        : '');

    await execute('UPDATE events SET isActive = 0');
    await execute(
      `INSERT INTO events (id, name, startDate, endDate, daysCount, isActive, createdAt)
       VALUES (?, ?, ?, ?, ?, 1, ?)`,
      [id, trimmedName, startDate || '', computedEnd, days, now]
    );

    const activeEvent = await queryOne('SELECT * FROM events WHERE id = ?', [id]);
    return NextResponse.json({ success: true, activeEvent }, { status: 201 });
  } catch (error: any) {
    console.error('Create event error:', error);
    return NextResponse.json({ error: 'Gagal membuat/mengaktifkan event' }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  try {
    const auth = verifyAuth(req);
    if (!auth || auth.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Admin privileges required' }, { status: 403 });
    }

    const body = await req.json();
    const { id, name, startDate, endDate, daysCount } = body;

    const targetEvent = id
      ? await queryOne('SELECT * FROM events WHERE id = ?', [id])
      : await queryOne('SELECT * FROM events WHERE isActive = 1 LIMIT 1');

    if (!targetEvent) {
      return NextResponse.json({ error: 'Event tidak ditemukan' }, { status: 404 });
    }

    const nextDays = daysCount !== undefined ? parseInt(daysCount, 10) || 4 : targetEvent.daysCount || 4;
    const nextStart = startDate !== undefined ? String(startDate || '').trim() : targetEvent.startDate || '';
    const nextEnd =
      endDate !== undefined && String(endDate).trim() !== ''
        ? String(endDate).trim()
        : nextStart && /^\d{4}-\d{2}-\d{2}$/.test(nextStart)
          ? addDaysToDateStr(nextStart, nextDays - 1)
          : '';
    const nextName = name !== undefined && String(name).trim() !== '' ? String(name).trim() : targetEvent.name;

    await execute(
      `UPDATE events SET name = ?, startDate = ?, endDate = ?, daysCount = ? WHERE id = ?`,
      [nextName, nextStart, nextEnd, nextDays, targetEvent.id]
    );

    const updated = await queryOne('SELECT * FROM events WHERE id = ?', [targetEvent.id]);
    return NextResponse.json({ success: true, activeEvent: updated });
  } catch (error: any) {
    console.error('Update event error:', error);
    return NextResponse.json({ error: 'Gagal memperbarui jadwal event' }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const auth = verifyAuth(req);
    if (!auth || auth.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Admin privileges required' }, { status: 403 });
    }

    await execute('DELETE FROM events WHERE isActive = 0');
    const events = await query('SELECT * FROM events ORDER BY createdAt DESC');
    const activeEvent = events.find((e: any) => e.isActive) || events[0] || null;
    return NextResponse.json({ success: true, events, activeEvent });
  } catch (error: any) {
    console.error('Cleanup events error:', error);
    return NextResponse.json({ error: 'Gagal membersihkan sesi edisi' }, { status: 500 });
  }
}
