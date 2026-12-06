import { NextResponse } from 'next/server';
import { getDb, queryOne } from '@/lib/db';
import { verifyAuth } from '@/lib/auth';
import { notifyBoothUpdate } from '@/lib/socket-server';

export async function PUT(req: Request) {
  try {
    const auth = verifyAuth(req);
    if (!auth || auth.role !== 'ADMIN') {
      return NextResponse.json(
        { error: 'Admin privileges required' },
        { status: 403 }
      );
    }

    const body = await req.json();
    const { booths } = body;

    if (!Array.isArray(booths)) {
      return NextResponse.json(
        { error: 'Payload must contain a booths array' },
        { status: 400 }
      );
    }

    const pool = await getDb();
    const conn = await pool.getConnection();
    const now = new Date();

    try {
      await conn.beginTransaction();

      for (const b of booths) {
        await conn.execute(
          `UPDATE booths
           SET x = ?, y = ?, width = ?, height = ?, rotation = ?, updatedAt = ?
           WHERE id = ?`,
          [
            parseFloat(b.x),
            parseFloat(b.y),
            parseFloat(b.width),
            parseFloat(b.height),
            parseFloat(b.rotation),
            now,
            b.id,
          ]
        );
      }

      await conn.commit();
    } catch (txErr) {
      await conn.rollback();
      throw txErr;
    } finally {
      conn.release();
    }

    for (const b of booths) {
      const updated = await queryOne('SELECT * FROM booths WHERE id = ?', [b.id]);
      if (updated) {
        notifyBoothUpdate(updated);
      }
    }

    return NextResponse.json({
      success: true,
      message: 'Layout successfully saved',
      updatedCount: booths.length,
    });
  } catch (error: any) {
    console.error('Save layout error:', error);
    return NextResponse.json(
      { error: 'Failed to save layout adjustments' },
      { status: 500 }
    );
  }
}
