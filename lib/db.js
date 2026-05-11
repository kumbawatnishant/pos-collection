const fs = require('fs');
const path = require('path');
const initSqlJs = require('sql.js');

const isVercel = !!process.env.VERCEL;
const DB_DIR = isVercel ? path.join('/tmp', 'data') : path.join(__dirname, 'data');
const DB_FILE = path.join(DB_DIR, 'toll.sqlite');

let SQL;
let db;

async function init() {
  try {
    if (!fs.existsSync(DB_DIR)) fs.mkdirSync(DB_DIR, { recursive: true });
  } catch (err) {
    console.warn('Could not create local DB directory:', err.message);
  }

  if (!SQL) SQL = await initSqlJs({});

  if (fs.existsSync(DB_FILE)) {
    const fileBuf = fs.readFileSync(DB_FILE);
    db = new SQL.Database(fileBuf);
  } else {
    db = new SQL.Database();
  }

  // create tables if missing
  db.run(`CREATE TABLE IF NOT EXISTS toll_collection (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    vehicle_no TEXT NOT NULL,
    vehicle_type TEXT,
    toll_amount REAL NOT NULL,
    payment_mode TEXT NOT NULL,
    booth_no TEXT NOT NULL,
    overload_fee REAL DEFAULT 0.0,
    created_at TEXT NOT NULL
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS toll_collection_cash_reports (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    vehicle_no TEXT NOT NULL,
    toll_amount REAL NOT NULL,
    overload_fee REAL DEFAULT 0.0,
    booth_no TEXT NOT NULL,
    created_at TEXT NOT NULL
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS toll_collection_online_reports (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    vehicle_no TEXT NOT NULL,
    toll_amount REAL NOT NULL,
    overload_fee REAL DEFAULT 0.0,
    booth_no TEXT NOT NULL,
    created_at TEXT NOT NULL
  )`);

  persist();
}

function persist() {
  try {
    const data = db.export();
    const buffer = Buffer.from(data);
    fs.writeFileSync(DB_FILE, buffer);
  } catch (err) {
    console.warn('Could not save local DB file:', err.message);
  }
}

function run(sql, params=[]){
  const stmt = db.prepare(sql);
  stmt.bind(params);
  const res = [];
  while(stmt.step()) {
    res.push(stmt.getAsObject());
  }
  stmt.free();
  return res;
}

function exec(sql){ db.run(sql); persist(); }

function insert(sql, params=[]){
  const stmt = db.prepare(sql);
  stmt.run(params);
  stmt.free();
  persist();
}

module.exports = { init, run, exec, insert };
