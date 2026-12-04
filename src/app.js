import express from 'express';
import cors from 'cors';
import authRoutes from './routes/auth.routes.js';
import kpiRoutes from './routes/kpi.routes.js';
import slaRoutes from './routes/sla.routes.js';
import ticketRoutes from './routes/ticket.routes.js';
import usuariosRoutes from './routes/usuarios.routes.js';

const app = express();

// Render usa un proxy inverso (Cloudflare). Sin esto, express-rate-limit falla.
app.set('trust proxy', 1);

// CORS: permitir Vercel y localhost
app.use(cors({
  origin: [
    'https://gestion-frontend-flame.vercel.app',
    'https://gestion-frontend-eight.vercel.app',
    'http://localhost:4200'
  ],
  credentials: true
}));

app.use(express.json());

// Endpoint temporal de debug (borrar despues de verificar)
app.get('/debug/env', (_req, res) => {
  res.json({
    dbHost: process.env.DB_HOST,
    dbPort: process.env.DB_PORT,
    dbUser: process.env.DB_USER,
    dbName: process.env.DB_NAME,
    hasJwtSecret: !!process.env.JWT_SECRET,
    jwtSecretLength: process.env.JWT_SECRET ? process.env.JWT_SECRET.length : 0,
    jwtExpires: process.env.JWT_EXPIRES_IN || process.env.JWT_EXPIRES || null,
  });
});

app.get('/', (_req, res) => res.json({ ok: true }));
app.use('/api/auth', authRoutes);
app.use('/api/kpi', kpiRoutes);
app.use('/api/sla', slaRoutes);
app.use('/api/tickets', ticketRoutes);
app.use('/api/usuarios', usuariosRoutes);

export default app;