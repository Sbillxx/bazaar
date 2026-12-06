import { NextResponse } from 'next/server';
import { queryOne, execute } from '@/lib/db';
import { verifyAuth } from '@/lib/auth';
import { notifyLayoutUpdated } from '@/lib/socket-server';
import path from 'path';
import fs from 'fs';

export async function POST(req: Request) {
  try {
    const auth = verifyAuth(req);
    if (!auth || auth.role !== 'ADMIN') {
      return NextResponse.json(
        { error: 'Admin privileges required' },
        { status: 403 }
      );
    }

    const formData = await req.formData();
    const file = formData.get('image') as File | null;

    if (!file) {
      return NextResponse.json(
        { error: 'No image file uploaded' },
        { status: 400 }
      );
    }

    const allowedExtensions = ['.jpg', '.jpeg', '.png', '.gif', '.webp', '.svg'];
    const originalExt = path.extname(file.name).toLowerCase();
    if (!allowedExtensions.includes(originalExt)) {
      return NextResponse.json(
        { error: 'Only standard image files are allowed!' },
        { status: 400 }
      );
    }

    const imgWidthRaw = formData.get('imgWidth');
    const imgHeightRaw = formData.get('imgHeight');
    const width = imgWidthRaw ? parseFloat(imgWidthRaw as string) : 1200;
    const height = imgHeightRaw ? parseFloat(imgHeightRaw as string) : 800;

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    let imageUrl = '';
    if (process.env.VERCEL === '1') {
      // Vercel serverless has read-only filesystem: store as base64 data URL in TiDB (LONGTEXT)
      const mimeMap: Record<string, string> = {
        '.jpg': 'image/jpeg',
        '.jpeg': 'image/jpeg',
        '.png': 'image/png',
        '.gif': 'image/gif',
        '.webp': 'image/webp',
        '.svg': 'image/svg+xml',
      };
      const mimeType = file.type || mimeMap[originalExt] || 'image/png';
      imageUrl = `data:${mimeType};base64,${buffer.toString('base64')}`;
    } else {
      const uploadDir = path.join(process.cwd(), 'uploads');
      if (!fs.existsSync(uploadDir)) {
        fs.mkdirSync(uploadDir, { recursive: true });
      }
      const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
      const filename = `blueprint-${uniqueSuffix}${originalExt}`;
      const filePath = path.join(uploadDir, filename);
      await fs.promises.writeFile(filePath, buffer);
      imageUrl = `/uploads/${filename}`;
    }
    const now = new Date();

    await execute(
      `INSERT INTO event_layouts (id, imageUrl, imgWidth, imgHeight, updatedAt)
       VALUES ('default', ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         imageUrl = VALUES(imageUrl),
         imgWidth = VALUES(imgWidth),
         imgHeight = VALUES(imgHeight),
         updatedAt = VALUES(updatedAt)`,
      [imageUrl, width, height, now]
    );

    const layout = await queryOne("SELECT * FROM event_layouts WHERE id = 'default'");
    notifyLayoutUpdated(layout);

    return NextResponse.json(layout);
  } catch (error: any) {
    console.error('Upload blueprint image error:', error);
    return NextResponse.json(
      { error: 'Failed to upload background blueprint' },
      { status: 500 }
    );
  }
}
