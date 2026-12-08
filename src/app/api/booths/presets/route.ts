import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { execute, query } from '@/lib/db';
import { verifyAuth } from '@/lib/auth';
import { QINI_PRESET_BOOTHS } from '@/lib/qini-preset';

async function ensurePresetsTable() {
  await execute(`
    CREATE TABLE IF NOT EXISTS layout_presets (
      id VARCHAR(191) NOT NULL PRIMARY KEY,
      name VARCHAR(191) NOT NULL,
      boothsJson LONGTEXT NOT NULL,
      createdAt DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
      updatedAt DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
    )
  `);
}

export async function GET() {
  try {
    await ensurePresetsTable();
    const rows = await query('SELECT id, name, boothsJson, createdAt, updatedAt FROM layout_presets ORDER BY updatedAt DESC');

    const customPresets = (rows || []).map((r: any) => {
      let parsed: any[] = [];
      try {
        parsed = JSON.parse(r.boothsJson || '[]');
      } catch {
        parsed = [];
      }
      return {
        id: r.id,
        name: r.name,
        isBuiltIn: false,
        boothCount: parsed.length,
        updatedAt: r.updatedAt,
      };
    });

    return NextResponse.json([
      {
        id: 'qini-default',
        name: 'Preset Qini Nasional (25 Standar + 8 Divisi)',
        isBuiltIn: true,
        boothCount: QINI_PRESET_BOOTHS.length,
        updatedAt: null,
      },
      ...customPresets,
    ]);
  } catch (error: any) {
    console.error('List layout presets error:', error);
    return NextResponse.json(
      { error: 'Gagal memuat daftar preset' },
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
    const name = String(body?.name || '').trim();
    if (!name) {
      return NextResponse.json(
        { error: 'Nama preset wajib diisi' },
        { status: 400 }
      );
    }

    await ensurePresetsTable();

    // Snapshot current booths from DB
    const currentBooths = await query(
      'SELECT name, x, y, width, height, rotation, price, category, color, assetType FROM booths ORDER BY name ASC'
    );

    if (!currentBooths || currentBooths.length === 0) {
      return NextResponse.json(
        { error: 'Belum ada tenda/booth di denah untuk disimpan sebagai preset' },
        { status: 400 }
      );
    }

    const snapshot = currentBooths.map((b: any) => ({
      name: b.name,
      x: Number(b.x),
      y: Number(b.y),
      width: Number(b.width),
      height: Number(b.height),
      rotation: Number(b.rotation),
      price: Number(b.price),
      category: b.category || 'Standar 2x2',
      color: b.color || '#84cc16',
      assetType: b.assetType === 'table' ? 'table' : 'tent',
    }));

    const id = crypto.randomUUID();
    const now = new Date();
    await execute(
      `INSERT INTO layout_presets (id, name, boothsJson, createdAt, updatedAt)
       VALUES (?, ?, ?, ?, ?)`,
      [id, name, JSON.stringify(snapshot), now, now]
    );

    return NextResponse.json({
      success: true,
      preset: {
        id,
        name,
        isBuiltIn: false,
        boothCount: snapshot.length,
        updatedAt: now,
      },
    }, { status: 201 });
  } catch (error: any) {
    console.error('Save layout preset error:', error);
    return NextResponse.json(
      { error: 'Gagal menyimpan preset denah' },
      { status: 500 }
    );
  }
}

export async function DELETE(req: Request) {
  try {
    const auth = verifyAuth(req);
    if (!auth || auth.role !== 'ADMIN') {
      return NextResponse.json(
        { error: 'Admin privileges required' },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');
    if (!id || id === 'qini-default') {
      return NextResponse.json(
        { error: 'Preset bawaan tidak bisa dihapus' },
        { status: 400 }
      );
    }

    await ensurePresetsTable();
    await execute('DELETE FROM layout_presets WHERE id = ?', [id]);

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('Delete layout preset error:', error);
    return NextResponse.json(
      { error: 'Gagal menghapus preset denah' },
      { status: 500 }
    );
  }
}
