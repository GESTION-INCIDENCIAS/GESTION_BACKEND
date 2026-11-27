import bcrypt from 'bcryptjs';
import { pool } from '../config/db.js';

// GET /api/usuarios  (listar con paginación + filtro)
export const listar = async (req, res) => {
  try {
    const { page = 1, limit = 20, rol, activo, search } = req.query;
    const offset = (Number(page) - 1) * Number(limit);
    const cond = [], params = [];

    if (rol) { cond.push('rol = ?'); params.push(rol); }
    if (activo !== undefined) { cond.push('activo = ?'); params.push(Number(activo)); }
    if (search) {
      cond.push('(nombre LIKE ? OR email LIKE ?)');
      params.push(`%${search}%`, `%${search}%`);
    }
    const where = cond.length ? `WHERE ${cond.join(' AND ')}` : '';

    const [rows] = await pool.query(
      `SELECT id, nombre, email, rol, activo, created_at
       FROM usuarios ${where}
       ORDER BY id DESC
       LIMIT ? OFFSET ?`,
      [...params, Number(limit), offset]
    );
    const [[{ total }]] = await pool.query(
      `SELECT COUNT(*) total FROM usuarios ${where}`, params
    );
    res.json({ data: rows, total: Number(total), page: Number(page), limit: Number(limit) });
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
};

// GET /api/usuarios/:id
export const obtener = async (req, res) => {
  try {
    const [rows] = await pool.query(
      'SELECT id, nombre, email, rol, activo, created_at FROM usuarios WHERE id = ?',
      [req.params.id]
    );
    if (!rows.length) return res.status(404).json({ message: 'Usuario no encontrado' });
    res.json(rows[0]);
  } catch (e) { res.status(500).json({ message: e.message }); }
};

// POST /api/usuarios
export const crear = async (req, res) => {
  try {
    const { nombre, email, password, rol = 'analista', activo = 1 } = req.body;
    if (!nombre || !email || !password)
      return res.status(400).json({ message: 'nombre, email y password son obligatorios' });

    const [exists] = await pool.query('SELECT id FROM usuarios WHERE email = ?', [email]);
    if (exists.length) return res.status(409).json({ message: 'El email ya está registrado' });

    const hash = await bcrypt.hash(password, 10);
    const [r] = await pool.query(
      'INSERT INTO usuarios (nombre, email, password_hash, rol, activo) VALUES (?,?,?,?,?)',
      [nombre, email, hash, rol, Number(activo)]
    );
    res.status(201).json({ id: r.insertId, nombre, email, rol, activo: Number(activo) });
  } catch (e) { res.status(500).json({ message: e.message }); }
};

// PUT /api/usuarios/:id
export const actualizar = async (req, res) => {
  try {
    const { nombre, email, rol, activo, password } = req.body;
    const campos = [], params = [];

    if (nombre)   { campos.push('nombre = ?'); params.push(nombre); }
    if (email)    { campos.push('email = ?');  params.push(email); }
    if (rol)      { campos.push('rol = ?');    params.push(rol); }
    if (activo !== undefined) { campos.push('activo = ?'); params.push(Number(activo)); }
    if (password) {
      const hash = await bcrypt.hash(password, 10);
      campos.push('password_hash = ?'); params.push(hash);
    }

    if (!campos.length) return res.status(400).json({ message: 'Nada para actualizar' });

    params.push(req.params.id);
    const [r] = await pool.query(
      `UPDATE usuarios SET ${campos.join(', ')} WHERE id = ?`, params
    );
    if (!r.affectedRows) return res.status(404).json({ message: 'Usuario no encontrado' });
    res.json({ message: 'Actualizado', id: Number(req.params.id) });
  } catch (e) { res.status(500).json({ message: e.message }); }
};

// DELETE /api/usuarios/:id  (soft delete)
export const eliminar = async (req, res) => {
  try {
    const [r] = await pool.query(
      'UPDATE usuarios SET activo = 0 WHERE id = ?', [req.params.id]
    );
    if (!r.affectedRows) return res.status(404).json({ message: 'Usuario no encontrado' });
    res.json({ message: 'Usuario desactivado' });
  } catch (e) { res.status(500).json({ message: e.message }); }
};

// DELETE /api/usuarios/:id/hard  (borrado real, solo admin)
export const eliminarDefinitivo = async (req, res) => {
  try {
    const [r] = await pool.query('DELETE FROM usuarios WHERE id = ?', [req.params.id]);
    if (!r.affectedRows) return res.status(404).json({ message: 'Usuario no encontrado' });
    res.json({ message: 'Usuario eliminado' });
  } catch (e) { res.status(500).json({ message: e.message }); }
};