// backend/src/routes/ticket.routes.js
import { Router } from 'express';
import { evolucion, listar } from '../controllers/ticket.controller.js';
import { verifyToken } from '../middlewares/auth.middleware.js';

const router = Router();
router.use(verifyToken);
router.get('/', listar);
router.get('/evolucion', evolucion);

export default router;