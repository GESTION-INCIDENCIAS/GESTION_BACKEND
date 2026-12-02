import { pool } from '../config/db.js';

// ============ HELPERS ============
async function generarCodigo() {
  const [[row]] = await pool.query(
    `SELECT COALESCE(MAX(CAST(SUBSTRING(codigo, 4) AS UNSIGNED)), 0) AS ultimo
     FROM tickets WHERE codigo LIKE 'TK-%'`
  );
  return `TK-${String(row.ultimo + 1).padStart(5, '0')}`;
}

async function calcularSla(prioridad, categoriaId) {
  const [[regla]] = await pool.query(
    `SELECT horas_objetivo FROM sla_reglas
     WHERE prioridad = ? AND activo = 1
       AND (categoria_id = ? OR categoria_id IS NULL)
     ORDER BY categoria_id DESC
     LIMIT 1`,
    [prioridad, categoriaId]
  );
  return regla?.horas_objetivo ?? 8;
}

// ============ EVOLUCIÓN (filtra por rol) ============
export const evolucion = async (req, res) => {
  try {
    const esViewer = req.user.rol === 'viewer';
    const filtro = esViewer ? 'AND (creado_por = ? OR solicitante_id = ?)' : '';
    const params = esViewer ? [req.user.id, req.user.id] : [];

    const [rows] = await pool.query(
      `SELECT MONTH(fecha_apertura) AS mes, YEAR(fecha_apertura) AS anio, COUNT(*) AS value
       FROM tickets
       WHERE fecha_apertura >= DATE_SUB(NOW(), INTERVAL 24 MONTH) ${filtro}
       GROUP BY anio, mes ORDER BY anio, mes`,
      params
    );

    const meses = ['Ene','Feb','Mar','Abr','May','Jun','Jul','Ago','Sep','Oct','Nov','Dic'];
    const years = [...new Set(rows.map(r => r.anio))];
    const anioActual = new Date().getFullYear();
    const mesActual = new Date().getMonth() + 1;

    const datasets = years.map((y, i) => ({
      label: `Incidentes ${y}`,
      data: meses.map((_, idx) => {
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
  } catch (err) {
    console.error('evolucion:', err);
    res.status(500).json({ error: 'Error al obtener evolución' });
  }
};

// ============ LISTAR (filtra por rol) ============
export const listar = async (req, res) => {
  try {
    const { page = 1, limit = 20, estado, search } = req.query;
    const offset = (Number(page) - 1) * Number(limit);

    const cond = [];
    const params = [];

    // viewer solo ve SUS tickets
    if (req.user.rol === 'viewer') {
      cond.push('(t.creado_por = ? OR t.solicitante_id = ?)');
      params.push(req.user.id, req.user.id);
    }

    if (estado) { cond.push('t.estado = ?'); params.push(estado); }
    if (search) {
      cond.push('(t.codigo LIKE ? OR t.titulo LIKE ?)');
      params.push(`%${search}%`, `%${search}%`);
    }
    const where = cond.length ? `WHERE ${cond.join(' AND ')}` : '';

    // analista ve primero los no asignados
    const ordenRol = req.user.rol === 'analista'
      ? 't.analista_id IS NULL DESC,'
      : '';

    const [rows] = await pool.query(
      `SELECT t.*,
              a.nombre AS aplicativo,
              c.nombre AS categoria,
              s.nombre AS sede,
              uc.nombre AS creador,
              us.nombre AS solicitante,
              ua.nombre AS analista_nombre
       FROM tickets t
       JOIN aplicativos a  ON a.id = t.aplicativo_id
       JOIN categorias c   ON c.id = t.categoria_id
       JOIN sedes s        ON s.id = t.sede_id
       LEFT JOIN usuarios  uc ON uc.id = t.creado_por
       LEFT JOIN usuarios  us ON us.id = t.solicitante_id
       LEFT JOIN analistas ua ON ua.id = t.analista_id
       ${where}
       ORDER BY ${ordenRol} t.fecha_apertura DESC
       LIMIT ? OFFSET ?`,
      [...params, Number(limit), offset]
    );

    const [[{ total }]] = await pool.query(
      `SELECT COUNT(*) AS total
       FROM tickets t
       JOIN aplicativos a ON a.id = t.aplicativo_id
       JOIN categorias c  ON c.id = t.categoria_id
       JOIN sedes s       ON s.id = t.sede_id
       ${where}`,
      params
    );

    res.json({ data: rows, total, page: Number(page), limit: Number(limit) });
  } catch (err) {
    console.error('listar tickets:', err);
    res.status(500).json({ error: 'Error al listar tickets' });
  }
};

// ============ CATÁLOGOS (para selects del formulario) ============
export const catalogos = async (_req, res) => {
  try {
    const [aplicativos] = await pool.query(
      `SELECT id, nombre FROM aplicativos WHERE activo = 1 ORDER BY nombre`
    );
    const [categorias] = await pool.query(
      `SELECT id, nombre, color FROM categorias ORDER BY nombre`
    );
    const [sedes] = await pool.query(
      `SELECT id, nombre FROM sedes ORDER BY nombre`
    );
    const [analistas] = await pool.query(
      `SELECT id, nombre, nivel FROM analistas WHERE activo = 1 ORDER BY nombre`
    );
    res.json({ aplicativos, categorias, sedes, analistas });
  } catch (err) {
    console.error('catalogos:', err);
    res.status(500).json({ error: 'Error al obtener catálogos' });
  }
};

// ============ CREAR TICKET ============
export const crear = async (req, res) => {
  const conn = await pool.getConnection();
  try {
    const {
      titulo, aplicativo_id, categoria_id, sede_id,
      prioridad, descripcion, solicitante_id,
    } = req.body;

    // 1. Validaciones
    if (!titulo || titulo.trim().length < 5) {
      return res.status(400).json({ error: 'Título inválido (mín. 5 caracteres)' });
    }
    if (!aplicativo_id || !categoria_id || !sede_id) {
      return res.status(400).json({ error: 'Faltan catálogos obligatorios' });
    }
    if (!['Baja', 'Media', 'Alta', 'Crítica'].includes(prioridad)) {
      return res.status(400).json({ error: 'Prioridad inválida' });
    }

    // 2. Verificar catálogos
    const [[app]] = await conn.query(
      `SELECT id FROM aplicativos WHERE id = ? AND activo = 1`, [aplicativo_id]
    );
    const [[cat]] = await conn.query(
      `SELECT id FROM categorias WHERE id = ?`, [categoria_id]
    );
    const [[sede]] = await conn.query(
      `SELECT id FROM sedes WHERE id = ?`, [sede_id]
    );
    if (!app || !cat || !sede) {
      return res.status(400).json({ error: 'Aplicativo, categoría o sede no válidos' });
    }

    await conn.beginTransaction();

    // 3. Código + SLA
    const codigo = await generarCodigo();
    const slaHoras = await calcularSla(prioridad, categoria_id);

    // 4. solicitante: viewer siempre es él mismo; admin/analista pueden elegir
    const solicitanteFinal = req.user.rol === 'viewer'
      ? req.user.id
      : (solicitante_id ?? req.user.id);

    // 5. Insertar ticket
    const [ins] = await conn.query(
      `INSERT INTO tickets
        (codigo, titulo, aplicativo_id, categoria_id, sede_id,
         analista_id, creado_por, solicitante_id, nivel,
         prioridad, estado, sla_horas, fecha_apertura, origen)
       VALUES (?, ?, ?, ?, ?, NULL, ?, ?, 1, ?, 'Abierto', ?, NOW(), 'PORTAL')`,
      [codigo, titulo.trim(), aplicativo_id, categoria_id, sede_id,
       req.user.id, solicitanteFinal, prioridad, slaHoras]
    );

    // 6. Auditoría
    await conn.query(
      `INSERT INTO tickets_historial (ticket_id, usuario_id, accion, valor_nuevo)
       VALUES (?, ?, 'CREADO', ?)`,
      [ins.insertId, req.user.id, JSON.stringify({ prioridad, sla_horas: slaHoras })]
    );

    // 7. Descripción inicial
    if (descripcion && descripcion.trim()) {
      await conn.query(
        `INSERT INTO tickets_historial (ticket_id, usuario_id, accion, comentario)
         VALUES (?, ?, 'COMENTADO', ?)`,
        [ins.insertId, req.user.id, descripcion.trim()]
      );
    }

    await conn.commit();

    // 8. Notificación
    notificarAdmin({
      codigo, titulo: titulo.trim(), prioridad,
      creador: req.user.email ?? 'N/A',
    }).catch((e) => console.error('notificarAdmin:', e.message));

    res.status(201).json({
      ok: true,
      id: ins.insertId,
      codigo,
      sla_horas: slaHoras,
      mensaje: `Ticket ${codigo} creado. SLA: ${slaHoras} horas.`,
    });
  } catch (err) {
    await conn.rollback();
    console.error('crear ticket:', err);
    res.status(500).json({ error: 'Error al crear ticket' });
  } finally {
    conn.release();
  }
};

// ============ ACTUALIZAR (analista/admin) ============
export const actualizar = async (req, res) => {
  const { id } = req.params;
  const { estado, analista_id } = req.body;

  const conn = await pool.getConnection();
  try {
    const [[ticket]] = await conn.query(
      `SELECT id, estado, analista_id FROM tickets WHERE id = ?`, [id]
    );
    if (!ticket) return res.status(404).json({ error: 'Ticket no encontrado' });

    await conn.beginTransaction();

    if (estado && estado !== ticket.estado) {
      const esCierre = ['Resuelto', 'Cerrado'].includes(estado);
      await conn.query(
        `UPDATE tickets SET
           estado = ?,
           fecha_cierre = ${esCierre ? 'NOW()' : 'NULL'},
           tiempo_atencion_horas = ${esCierre
             ? 'ROUND(TIMESTAMPDIFF(MINUTE, fecha_apertura, NOW())/60, 2)'
             : 'tiempo_atencion_horas'},
           cumplio_sla = ${esCierre
             ? 'IF(TIMESTAMPDIFF(HOUR, fecha_apertura, NOW()) <= sla_horas, 1, 0)'
             : 'cumplio_sla'}
         WHERE id = ?`,
        [estado, id]
      );
      await conn.query(
        `INSERT INTO tickets_historial
           (ticket_id, usuario_id, accion, valor_anterior, valor_nuevo)
         VALUES (?, ?, 'ESTADO_CAMBIADO', ?, ?)`,
        [id, req.user.id, ticket.estado, estado]
      );
    }

    if (analista_id && analista_id !== ticket.analista_id) {
      await conn.query(`UPDATE tickets SET analista_id = ? WHERE id = ?`, [analista_id, id]);
      await conn.query(
        `INSERT INTO tickets_historial
           (ticket_id, usuario_id, accion, valor_anterior, valor_nuevo)
         VALUES (?, ?, 'ASIGNADO', ?, ?)`,
        [id, req.user.id, String(ticket.analista_id ?? ''), String(analista_id)]
      );
    }

    await conn.commit();
    res.json({ ok: true });
  } catch (err) {
    await conn.rollback();
    console.error('actualizar ticket:', err);
    res.status(500).json({ error: 'Error al actualizar ticket' });
  } finally {
    conn.release();
  }
};

// ============ DETALLE (un ticket con historial) ============
export const detalle = async (req, res) => {
  try {
    const { id } = req.params;

    const [[ticket]] = await pool.query(
      `SELECT t.*,
              a.nombre AS aplicativo,
              c.nombre AS categoria,
              s.nombre AS sede,
              uc.nombre AS creador,
              us.nombre AS solicitante,
              ua.nombre AS analista_nombre
       FROM tickets t
       JOIN aplicativos a  ON a.id = t.aplicativo_id
       JOIN categorias c   ON c.id = t.categoria_id
       JOIN sedes s        ON s.id = t.sede_id
       LEFT JOIN usuarios  uc ON uc.id = t.creado_por
       LEFT JOIN usuarios  us ON us.id = t.solicitante_id
       LEFT JOIN analistas ua ON ua.id = t.analista_id
       WHERE t.id = ?`,
      [id]
    );

    if (!ticket) return res.status(404).json({ error: 'Ticket no encontrado' });

    // viewer solo puede ver los suyos
    if (req.user.rol === 'viewer'
        && ticket.creado_por !== req.user.id
        && ticket.solicitante_id !== req.user.id) {
      return res.status(403).json({ error: 'No puedes ver este ticket' });
    }

    const [historial] = await pool.query(
      `SELECT h.*, u.nombre AS usuario
       FROM tickets_historial h
       JOIN usuarios u ON u.id = h.usuario_id
       WHERE h.ticket_id = ?
       ORDER BY h.created_at ASC`,
      [id]
    );

    res.json({ ticket, historial });
  } catch (err) {
    console.error('detalle ticket:', err);
    res.status(500).json({ error: 'Error al obtener detalle' });
  }
};

// ============ NOTIFICACIÓN (stub) ============
async function notificarAdmin({ codigo, titulo, prioridad, creador }) {
  console.log(`📧 [NOTIF] Nuevo ticket ${codigo} | ${prioridad} | ${titulo} | por ${creador}`);
}