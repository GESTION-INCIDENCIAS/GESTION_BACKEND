import { pool } from '../config/db.js';

export const getSLA = async (req, res) => {
  const { dias = 30 } = req.query;
  const [[r]] = await pool.query(
    `SELECT SUM(CASE WHEN cumplio_sla = 1 THEN 1 ELSE 0 END) AS en_plazo,
            SUM(CASE WHEN cumplio_sla = 0 THEN 1 ELSE 0 END) AS vencidos
     FROM tickets WHERE fecha_apertura >= DATE_SUB(NOW(), INTERVAL ? DAY)`,
    [dias]
  );
  const en = Number(r.en_plazo) || 0, ve = Number(r.vencidos) || 0, total = en + ve;
  res.json({ en_plazo: en, vencidos: ve, total, porcentaje: total ? ((en/total)*100).toFixed(1) : 0 });
};

export const tiempos = async (_req, res) => {
  const [rows] = await pool.query(
    `SELECT CONCAT('Nivel ', nivel) AS label,
            ROUND(AVG(tiempo_atencion_horas),2) AS value
     FROM tickets WHERE tiempo_atencion_horas IS NOT NULL
     GROUP BY nivel ORDER BY nivel`
  );
  res.json(rows);
};