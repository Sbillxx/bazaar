import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { getDb } from '@/lib/db';
import { verifyAuth } from '@/lib/auth';
import { QINI_PRESET_BOOTHS } from '@/lib/qini-preset';

export async function POST(req: Request) {
  try {
    const auth = verifyAuth(req);
    if (!auth || auth.role !== 'ADMIN') {
      return NextResponse.json(
        { error: 'Admin privileges required' },
        { status: 403 }
      );
    }

    const pool = await getDb();
    const conn = await pool.getConnection();
    const now = new Date();
    let updatedCount = 0;
    let createdCount = 0;

    try {
      await conn.beginTransaction();

      const [existingRows]: any = await conn.execute('SELECT id, name FROM booths');
      const byName = new Map<string, string>();
      for (const row of existingRows || []) {
        if (!byName.has(row.name)) {
          byName.set(row.name, row.id);
        }
      }

      for (const b of QINI_PRESET_BOOTHS) {
        const existingId = byName.get(b.name);
        if (existingId) {
          await conn.execute(
            `UPDATE booths
             SET x = ?, y = ?, width = ?, height = ?, rotation = ?, category = ?, color = ?, assetType = ?, updatedAt = ?
             WHERE id = ?`,
            [b.x, b.y, b.width, b.height, b.rotation, b.category, b.color, b.assetType, now, existingId]
          );
          updatedCount++;
        } else {
          const id = crypto.randomUUID();
          await conn.execute(
            `INSERT INTO booths (id, eventId, name, x, y, width, height, rotation, price, status, category, color, assetType, ownerId, ownerName, createdAt, updatedAt)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              id,
              'qini-164',
              b.name,
              b.x,
              b.y,
              b.width,
              b.height,
              b.rotation,
              b.price,
              'available',
              b.category,
              b.color,
              b.assetType,
              null,
              null,
              now,
              now,
            ]
          );
          createdCount++;
        }
      }

      await conn.commit();
    } catch (txErr) {
      await conn.rollback();
      throw txErr;
    } finally {
      conn.release();
    }

    return NextResponse.json({
      success: true,
      updatedCount,
      createdCount,
      totalPreset: QINI_PRESET_BOOTHS.length,
    });
  } catch (error: any) {
    console.error('Apply preset layout error:', error);
    return NextResponse.json(
      { error: 'Gagal menerapkan preset denah Qini' },
      { status: 500 }
    );
  }
}
