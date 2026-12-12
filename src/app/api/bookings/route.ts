import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { getDb, query, queryOne } from '@/lib/db';
import { verifyAuth } from '@/lib/auth';
import { notifyBoothUpdate } from '@/lib/socket-server';

export async function GET(req: Request) {
  try {
    const auth = verifyAuth(req);
    if (!auth || auth.role !== 'ADMIN') {
      return NextResponse.json(
        { error: 'Admin privileges required' },
        { status: 403 }
      );
    }

    const activeEvent = await queryOne('SELECT id FROM events WHERE isActive = 1 LIMIT 1');
    const eventId = activeEvent?.id || 'qini-164';

    const rows = await query(
      `
      SELECT
        b.id, b.eventId, b.boothId, b.userId, b.status, b.price, b.dpAmount, b.paidAmount, b.refundAmount, b.paymentMethod, b.products, b.notes, b.createdAt, b.updatedAt,
        JSON_OBJECT('id', bt.id, 'name', bt.name, 'x', bt.x, 'y', bt.y, 'width', bt.width, 'height', bt.height, 'price', bt.price, 'category', bt.category, 'status', bt.status, 'assetType', bt.assetType) as booth,
        JSON_OBJECT('id', u.id, 'username', u.username, 'name', u.name, 'standName', u.standName, 'phone', u.phone, 'origin', u.origin, 'avatarUrl', u.avatarUrl) as user,
        (SELECT c.checkedInAt FROM checkins c WHERE c.userId = u.id AND c.eventId = ? LIMIT 1) as checkedInAt
      FROM bookings b
      JOIN booths bt ON b.boothId = bt.id
      JOIN users u ON b.userId = u.id
      WHERE b.eventId = ?
      ORDER BY b.createdAt DESC
      `,
      [eventId, eventId]
    );

    const formatted = rows.map((r: any) => ({
      ...r,
      booth: typeof r.booth === 'string' ? JSON.parse(r.booth) : r.booth,
      user: typeof r.user === 'string' ? JSON.parse(r.user) : r.user,
    }));

    return NextResponse.json(formatted);
  } catch (error: any) {
    console.error('Get all bookings error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch global bookings list' },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const auth = verifyAuth(req);
    if (!auth) {
      return NextResponse.json(
        { error: 'Silakan login terlebih dahulu' },
        { status: 401 }
      );
    }

    if (auth.role !== 'ADMIN') {
      return NextResponse.json(
        { error: 'Penentuan tenda diatur oleh Panitia/Admin. Silakan hubungi Panitia.' },
        { status: 403 }
      );
    }

    const body = await req.json();
    const { boothId, userId, products, notes } = body;

    if (!boothId || !userId) {
      return NextResponse.json(
        { error: 'Tenda (boothId) dan Tenant (userId) wajib dipilih' },
        { status: 400 }
      );
    }

    const user = await queryOne(
      'SELECT id, username, name, standName, role FROM users WHERE id = ?',
      [userId]
    );
    if (!user || user.role === 'ADMIN') {
      return NextResponse.json(
        { error: 'Akun tenant tidak ditemukan' },
        { status: 404 }
      );
    }

    const activeEvent = await queryOne('SELECT id FROM events WHERE isActive = 1 LIMIT 1');
    const eventId = activeEvent?.id || 'qini-164';

    const pool = await getDb();
    const conn = await pool.getConnection();
    const now = new Date();
    const bookingId = crypto.randomUUID();
    let bookingResult: any = null;
    const ownerDisplayName = user.standName || user.name;

    try {
      await conn.beginTransaction();

      const [booths]: any = await conn.execute(
        'SELECT * FROM booths WHERE id = ? FOR UPDATE',
        [boothId]
      );
      const booth = booths.length > 0 ? booths[0] : null;

      if (!booth) {
        throw new Error('Stand/Tenda tidak ditemukan');
      }

      if (booth.assetType === 'table') {
        throw new Error('Aset Meja tidak dapat dibooking sebagai stand');
      }

      if (booth.status !== 'available') {
        throw new Error(
          `Stand ini sudah tidak tersedia (Status saat ini: ${booth.status})`
        );
      }

      await conn.execute(
        `INSERT INTO bookings (id, eventId, boothId, userId, status, price, dpAmount, paidAmount, refundAmount, paymentMethod, products, notes, createdAt, updatedAt)
         VALUES (?, ?, ?, ?, 'pending', ?, 0, 0, 0, NULL, ?, ?, ?, ?)`,
        [bookingId, eventId, boothId, user.id, booth.price, products || null, notes || null, now, now]
      );

      await conn.execute(
        `UPDATE booths
         SET status = 'pending', ownerId = ?, ownerName = ?, updatedAt = ?
         WHERE id = ?`,
        [user.id, ownerDisplayName, now, boothId]
      );

      await conn.execute(
        `INSERT IGNORE INTO event_participants (userId, eventId, createdAt) VALUES (?, ?, ?)`,
        [user.id, eventId, now]
      );

      await conn.commit();

      bookingResult = {
        id: bookingId,
        eventId,
        boothId,
        userId: user.id,
        status: 'pending',
        price: booth.price,
        dpAmount: 0,
        paidAmount: 0,
        refundAmount: 0,
        products: products || null,
        notes: notes || null,
        createdAt: now,
        updatedAt: now,
      };
    } catch (txErr) {
      await conn.rollback();
      throw txErr;
    } finally {
      conn.release();
    }

    const updatedBooth = await queryOne('SELECT * FROM booths WHERE id = ?', [boothId]);
    notifyBoothUpdate(updatedBooth);

    return NextResponse.json(
      {
        success: true,
        message: 'Komitmen stand berhasil dicatat! Silakan konfirmasi & lakukan pembayaran ke Panitia Agnia Care.',
        booking: bookingResult,
      },
      { status: 201 }
    );
  } catch (error: any) {
    console.error('Create commitment booking error:', error);
    return NextResponse.json(
      { error: error.message || 'Gagal mencatat komitmen stand' },
      { status: 400 }
    );
  }
}
