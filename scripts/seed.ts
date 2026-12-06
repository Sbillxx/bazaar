import { getDb } from '../src/lib/db';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';

async function main() {
  const pool = await getDb();

  console.log('Clearing existing MySQL data...');
  await pool.query('SET FOREIGN_KEY_CHECKS = 0;');
  await pool.query('TRUNCATE TABLE daily_omsets;');
  await pool.query('TRUNCATE TABLE checkins;');
  await pool.query('TRUNCATE TABLE bookings;');
  await pool.query('TRUNCATE TABLE booths;');
  await pool.query('TRUNCATE TABLE users;');
  await pool.query('TRUNCATE TABLE event_layouts;');
  await pool.query('TRUNCATE TABLE events;');
  await pool.query('SET FOREIGN_KEY_CHECKS = 1;');

  const now = new Date();

  console.log('Seeding active event (Qini Nasional ke-164)...');
  await pool.query(
    `INSERT INTO events (id, name, startDate, endDate, daysCount, isActive, createdAt)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    ['qini-164', 'Qini Nasional ke-164', '', '', 4, 1, now]
  );

  console.log('Seeding authentication accounts in MySQL...');
  const adminPassword = await bcrypt.hash('admin123', 10);
  const userPassword = await bcrypt.hash('user123', 10);

  const adminId = crypto.randomUUID();
  const userId = crypto.randomUUID();

  await pool.query(
    `INSERT INTO users (id, username, email, password, name, standName, phone, origin, role, isTempPassword, createdAt, updatedAt)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [adminId, 'admin', 'admin@bazaar.com', adminPassword, 'Panitia Agnia Care', 'Panitia Bazar Qini', '081312638904', 'Agnia Care Idrisiyyah', 'ADMIN', 0, now, now]
  );

  await pool.query(
    `INSERT INTO users (id, username, email, password, name, standName, phone, origin, role, isTempPassword, createdAt, updatedAt)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [userId, 'tenant01', 'user@bazaar.com', userPassword, 'Contoh Tenant', 'Kedai Contoh', '081234567890', 'KAIL Agnia Care', 'USER', 1, now, now]
  );

  console.log('Seeding default event background layout...');
  await pool.query(
    `INSERT INTO event_layouts (id, imageUrl, imgWidth, imgHeight, updatedAt)
     VALUES (?, ?, ?, ?, ?)`,
    ['default', '', 1200, 800, now]
  );

  console.log('MySQL database seeded successfully!');
  console.log('=============================================');
  console.log('ADMIN LOGIN:  username: admin    | pass: admin123');
  console.log('TENANT LOGIN: username: tenant01 | pass: user123');
  console.log('=============================================');
  process.exit(0);
}

main().catch((e) => {
  console.error('Error seeding MySQL data:', e);
  process.exit(1);
});
