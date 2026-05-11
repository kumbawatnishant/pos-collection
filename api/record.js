const localDb = require('../lib/db');
const { insertToll } = require('../lib/db_turso');

const readBody = async (req) => {
  if (req.body && Object.keys(req.body).length > 0) {
    return typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
  }
  const buffers = [];
  for await (const chunk of req) buffers.push(chunk);
  const data = Buffer.concat(buffers).toString();
  return data ? JSON.parse(data) : {};
};

module.exports = async (req, res) => {
  try {
    if (req.method !== 'POST') {
      res.statusCode = 405;
      res.end('Method Not Allowed');
      return;
    }

    // Prefer Turso in production when env vars are set; fallback to local sqlite.
    const hasTurso = !!(process.env.toll_TURSO_AUTH_TOKEN && process.env.toll_TURSO_DATABASE_URL);

    // If Turso is configured, write to Turso and return.
    if (hasTurso) {
      const body = await readBody(req);
      const {
        vehicle_no,
        vehicle_type = '',
        toll_amount = 0,
        payment_mode = 'Cash',
        booth_no = 'LANE-9',
        overload_fee = 0,
        standard_weight = 0,
        actual_weight = 0,
      } = body;

      // Offset time to IST (UTC +5:30) so reports match local calendar days
      const created_at = new Date(Date.now() + (5.5 * 60 * 60 * 1000));
      const created_at_iso = created_at.toISOString();

      const ticket_suffix = Math.random().toString(36).slice(2, 8).toUpperCase();
      const ticket_no = String(Date.now()) + ticket_suffix;

      await insertToll({
        vehicle_no,
        vehicle_type,
        toll_amount,
        payment_mode,
        booth_no,
        overload_fee,
        standard_weight,
        actual_weight,
        created_at_iso,
      });

      res.setHeader('Content-Type', 'application/json');
      res.end(
        JSON.stringify({
          success: true,
          ticket_no,
          created_at: created_at_iso,
          booth_no,
          vehicle_no,
          vehicle_type,
          payment_mode,
          toll_amount,
          overload_fee,
          standard_weight,
          actual_weight,
        })
      );
      return;
    }

    // Fallback to local sqlite file.
    // Always ensure schema exists.
    await localDb.init();


    const body = await readBody(req);
    const {
      vehicle_no,
      vehicle_type = '',
      toll_amount = 0,
      payment_mode = 'Cash',
      booth_no = 'LANE-9',
      overload_fee = 0,
      standard_weight = 0,
      actual_weight = 0,
    } = body;

    // Offset time to IST (UTC +5:30) so reports match local calendar days
    const created_at = new Date(Date.now() + (5.5 * 60 * 60 * 1000));
    const created_at_iso = created_at.toISOString();

    const ticket_suffix = Math.random().toString(36).slice(2, 8).toUpperCase();
    const ticket_no = String(Date.now()) + ticket_suffix;

    localDb.insert(
      `INSERT INTO toll_collection (vehicle_no, vehicle_type, toll_amount, payment_mode, booth_no, overload_fee, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [vehicle_no, vehicle_type, toll_amount, payment_mode, booth_no, overload_fee, created_at_iso]
    );

    if (payment_mode === 'Cash') {
      localDb.insert(
        `INSERT INTO toll_collection_cash_reports (vehicle_no, toll_amount, overload_fee, booth_no, created_at) VALUES (?, ?, ?, ?, ?)`,
        [vehicle_no, toll_amount, overload_fee, booth_no, created_at_iso]
      );
    } else if (payment_mode === 'Online') {
      localDb.insert(
        `INSERT INTO toll_collection_online_reports (vehicle_no, toll_amount, overload_fee, booth_no, created_at) VALUES (?, ?, ?, ?, ?)`,
        [vehicle_no, toll_amount, overload_fee, booth_no, created_at_iso]
      );
    }

    res.setHeader('Content-Type', 'application/json');
    res.end(
      JSON.stringify({
        success: true,
        ticket_no,
        created_at: created_at_iso,
        booth_no,
        vehicle_no,
        vehicle_type,
        payment_mode,
        toll_amount,
        overload_fee,
        standard_weight,
        actual_weight,
      })
    );
  } catch (err) {
    res.statusCode = 500;
    res.end(JSON.stringify({ success: false, error: err.message }));
  }
};
