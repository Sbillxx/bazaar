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

export async function GET(req: Request) {
  try {
    const auth = verifyAuth(req);
    if (!auth || auth.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Admin privileges required' }, { status: 403 });
    }

    const activeEvent = await queryOne('SELECT id FROM events WHERE isActive = 1 LIMIT 1');
    const eventId = activeEvent?.id || 'qini-164';

    const users = await query(
      `
      SELECT
        u.id, u.username, u.email, u.name, u.standName, u.phone, u.origin, u.avatarUrl, u.role, u.isTempPassword, u.createdAt,
        (SELECT COUNT(*) FROM bookings bk WHERE bk.userId = u.id AND bk.eventId = ? AND bk.status != 'cancelled') as boothCount,
        (SELECT c.checkedInAt FROM checkins c WHERE c.userId = u.id AND c.eventId = ? LIMIT 1) as checkedInAt,
        (SELECT COALESCE(SUM(om.amount), 0) FROM daily_omsets om WHERE om.userId = u.id AND om.eventId = ?) as totalOmset
      FROM users u
      ORDER BY u.role ASC, u.createdAt DESC
      `,
      [eventId, eventId, eventId]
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

    await execute(
      `INSERT INTO users (id, username, email, password, name, standName, phone, origin, role, isTempPassword, createdAt, updatedAt)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        username,
        null,
        hashedPassword,
        name.trim(),
        standName ? standName.trim() : null,
        phone ? phone.trim() : null,
        origin ? origin.trim() : 'KAIL Agnia Care',
        userRole,
        1,
        now,
        now,
      ]
    );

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
