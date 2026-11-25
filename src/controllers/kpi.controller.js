import { pool } from '../config/db.js';

export const getKPIs = async (req, res) => {
  try {
    const { dias = 30 } = req.query;

    const [[totales]] = await pool.query(
      `SELECT 
         COUNT(*) AS total,
         SUM(CASE WHEN estado IN ('Resuelto','Cerrado') THEN 1 ELSE 0 END) AS atendidos,
         SUM(CASE WHEN estado IN ('Abierto','En Proceso') THEN 1 ELSE 0 END) AS pendientes
       FROM tickets
       WHERE fecha_apertura >= DATE_SUB(NOW(), INTERVAL ? DAY)`,
      [dias]
    );

    res.json({
      total: Number(totales.total) || 0,
      atendidos: Number(totales.atendidos) || 0,
      pendientes: Number(totales.pendientes) || 0,
      tasa_resolucion: totales.total
        ? ((totales.atendidos / totales.total) * 100).toFixed(1)
        : 0,
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
};

export const getIncidentesPorAplicativo = async (req, res) => {
  try {
    const { dias = 30 } = req.query;
    const [rows] = await pool.query(
      `SELECT a.nombre AS label, COUNT(*) AS value
       FROM tickets t
       JOIN aplicativos a ON a.id = t.aplicativo_id
       WHERE t.fecha_apertura >= DATE_SUB(NOW(), INTERVAL ? DAY)
       GROUP BY a.id
       ORDER BY value DESC`,
      [dias]
    );
    res.json(rows);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
};

export const getIncidentesPorCategoria = async (req, res) => {
  try {
    const { dias = 30 } = req.query;
    const [rows] = await pool.query(
      `SELECT c.nombre AS label, c.color, COUNT(*) AS value
       FROM tickets t
       JOIN categorias c ON c.id = t.categoria_id
       WHERE t.fecha_apertura >= DATE_SUB(NOW(), INTERVAL ? DAY)
       GROUP BY c.id`,
      [dias]
    );
    res.json(rows);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
};

export const getIncidentesPorSede = async (req, res) => {
  try {
    const { dias = 30 } = req.query;
    const [rows] = await pool.query(
      `SELECT s.nombre AS label, COUNT(*) AS value
       FROM tickets t
       JOIN sedes s ON s.id = t.sede_id
       WHERE t.fecha_apertura >= DATE_SUB(NOW(), INTERVAL ? DAY)
       GROUP BY s.id`,
      [dias]
    );
    res.json(rows);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
};