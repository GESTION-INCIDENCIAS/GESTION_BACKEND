import express from 'express';
import cors from 'cors';
import authRoutes from './routes/auth.routes.js';
import kpiRoutes from './routes/kpi.routes.js';
import slaRoutes from './routes/sla.routes.js';
import ticketRoutes from './routes/ticket.routes.js';
import usuariosRoutes from './routes/usuarios.routes.js';   // ⬅️ NUEVO

const app = express();
app.use(cors());
app.use(express.json());

app.get('/', (_req, res) => res.json({ ok: true }));
app.use('/api/auth', authRoutes);
app.use('/api/kpi', kpiRoutes);
app.use('/api/sla', slaRoutes);
app.use('/api/tickets', ticketRoutes);
app.use('/api/usuarios', usuariosRoutes);   // ⬅️ NUEVO

export default app;