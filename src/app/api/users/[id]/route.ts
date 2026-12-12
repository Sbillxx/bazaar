import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { getDb, queryOne, execute } from '@/lib/db';
import { verifyAuth } from '@/lib/auth';

function generateTempPassword(): string {
  const chars = 'abcdefghjkmnpqrstuvwxyz23456789';
  let res = '';
  for (let i = 0; i < 6; i++) {
    res += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return res;
}

export async function PUT(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = verifyAuth(req);
    if (!auth || auth.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Admin privileges required' }, { status: 403 });
    }

    const { id } = await params;
    const user = await queryOne('SELECT id, username, name FROM users WHERE id = ?', [id]);
    if (!user) {
      return NextResponse.json({ error: 'User tidak ditemukan' }, { status: 404 });
    }

    const tempPass = generateTempPassword();
    const hashed = await bcrypt.hash(tempPass, 10);

    await execute(
      'UPDATE users SET password = ?, isTempPassword = 1, updatedAt = ? WHERE id = ?',
      [hashed, new Date(), id]
    );

    return NextResponse.json({
      success: true,
      username: user.username,
      temporaryPassword: tempPass,
    });
  } catch (error: any) {
    console.error('Reset password error:', error);
    return NextResponse.json({ error: 'Gagal mereset password' }, { status: 500 });
  }
}

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = verifyAuth(req);
    if (!auth || auth.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Admin privileges required' }, { status: 403 });
    }

    const { id } = await params;
    if (id === auth.id) {
      return NextResponse.json({ error: 'Tidak dapat menghapus akun sendiri' }, { status: 400 });
    }

    const pool = await getDb();
    const conn = await pool.getConnection();
    const now = new Date();

    try {
      await conn.beginTransaction();

      // Collect all booths linked to this user via bookings or ownerId
      const [linkedRows]: any = await conn.execute(
        `SELECT id FROM booths WHERE ownerId = ?
         UNION
         SELECT DISTINCT boothId AS id FROM bookings WHERE userId = ?`,
        [id, id]
      );
      const boothIds = (linkedRows || []).map((r: any) => r.id).filter(Boolean);

      // Delete user's bookings first so booths have no dangling active bookings
      await conn.execute('DELETE FROM bookings WHERE userId = ?', [id]);
      await conn.execute('DELETE FROM users WHERE id = ?', [id]);

      // Reset all booths that belonged to this user back to available
      for (const boothId of boothIds) {
        await conn.execute(
          `UPDATE booths
           SET status = 'available', ownerId = NULL, ownerName = NULL, updatedAt = ?
           WHERE id = ? AND status != 'disabled'`,
          [now, boothId]
        );
      }

      // Safety net: if no non-admin users remain, reset any leftover occupied booths
      const [remainingUsers]: any = await conn.execute(
        "SELECT COUNT(*) AS cnt FROM users WHERE role != 'ADMIN'"
      );
      if (Number(remainingUsers?.[0]?.cnt || 0) === 0) {
        await conn.execute(
          `UPDATE booths
           SET status = 'available', ownerId = NULL, ownerName = NULL, updatedAt = ?
           WHERE status IN ('pending', 'dp', 'lunas', 'booked', 'sold')`,
          [now]
        );
      }

      await conn.commit();
    } catch (txErr) {
      await conn.rollback();
      throw txErr;
    } finally {
      conn.release();
    }

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('Delete user error:', error);
    return NextResponse.json({ error: 'Gagal menghapus user' }, { status: 500 });
  }
}
