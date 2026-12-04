import express from 'express';
import cors from 'cors';
import authRoutes from './routes/auth.routes.js';
import kpiRoutes from './routes/kpi.routes.js';
import slaRoutes from './routes/sla.routes.js';
import ticketRoutes from './routes/ticket.routes.js';
import usuariosRoutes from './routes/usuarios.routes.js';

const app = express();

// CORS: permitir Vercel y localhost
app.use(cors({
  origin: [
    'https://gestion-frontend-flame.vercel.app',   // <-- el correcto
    'https://gestion-frontend-eight.vercel.app',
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