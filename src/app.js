import express from 'express';
import cors from 'cors';
import authRoutes from './routes/auth.routes.js';
import kpiRoutes from './routes/kpi.routes.js';
import slaRoutes from './routes/sla.routes.js';
import ticketRoutes from './routes/ticket.routes.js';
import usuariosRoutes from './routes/usuarios.routes.js';

const app = express();

app.set('trust proxy', 1);

app.use(cors({
  origin: [
    'https://gestion-frontend-flame.vercel.app',
    'https://gestion-frontend-eight.vercel.app',
    'http://localhost:4200'
  ],
  credentials: true
}));

app.use(express.json());

app.get('/debug/env', (_req, res) => {
  res.json({
    dbHost: process.env.DB_HOST,
    dbName: process.env.DB_NAME,
    hasJwtSecret: !!process.env.JWT_SECRET,
    trustProxy: app.get('trust proxy'),
  });
});

app.get('/debug/db-tables', async (_req, res) => {
  try {
    const { pool } = await import('./config/db.js');
    const [tables] = await pool.query('SHOW TABLES');
    const [usuarios] = await pool.query('SELECT COUNT(*) AS total FROM usuarios');
    const [auditoria] = await pool.query('SELECT COUNT(*) AS total FROM login_auditoria');
    res.json({
      database: process.env.DB_NAME,
      tables: tables.map(t => Object.values(t)[0]),
      usuarios_count: usuarios[0].total,
      login_auditoria_count: auditoria[0].total,
    });
  } catch (e) {
    res.status(500).json({ error: e.message, code: e.code });
  }
});

app.get('/', (_req, res) => res.json({ ok: true }));
app.use('/api/auth', authRoutes);
app.use('/api/kpi', kpiRoutes);
app.use('/api/sla', slaRoutes);
app.use('/api/tickets', ticketRoutes);
app.use('/api/usuarios', usuariosRoutes);

export default app;