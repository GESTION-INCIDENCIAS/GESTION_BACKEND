import { pool } from '../config/db.js';

export const evolucion = async (_req, res) => {
  const [rows] = await pool.query(
    `SELECT MONTH(fecha_apertura) AS mes, YEAR(fecha_apertura) AS anio, COUNT(*) AS value
     FROM tickets WHERE fecha_apertura >= DATE_SUB(NOW(), INTERVAL 24 MONTH)
     GROUP BY anio, mes ORDER BY anio, mes`
  );
  const meses = ['Ene','Feb','Mar','Abr','May','Jun','Jul','Ago','Sep','Oct','Nov','Dic'];
  const years = [...new Set(rows.map(r => r.anio))];
  const anioActual = new Date().getFullYear();
  const mesActual = new Date().getMonth() + 1;

  const datasets = years.map((y, i) => ({
    label: `Incidentes ${y}`,
    data: meses.map((_, idx) => {
      // El año en curso no debe pintar meses futuros
      if (y === anioActual && idx + 1 > mesActual) return null;
      const r = rows.find(x => x.anio === y && x.mes === idx + 1);
      return r ? r.value : 0;
    }),
    borderColor: i === 0 ? '#cbd5e1' : '#2563eb',
    borderDash: i === 0 ? [5, 5] : [],
    borderWidth: i === 0 ? 2 : 3,
    tension: 0.4,
    fill: i !== 0,
    backgroundColor: i !== 0 ? 'rgba(37,99,235,0.1)' : 'transparent',
    spanGaps: true,
  }));

  res.json({ labels: meses, datasets });
};

export const listar = async (req, res) => {
  try {
    const { page = 1, limit = 20, estado, search } = req.query;
    const offset = (Number(page) - 1) * Number(limit);

    const cond = [];
    const params = [];
    if (estado) { cond.push('t.estado = ?'); params.push(estado); }
    if (search) {
      cond.push('(t.codigo LIKE ? OR t.titulo LIKE ?)');
      params.push(`%${search}%`, `%${search}%`);
    }
    const where = cond.length ? `WHERE ${cond.join(' AND ')}` : '';

    const [rows] = await pool.query(
      `SELECT t.*, a.nombre AS aplicativo, c.nombre AS categoria, s.nombre AS sede
       FROM tickets t
       JOIN aplicativos a ON a.id = t.aplicativo_id
       JOIN categorias c ON c.id = t.categoria_id
       JOIN sedes s ON s.id = t.sede_id
       ${where}
       ORDER BY t.fecha_apertura DESC
       LIMIT ? OFFSET ?`,
      [...params, Number(limit), offset]
    );

    // COUNT con los mismos JOINs para que el WHERE siempre sea válido
    const [[{ total }]] = await pool.query(
      `SELECT COUNT(*) AS total
       FROM tickets t
       JOIN aplicativos a ON a.id = t.aplicativo_id
       JOIN categorias c ON c.id = t.categoria_id
       JOIN sedes s ON s.id = t.sede_id
       ${where}`,
      params
    );

    res.json({ data: rows, total, page: Number(page), limit: Number(limit) });
  } catch (err) {
    console.error('listar tickets:', err);
    res.status(500).json({ error: 'Error al listar tickets' });
  }
};