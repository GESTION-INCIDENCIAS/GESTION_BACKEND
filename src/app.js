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
    'https://gestion-frontend-ten.vercel.app',      // 👈 NUEVO (el actual)
    'https://gestion-frontend-flame.vercel.app',    // anterior
    'https://gestion-frontend-eight.vercel.app',    // anterior
    'https://gestion-frontend.vercel.app',          // por si acaso
    'http://localhost:4200'
  ],
  credentials: true
}));

app.use(express.json());

app.get('/', (_req, res) => res.json({ ok: true }));
app.use('/api/auth', authRoutes);
app.use('/api/kpi', kpiRoutes);
app.use('/api/sla', slaRoutes);
app.use('/api/tickets', ticketRoutes);
app.use('/api/usuarios', usuariosRoutes);

export default app;