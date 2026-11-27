import { Router } from 'express';
import {
  listar, obtener, crear, actualizar, eliminar, eliminarDefinitivo
} from '../controllers/usuarios.controller.js';
import { verifyToken } from '../middlewares/auth.middleware.js';
import { requireRole } from '../middlewares/role.middleware.js';

const router = Router();
router.use(verifyToken);

router.get('/', listar);
router.get('/:id', obtener);

// Solo admin puede crear/editar/eliminar
router.post('/', requireRole('admin'), crear);
router.put('/:id', requireRole('admin'), actualizar);
router.delete('/:id', requireRole('admin'), eliminar);
router.delete('/:id/hard', requireRole('admin'), eliminarDefinitivo);

export default router;