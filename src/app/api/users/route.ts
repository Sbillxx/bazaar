import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { query, queryOne, execute } from '@/lib/db';
import { verifyAuth } from '@/lib/auth';

function generateUsernameBase(raw: string): string {
  const cleaned = raw
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '')
    .slice(0, 12);
  return cleaned || 'tenant';
}

function generateTempPassword(): string {
  const chars = 'abcdefghjkmnpqrstuvwxyz23456789';
  let res = '';
  for (let i = 0; i < 6; i++) {
    res += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return res;
}

async function ensureEventParticipantsTable() {
  await execute(`
    CREATE TABLE IF NOT EXISTS event_participants (
      userId VARCHAR(64) NOT NULL,
      eventId VARCHAR(64) NOT NULL,
      createdAt DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
      PRIMARY KEY (userId, eventId)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);
}

export async function GET(req: Request) {
  try {
    const auth = verifyAuth(req);
    if (!auth || auth.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Admin privileges required' }, { status: 403 });
    }

    await ensureEventParticipantsTable();

    const { searchParams } = new URL(req.url);
    const scope = searchParams.get('scope');

    const activeEvent = await queryOne('SELECT id, name FROM events WHERE isActive = 1 LIMIT 1');
    const eventId = activeEvent?.id || 'qini-164';

    if (scope === 'alumni') {
      const [allUsers, allEvents, allParticipants, allBookings, allOmsets] = await Promise.all([
        query(
          `SELECT id, username, email, name, standName, phone, origin, avatarUrl, role, registeredEventId, createdAt
           FROM users
           WHERE role != 'ADMIN'
           ORDER BY createdAt DESC`
        ),
        query('SELECT id, name, isActive FROM events ORDER BY createdAt DESC'),
        query('SELECT userId, eventId FROM event_participants'),
        query(
          `SELECT b.userId, b.eventId, b.status, bt.name AS standCode
           FROM bookings b
           JOIN booths bt ON b.boothId = bt.id
           WHERE b.status != 'cancelled'`
        ),
        query(
          `SELECT userId, eventId, COALESCE(SUM(amount), 0) AS totalOmset
           FROM daily_omsets
           GROUP BY userId, eventId`
        ),
      ]);

      const eventMap = new Map<string, { id: string; name: string; isActive: number }>();
      for (const ev of allEvents || []) {
        eventMap.set(ev.id, ev);
      }

      const omsetMap = new Map<string, number>();
      for (const om of allOmsets || []) {
        omsetMap.set(`${om.userId}::${om.eventId}`, Number(om.totalOmset || 0));
      }

      const result = (allUsers || []).map((u: any) => {
        const userEventIds = new Set<string>();
        if (u.registeredEventId) userEventIds.add(u.registeredEventId);
        for (const ep of allParticipants || []) {
          if (ep.userId === u.id && ep.eventId) userEventIds.add(ep.eventId);
        }
        for (const bk of allBookings || []) {
          if (bk.userId === u.id && bk.eventId) userEventIds.add(bk.eventId);
        }

        const history = Array.from(userEventIds).map((evId) => {
          const ev = eventMap.get(evId);
          const bks = (allBookings || []).filter(
            (bk: any) => bk.userId === u.id && bk.eventId === evId
          );
          return {
            eventId: evId,
            eventName: ev?.name || evId,
            standCodes: bks.map((b: any) => `[${b.standCode}]`),
            statuses: bks.map((b: any) => b.status),
            totalOmset: omsetMap.get(`${u.id}::${evId}`) || 0,
          };
        });

        const totalAllOmset = history.reduce((sum, h) => sum + h.totalOmset, 0);
        const isInActiveEvent = userEventIds.has(eventId);

        return {
          ...u,
          history,
          totalAllOmset,
          isInActiveEvent,
        };
      });

      return NextResponse.json({
        activeEventId: eventId,
        activeEventName: activeEvent?.name || 'Qini Nasional ke-164',
        events: allEvents || [],
        alumni: result,
      });
    }

    const participantRows = await query<{ userId: string }>(
      'SELECT userId FROM event_participants WHERE eventId = ?',
      [eventId]
    ).catch(() => []);
    const participantIds = (participantRows || [])
      .map((r) => r.userId)
      .filter((id): id is string => typeof id === 'string' && id.length > 0);
    const participantFilter =
      participantIds.length > 0
        ? `OR u.id IN (${participantIds.map(() => '?').join(', ')})`
        : '';

    const users = await query(
      `
      SELECT
        u.id, u.username, u.email, u.name, u.standName, u.phone, u.origin, u.avatarUrl, u.role, u.isTempPassword, u.createdAt,
        (SELECT COUNT(*) FROM bookings bk WHERE bk.userId = u.id AND bk.eventId = ? AND bk.status != 'cancelled') as boothCount,
        (SELECT c.checkedInAt FROM checkins c WHERE c.userId = u.id AND c.eventId = ? LIMIT 1) as checkedInAt,
        (SELECT COALESCE(SUM(om.amount), 0) FROM daily_omsets om WHERE om.userId = u.id AND om.eventId = ?) as totalOmset
      FROM users u
      WHERE u.role = 'ADMIN'
         OR u.registeredEventId = ?
         ${participantFilter}
         OR EXISTS (SELECT 1 FROM bookings bk WHERE bk.userId = u.id AND bk.eventId = ?)
      ORDER BY u.role ASC, u.createdAt DESC
      `,
      [eventId, eventId, eventId, eventId, ...participantIds, eventId]
    );

    return NextResponse.json(users);
  } catch (error: any) {
    console.error('Get users error:', error);
    return NextResponse.json({ error: 'Failed to fetch users' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const auth = verifyAuth(req);
    if (!auth || auth.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Admin privileges required' }, { status: 403 });
    }

    const body = await req.json();
    const { name, standName, phone, origin, username: customUsername, password: customPassword, role } = body;

    if (!name) {
      return NextResponse.json({ error: 'Nama pemilik/tenant wajib diisi' }, { status: 400 });
    }

    let username = customUsername ? customUsername.trim().toLowerCase().replace(/[^a-z0-9_.-]/g, '') : '';
    if (!username) {
      const base = generateUsernameBase(standName || name);
      const existing = await queryOne('SELECT id FROM users WHERE username = ?', [base]);
      if (!existing) {
        username = base;
      } else {
        username = `${base}${Math.floor(10 + Math.random() * 89)}`;
        while (await queryOne('SELECT id FROM users WHERE username = ?', [username])) {
          username = `${base}${Math.floor(100 + Math.random() * 899)}`;
        }
      }
    } else {
      const existing = await queryOne('SELECT id FROM users WHERE username = ?', [username]);
      if (existing) {
        return NextResponse.json({ error: `Username "${username}" sudah digunakan` }, { status: 400 });
      }
    }

    const plainPassword = (customPassword && customPassword.trim()) || generateTempPassword();
    const hashedPassword = await bcrypt.hash(plainPassword, 10);
    const id = crypto.randomUUID();
    const now = new Date();
    const userRole = role === 'ADMIN' ? 'ADMIN' : 'USER';

    const activeEvent = await queryOne('SELECT id FROM events WHERE isActive = 1 LIMIT 1');
    const eventId = activeEvent?.id || 'qini-164';

    await execute(
      `INSERT INTO users (id, username, email, password, name, standName, phone, origin, registeredEventId, role, isTempPassword, createdAt, updatedAt)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        username,
        null,
        hashedPassword,
        name.trim(),
        standName ? standName.trim() : null,
        phone ? phone.trim() : null,
        origin ? origin.trim() : 'KAIL Agnia Care',
        userRole === 'ADMIN' ? null : eventId,
        userRole,
        1,
        now,
        now,
      ]
    );

    if (userRole !== 'ADMIN') {
      await ensureEventParticipantsTable();
      await execute(
        `INSERT IGNORE INTO event_participants (userId, eventId, createdAt) VALUES (?, ?, ?)`,
        [id, eventId, now]
      );
    }

    const created = await queryOne(
      'SELECT id, username, name, standName, phone, origin, role, isTempPassword, createdAt FROM users WHERE id = ?',
      [id]
    );

    return NextResponse.json(
      {
        user: created,
        generatedCredentials: {
          username,
          temporaryPassword: plainPassword,
        },
      },
      { status: 201 }
    );
  } catch (error: any) {
    console.error('Create user error:', error);
    return NextResponse.json({ error: 'Gagal membuat akun tenant' }, { status: 500 });
  }
}
