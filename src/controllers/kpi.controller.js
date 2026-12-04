import { pool } from '../config/db.js';

// Helper: filtro por rol (viewer solo ve sus tickets)
function filtroRol(req) {
  if (req.user.rol === 'viewer') {
    return {
      sql: 'AND (t.creado_por = ? OR t.solicitante_id = ?)',
      params: [req.user.id, req.user.id],
    };
  }
  return { sql: '', params: [] };
}

// ============ RESUMEN ============
export const getKPIs = async (req, res) => {
  try {
    const { dias = 30 } = req.query;
    const f = filtroRol(req);

    const [[totales]] = await pool.query(
      `SELECT
         COUNT(*) AS total,
         SUM(CASE WHEN estado IN ('Resuelto','Cerrado') THEN 1 ELSE 0 END) AS atendidos,
         SUM(CASE WHEN estado IN ('Abierto','En Proceso') THEN 1 ELSE 0 END) AS pendientes
       FROM tickets t
       WHERE t.fecha_apertura >= DATE_SUB(NOW(), INTERVAL ? DAY)
       ${f.sql}`,
      [dias, ...f.params]
    );

    res.json({
      total: Number(totales.total) || 0,
      atendidos: Number(totales.atendidos) || 0,
      pendientes: Number(totales.pendientes) || 0,
      tasa_resolucion: totales.total
        ? ((totales.atendidos / totales.total) * 100).toFixed(1)
        : '0',
    });
  } catch (e) {
    console.error('getKPIs:', e);
    res.status(500).json({ error: e.message });
  }
};

// ============ POR APLICATIVO ============
export const getIncidentesPorAplicativo = async (req, res) => {
  try {
    const { dias = 30 } = req.query;
    const f = filtroRol(req);

    const [rows] = await pool.query(
      `SELECT a.nombre AS label, COUNT(*) AS value
       FROM tickets t
       JOIN aplicativos a ON a.id = t.aplicativo_id
       WHERE t.fecha_apertura >= DATE_SUB(NOW(), INTERVAL ? DAY)
       ${f.sql}
       GROUP BY a.id, a.nombre
       ORDER BY value DESC`,
      [dias, ...f.params]
    );

    res.json(rows);
  } catch (e) {
    console.error('getIncidentesPorAplicativo:', e);
    res.status(500).json({ error: e.message });
  }
};

// ============ POR CATEGORÍA ============
export const getIncidentesPorCategoria = async (req, res) => {
  try {
    const { dias = 30 } = req.query;
    const f = filtroRol(req);

    const [rows] = await pool.query(
      `SELECT c.nombre AS label, c.color, COUNT(*) AS value
       FROM tickets t
       JOIN categorias c ON c.id = t.categoria_id
       WHERE t.fecha_apertura >= DATE_SUB(NOW(), INTERVAL ? DAY)
       ${f.sql}
       GROUP BY c.id, c.nombre, c.color
       ORDER BY value DESC`,
      [dias, ...f.params]
    );

    res.json(rows);
  } catch (e) {
    console.error('getIncidentesPorCategoria:', e);
    res.status(500).json({ error: e.message });
  }
};

// ============ POR SEDE ============
export const getIncidentesPorSede = async (req, res) => {
  try {
    const { dias = 30 } = req.query;
    const f = filtroRol(req);

    const [rows] = await pool.query(
      `SELECT s.nombre AS label, COUNT(*) AS value
       FROM tickets t
       JOIN sedes s ON s.id = t.sede_id
       WHERE t.fecha_apertura >= DATE_SUB(NOW(), INTERVAL ? DAY)
       ${f.sql}
       GROUP BY s.id, s.nombre
       ORDER BY value DESC`,
      [dias, ...f.params]
    );

    res.json(rows);
  } catch (e) {
    console.error('getIncidentesPorSede:', e);
    res.status(500).json({ error: e.message });
  }
};