import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { pool } from '../config/db.js';

const MAX_INTENTOS = 5;
const MINUTOS_BLOQUEO = 15;

const registrarAuditoria = async (email, req, exito, motivo = null) => {
  try {
    await pool.query(
      `INSERT INTO login_auditoria (email, ip, user_agent, exito, motivo)
       VALUES (?, ?, ?, ?, ?)`,
      [
        email,
        req.ip || null,
        (req.headers['user-agent'] || '').slice(0, 255),
        exito ? 1 : 0,
        motivo,
      ]
    );
  } catch (e) {
    console.error('No se pudo registrar auditoria:', e.message);
  }
};

export const login = async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ message: 'Email y contrasena requeridos' });
  }

  try {
    const [rows] = await pool.query(
      'SELECT * FROM usuarios WHERE email = ? AND activo = 1 LIMIT 1',
      [email]
    );

    if (!rows.length) {
      await registrarAuditoria(email, req, false, 'usuario_no_existe');
      return res.status(401).json({ message: 'Credenciales invalidas' });
    }

    const user = rows[0];

    if (user.bloqueado_hasta && new Date(user.bloqueado_hasta) > new Date()) {
      const restante = Math.ceil(
        (new Date(user.bloqueado_hasta) - new Date()) / 60000
      );
      await registrarAuditoria(email, req, false, 'cuenta_bloqueada');
      return res.status(423).json({
        message: `Cuenta bloqueada. Intenta en ${restante} minuto(s).`,
      });
    }

    const match = await bcrypt.compare(password, user.password_hash);

    if (!match) {
      const nuevosIntentos = (user.intentos_fallidos || 0) + 1;

      if (nuevosIntentos >= MAX_INTENTOS) {
        const bloqueadoHasta = new Date(Date.now() + MINUTOS_BLOQUEO * 60000);
        await pool.query(
          'UPDATE usuarios SET intentos_fallidos = ?, bloqueado_hasta = ? WHERE id = ?',
          [nuevosIntentos, bloqueadoHasta, user.id]
        );
        await registrarAuditoria(email, req, false, 'bloqueo_por_intentos');
        return res.status(423).json({
          message: `Cuenta bloqueada por ${MINUTOS_BLOQUEO} minutos por exceso de intentos.`,
        });
      }

      await pool.query(
        'UPDATE usuarios SET intentos_fallidos = ? WHERE id = ?',
        [nuevosIntentos, user.id]
      );
      await registrarAuditoria(email, req, false, 'password_incorrecta');
      return res.status(401).json({
        message: `Credenciales invalidas. Intento ${nuevosIntentos} de ${MAX_INTENTOS}.`,
      });
    }

    await pool.query(
      'UPDATE usuarios SET intentos_fallidos = 0, bloqueado_hasta = NULL, ultimo_login = NOW() WHERE id = ?',
      [user.id]
    );
    await registrarAuditoria(email, req, true, null);

    const token = jwt.sign(
      { id: user.id, email: user.email, rol: user.rol, nombre: user.nombre },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES || '8h' }
    );

    res.json({
      token,
      user: {
        id: user.id,
        nombre: user.nombre,
        email: user.email,
        rol: user.rol,
      },
    });
  } catch (e) {
    console.error('Error en login:', e);
    res.status(500).json({ message: 'Error interno del servidor' });
  }
};

export const me = async (req, res) => {
  try {
    const [rows] = await pool.query(
      'SELECT id, nombre, email, rol FROM usuarios WHERE id = ?',
      [req.user.id]
    );
    if (!rows.length) {
      return res.status(404).json({ message: 'Usuario no encontrado' });
    }
    res.json(rows[0]);
  } catch (e) {
    res.status(500).json({ message: 'Error interno del servidor' });
  }
};