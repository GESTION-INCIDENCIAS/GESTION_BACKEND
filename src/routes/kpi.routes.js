import { Router } from 'express';
import {
  getKPIs,
  getIncidentesPorAplicativo,
  getIncidentesPorCategoria,
  getIncidentesPorSede,
} from '../controllers/kpi.controller.js';
import { evolucion } from '../controllers/ticket.controller.js';
import { verifyToken } from '../middlewares/auth.middleware.js';

const router = Router();


router.use(verifyToken);

router.get('/resumen',        getKPIs);
router.get('/por-aplicativo', getIncidentesPorAplicativo);
router.get('/por-categoria',  getIncidentesPorCategoria);
router.get('/por-sede',       getIncidentesPorSede);
router.get('/evolucion',      evolucion);

export default router;