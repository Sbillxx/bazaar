import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { queryOne, execute } from '@/lib/db';
import { verifyAuth } from '@/lib/auth';
import { notifyTelegramStandNameChange } from '@/lib/telegram-bot';
import { notifyWhatsappStandNameChange } from '@/lib/whatsapp-bot';

export async function PUT(req: Request) {
  try {
    const auth = verifyAuth(req);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const { username, name, standName, phone, origin, avatarUrl, newPassword, currentPassword } = body;

    const user = await queryOne('SELECT * FROM users WHERE id = ?', [auth.id]);
    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    const now = new Date();
    let nextUsername = user.username;
    if (username !== undefined) {
      const cleanedUsername = String(username).trim().toLowerCase();
      if (!cleanedUsername || cleanedUsername.length < 3) {
        return NextResponse.json(
          { error: 'Username minimal 3 karakter' },
          { status: 400 }
        );
      }
      if (cleanedUsername !== user.username) {
        const conflict = await queryOne(
          'SELECT id FROM users WHERE username = ? AND id != ?',
          [cleanedUsername, auth.id]
        );
        if (conflict) {
          return NextResponse.json(
            { error: 'Username sudah dipakai akun lain' },
            { status: 400 }
          );
        }
        nextUsername = cleanedUsername;
      }
    }

    let hashedPassword = user.password;
    let isTempPassword = user.isTempPassword;

    if (newPassword && newPassword.trim().length > 0) {
      if (newPassword.trim().length < 4) {
        return NextResponse.json(
          { error: 'Password baru minimal 4 karakter' },
          { status: 400 }
        );
      }
      if (!user.isTempPassword && currentPassword) {
        const valid = await bcrypt.compare(currentPassword, user.password);
        if (!valid) {
          return NextResponse.json(
            { error: 'Password lama tidak sesuai' },
            { status: 400 }
          );
        }
      }
      hashedPassword = await bcrypt.hash(newPassword.trim(), 10);
      isTempPassword = 0;
    }

    await execute(
      `UPDATE users
       SET username = ?, name = ?, standName = ?, phone = ?, origin = ?, avatarUrl = ?, password = ?, isTempPassword = ?, updatedAt = ?
       WHERE id = ?`,
      [
        nextUsername,
        name !== undefined ? name : user.name,
        standName !== undefined ? standName : user.standName,
        phone !== undefined ? phone : user.phone,
        origin !== undefined ? origin : user.origin,
        avatarUrl !== undefined ? avatarUrl : user.avatarUrl,
        hashedPassword,
        isTempPassword,
        now,
        auth.id,
      ]
    );

    const updated = await queryOne(
      'SELECT id, username, email, name, standName, phone, origin, avatarUrl, role, isTempPassword FROM users WHERE id = ?',
      [auth.id]
    );

    if (standName !== undefined && standName !== user.standName) {
      const nextDisplay = (standName || updated.name || '').trim();
      await execute('UPDATE booths SET ownerName = ? WHERE ownerId = ?', [nextDisplay, auth.id]);
      notifyTelegramStandNameChange({
        userId: auth.id,
        oldStandName: user.standName || user.name,
        newStandName: nextDisplay,
        ownerName: updated.name,
      }).catch(console.error);
      notifyWhatsappStandNameChange({
        userId: auth.id,
        oldStandName: user.standName || user.name,
        newStandName: nextDisplay,
        ownerName: updated.name,
      }).catch(console.error);
    }

    return NextResponse.json({
      success: true,
      user: {
        ...updated,
        isTempPassword: Boolean(updated.isTempPassword),
      },
    });
  } catch (error: any) {
    console.error('Update profile error:', error);
    return NextResponse.json(
      { error: 'Gagal memperbarui profil akun' },
      { status: 500 }
    );
  }
}
