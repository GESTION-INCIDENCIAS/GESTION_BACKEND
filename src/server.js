import 'dotenv/config';                  // ⚠️ PRIMERO, efecto secundario
import app from './app.js';
import { pool } from './config/db.js';

const PORT = process.env.PORT || 3000;

(async () => {
  try {
    const conn = await pool.getConnection();
    console.log('✅ MySQL conectado a', process.env.DB_NAME);
    conn.release();
  } catch (e) {
    console.error('❌ MySQL error:', e.message);
  }

  app.listen(PORT, () => console.log(`🚀 API en http://localhost:${PORT}`));
})();