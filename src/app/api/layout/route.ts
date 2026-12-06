import { NextResponse } from 'next/server';
import { queryOne, execute } from '@/lib/db';
import { verifyAuth } from '@/lib/auth';
import { notifyLayoutUpdated } from '@/lib/socket-server';

const getOrCreateDefaultLayout = async () => {
  let layout = await queryOne("SELECT * FROM event_layouts WHERE id = 'default'");
  if (!layout) {
    const now = new Date();
    await execute(
      `INSERT INTO event_layouts (id, imageUrl, imgWidth, imgHeight, updatedAt)
       VALUES (?, ?, ?, ?, ?)`,
      ['default', '/uploads/default-blueprint.png', 1200, 800, now]
    );
    layout = await queryOne("SELECT * FROM event_layouts WHERE id = 'default'");
  }
  return layout;
};

export async function GET() {
  try {
    const layout = await getOrCreateDefaultLayout();
    return NextResponse.json(layout, {
      headers: {
        'Cache-Control': 'no-store, no-cache, must-revalidate',
      },
    });
  } catch (error: any) {
    console.error('Get layout error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch event layout' },
      { status: 500 }
    );
  }
}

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
    const { imgWidth, imgHeight } = body;

    if (!imgWidth || !imgHeight) {
      return NextResponse.json(
        { error: 'imgWidth and imgHeight are required' },
        { status: 400 }
      );
    }

    const now = new Date();
    const parsedWidth = parseFloat(imgWidth);
    const parsedHeight = parseFloat(imgHeight);

    await execute(
      `INSERT INTO event_layouts (id, imageUrl, imgWidth, imgHeight, updatedAt)
       VALUES ('default', '/uploads/default-blueprint.png', ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         imgWidth = VALUES(imgWidth),
         imgHeight = VALUES(imgHeight),
         updatedAt = VALUES(updatedAt)`,
      [parsedWidth, parsedHeight, now]
    );

    const layout = await queryOne("SELECT * FROM event_layouts WHERE id = 'default'");
    notifyLayoutUpdated(layout);

    return NextResponse.json(layout);
  } catch (error: any) {
    console.error('Update layout error:', error);
    return NextResponse.json(
      { error: 'Failed to update layout configurations' },
      { status: 500 }
    );
  }
}
