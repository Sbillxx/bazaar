import { NextResponse } from 'next/server';
import { query, queryOne } from '@/lib/db';
import { verifyAuth } from '@/lib/auth';

export async function GET(req: Request) {
  try {
    const auth = verifyAuth(req);
    if (!auth) {
      return NextResponse.json(
        { error: 'Unauthorized user credentials' },
        { status: 401 }
      );
    }

    const activeEvent = await queryOne('SELECT id FROM events WHERE isActive = 1 LIMIT 1');
    const eventId = activeEvent?.id || 'qini-164';

    const rows = await query(
      `
      SELECT
        b.id, b.eventId, b.boothId, b.userId, b.status, b.price, b.dpAmount, b.paidAmount, b.refundAmount, b.paymentMethod, b.products, b.notes, b.createdAt, b.updatedAt,
        JSON_OBJECT('id', bt.id, 'name', bt.name, 'x', bt.x, 'y', bt.y, 'width', bt.width, 'height', bt.height, 'rotation', bt.rotation, 'price', bt.price, 'category', bt.category, 'status', bt.status, 'assetType', bt.assetType) as booth
      FROM bookings b
      JOIN booths bt ON b.boothId = bt.id
      WHERE b.userId = ? AND b.eventId = ?
      ORDER BY b.createdAt DESC
      `,
      [auth.id, eventId]
    );

    const formatted = rows.map((r: any) => ({
      ...r,
      booth: typeof r.booth === 'string' ? JSON.parse(r.booth) : r.booth,
    }));

    return NextResponse.json(formatted);
  } catch (error: any) {
    console.error('Get my bookings error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch personal bookings list' },
      { status: 500 }
    );
  }
}
