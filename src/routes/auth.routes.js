// backend/src/routes/auth.routes.js
import { Router } from 'express';
import { login, me } from '../controllers/auth.controller.js';
import { verifyToken } from '../middlewares/auth.middleware.js';
import { loginLimiter } from '../middlewares/rateLimit.middleware.js';

const router = Router();

router.post('/login', loginLimiter, login);
router.get('/me', verifyToken, me);

export default router;