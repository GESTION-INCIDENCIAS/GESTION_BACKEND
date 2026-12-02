import { Router } from 'express';
import {
  evolucion, listar, crear, catalogos, actualizar, detalle,
} from '../controllers/ticket.controller.js';
import { verifyToken } from '../middlewares/auth.middleware.js';
import { requireRole } from '../middlewares/role.middleware.js';

const router = Router();


router.use(verifyToken);

// Después las rutas
router.get('/', listar);
router.get('/evolucion', evolucion);
router.get('/catalogos', catalogos);
router.get('/:id', detalle);

router.post('/', requireRole('viewer', 'analista', 'admin'), crear);
router.put('/:id', requireRole('analista', 'admin'), actualizar);

export default router;