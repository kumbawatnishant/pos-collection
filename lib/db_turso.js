const { createClient } = require('@libsql/client');

const token = process.env.toll_TURSO_AUTH_TOKEN;
const url = process.env.toll_TURSO_DATABASE_URL;

if (!token || !url) {
  // Allow local sqlite dev without env vars.
  // Remote code will fall back to local db.js.
}

let client;
function getClient() {
  if (!token || !url) return null;
  if (client) return client;
  client = createClient({
    url,
    authToken: token,
  });
  return client;
}

async function initTurso() {
  const c = getClient();
  if (!c) return false;

  await c.execute(`
    CREATE TABLE IF NOT EXISTS toll_collection (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      vehicle_no TEXT NOT NULL,
      vehicle_type TEXT,
      toll_amount REAL NOT NULL,
      payment_mode TEXT NOT NULL,
      booth_no TEXT NOT NULL,
      overload_fee REAL DEFAULT 0.0,
      standard_weight REAL DEFAULT 0.0,
      actual_weight REAL DEFAULT 0.0,
      created_at TEXT NOT NULL
    );
  `);

  await c.execute(`
    CREATE TABLE IF NOT EXISTS toll_collection_cash_reports (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      vehicle_no TEXT NOT NULL,
      toll_amount REAL NOT NULL,
      overload_fee REAL DEFAULT 0.0,
      booth_no TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
  `);

  await c.execute(`
    CREATE TABLE IF NOT EXISTS toll_collection_online_reports (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      vehicle_no TEXT NOT NULL,
      toll_amount REAL NOT NULL,
      overload_fee REAL DEFAULT 0.0,
      booth_no TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
  `);

  return true;
}

async function insertToll(record) {
  const c = getClient();
  if (!c) throw new Error('Turso not configured');

  const {
    vehicle_no,
    vehicle_type,
    toll_amount,
    payment_mode,
    booth_no,
    overload_fee,
    standard_weight,
    actual_weight,
    created_at_iso,
  } = record;

  await c.execute({
    sql: `INSERT INTO toll_collection (vehicle_no, vehicle_type, toll_amount, payment_mode, booth_no, overload_fee, standard_weight, actual_weight, created_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)` ,
    args: [vehicle_no, vehicle_type, toll_amount, payment_mode, booth_no, overload_fee, standard_weight, actual_weight, created_at_iso],
  });

  if (payment_mode === 'Cash') {
    await c.execute({
      sql: `INSERT INTO toll_collection_cash_reports (vehicle_no, toll_amount, overload_fee, booth_no, created_at)
            VALUES (?, ?, ?, ?, ?)` ,
      args: [vehicle_no, toll_amount, overload_fee, booth_no, created_at_iso],
    });
  } else if (payment_mode === 'Online') {
    await c.execute({
      sql: `INSERT INTO toll_collection_online_reports (vehicle_no, toll_amount, overload_fee, booth_no, created_at)
            VALUES (?, ?, ?, ?, ?)` ,
      args: [vehicle_no, toll_amount, overload_fee, booth_no, created_at_iso],
    });
  }
}

async function queryDaily({ date_from, date_to, payment_mode, lane }) {
  const c = getClient();
  if (!c) throw new Error('Turso not configured');

  let sql = `SELECT vehicle_no, toll_amount, payment_mode, booth_no, created_at
             FROM toll_collection
             WHERE substr(created_at, 1, 10) BETWEEN ? AND ?`;
  const args = [date_from, date_to];

  if (payment_mode !== 'All') {
    sql += ` AND payment_mode = ?`;
    args.push(payment_mode);
  }
  if (lane !== 'All') {
    sql += ` AND booth_no = ?`;
    args.push(lane);
  }

  sql += ` ORDER BY created_at ASC`;

  const res = await c.execute({ sql, args });
  return res.rows.map(r => ({
    vehicle_no: r.vehicle_no,
    toll_amount: r.toll_amount,
    payment_mode: r.payment_mode,
    booth_no: r.booth_no,
    created_at: r.created_at,
  }));
}

async function queryMonthly({ date_from, date_to, payment_mode, lane }) {
  const c = getClient();
  if (!c) throw new Error('Turso not configured');

  let sql = `SELECT substr(created_at, 1, 7) as period,
                    SUM(toll_amount) as total_toll,
                    booth_no
             FROM toll_collection
             WHERE substr(created_at, 1, 10) BETWEEN ? AND ?`;
  const args = [date_from, date_to];

  if (payment_mode !== 'All') {
    sql += " AND payment_mode = ?";
    args.push(payment_mode);
  }

  if (lane !== 'All') {
    sql += ` AND booth_no = ?`;
    args.push(lane);
  }

  sql += ` GROUP BY period, booth_no ORDER BY period ASC`;

  const res = await c.execute({ sql, args });
  return res.rows.map(r => ({
    period: r.period,
    total_toll: r.total_toll,
    booth_no: r.booth_no,
  }));
}

module.exports = { initTurso, insertToll, queryDaily, queryMonthly };
