// backend/src/middlewares/auth.middleware.js
import jwt from 'jsonwebtoken';

export const verifyToken = (req, res, next) => {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;

  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('🔍 verifyToken →', req.method, req.originalUrl);
  console.log('   Authorization header:', header ? header.slice(0, 40) + '...' : '❌ AUSENTE');
  console.log('   Token extraído:', token ? token.slice(0, 30) + '...' : '❌ null');
  console.log('   JWT_SECRET configurado:', process.env.JWT_SECRET ? '✅ sí' : '❌ NO');

  if (!token) {
    console.log('   → 401: sin token');
    return res.status(401).json({ message: 'Token requerido' });
  }

  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET);
    console.log('   → ✅ token válido, user:', req.user.email);
    next();
  } catch (err) {
    console.log('   → ❌ 403:', err.name, '-', err.message);
    return res.status(403).json({ message: 'Token inválido o expirado' });
  }
};