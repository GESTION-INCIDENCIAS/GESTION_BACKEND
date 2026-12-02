import { Router } from 'express';
import { getSLA, tiempos } from '../controllers/sla.controller.js';
import { verifyToken } from '../middlewares/auth.middleware.js';

const router = Router();

router.use(verifyToken);

router.get('/', getSLA);
router.get('/tiempos', tiempos);

export default router;