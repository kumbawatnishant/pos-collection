const { parse } = require('url');
const localDb = require('../db');
const { queryDaily, queryMonthly } = require('../db_turso');

module.exports = async (req, res) => {
  try {
    const hasTurso = !!(process.env.toll_TURSO_AUTH_TOKEN && process.env.toll_TURSO_DATABASE_URL);

    if (!hasTurso) await localDb.init();
    const q = req.query || parse(req.url, true).query;
    const report_type = q.report_type || 'daily';
    const date_from = q.date_from ? String(q.date_from).substring(0, 10) : null;
    const date_to = q.date_to ? String(q.date_to).substring(0, 10) : null;
    const payment_mode = q.payment_mode || 'All';
    const lane = q.lane || 'All';

    if (!date_from || !date_to) {
      res.statusCode = 400;
      res.end(JSON.stringify({ error: 'date_from and date_to are required' }));
      return;
    }

    if (report_type === 'daily') {
      let rows;
      if (hasTurso) {
        rows = await queryDaily({ date_from, date_to, payment_mode, lane });
      } else {
        rows = localDb.run(
          `SELECT vehicle_no, toll_amount, payment_mode, booth_no, created_at
           FROM toll_collection
           WHERE substr(created_at, 1, 10) BETWEEN ? AND ?
           ORDER BY created_at ASC`,
          [date_from, date_to]
        );
        if (payment_mode !== 'All') rows = rows.filter(r => r.payment_mode === payment_mode);
        if (lane !== 'All') rows = rows.filter(r => r.booth_no === lane);
      }

      // Always ensure frontend receives JSON rows (even if no records)
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify(Array.isArray(rows) ? rows : []));
      return;
    }


    // monthly
    let rows;
    if (hasTurso) {
      rows = await queryMonthly({ date_from, date_to, payment_mode, lane });
    } else {
      let query = "SELECT substr(created_at, 1, 7) as period, SUM(toll_amount) as total_toll, booth_no FROM toll_collection WHERE substr(created_at, 1, 10) BETWEEN ? AND ?";
      const args = [date_from, date_to];
      if (payment_mode !== 'All') {
        query += " AND payment_mode = ?";
        args.push(payment_mode);
      }
      query += " GROUP BY period, booth_no ORDER BY period ASC";
      rows = localDb.run(query, args);
      if (lane !== 'All') rows = rows.filter(r => r.booth_no === lane);
    }

    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify(Array.isArray(rows) ? rows : []));
  } catch (err) {
    res.statusCode = 500;
    res.end(JSON.stringify({ error: err.message }));
  }
};
