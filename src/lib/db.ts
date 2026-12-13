import mysql, { Pool } from 'mysql2/promise';
import fs from 'fs';
import path from 'path';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';

let poolInstance: Pool | null = null;

const globalForDb = globalThis as unknown as {
  mysqlPool: Pool | undefined;
};

export async function getDb(): Promise<Pool> {
  if (globalForDb.mysqlPool) {
    return globalForDb.mysqlPool;
  }

  if (poolInstance) {
    return poolInstance;
  }

  const host = process.env.DB_HOST || 'localhost';
  const port = parseInt(process.env.DB_PORT || '3306', 10);
  const user = process.env.DB_USER || 'root';
  const password = process.env.DB_PASSWORD || '';
  const database = process.env.DB_NAME || 'bazaar_db';
  const useSsl =
    process.env.DB_SSL === 'true' ||
    (host !== 'localhost' && host !== '127.0.0.1');
  const sslConfig = useSsl
    ? { minVersion: 'TLSv1.2' as const, rejectUnauthorized: true }
    : undefined;

  // 1. Ensure the MySQL database exists (gracefully skip if managed DB forbids CREATE DATABASE)
  try {
    const rootConn = await mysql.createConnection({
      host,
      port,
      user,
      password,
      ...(sslConfig ? { ssl: sslConfig } : {}),
    });
    await rootConn.query(`CREATE DATABASE IF NOT EXISTS \`${database}\`;`);
    await rootConn.end();
  } catch (err) {
    console.warn('Warning while verifying MySQL database existence:', err);
  }

  // 2. Initialize connection pool
  const pool = mysql.createPool({
    host,
    port,
    user,
    password,
    database,
    ...(sslConfig ? { ssl: sslConfig } : {}),
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
    enableKeepAlive: true,
    keepAliveInitialDelay: 0,
  });

  // 3. Automatically ensure tables exist from schema.sql
  try {
    const schemaPath = path.join(process.cwd(), 'database', 'schema.sql');
    if (fs.existsSync(schemaPath)) {
      const schemaSql = fs.readFileSync(schemaPath, 'utf8');
      const statements = schemaSql
        .split(';')
        .map((s) => s.trim())
        .filter((s) => s.length > 0);

      for (const statement of statements) {
        await pool.query(statement);
      }
    }

    // Ensure incremental columns exist on legacy tables
    const checkCols = async (tableName: string) => {
      const [cols]: any = await pool.query(
        `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ?`,
        [database, tableName]
      );
      return new Set((cols || []).map((c: any) => c.COLUMN_NAME));
    };

    const boothCols = await checkCols('booths');
    if (!boothCols.has('color')) {
      await pool.query(`ALTER TABLE booths ADD COLUMN color VARCHAR(20) NULL DEFAULT '#94a3b8' AFTER category`);
    }
    if (!boothCols.has('assetType')) {
      await pool.query(`ALTER TABLE booths ADD COLUMN assetType VARCHAR(50) NOT NULL DEFAULT 'tent' AFTER color`);
    }
    if (!boothCols.has('eventId')) {
      await pool.query(`ALTER TABLE booths ADD COLUMN eventId VARCHAR(36) NULL DEFAULT 'qini-164' AFTER id`);
    }

    const userCols = await checkCols('users');
    if (!userCols.has('username')) {
      await pool.query(`ALTER TABLE users ADD COLUMN username VARCHAR(100) NULL AFTER id`);
      await pool.query(`UPDATE users SET username = SUBSTRING_INDEX(email, '@', 1) WHERE username IS NULL`);
      await pool.query(`ALTER TABLE users MODIFY COLUMN username VARCHAR(100) NOT NULL`);
      await pool.query(`ALTER TABLE users ADD UNIQUE KEY uniq_users_username (username)`);
    }
    if (!userCols.has('standName')) {
      await pool.query(`ALTER TABLE users ADD COLUMN standName VARCHAR(191) NULL AFTER name`);
    }
    if (!userCols.has('phone')) {
      await pool.query(`ALTER TABLE users ADD COLUMN phone VARCHAR(50) NULL AFTER standName`);
    }
    if (!userCols.has('origin')) {
      await pool.query(`ALTER TABLE users ADD COLUMN origin VARCHAR(100) NULL AFTER phone`);
    }
    if (!userCols.has('avatarUrl')) {
      await pool.query(`ALTER TABLE users ADD COLUMN avatarUrl LONGTEXT NULL AFTER origin`).catch(() => {});
    }
    if (!userCols.has('registeredEventId')) {
      await pool.query(`ALTER TABLE users ADD COLUMN registeredEventId VARCHAR(191) NULL AFTER avatarUrl`).catch(() => {});
      await pool.query(`
        UPDATE users
        SET registeredEventId = COALESCE(
          (SELECT id FROM events WHERE isActive = 1 LIMIT 1),
          'qini-164'
        )
        WHERE role != 'ADMIN' AND registeredEventId IS NULL
      `).catch(() => {});
    }

    await pool.query(`
      CREATE TABLE IF NOT EXISTS event_participants (
        userId VARCHAR(64) NOT NULL,
        eventId VARCHAR(64) NOT NULL,
        createdAt DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
        PRIMARY KEY (userId, eventId)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `).catch(() => {});

    // Ensure event_participants uses the same charset/collation as users (fixes Illegal mix of collations on MariaDB)
    try {
      const [tblCols]: any = await pool.query(
        `SELECT TABLE_NAME, TABLE_COLLATION FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_SCHEMA = ? AND TABLE_NAME IN ('users', 'event_participants')`,
        [database]
      );
      const usersCollation: string | undefined = tblCols?.find((t: any) => t.TABLE_NAME === 'users')?.TABLE_COLLATION;
      const epCollation: string | undefined = tblCols?.find((t: any) => t.TABLE_NAME === 'event_participants')?.TABLE_COLLATION;
      if (usersCollation && epCollation && usersCollation !== epCollation) {
        const charset = usersCollation.split('_')[0] || 'utf8mb4';
        await pool.query(
          `ALTER TABLE event_participants CONVERT TO CHARACTER SET ${charset} COLLATE \`${usersCollation}\``
        ).catch(() => {});
      }
    } catch (_) { }

    await pool.query(`
      INSERT IGNORE INTO event_participants (userId, eventId, createdAt)
      SELECT DISTINCT userId, eventId, createdAt
      FROM bookings
      WHERE userId IS NOT NULL AND eventId IS NOT NULL
    `).catch(() => {});
    if (!userCols.has('isTempPassword')) {
      await pool.query(`ALTER TABLE users ADD COLUMN isTempPassword TINYINT(1) NOT NULL DEFAULT 1 AFTER role`);
    }
    try {
      await pool.query(`ALTER TABLE users MODIFY COLUMN email VARCHAR(191) NULL`);
    } catch (_) { }

    const bookingCols = await checkCols('bookings');
    if (!bookingCols.has('eventId')) {
      await pool.query(`ALTER TABLE bookings ADD COLUMN eventId VARCHAR(36) NULL DEFAULT 'qini-164' AFTER id`);
    }
    if (!bookingCols.has('dpAmount')) {
      await pool.query(`ALTER TABLE bookings ADD COLUMN dpAmount DOUBLE NOT NULL DEFAULT 0 AFTER price`);
    }
    if (!bookingCols.has('paidAmount')) {
      await pool.query(`ALTER TABLE bookings ADD COLUMN paidAmount DOUBLE NOT NULL DEFAULT 0 AFTER dpAmount`);
    }
    if (!bookingCols.has('refundAmount')) {
      await pool.query(`ALTER TABLE bookings ADD COLUMN refundAmount DOUBLE NOT NULL DEFAULT 0 AFTER paidAmount`);
    }
    if (!bookingCols.has('paymentMethod')) {
      await pool.query(`ALTER TABLE bookings ADD COLUMN paymentMethod VARCHAR(50) NULL AFTER refundAmount`);
    }
    if (!bookingCols.has('products')) {
      await pool.query(`ALTER TABLE bookings ADD COLUMN products TEXT NULL AFTER paymentMethod`);
    }
    if (!bookingCols.has('notes')) {
      await pool.query(`ALTER TABLE bookings ADD COLUMN notes TEXT NULL AFTER products`);
    }

    await pool.query(`ALTER TABLE event_layouts MODIFY COLUMN imageUrl LONGTEXT NOT NULL`).catch(() => {});

    // Ensure at least one active event exists
    const [existingEvents]: any = await pool.query(`SELECT id FROM events LIMIT 1`);
    if (!existingEvents || existingEvents.length === 0) {
      await pool.query(
        `INSERT INTO events (id, name, startDate, endDate, daysCount, isActive, createdAt)
         VALUES ('qini-164', 'Qini Nasional ke-164', '', '', 4, 1, ?)`,
        [new Date()]
      );
    }

    // Ensure at least one default ADMIN account exists on fresh databases (e.g. TiDB)
    const [existingAdmins]: any = await pool.query(
      `SELECT id FROM users WHERE role = 'ADMIN' LIMIT 1`
    );
    if (!existingAdmins || existingAdmins.length === 0) {
      const adminHash = await bcrypt.hash('admin123', 10);
      const now = new Date();
      await pool.query(
        `INSERT INTO users (id, username, email, password, name, standName, phone, origin, role, isTempPassword, createdAt, updatedAt)
         VALUES (?, 'admin', 'admin@bazaar.com', ?, 'Panitia Agnia Care', 'Panitia Bazar Qini', '081312638904', 'Agnia Care Idrisiyyah', 'ADMIN', 0, ?, ?)`,
        [crypto.randomUUID(), adminHash, now, now]
      );
    }

    // Ensure default layout row exists
    const [existingLayout]: any = await pool.query(
      `SELECT id FROM event_layouts WHERE id = 'default' LIMIT 1`
    );
    if (!existingLayout || existingLayout.length === 0) {
      await pool.query(
        `INSERT INTO event_layouts (id, imageUrl, imgWidth, imgHeight, updatedAt)
         VALUES ('default', '', 1200, 800, ?)`,
        [new Date()]
      );
    }

    await pool.query(`
      CREATE TABLE IF NOT EXISTS telegram_omset_reminders (
        id VARCHAR(100) PRIMARY KEY,
        eventId VARCHAR(36) NOT NULL,
        dayIndex INT NOT NULL,
        sentAt DATETIME NOT NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS telegram_timer_configs (
        id VARCHAR(50) PRIMARY KEY,
        enabled TINYINT(1) NOT NULL DEFAULT 0,
        onlyEventDays TINYINT(1) NOT NULL DEFAULT 0,
        messageText TEXT NOT NULL,
        timesJson TEXT NOT NULL,
        lastSentKey VARCHAR(30) NULL,
        updatedAt DATETIME NOT NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);

    const [existingTimers]: any = await pool.query(`SELECT id FROM telegram_timer_configs`);
    if (!existingTimers || existingTimers.length === 0) {
      const now = new Date();
      await pool.query(
        `INSERT INTO telegram_timer_configs (id, enabled, onlyEventDays, messageText, timesJson, lastSentKey, updatedAt)
         VALUES (?, 0, 0, ?, ?, NULL, ?), (?, 0, 0, ?, ?, NULL, ?)`,
        [
          'kebersihan',
          '🧹 PENGINGAT KEBERSIHAN STAND\n\nAssalamualaikum Bapak/Ibu Tenant Bazar Qini Nasional,\nMohon selalu menjaga kebersihan area stand, merapikan sampah pada tempatnya, dan menjaga kenyamanan pengunjung. Terima kasih!',
          JSON.stringify(['09:00', '16:00']),
          now,
          'omset',
          '📊 PENGINGAT INPUT OMSET HARIAN\n\nAssalamualaikum Bapak/Ibu Tenant Bazar Qini Nasional,\nJangan lupa untuk segera menginput laporan omset penjualan hari ini melalui Portal Tenant sebelum tutup operasional. Terima kasih!',
          JSON.stringify(['17:00', '21:00']),
          now,
        ]
      );
    }
  } catch (err) {
    console.error('Warning while initializing schema tables:', err);
  }

  poolInstance = pool;
  if (process.env.NODE_ENV !== 'production') {
    globalForDb.mysqlPool = pool;
  }

  return pool;
}

export async function query<T = any>(sql: string, params: any[] = []): Promise<T[]> {
  const pool = await getDb();
  const [rows] = await pool.query(sql, params);
  return rows as T[];
}

export async function queryOne<T = any>(sql: string, params: any[] = []): Promise<T | null> {
  const rows = await query<T>(sql, params);
  return rows.length > 0 ? rows[0] : null;
}

export async function execute(sql: string, params: any[] = []): Promise<any> {
  const pool = await getDb();
  const [result] = await pool.execute(sql, params);
  return result;
}

export default getDb;
