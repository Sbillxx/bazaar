import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import pino from 'pino';
import qrcode from 'qrcode-terminal';
import makeWASocket, {
  DisconnectReason,
  fetchLatestBaileysVersion,
  useMultiFileAuthState,
} from '@whiskeysockets/baileys';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const AUTH_DIR = path.resolve(__dirname, '..', '.wa-auth');
const PORT = Number(process.env.WA_BRIDGE_PORT || 3001);
const NEXT_APP_URL = (process.env.NEXT_APP_URL || 'http://localhost:3000').replace(/\/+$/, '');
const WA_SECRET = process.env.WA_BRIDGE_SECRET || 'bazaar-wa-local-secret';

let sock = null;
let isConnected = false;

function extractText(msg) {
  const m = msg?.message;
  if (!m) return '';
  return (
    m.conversation ||
    m.extendedTextMessage?.text ||
    m.imageMessage?.caption ||
    m.videoMessage?.caption ||
    ''
  ).trim();
}

async function startWhatsApp() {
  const { state, saveCreds } = await useMultiFileAuthState(AUTH_DIR);
  const { version } = await fetchLatestBaileysVersion();

  sock = makeWASocket({
    version,
    auth: state,
    logger: pino({ level: 'silent' }),
    printQRInTerminal: false,
    browser: ['BazaarSpace Bot', 'Chrome', '1.0.0'],
  });

  sock.ev.on('creds.update', saveCreds);

  sock.ev.on('connection.update', (update) => {
    const { connection, lastDisconnect, qr } = update;

    if (qr) {
      console.log('\n==================================================');
      console.log('SCAN QR CODE INI PAKAI WHATSAPP NOMOR PANITIA (081221102891):');
      console.log('Buka WhatsApp HP -> Perangkat Tertaut -> Tautkan Perangkat');
      console.log('==================================================\n');
      qrcode.generate(qr, { small: true });
    }

    if (connection === 'close') {
      isConnected = false;
      const statusCode = lastDisconnect?.error?.output?.statusCode;
      const shouldReconnect = statusCode !== DisconnectReason.loggedOut;
      console.log('[WA-Bridge] Koneksi terputus. Reconnect:', shouldReconnect, 'Code:', statusCode);
      if (shouldReconnect) {
        setTimeout(() => startWhatsApp(), 3000);
      } else {
        console.log('[WA-Bridge] Logged out. Hapus folder .wa-auth lalu jalankan ulang untuk scan QR baru.');
      }
    } else if (connection === 'open') {
      isConnected = true;
      console.log('\n[WA-Bridge] ✅ WHATSAPP TERHUBUNG! Nomor:', sock.user?.id || 'connected');
      console.log(`[WA-Bridge] Webhook target: ${NEXT_APP_URL}/api/whatsapp/webhook`);
      console.log('[WA-Bridge] Silakan kirim /start di grup WA atau chat tes!\n');
    }
  });

  sock.ev.on('messages.upsert', async ({ messages, type }) => {
    if (type !== 'notify') return;

    for (const msg of messages) {
      try {
        if (!msg.message || msg.key.fromMe) continue;
        const jid = msg.key.remoteJid;
        if (!jid || jid === 'status@broadcast') continue;

        const text = extractText(msg);
        if (!text || !text.startsWith('/')) continue;

        let title = msg.pushName || jid;
        if (jid.endsWith('@g.us')) {
          try {
            const meta = await sock.groupMetadata(jid);
            if (meta?.subject) title = meta.subject;
          } catch {
            // fallback to jid
          }
        }

        console.log(`[WA-Bridge] Command masuk dari "${title}" (${jid}): ${text}`);

        const res = await fetch(`${NEXT_APP_URL}/api/whatsapp/webhook`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-wa-secret': WA_SECRET,
          },
          body: JSON.stringify({ jid, text, title }),
        });

        if (!res.ok) {
          console.error('[WA-Bridge] Webhook HTTP error:', res.status);
          continue;
        }

        const data = await res.json();
        if (data?.reply) {
          await sock.sendMessage(jid, { text: data.reply });
          console.log(`[WA-Bridge] ✅ Balasan terkirim ke ${jid}`);
        }
      } catch (err) {
        console.error('[WA-Bridge] Error handle message:', err);
      }
    }
  });
}

const server = http.createServer(async (req, res) => {
  if (req.method === 'GET' && req.url === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: true, connected: isConnected, user: sock?.user || null }));
    return;
  }

  if (req.method === 'POST' && req.url === '/send') {
    if (req.headers['x-wa-secret'] !== WA_SECRET) {
      res.writeHead(401, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Unauthorized' }));
      return;
    }

    let bodyStr = '';
    req.on('data', (chunk) => {
      bodyStr += chunk;
    });
    req.on('end', async () => {
      try {
        const { jid, text } = JSON.parse(bodyStr || '{}');
        if (!jid || !text) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'jid and text are required' }));
          return;
        }
        if (!sock || !isConnected) {
          res.writeHead(503, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'WhatsApp bridge not connected yet' }));
          return;
        }
        await sock.sendMessage(jid, { text });
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: true }));
      } catch (err) {
        console.error('[WA-Bridge] /send error:', err);
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: err?.message || 'Send failed' }));
      }
    });
    return;
  }

  res.writeHead(404);
  res.end('Not Found');
});

server.listen(PORT, () => {
  console.log(`[WA-Bridge] HTTP bridge listening on http://localhost:${PORT}`);
  startWhatsApp().catch((err) => {
    console.error('[WA-Bridge] Failed to start:', err);
    process.exit(1);
  });
});
