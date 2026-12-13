import dns from 'dns';
import net from 'net';
import { query, queryOne, execute } from '@/lib/db';

dns.setDefaultResultOrder('ipv4first');
if (typeof net.setDefaultAutoSelectFamily === 'function') {
  net.setDefaultAutoSelectFamily(false);
}
import {
  EVENT_DAYS,
  formatDateIndo,
  getCurrentEventDayIndex,
  getEventDayDateStr,
  getTodayWibDateStr,
} from '@/lib/event-days';

import { checkAndSendScheduledTimersWA } from '@/lib/whatsapp-bot';

const globalForBot = globalThis as unknown as {
  telegramBotStarted?: boolean;
};

function getToken(): string | null {
  if (process.env.ENABLE_TELEGRAM_BOT === 'false') {
    return null;
  }
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  return token && token.length > 10 ? token : null;
}

async function callTelegram(method: string, body: Record<string, any>) {
  const token = getToken();
  if (!token) return null;

  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    return await res.json();
  } catch (err) {
    console.error(`[TelegramBot] Error calling ${method}:`, err);
    return null;
  }
}

export async function sendTelegramMessage(chatId: string, text: string) {
  return callTelegram('sendMessage', {
    chat_id: chatId,
    text,
    parse_mode: 'HTML',
    disable_web_page_preview: true,
  });
}

function escapeHtml(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export async function buildCatalogMessage(
  includePendingOnly = false,
  forAnnouncement = false
): Promise<string> {
  const activeEvent = await queryOne('SELECT id, name FROM events WHERE isActive = 1 LIMIT 1');
  const eventName = activeEvent?.name || 'Qini Nasional ke-164';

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
    WHERE ${statusFilter} AND u.role != 'ADMIN'
    ORDER BY b.updatedAt ASC, b.createdAt ASC
    `
  );

  if (includePendingOnly) {
    if (rows.length === 0) {
      return `📋 <b>DAFTAR KOMITMEN (BELUM DP)</b>\nEvent: <b>${escapeHtml(eventName)}</b>\n\nTidak ada stand yang berstatus Pending saat ini.`;
    }
    const lines = rows.map((r: any, idx: number) => {
      const displayStand = escapeHtml(r.standName || r.ownerName);
      return `${idx + 1}. <b>[${escapeHtml(r.standCode)}]</b> ${displayStand} — <i>${escapeHtml(r.ownerName)}</i>`;
    });
    return (
      `⏳ <b>DAFTAR KOMITMEN (BELUM DP)</b>\n` +
      `Event: <b>${escapeHtml(eventName)}</b>\n` +
      `Total: <b>${rows.length} Stand</b>\n\n` +
      lines.join('\n')
    );
  }

  if (rows.length === 0) {
    if (forAnnouncement) {
      return (
        `Event: <b>${escapeHtml(eventName)}</b>\n` +
        `Total Siap Cetak: <b>0 Stand</b>\n\n` +
        `<b>UPDATE STAND :</b>\n` +
        `Belum ada stand yang berstatus DP atau Lunas.`
      );
    }
    return (
      `✅ <b>STAND SIAP CETAK BANNER</b>\n` +
      `Event: <b>${escapeHtml(eventName)}</b>\n\n` +
      `Belum ada stand yang berstatus DP atau Lunas.`
    );
  }

  const lines = rows.map((r: any, idx: number) => {
    const displayStand = escapeHtml(r.standName || r.ownerName);
    return `${idx + 1}. ✅ <b>[${escapeHtml(r.standCode)}]</b> ${displayStand} (${escapeHtml(r.ownerName)})`;
  });

  if (forAnnouncement) {
    return (
      `Event: <b>${escapeHtml(eventName)}</b>\n` +
      `Total Siap Cetak: <b>${rows.length} Stand</b>\n\n` +
      `<b>UPDATE STAND :</b>\n` +
      lines.join('\n')
    );
  }

  return (
    `✅ <b>STAND SIAP CETAK BANNER</b>\n` +
    `Event: <b>${escapeHtml(eventName)}</b>\n` +
    `Total Siap Cetak: <b>${rows.length} Stand</b>\n\n` +
    lines.join('\n')
  );
}

export async function broadcastToWatchers(text: string) {
  const token = getToken();
  if (!token) return;

  try {
    const watchers = await query('SELECT chatId FROM telegram_watchers');
    for (const w of watchers) {
      await sendTelegramMessage(w.chatId, text);
    }
  } catch (err) {
    console.error('[TelegramBot] Broadcast error:', err);
  }
}

export async function notifyTelegramBookingChange(params: {
  standCode: string;
  standName: string;
  ownerName: string;
  action: 'dp' | 'lunas' | 'cancelled';
}) {
  const token = getToken();
  if (!token) return;

  const code = escapeHtml(params.standCode);
  const name = escapeHtml(params.standName || params.ownerName);
  const catalog = await buildCatalogMessage(false, true);

  if (params.action === 'cancelled') {
    await broadcastToWatchers(
      `❌ <b>DIBATALKAN / TIDAK JADI:</b> [${code}] ${name}\n\n` + catalog
    );
    return;
  }

  await broadcastToWatchers(
    `🔔 <b>Stand Baru Masuk:</b> [${code}] ${name}\n\n` + catalog
  );
}

export async function notifyTelegramStandNameChange(params: {
  userId: string;
  oldStandName: string;
  newStandName: string;
  ownerName: string;
}) {
  const token = getToken();
  if (!token) return;

  const activeBookings = await query(
    `
    SELECT bt.name as standCode, b.status
    FROM bookings b
    JOIN booths bt ON b.boothId = bt.id
    WHERE b.userId = ? AND b.status IN ('dp', 'lunas', 'confirmed')
    ORDER BY bt.name ASC
    `,
    [params.userId]
  );

  if (!activeBookings || activeBookings.length === 0) return;

  const codes = activeBookings.map((b: any) => `[${escapeHtml(b.standCode)}]`).join(', ');
  const catalog = await buildCatalogMessage(false, true);
  await broadcastToWatchers(
    `⚠️ <b>UPDATE NAMA USAHA (${codes}):</b> <i>${escapeHtml(params.oldStandName || '-')}</i> → <b>${escapeHtml(params.newStandName)}</b>\n\n` +
      catalog
  );
}

export async function buildOmsetReminderMessage(dayIndexOverride?: number): Promise<string> {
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
      `📊 <b>REMINDER OMSET HARIAN</b>\n` +
      `Event: <b>${escapeHtml(eventName)}</b>\n` +
      `Jadwal: <b>${escapeHtml(dayInfo.dayLabel)}${escapeHtml(dateLabel)}</b>\n\n` +
      `Belum ada tenant aktif (DP/Lunas) pada event ini.`
    );
  }

  const submittedRows = await query(
    `SELECT userId, amount FROM daily_omsets WHERE eventId = ? AND dayIndex = ?`,
    [eventId, targetDay]
  );
  const submittedMap = new Map<string, number>();
  for (const r of submittedRows) {
    submittedMap.set(r.userId, Number(r.amount || 0));
  }

  const pendingTenants = activeTenants.filter((t: any) => !submittedMap.has(t.id));
  const doneTenants = activeTenants.filter((t: any) => submittedMap.has(t.id));

  const lines: string[] = [];
  if (pendingTenants.length > 0) {
    lines.push(`⏳ <b>Belum Input (${pendingTenants.length}):</b>`);
    pendingTenants.forEach((t: any, idx: number) => {
      const stand = escapeHtml(t.standName || t.name);
      lines.push(`${idx + 1}. ${stand} (<i>${escapeHtml(t.name)}</i>)`);
    });
  } else {
    lines.push(`✅ <b>Semua tenant (${doneTenants.length}) sudah mengisi omset hari ini!</b>`);
  }

  if (doneTenants.length > 0 && pendingTenants.length > 0) {
    lines.push(`\n✅ <b>Sudah Input:</b> ${doneTenants.length} tenant`);
  }

  const headerNote =
    !detectedDay && !dayIndexOverride && activeEvent?.startDate
      ? `\n<i>(Di luar tanggal jadwal event ${formatDateIndo(activeEvent.startDate)}; menampilkan ${dayInfo.dayLabel})</i>`
      : !activeEvent?.startDate
        ? `\n<i>(Tanggal mulai event belum diatur di Admin; menampilkan ${dayInfo.dayLabel})</i>`
        : '';

  return (
    `📊 <b>REMINDER INPUT OMSET HARIAN</b>\n` +
    `Event: <b>${escapeHtml(eventName)}</b>\n` +
    `Jadwal: <b>${escapeHtml(dayInfo.dayLabel)}${escapeHtml(dateLabel)}</b>${headerNote}\n\n` +
    `Mohon ingatkan tenant untuk segera mengisi omset harian di menu <b>Dashboard Tenant</b> (nominal yang sudah disimpan otomatis terkunci).\n\n` +
    lines.join('\n')
  );
}

export async function checkAndSendDailyOmsetReminder() {
  const token = getToken();
  if (!token) return;

  try {
    const activeEvent = await queryOne('SELECT * FROM events WHERE isActive = 1 LIMIT 1');
    if (!activeEvent?.startDate) return;

    const currentDay = getCurrentEventDayIndex(
      activeEvent.startDate,
      Number(activeEvent.daysCount || 4)
    );
    if (!currentDay) return;

    const reminderId = `${activeEvent.id}_day_${currentDay}`;
    const alreadySent = await queryOne(
      'SELECT id FROM telegram_omset_reminders WHERE id = ?',
      [reminderId]
    );
    if (alreadySent) return;

    await execute(
      `INSERT INTO telegram_omset_reminders (id, eventId, dayIndex, sentAt) VALUES (?, ?, ?, ?)`,
      [reminderId, activeEvent.id, currentDay, new Date()]
    );

    const msg = await buildOmsetReminderMessage(currentDay);
    await broadcastToWatchers(msg);
  } catch (err) {
    console.error('[TelegramBot] Daily omset reminder error:', err);
  }
}

function getTodayWibHhMm(): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Jakarta',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date());
}

export async function checkAndSendScheduledTimers() {
  const token = getToken();
  if (!token) return;

  try {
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
      if (cfg.lastSentKey === currentKey) continue;

      if (cfg.onlyEventDays) {
        if (!activeEvent) {
          activeEvent = await queryOne('SELECT * FROM events WHERE isActive = 1 LIMIT 1');
        }
        const dayIdx = getCurrentEventDayIndex(
          activeEvent?.startDate,
          Number(activeEvent?.daysCount || 4)
        );
        if (!dayIdx) continue;
      }

      const updateRes: any = await execute(
        `UPDATE telegram_timer_configs SET lastSentKey = ? WHERE id = ? AND (lastSentKey IS NULL OR lastSentKey != ?)`,
        [currentKey, cfg.id, currentKey]
      );

      if (updateRes?.affectedRows > 0 && cfg.messageText) {
        await broadcastToWatchers(escapeHtml(cfg.messageText));
      }
    }
  } catch (err) {
    console.error('[TelegramBot] Scheduled timer error:', err);
  }
}

async function buildTimerStatusMessage(): Promise<string> {
  const rows = await query('SELECT * FROM telegram_timer_configs ORDER BY id ASC');
  if (!rows || rows.length === 0) {
    return '⏱ Belum ada konfigurasi timer pengingat.';
  }

  const lines = rows.map((r: any) => {
    let times: string[] = [];
    try {
      const parsed = JSON.parse(r.timesJson || '[]');
      if (Array.isArray(parsed)) times = parsed;
    } catch {
      times = [];
    }
    const title = r.id === 'kebersihan' ? '🧹 Timer Kebersihan' : '📊 Timer Omset Harian';
    const status = r.enabled ? '✅ Aktif' : '⏸ Nonaktif';
    const mode = r.onlyEventDays ? 'Hari Event (Kam–Min)' : 'Setiap Hari';
    return (
      `<b>${title}</b> (${status})\n` +
      `• Mode: ${mode}\n` +
      `• Jam WIB: ${times.length > 0 ? times.join(', ') : 'Belum diatur'}\n` +
      `• Teks: <i>${escapeHtml(r.messageText || '')}</i>`
    );
  });

  return (
    `⏱ <b>JADWAL TIMER BOT TELEGRAM</b>\n\n` +
    lines.join('\n\n') +
    `\n\n<b>Cara Setting dari Telegram:</b>\n` +
    `• <code>/settimer kebersihan 16:03,17:05,18:30</code>\n` +
    `• <code>/settimer omset 17:00,21:00</code>\n` +
    `• <code>/setteks kebersihan Isi pesan baru...</code>\n` +
    `• <code>/setteks omset Isi pesan baru...</code>\n` +
    `• <code>/timer_on kebersihan</code> | <code>/timer_off kebersihan</code>\n` +
    `• <code>/timer_mode omset event</code> | <code>harian</code>\n` +
    `• <code>/testtimer kebersihan</code> | <code>omset</code>`
  );
}

export async function handleIncomingMessage(msg: any) {
  if (!msg || !msg.chat || !msg.text) return;

  const chatId = String(msg.chat.id);
  const text = String(msg.text).trim();
  const cmd = text.split(/\s+/)[0].split('@')[0].toLowerCase();
  const chatTitle =
    msg.chat.title ||
    [msg.chat.first_name, msg.chat.last_name].filter(Boolean).join(' ') ||
    msg.chat.username ||
    chatId;

  if (cmd === '/start') {
    await execute(
      `INSERT INTO telegram_watchers (chatId, title, createdAt)
       VALUES (?, ?, ?)
       ON DUPLICATE KEY UPDATE title = VALUES(title)`,
      [chatId, chatTitle, new Date()]
    );

    const catalog = await buildCatalogMessage(false);
    await sendTelegramMessage(
      chatId,
      `🤖 <b>Watcher Logistik Bazar Qini Nasional Aktif!</b>\n\n` +
        `Chat ini otomatis akan menerima notifikasi setiap kali ada tenant baru yang <b>DP/Lunas</b>, perubahan nama usaha, atau pembatalan.\n\n` +
        catalog
    );
  } else if (cmd === '/list' || cmd === '/banner') {
    const catalog = await buildCatalogMessage(false);
    await sendTelegramMessage(chatId, catalog);
  } else if (cmd === '/pending') {
    const pendingList = await buildCatalogMessage(true);
    await sendTelegramMessage(chatId, pendingList);
  } else if (cmd === '/omset') {
    const omsetMsg = await buildOmsetReminderMessage();
    await sendTelegramMessage(chatId, omsetMsg);
  } else if (cmd === '/timer') {
    const timerMsg = await buildTimerStatusMessage();
    await sendTelegramMessage(chatId, timerMsg);
  } else if (cmd === '/settimer') {
    const parts = text.split(/\s+/);
    const target = (parts[1] || '').toLowerCase();
    const rawTimes = parts.slice(2).join(',');
    if (!['kebersihan', 'omset'].includes(target) || !rawTimes) {
      await sendTelegramMessage(
        chatId,
        `Format: <code>/settimer kebersihan 16:03,17:05,18:30</code> atau <code>/settimer omset 17:00,21:00</code>`
      );
      return;
    }
    const validTimes = Array.from(
      new Set(
        rawTimes
          .split(/[\s,]+/)
          .map((t) => {
            const norm = t.trim().replace('.', ':');
            const m = norm.match(/^(\d{1,2}):(\d{2})$/);
            if (!m) return '';
            const hh = m[1].padStart(2, '0');
            const mm = m[2];
            return `${hh}:${mm}`;
          })
          .filter((t) => /^([01]\d|2[0-3]):[0-5]\d$/.test(t))
      )
    ).sort();
    if (validTimes.length === 0) {
      await sendTelegramMessage(
        chatId,
        `❌ Format jam tidak valid. Gunakan format 24 jam HH:MM, contoh: <code>16:03,17:05,18:30</code>`
      );
      return;
    }
    await execute(
      `UPDATE telegram_timer_configs SET timesJson = ?, enabled = 1, updatedAt = ? WHERE id = ?`,
      [JSON.stringify(validTimes), new Date(), target]
    );
    await sendTelegramMessage(
      chatId,
      `✅ Timer <b>${target.toUpperCase()}</b> aktif dengan jadwal WIB: <b>${validTimes.join(', ')}</b>`
    );
  } else if (cmd === '/setteks') {
    const match = text.match(/^\/setteks(?:@\S+)?\s+(kebersihan|omset)\s+([\s\S]+)$/i);
    if (!match) {
      await sendTelegramMessage(
        chatId,
        `Format: <code>/setteks kebersihan Tulis pesan pengingat di sini...</code>`
      );
      return;
    }
    const target = match[1].toLowerCase();
    const newMsg = match[2].trim();
    await execute(
      `UPDATE telegram_timer_configs SET messageText = ?, updatedAt = ? WHERE id = ?`,
      [newMsg, new Date(), target]
    );
    await sendTelegramMessage(
      chatId,
      `✅ Teks timer <b>${target.toUpperCase()}</b> diperbarui:\n\n<i>${escapeHtml(newMsg)}</i>`
    );
  } else if (cmd === '/timer_on' || cmd === '/timer_off') {
    const target = (text.split(/\s+/)[1] || '').toLowerCase();
    if (!['kebersihan', 'omset'].includes(target)) {
      await sendTelegramMessage(chatId, `Format: <code>${cmd} kebersihan</code> atau <code>${cmd} omset</code>`);
      return;
    }
    const enableVal = cmd === '/timer_on' ? 1 : 0;
    await execute(`UPDATE telegram_timer_configs SET enabled = ?, updatedAt = ? WHERE id = ?`, [
      enableVal,
      new Date(),
      target,
    ]);
    await sendTelegramMessage(
      chatId,
      `${enableVal ? '✅' : '⏸'} Timer <b>${target.toUpperCase()}</b> ${enableVal ? 'diaktifkan' : 'dinonaktifkan'}.`
    );
  } else if (cmd === '/timer_mode') {
    const parts = text.split(/\s+/);
    const target = (parts[1] || '').toLowerCase();
    const mode = (parts[2] || '').toLowerCase();
    if (!['kebersihan', 'omset'].includes(target) || !['harian', 'event'].includes(mode)) {
      await sendTelegramMessage(
        chatId,
        `Format: <code>/timer_mode kebersihan harian</code> atau <code>/timer_mode omset event</code>`
      );
      return;
    }
    const onlyEvent = mode === 'event' ? 1 : 0;
    await execute(
      `UPDATE telegram_timer_configs SET onlyEventDays = ?, updatedAt = ? WHERE id = ?`,
      [onlyEvent, new Date(), target]
    );
    await sendTelegramMessage(
      chatId,
      `✅ Mode timer <b>${target.toUpperCase()}</b> diubah ke: <b>${onlyEvent ? 'Hari Event (Kamis–Minggu)' : 'Setiap Hari'}</b>`
    );
  } else if (cmd === '/testtimer') {
    const target = (text.split(/\s+/)[1] || '').toLowerCase();
    if (!['kebersihan', 'omset'].includes(target)) {
      await sendTelegramMessage(chatId, `Format: <code>/testtimer kebersihan</code> atau <code>/testtimer omset</code>`);
      return;
    }
    const cfg = await queryOne('SELECT * FROM telegram_timer_configs WHERE id = ?', [target]);
    if (cfg?.messageText) {
      await broadcastToWatchers(escapeHtml(cfg.messageText));
      await sendTelegramMessage(chatId, `✅ Tes pesan timer <b>${target.toUpperCase()}</b> terkirim ke seluruh watcher.`);
    }
  } else if (cmd === '/stop') {
    await execute('DELETE FROM telegram_watchers WHERE chatId = ?', [chatId]);
    await sendTelegramMessage(
      chatId,
      `🔕 Notifikasi Watcher Logistik dihentikan untuk chat ini. Ketik /start kapan saja untuk mengaktifkan kembali.`
    );
  }
}

export function startTelegramBotWatcher() {
  if (globalForBot.telegramBotStarted) return;
  globalForBot.telegramBotStarted = true;

  // Always run WhatsApp scheduled timer check every 20 seconds
  checkAndSendScheduledTimersWA();
  setInterval(() => {
    checkAndSendScheduledTimersWA();
  }, 20 * 1000);

  const token = getToken();
  if (!token) {
    console.log('[TelegramBot] Telegram bot dinonaktifkan — hanya timer WhatsApp yang aktif.');
    return;
  }

  console.log('[TelegramBot] Memulai Telegram Logistik Watcher (Long Polling)...');

  let offset = 0;

  // Check daily omset reminder on startup and every 5 minutes
  checkAndSendDailyOmsetReminder();
  setInterval(() => {
    checkAndSendDailyOmsetReminder();
  }, 5 * 60 * 1000);

  // Check custom multi-time Kebersihan & Omset timers every 20 seconds (Telegram)
  checkAndSendScheduledTimers();
  setInterval(() => {
    checkAndSendScheduledTimers();
  }, 20 * 1000);

  const poll = async () => {
    try {
      const infoRes = await fetch(`https://api.telegram.org/bot${token}/getWebhookInfo`);
      const infoData: any = await infoRes.json().catch(() => null);
      if (infoData?.ok && infoData?.result?.url) {
        console.log(
          `[TelegramBot] Webhook aktif (${infoData.result.url}) — long polling dilewati.`
        );
        return;
      }
    } catch {
      // continue to polling fallback if getWebhookInfo fails
    }

    while (true) {
      try {
        const res = await fetch(
          `https://api.telegram.org/bot${token}/getUpdates?offset=${offset}&timeout=25`,
          { method: 'GET' }
        );
        const data: any = await res.json();
        if (data?.ok && Array.isArray(data.result)) {
          for (const update of data.result) {
            offset = update.update_id + 1;
            if (update.message) {
              await handleIncomingMessage(update.message);
            }
          }
        }
      } catch (err) {
        console.error('[TelegramBot] Polling error, retrying in 5s...', err);
        await new Promise((r) => setTimeout(r, 5000));
      }
    }
  };

  poll();
}
