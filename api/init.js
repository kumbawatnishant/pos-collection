const localDb = require('../lib/db');
const { initTurso } = require('../lib/db_turso');

module.exports = async (req, res) => {
  try {
    const hasTurso = !!(process.env.toll_TURSO_AUTH_TOKEN && process.env.toll_TURSO_DATABASE_URL);
    if (hasTurso) {
      await initTurso();
    } else {
      await localDb.init();
    }
    
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ ok: true }));
  } catch (err) {
    res.statusCode = 500;
    res.end(JSON.stringify({ ok: false, error: err.message }));
  }
};
