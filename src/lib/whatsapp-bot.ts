import { execute, query, queryOne } from '@/lib/db';
import {
  EVENT_DAYS,
  formatDateIndo,
  getCurrentEventDayIndex,
  getEventDayDateStr,
  getTodayWibDateStr,
} from '@/lib/event-days';

function getTodayWibHhMm(): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Jakarta',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date());
}

const getBridgeUrl = () => (process.env.WA_BRIDGE_URL || '').replace(/\/+$/, '');
const getBridgeSecret = () => process.env.WA_BRIDGE_SECRET || 'bazaar-wa-local-secret';
export const isWaBotEnabled = () =>
  process.env.ENABLE_WA_BOT === 'true' && Boolean(getBridgeUrl());

function normalizeTimerKey(raw?: string): string {
  const k = String(raw || '').trim().toLowerCase();
  return k === 'omzet' ? 'omset' : k;
}

async function ensureWhatsappTimerColumn() {
  try {
    const cols: any = await query('SHOW COLUMNS FROM telegram_timer_configs');
    const colSet = new Set((cols || []).map((c: any) => c.Field));
    if (!colSet.has('lastSentWaKey')) {
      await execute(
        `ALTER TABLE telegram_timer_configs ADD COLUMN lastSentWaKey VARCHAR(30) NULL AFTER lastSentKey`
      );
    }
  } catch {
    // ignore
  }
}

async function ensureWhatsappWatchersTable() {
  await execute(`
    CREATE TABLE IF NOT EXISTS whatsapp_watchers (
      jid VARCHAR(191) NOT NULL PRIMARY KEY,
      title VARCHAR(191) NULL,
      watcherType VARCHAR(32) NOT NULL DEFAULT 'group',
      createdAt DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
    )
  `);
  try {
    const cols: any = await query('SHOW COLUMNS FROM whatsapp_watchers');
    const colSet = new Set((cols || []).map((c: any) => c.Field));
    if (!colSet.has('watcherType')) {
      await execute(
        `ALTER TABLE whatsapp_watchers ADD COLUMN watcherType VARCHAR(32) NOT NULL DEFAULT 'group' AFTER title`
      );
    }
  } catch {
    // ignore
  }
}

export async function sendWhatsappMessage(jid: string, text: string): Promise<boolean> {
  if (!isWaBotEnabled() || !jid) return false;
  const bridgeUrl = getBridgeUrl();

  try {
    const res = await fetch(`${bridgeUrl}/send`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-wa-secret': getBridgeSecret(),
      },
      body: JSON.stringify({ jid, text }),
    });
    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      console.error('[WhatsAppBot] send error:', res.status, errText);
      return false;
    }
    return true;
  } catch (err) {
    console.error('[WhatsAppBot] Fetch bridge failed:', err);
    return false;
  }
}

export async function broadcastWhatsappToWatchers(
  text: string,
  targetType: 'all' | 'group' | 'banner' = 'all'
) {
  if (!isWaBotEnabled()) return;
  try {
    await ensureWhatsappWatchersTable();
    let sql = 'SELECT jid FROM whatsapp_watchers';
    if (targetType === 'group') {
      sql = "SELECT jid FROM whatsapp_watchers WHERE watcherType = 'group' OR watcherType IS NULL";
    } else if (targetType === 'banner') {
      sql = "SELECT jid FROM whatsapp_watchers WHERE watcherType = 'banner'";
    }
    const watchers = await query(sql);
    for (const w of watchers || []) {
      await sendWhatsappMessage(w.jid, text);
    }
  } catch (err) {
    console.error('[WhatsAppBot] Broadcast error:', err);
  }
}

export async function buildWhatsappCatalogMessage(
  includePendingOnly = false,
  forAnnouncement = false,
  mode: 'group' | 'banner' = 'group'
): Promise<string> {
  const activeEvent = await queryOne('SELECT id, name FROM events WHERE isActive = 1 LIMIT 1');
  const eventName = activeEvent?.name || 'Qini Nasional ke-164';
  const eventId = activeEvent?.id || 'qini-164';

  const statusFilter = includePendingOnly
    ? `b.status = 'pending'`
    : `b.status IN ('dp', 'lunas', 'confirmed')`;

  const rows = await query(
    `
    SELECT
      bt.name as standCode,
      bt.category,
      b.status,
      u.name as ownerName,
      u.standName,
      u.username
    FROM bookings b
    JOIN booths bt ON b.boothId = bt.id
    JOIN users u ON b.userId = u.id
    WHERE b.eventId = ? AND ${statusFilter} AND u.role != 'ADMIN'
    ORDER BY b.updatedAt ASC, b.createdAt ASC
    `,
    [eventId]
  );

  if (includePendingOnly) {
    if (!rows || rows.length === 0) {
      return `📋 *DAFTAR KOMITMEN (BELUM DP)*\nEvent: *${eventName}*\n\nTidak ada stand yang berstatus Pending saat ini.`;
    }
    const lines = rows.map((r: any, idx: number) => {
      const displayStand = r.standName || r.ownerName;
      return `${idx + 1}. *[${r.standCode}]* ${displayStand} — _${r.ownerName}_`;
    });
    return (
      `⏳ *DAFTAR KOMITMEN (BELUM DP)*\n` +
      `Event: *${eventName}*\n` +
      `Total: *${rows.length} Stand*\n\n` +
      lines.join('\n')
    );
  }

  const countLabel = mode === 'banner' ? 'Total Siap Cetak' : 'Total Terisi';
  const headerTitle =
    mode === 'banner' ? '✅ *STAND SIAP CETAK BANNER*' : '🎪 *DAFTAR STAND BAZAR*';

  if (!rows || rows.length === 0) {
    if (forAnnouncement) {
      return (
        `Event: *${eventName}*\n` +
        `${countLabel}: *0 Stand*\n\n` +
        `*UPDATE STAND :*\n` +
        `Belum ada stand yang berstatus DP atau Lunas.`
      );
    }
    return (
      `${headerTitle}\n` +
      `Event: *${eventName}*\n\n` +
      `Belum ada stand yang berstatus DP atau Lunas.`
    );
  }

  const lines = rows.map((r: any, idx: number) => {
    const displayStand = r.standName || r.ownerName;
    return `${idx + 1}. ✅ *[${r.standCode}]* ${displayStand} (${r.ownerName})`;
  });

  if (forAnnouncement) {
    return (
      `Event: *${eventName}*\n` +
      `${countLabel}: *${rows.length} Stand*\n\n` +
      `*UPDATE STAND :*\n` +
      lines.join('\n')
    );
  }

  return (
    `${headerTitle}\n` +
    `Event: *${eventName}*\n` +
    `${countLabel}: *${rows.length} Stand*\n\n` +
    lines.join('\n')
  );
}

export async function notifyWhatsappBookingChange(params: {
  standCode: string;
  standName: string;
  ownerName: string;
  action: 'dp' | 'lunas' | 'cancelled';
}) {
  if (!isWaBotEnabled()) return;
  const code = params.standCode;
  const name = params.standName || params.ownerName;

  const [groupCatalog, bannerCatalog] = await Promise.all([
    buildWhatsappCatalogMessage(false, true, 'group'),
    buildWhatsappCatalogMessage(false, true, 'banner'),
  ]);

  if (params.action === 'cancelled') {
    await Promise.all([
      broadcastWhatsappToWatchers(
        `❌ *DIBATALKAN / TIDAK JADI:* [${code}] ${name}\n\n` + groupCatalog,
        'group'
      ),
      broadcastWhatsappToWatchers(
        `❌ *DIBATALKAN / TIDAK JADI (BANNER):* [${code}] ${name}\n\n` + bannerCatalog,
        'banner'
      ),
    ]);
    return;
  }

  await Promise.all([
    broadcastWhatsappToWatchers(
      `🔔 *Stand Baru Masuk:* [${code}] ${name}\n\n` + groupCatalog,
      'group'
    ),
    broadcastWhatsappToWatchers(
      `🔔 *Stand Baru Masuk (Siap Cetak Banner):* [${code}] ${name}\n\n` + bannerCatalog,
      'banner'
    ),
  ]);
}

export async function notifyWhatsappStandNameChange(params: {
  userId: string;
  oldStandName: string;
  newStandName: string;
  ownerName: string;
}) {
  if (!isWaBotEnabled()) return;
  const activeEvent = await queryOne('SELECT id FROM events WHERE isActive = 1 LIMIT 1');
  const eventId = activeEvent?.id || 'qini-164';

  const activeBookings = await query(
    `
    SELECT bt.name as standCode, b.status
    FROM bookings b
    JOIN booths bt ON b.boothId = bt.id
    WHERE b.userId = ? AND b.eventId = ? AND b.status IN ('dp', 'lunas', 'confirmed')
    ORDER BY bt.name ASC
    `,
    [params.userId, eventId]
  );

  if (!activeBookings || activeBookings.length === 0) return;

  const codes = activeBookings.map((b: any) => `[${b.standCode}]`).join(', ');
  const [groupCatalog, bannerCatalog] = await Promise.all([
    buildWhatsappCatalogMessage(false, true, 'group'),
    buildWhatsappCatalogMessage(false, true, 'banner'),
  ]);

  await Promise.all([
    broadcastWhatsappToWatchers(
      `⚠️ *UPDATE NAMA USAHA (${codes}):* _${params.oldStandName || '-'}_ → *${params.newStandName}*\n\n` +
        groupCatalog,
      'group'
    ),
    broadcastWhatsappToWatchers(
      `⚠️ *UPDATE NAMA BANNER (${codes}):* _${params.oldStandName || '-'}_ → *${params.newStandName}*\n\n` +
        bannerCatalog,
      'banner'
    ),
  ]);
}

export async function buildWhatsappOmsetReminderMessage(dayIndexOverride?: number): Promise<string> {
  const activeEvent = await queryOne('SELECT * FROM events WHERE isActive = 1 LIMIT 1');
  const eventId = activeEvent?.id || 'qini-164';
  const eventName = activeEvent?.name || 'Qini Nasional ke-164';
  const daysCount = Number(activeEvent?.daysCount || 4);

  const detectedDay = getCurrentEventDayIndex(activeEvent?.startDate, daysCount);
  const targetDay = dayIndexOverride || detectedDay || 1;
  const dayInfo = EVENT_DAYS.find((d) => d.dayIndex === targetDay) || {
    dayIndex: targetDay,
    dayLabel: `Hari ${targetDay}`,
  };
  const dateStr = getEventDayDateStr(activeEvent?.startDate, targetDay);
  const dateLabel = dateStr ? ` (${formatDateIndo(dateStr)})` : '';

  const activeTenants = await query(
    `
    SELECT DISTINCT u.id, u.name, u.standName, u.username
    FROM bookings b
    JOIN users u ON b.userId = u.id
    WHERE b.eventId = ? AND b.status IN ('dp', 'lunas', 'confirmed')
    ORDER BY COALESCE(NULLIF(u.standName, ''), u.name) ASC
    `,
    [eventId]
  );

  if (!activeTenants || activeTenants.length === 0) {
    return (
      `📊 *REMINDER OMSET HARIAN*\n` +
      `Event: *${eventName}*\n` +
      `Jadwal: *${dayInfo.dayLabel}${dateLabel}*\n\n` +
      `Belum ada tenant aktif (DP/Lunas) pada event ini.`
    );
  }

  const submittedRows = await query(
    `SELECT userId, amount FROM daily_omsets WHERE eventId = ? AND dayIndex = ?`,
    [eventId, targetDay]
  );
  const submittedMap = new Map<string, number>();
  for (const r of submittedRows || []) {
    submittedMap.set(r.userId, Number(r.amount || 0));
  }

  const missing: string[] = [];
  const done: string[] = [];
  for (const t of activeTenants) {
    const label = t.standName || t.name || t.username;
    if (submittedMap.has(t.id)) {
      const amt = submittedMap.get(t.id) || 0;
      done.push(`✅ ${label} (Rp ${amt.toLocaleString('id-ID')})`);
    } else {
      missing.push(`❗ ${label}`);
    }
  }

  return (
    `📊 *PENGINGAT INPUT OMSET HARIAN*\n` +
    `Event: *${eventName}*\n` +
    `Hari: *${dayInfo.dayLabel}${dateLabel}*\n\n` +
    `⏳ *Belum Input (${missing.length}):*\n` +
    (missing.length > 0 ? missing.join('\n') : '_Semua tenant sudah input!_ 🎉') +
    `\n\n✅ *Sudah Input (${done.length}):*\n` +
    (done.length > 0 ? done.join('\n') : '_Belum ada yang input._') +
    `\n\nMohon tenant yang belum menginput agar segera mengisi omset harian lewat Dashboard Tenant.`
  );
}

function buildTimerStatusText(timers: any[]): string {
  if (!timers || timers.length === 0) {
    return '⏱️ Belum ada konfigurasi timer di database.';
  }
  const sections = timers.map((t: any) => {
    const statusBadge = t.enabled ? '🟢 AKTIF' : '🔴 NONAKTIF';
    const modeLabel = t.onlyEventDays ? 'Khusus Tanggal Event' : 'Harian (Setiap Hari)';
    let timesStr = '-';
    try {
      const arr = JSON.parse(t.timesJson || '[]');
      if (Array.isArray(arr) && arr.length > 0) timesStr = arr.join(', ');
    } catch {
      timesStr = '-';
    }
    return (
      `📌 *${String(t.id || '').toUpperCase()}*\n` +
      `• Status: *${statusBadge}*\n` +
      `• Jam Kirim: *${timesStr} WIB*\n` +
      `• Mode Jadwal: *${modeLabel}*\n` +
      `• Pesan:\n_${t.messageText}_`
    );
  });

  return (
    `⏱️ *PENGATURAN TIMER BOT WHATSAPP*\n\n` +
    sections.join('\n\n────────────────\n\n') +
    `\n\n*Perintah Cepat:*\n` +
    `• \`/settimer kebersihan 16:30\`\n` +
    `• \`/settimer omset 21:00\`\n` +
    `• \`/setteks kebersihan Isi pesan baru...\`\n` +
    `• \`/setteks omset Isi pesan baru...\`\n` +
    `• \`/timer_on kebersihan\` | \`/timer_off kebersihan\`\n` +
    `• \`/timer_mode omset event\` | \`harian\`\n` +
    `• \`/testtimer kebersihan\` | \`omset\``
  );
}

const HELP_MENU_TEXT =
  `*Daftar Perintah Bot WA Bazar Qini:*\n` +
  `• \`/start\` — Aktifkan notif & lihat stand siap cetak\n` +
  `• \`/list\` atau \`/banner\` — Stand siap cetak banner\n` +
  `• \`/pending\` — Daftar stand komitmen (belum DP)\n` +
  `• \`/omset\` — Cek tenant belum vs sudah input omset hari ini\n` +
  `• \`/timer\` — Cek jadwal & pengaturan timer\n` +
  `• \`/settimer kebersihan 16:30\` — Atur jam timer WIB\n` +
  `• \`/setteks kebersihan Pesan...\` — Ubah teks pengingat\n` +
  `• \`/timer_on\` / \`/timer_off\` — Nyalakan/matikan timer\n` +
  `• \`/testtimer kebersihan\` / \`omset\` — Tes kirim timer\n` +
  `• \`/stop\` — Hentikan notif otomatis di chat/grup ini`;

export async function handleIncomingWhatsappMessage(params: {
  jid: string;
  text: string;
  title?: string;
}): Promise<string | null> {
  if (!isWaBotEnabled()) return null;
  const jid = String(params.jid || '').trim();
  const text = String(params.text || '').trim();
  if (!jid || !text || !text.startsWith('/')) return null;

  await ensureWhatsappWatchersTable();

  const cmd = text.split(/\s+/)[0].toLowerCase();
  const chatTitle = params.title || jid;

  if (cmd === '/start' || cmd === '/menu' || cmd === '/help') {
    await execute(
      `INSERT INTO whatsapp_watchers (jid, title, watcherType, createdAt)
       VALUES (?, ?, 'group', ?)
       ON DUPLICATE KEY UPDATE title = VALUES(title), watcherType = 'group'`,
      [jid, chatTitle, new Date()]
    );

    const catalog = await buildWhatsappCatalogMessage(false, false, 'group');
    return (
      `🤖 *Watcher Grup Bazar Qini Nasional (WA) Aktif!*\n\n` +
      `Chat/Grup ini terdaftar untuk menerima update *Daftar Stand Bazar* serta *Timer Kebersihan & Pengingat Omset*.\n` +
      `_(Untuk vendor cetak banner, gunakan command \`/banner\` lewat japri)._\n\n` +
      catalog +
      `\n\n` +
      HELP_MENU_TEXT
    );
  }

  if (cmd === '/list') {
    await execute(
      `INSERT INTO whatsapp_watchers (jid, title, watcherType, createdAt)
       VALUES (?, ?, 'group', ?)
       ON DUPLICATE KEY UPDATE title = VALUES(title), watcherType = 'group'`,
      [jid, chatTitle, new Date()]
    );
    return await buildWhatsappCatalogMessage(false, false, 'group');
  }

  if (cmd === '/banner') {
    await execute(
      `INSERT INTO whatsapp_watchers (jid, title, watcherType, createdAt)
       VALUES (?, ?, 'banner', ?)
       ON DUPLICATE KEY UPDATE title = VALUES(title), watcherType = 'banner'`,
      [jid, chatTitle, new Date()]
    );
    const catalog = await buildWhatsappCatalogMessage(false, false, 'banner');
    return (
      `🖨️ *Mode Vendor Cetak Banner Aktif!*\n` +
      `Chat ini otomatis akan menerima notif setiap ada stand siap cetak (*DP/Lunas*) atau perubahan nama banner (tanpa spam timer kebersihan/omset).\n\n` +
      catalog
    );
  }

  if (cmd === '/pending') {
    return await buildWhatsappCatalogMessage(true);
  }

  if (cmd === '/omset') {
    return await buildWhatsappOmsetReminderMessage();
  }

  if (cmd === '/timer' || cmd === '/timers') {
    const timers = await query('SELECT * FROM telegram_timer_configs ORDER BY id ASC');
    return buildTimerStatusText(timers);
  }

  if (cmd === '/settimer') {
    const parts = text.split(/\s+/);
    const key = normalizeTimerKey(parts[1]);
    const rawTimes = parts.slice(2).join(',');

    if (!['kebersihan', 'omset'].includes(key) || !rawTimes) {
      return `⚠️ Format salah.\nGunakan: \`/settimer kebersihan 16:30\` atau \`/settimer omset 21:00\``;
    }

    const validTimes = Array.from(
      new Set(
        rawTimes
          .split(/[\s,]+/)
          .map((rt) => {
            const m = rt.trim().replace('.', ':').match(/^(\d{1,2}):(\d{2})$/);
            if (!m) return '';
            const hh = parseInt(m[1], 10);
            const mm = parseInt(m[2], 10);
            if (hh < 0 || hh > 23 || mm < 0 || mm > 59) return '';
            return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
          })
          .filter(Boolean)
      )
    ).sort();

    if (validTimes.length === 0) {
      return `⚠️ Jam tidak valid. Gunakan format 24 jam (00:00 - 23:59).`;
    }

    await execute(
      `UPDATE telegram_timer_configs SET timesJson = ?, enabled = 1, updatedAt = ? WHERE id = ?`,
      [JSON.stringify(validTimes), new Date(), key]
    );
    return `✅ Timer *${key.toUpperCase()}* aktif dengan jadwal WIB: *${validTimes.join(', ')}*`;
  }

  if (cmd === '/setteks') {
    const match = text.match(/^\/setteks\s+(kebersihan|omset|omzet)\s+([\s\S]+)$/i);
    if (!match) {
      return `⚠️ Format salah.\nGunakan: \`/setteks kebersihan Isi pesan baru...\` atau \`/setteks omset Isi pesan baru...\``;
    }
    const key = normalizeTimerKey(match[1]);
    const newMsg = match[2].trim();

    await execute(
      `UPDATE telegram_timer_configs SET messageText = ?, updatedAt = ? WHERE id = ?`,
      [newMsg, new Date(), key]
    );
    return `✅ Teks timer *${key.toUpperCase()}* diperbarui:\n\n_${newMsg}_`;
  }

  if (cmd === '/timer_on' || cmd === '/timer_off') {
    const parts = text.split(/\s+/);
    const key = normalizeTimerKey(parts[1]);
    if (!['kebersihan', 'omset'].includes(key)) {
      return `⚠️ Sebutkan nama timer.\nContoh: \`${cmd} kebersihan\` atau \`${cmd} omset\``;
    }
    const enable = cmd === '/timer_on' ? 1 : 0;
    await execute(
      `UPDATE telegram_timer_configs SET enabled = ?, updatedAt = ? WHERE id = ?`,
      [enable, new Date(), key]
    );
    return `${enable ? '🟢' : '🔴'} Timer *${key.toUpperCase()}* sekarang *${enable ? 'AKTIF' : 'NONAKTIF'}*.`;
  }

  if (cmd === '/timer_mode') {
    const parts = text.split(/\s+/);
    const key = normalizeTimerKey(parts[1]);
    const rawMode = (parts[2] || '').toLowerCase();
    if (!['kebersihan', 'omset'].includes(key) || !['event', 'harian', 'daily'].includes(rawMode)) {
      return `⚠️ Format salah.\nContoh: \`/timer_mode omset event\` (khusus hari H) atau \`/timer_mode omset harian\``;
    }
    const onlyEvent = rawMode === 'event' ? 1 : 0;
    await execute(
      `UPDATE telegram_timer_configs SET onlyEventDays = ?, updatedAt = ? WHERE id = ?`,
      [onlyEvent, new Date(), key]
    );
    return `✅ Mode timer *${key.toUpperCase()}* diubah ke: *${onlyEvent ? 'Khusus Tanggal Event' : 'Harian (Setiap Hari)'}*.`;
  }

  if (cmd === '/testtimer') {
    const parts = text.split(/\s+/);
    const key = normalizeTimerKey(parts[1] || 'kebersihan');
    if (!['kebersihan', 'omset'].includes(key)) {
      return `⚠️ Pilih \`/testtimer kebersihan\` atau \`/testtimer omset\`.`;
    }
    const cfg = await queryOne(`SELECT * FROM telegram_timer_configs WHERE id = ?`, [key]);
    if (!cfg) {
      return `Timer tidak ditemukan.`;
    }
    if (key === 'omset') {
      const rekap = await buildWhatsappOmsetReminderMessage();
      await broadcastWhatsappToWatchers(`${cfg.messageText}\n\n${rekap}`, 'group');
    } else {
      await broadcastWhatsappToWatchers(cfg.messageText, 'group');
    }
    return `✅ Pesan test timer *${key.toUpperCase()}* berhasil dikirim ke semua grup/chat watcher bazar!`;
  }

  if (cmd === '/stop') {
    await execute('DELETE FROM whatsapp_watchers WHERE jid = ?', [jid]);
    return `🛑 Notifikasi otomatis Bot WA dihentikan untuk chat/grup ini. Kirim \`/start\` kapan saja untuk mengaktifkan kembali.`;
  }

  return null;
}

export async function checkAndSendScheduledTimersWA() {
  if (!isWaBotEnabled()) return;

  try {
    await ensureWhatsappTimerColumn();
    const configs = await query('SELECT * FROM telegram_timer_configs WHERE enabled = 1');
    if (!configs || configs.length === 0) return;

    const todayWib = getTodayWibDateStr();
    const nowHhMm = getTodayWibHhMm();
    const currentKey = `${todayWib}_${nowHhMm}`;

    let activeEvent: any = null;

    for (const cfg of configs) {
      let times: string[] = [];
      try {
        const parsed = JSON.parse(cfg.timesJson || '[]');
        if (Array.isArray(parsed)) times = parsed.map((t: any) => String(t).trim());
      } catch {
        times = [];
      }

      if (!times.includes(nowHhMm)) continue;
      if (cfg.lastSentWaKey === currentKey) continue;

      let currentDay: number | null = null;
      if (cfg.onlyEventDays) {
        if (!activeEvent) {
          activeEvent = await queryOne('SELECT * FROM events WHERE isActive = 1 LIMIT 1');
        }
        currentDay = getCurrentEventDayIndex(
          activeEvent?.startDate,
          Number(activeEvent?.daysCount || 4)
        );
        if (!currentDay) continue;
      }

      const updateRes: any = await execute(
        `UPDATE telegram_timer_configs SET lastSentWaKey = ? WHERE id = ? AND (lastSentWaKey IS NULL OR lastSentWaKey != ?)`,
        [currentKey, cfg.id, currentKey]
      );
      if (updateRes?.affectedRows === 0) continue;

      if (cfg.id === 'omset') {
        const rekap = await buildWhatsappOmsetReminderMessage(currentDay || undefined);
        await broadcastWhatsappToWatchers(`${cfg.messageText}\n\n${rekap}`, 'group');
      } else {
        await broadcastWhatsappToWatchers(cfg.messageText, 'group');
      }
    }
  } catch (err) {
    console.error('[WhatsAppBot] Scheduled timers check failed:', err);
  }
}
