import { NextResponse } from 'next/server';
import { query, queryOne, execute } from '@/lib/db';
import { verifyAuth } from '@/lib/auth';
import { broadcastToWatchers } from '@/lib/telegram-bot';

function parseTimes(raw: any): string[] {
  let arr: string[] = [];
  if (Array.isArray(raw)) {
    arr = raw.map((t) => String(t).trim());
  } else if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) arr = parsed.map((t) => String(t).trim());
    } catch {
      arr = raw.split(',').map((t) => t.trim());
    }
  }
  const valid = arr.filter((t) => /^([01]\d|2[0-3]):[0-5]\d$/.test(t));
  return Array.from(new Set(valid)).sort();
}

function escapeHtml(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export async function GET(req: Request) {
  try {
    const auth = verifyAuth(req);
    if (!auth || auth.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Admin privileges required' }, { status: 403 });
    }

    const rows = await query('SELECT * FROM telegram_timer_configs');
    const formatted = (rows || []).map((r: any) => ({
      id: r.id,
      enabled: Boolean(r.enabled),
      onlyEventDays: Boolean(r.onlyEventDays),
      messageText: r.messageText || '',
      times: parseTimes(r.timesJson),
      lastSentKey: r.lastSentKey || null,
      updatedAt: r.updatedAt,
    }));

    return NextResponse.json({ timers: formatted });
  } catch (error: any) {
    console.error('Get telegram timers error:', error);
    return NextResponse.json({ error: 'Gagal memuat konfigurasi timer bot' }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  try {
    const auth = verifyAuth(req);
    if (!auth || auth.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Admin privileges required' }, { status: 403 });
    }

    const body = await req.json();
    const { id, enabled, onlyEventDays, messageText, times } = body;

    if (!id || !['kebersihan', 'omset'].includes(id)) {
      return NextResponse.json({ error: 'ID timer tidak valid' }, { status: 400 });
    }

    const cleanTimes = parseTimes(times);
    const cleanText = String(messageText || '').trim();
    if (!cleanText) {
      return NextResponse.json({ error: 'Teks pesan pengingat wajib diisi' }, { status: 400 });
    }

    await execute(
      `INSERT INTO telegram_timer_configs (id, enabled, onlyEventDays, messageText, timesJson, lastSentKey, updatedAt)
       VALUES (?, ?, ?, ?, ?, NULL, ?)
       ON DUPLICATE KEY UPDATE
         enabled = VALUES(enabled),
         onlyEventDays = VALUES(onlyEventDays),
         messageText = VALUES(messageText),
         timesJson = VALUES(timesJson),
         updatedAt = VALUES(updatedAt)`,
      [
        id,
        enabled ? 1 : 0,
        onlyEventDays ? 1 : 0,
        cleanText,
        JSON.stringify(cleanTimes),
        new Date(),
      ]
    );

    const updated = await queryOne('SELECT * FROM telegram_timer_configs WHERE id = ?', [id]);
    return NextResponse.json({
      success: true,
      timer: {
        id: updated.id,
        enabled: Boolean(updated.enabled),
        onlyEventDays: Boolean(updated.onlyEventDays),
        messageText: updated.messageText,
        times: parseTimes(updated.timesJson),
        lastSentKey: updated.lastSentKey,
        updatedAt: updated.updatedAt,
      },
    });
  } catch (error: any) {
    console.error('Update telegram timer error:', error);
    return NextResponse.json({ error: 'Gagal menyimpan konfigurasi timer' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const auth = verifyAuth(req);
    if (!auth || auth.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Admin privileges required' }, { status: 403 });
    }

    const body = await req.json();
    const { id } = body;
    if (!id || !['kebersihan', 'omset'].includes(id)) {
      return NextResponse.json({ error: 'ID timer tidak valid' }, { status: 400 });
    }

    const cfg = await queryOne('SELECT * FROM telegram_timer_configs WHERE id = ?', [id]);
    if (!cfg || !cfg.messageText) {
      return NextResponse.json({ error: 'Konfigurasi timer tidak ditemukan' }, { status: 404 });
    }

    await broadcastToWatchers(escapeHtml(cfg.messageText));
    return NextResponse.json({
      success: true,
      message: `Tes pengingat ${id === 'kebersihan' ? 'Kebersihan' : 'Omset'} berhasil dikirim ke Bot Telegram!`,
    });
  } catch (error: any) {
    console.error('Test send telegram timer error:', error);
    return NextResponse.json({ error: 'Gagal mengirim tes pesan ke bot' }, { status: 500 });
  }
}
