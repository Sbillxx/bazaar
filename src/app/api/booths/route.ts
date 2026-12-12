import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { query, queryOne, execute } from '@/lib/db';
import { verifyAuth } from '@/lib/auth';
import { notifyBoothCreated } from '@/lib/socket-server';

export async function GET() {
  try {
    // Auto-heal orphaned occupied booths (e.g. after user/booking deletion or when zero tenant users exist)
    const userCountRow = await queryOne("SELECT COUNT(*) AS cnt FROM users WHERE role != 'ADMIN'");
    const activeBookingRow = await queryOne(
      "SELECT COUNT(*) AS cnt FROM bookings WHERE status IN ('pending', 'dp', 'lunas', 'confirmed')"
    );
    const tenantCount = Number(userCountRow?.cnt || 0);
    const activeBookingCount = Number(activeBookingRow?.cnt || 0);

    if (tenantCount === 0 && activeBookingCount === 0) {
      await execute(
        `UPDATE booths
         SET status = 'available', ownerId = NULL, ownerName = NULL
         WHERE status IN ('pending', 'dp', 'lunas', 'booked', 'sold')`
      );
    } else {
      await execute(
        `UPDATE booths
         SET status = 'available', ownerId = NULL, ownerName = NULL
         WHERE status IN ('pending', 'dp', 'lunas', 'booked', 'sold')
           AND ownerId IS NULL
           AND (ownerName IS NULL OR TRIM(ownerName) = '')
           AND NOT EXISTS (
             SELECT 1 FROM bookings bk
             WHERE bk.boothId = booths.id AND bk.status IN ('pending', 'dp', 'lunas', 'confirmed')
           )`
      );
    }

    const activeEvent = await queryOne('SELECT id FROM events WHERE isActive = 1 LIMIT 1');
    const eventId = activeEvent?.id || 'qini-164';

    const activeBookings = await query(
      `SELECT b.boothId, b.userId, b.status, COALESCE(NULLIF(u.standName, ''), u.name) AS displayName
       FROM bookings b
       JOIN users u ON b.userId = u.id
       WHERE b.eventId = ? AND b.status IN ('pending', 'dp', 'lunas', 'confirmed')
       ORDER BY b.updatedAt DESC`,
      [eventId]
    );

    const bookingByBooth = new Map<string, { status: string; userId: string; displayName: string }>();
    for (const bk of activeBookings || []) {
      if (!bookingByBooth.has(bk.boothId)) {
        bookingByBooth.set(bk.boothId, bk);
      }
    }

    const booths = await query('SELECT * FROM booths ORDER BY name ASC');
    const resolved = (booths || []).map((booth: any) => {
      if (booth.status === 'disabled') {
        return { ...booth, ownerId: null, ownerName: null };
      }
      const bk = bookingByBooth.get(booth.id);
      if (bk) {
        return {
          ...booth,
          status: bk.status === 'confirmed' ? 'lunas' : bk.status,
          ownerId: bk.userId,
          ownerName: bk.displayName,
        };
      }
      return {
        ...booth,
        status: 'available',
        ownerId: null,
        ownerName: null,
      };
    });

    resolved.sort((a: any, b: any) =>
      String(a.name).localeCompare(String(b.name), undefined, {
        numeric: true,
        sensitivity: 'base',
      })
    );

    return NextResponse.json(resolved);
  } catch (error: any) {
    console.error('Get all booths error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch booths' },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const auth = verifyAuth(req);
    if (!auth || auth.role !== 'ADMIN') {
      return NextResponse.json(
        { error: 'Admin privileges required' },
        { status: 403 }
      );
    }

    const body = await req.json();
    const { name, x, y, width, height, rotation, price, category, color, assetType } = body;

    if (!name || x === undefined || y === undefined) {
      return NextResponse.json(
        { error: 'Name, x, and y coordinates are required' },
        { status: 400 }
      );
    }

    const id = crypto.randomUUID();
    const now = new Date();
    const parsedX = parseFloat(x);
    const parsedY = parseFloat(y);
    const parsedWidth = width ? parseFloat(width) : 100;
    const parsedHeight = height ? parseFloat(height) : 80;
    const parsedRotation = rotation ? parseFloat(rotation) : 0;
    const parsedPrice = price !== undefined && price !== null && price !== '' ? parseFloat(price) : 0;
    const boothAssetType = assetType === 'table' ? 'table' : 'tent';
    const boothCategory = category || (boothAssetType === 'table' ? 'Aset Meja' : 'Standard');
    const boothColor = color || (boothAssetType === 'table' ? '#d97706' : '#10b981');
    const status = 'available';

    await execute(
      `INSERT INTO booths (id, name, x, y, width, height, rotation, price, status, category, color, assetType, ownerId, ownerName, createdAt, updatedAt)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        name,
        parsedX,
        parsedY,
        parsedWidth,
        parsedHeight,
        parsedRotation,
        parsedPrice,
        status,
        boothCategory,
        boothColor,
        boothAssetType,
        null,
        null,
        now,
        now,
      ]
    );

    const booth = await queryOne('SELECT * FROM booths WHERE id = ?', [id]);
    notifyBoothCreated(booth);

    return NextResponse.json(booth, { status: 201 });
  } catch (error: any) {
    console.error('Create booth error:', error);
    return NextResponse.json(
      { error: 'Failed to create booth' },
      { status: 500 }
    );
  }
}
