import { getDb } from '../src/lib/db';
import fs from 'fs';
import path from 'path';

async function init() {
  console.log('Connecting to MySQL and ensuring database & tables exist...');
  const pool = await getDb();
  const schemaPath = path.join(process.cwd(), 'database', 'schema.sql');
  const schemaSql = fs.readFileSync(schemaPath, 'utf8');
  const statements = schemaSql
    .split(';')
    .map((s) => s.trim())
    .filter((s) => s.length > 0);

  for (const s of statements) {
    await pool.query(s);
  }
  console.log('MySQL tables created successfully in database bazaar_db!');
  process.exit(0);
}

init().catch((err) => {
  console.error('Failed to init MySQL db:', err);
  process.exit(1);
});
