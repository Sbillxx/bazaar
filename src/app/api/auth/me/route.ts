import { NextResponse } from 'next/server';
import { queryOne } from '@/lib/db';
import { verifyAuth } from '@/lib/auth';

export async function GET(req: Request) {
  try {
    const auth = verifyAuth(req);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const user = await queryOne(
      'SELECT id, username, email, name, standName, phone, origin, avatarUrl, role, isTempPassword, createdAt FROM users WHERE id = ?',
      [auth.id]
    );

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    return NextResponse.json({
      ...user,
      isTempPassword: Boolean(user.isTempPassword),
    });
  } catch (error: any) {
    console.error('Get me error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch user profile' },
      { status: 500 }
    );
  }
}
