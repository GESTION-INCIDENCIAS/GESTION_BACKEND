// backend/src/middlewares/rateLimit.middleware.js
import rateLimit from 'express-rate-limit';

export const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,         
  max: 5,                            
  message: {
    message: 'Demasiados intentos de login. Espera 15 minutos.',
  },
  standardHeaders: true,
  legacyHeaders: false,
});

export const apiLimiter = rateLimit({
  windowMs: 60 * 1000,               
  max: 120,                          
  message: { message: 'Demasiadas peticiones. Reduce la velocidad.' },
  standardHeaders: true,
  legacyHeaders: false,
});