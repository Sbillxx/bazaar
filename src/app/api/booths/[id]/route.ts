import { NextResponse } from 'next/server';
import { queryOne, execute } from '@/lib/db';
import { verifyAuth } from '@/lib/auth';
import { notifyBoothUpdate, notifyBoothDeleted } from '@/lib/socket-server';

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const booth = await queryOne('SELECT * FROM booths WHERE id = ?', [id]);

    if (!booth) {
      return NextResponse.json({ error: 'Booth not found' }, { status: 404 });
    }

    return NextResponse.json(booth);
  } catch (error: any) {
    console.error('Get booth error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch booth details' },
      { status: 500 }
    );
  }
}

export async function PUT(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = verifyAuth(req);
    if (!auth || auth.role !== 'ADMIN') {
      return NextResponse.json(
        { error: 'Admin privileges required' },
        { status: 403 }
      );
    }

    const { id } = await params;
    const updateData = await req.json();

    const existingBooth = await queryOne('SELECT * FROM booths WHERE id = ?', [id]);
    if (!existingBooth) {
      return NextResponse.json({ error: 'Booth not found' }, { status: 404 });
    }

    const allowedFields = [
      'name',
      'x',
      'y',
      'width',
      'height',
      'rotation',
      'price',
      'status',
      'category',
      'color',
      'assetType',
      'ownerId',
      'ownerName',
    ];

    const setClauses: string[] = [];
    const values: any[] = [];

    allowedFields.forEach((field) => {
      if (updateData[field] !== undefined) {
        setClauses.push(`${field} = ?`);
        if (['x', 'y', 'width', 'height', 'rotation', 'price'].includes(field)) {
          values.push(parseFloat(updateData[field]));
        } else {
          values.push(updateData[field]);
        }
      }
    });

    if (setClauses.length > 0) {
      setClauses.push('updatedAt = ?');
      values.push(new Date());

      values.push(id);
      await execute(
        `UPDATE booths SET ${setClauses.join(', ')} WHERE id = ?`,
        values
      );
    }

    const updatedBooth = await queryOne('SELECT * FROM booths WHERE id = ?', [id]);
    notifyBoothUpdate(updatedBooth);

    return NextResponse.json(updatedBooth);
  } catch (error: any) {
    console.error('Update booth error:', error);
    return NextResponse.json(
      { error: 'Failed to update booth' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = verifyAuth(req);
    if (!auth || auth.role !== 'ADMIN') {
      return NextResponse.json(
        { error: 'Admin privileges required' },
        { status: 403 }
      );
    }

    const { id } = await params;
    const existingBooth = await queryOne('SELECT id FROM booths WHERE id = ?', [id]);
    if (!existingBooth) {
      return NextResponse.json({ error: 'Booth not found' }, { status: 404 });
    }

    await execute('DELETE FROM booths WHERE id = ?', [id]);

    notifyBoothDeleted(id);

    return NextResponse.json({
      success: true,
      message: 'Booth successfully deleted',
    });
  } catch (error: any) {
    console.error('Delete booth error:', error);
    return NextResponse.json(
      { error: 'Failed to delete booth' },
      { status: 500 }
    );
  }
}
