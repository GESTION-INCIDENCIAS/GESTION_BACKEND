import mysql from 'mysql2/promise';
import dotenv from 'dotenv';
dotenv.config();

// Lee el CA desde la variable de entorno (con \n escapados)
const ca = process.env.DB_SSL_CA
  ? process.env.DB_SSL_CA.replace(/\\n/g, '\n')
  : undefined;

console.log('🔐 CA cargado:', ca ? 'SÍ (' + ca.length + ' chars)' : 'NO');

export const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME || 'gestion_incidencias',
  port: Number(process.env.DB_PORT) || 3306,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  timezone: '-05:00',
  ssl: ca
    ? { ca, rejectUnauthorized: true }
    : { rejectUnauthorized: false }
});

// Test al arrancar
(async () => {
  try {
    const conn = await pool.getConnection();
    const [rows] = await conn.query('SELECT COUNT(*) AS total FROM usuarios');
    conn.release();
    console.log(' MySQL conectado a', process.env.DB_NAME);
    console.log(' Usuarios en tabla:', rows[0].total);
  } catch (err) {
    console.error(' Error MySQL:', err.code, '|', err.message);
  }
})();