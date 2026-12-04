import express from 'express';
import cors from 'cors';
import authRoutes from './routes/auth.routes.js';
import kpiRoutes from './routes/kpi.routes.js';
import slaRoutes from './routes/sla.routes.js';
import ticketRoutes from './routes/ticket.routes.js';
import usuariosRoutes from './routes/usuarios.routes.js';

const app = express();

app.set('trust proxy', 1);

app.use(cors({
  origin: [
    'https://gestion-frontend-flame.vercel.app',
    'https://gestion-frontend-eight.vercel.app',
    'http://localhost:4200'
  ],
  credentials: true
}));

app.use(express.json());

// =====================================================
// DEBUG (borrar despues)
// =====================================================
app.get('/debug/env', (_req, res) => {
  res.json({
    dbHost: process.env.DB_HOST,
    dbName: process.env.DB_NAME,
    hasJwtSecret: !!process.env.JWT_SECRET,
    trustProxy: app.get('trust proxy'),
  });
});

app.get('/debug/db-tables', async (_req, res) => {
  try {
    const { pool } = await import('./config/db.js');
    const [tables] = await pool.query('SHOW TABLES');
    const [usuarios] = await pool.query('SELECT COUNT(*) AS total FROM usuarios');
    const [auditoria] = await pool.query('SELECT COUNT(*) AS total FROM login_auditoria');
    res.json({
      database: process.env.DB_NAME,
      tables: tables.map(t => Object.values(t)[0]),
      usuarios_count: usuarios[0].total,
      login_auditoria_count: auditoria[0].total,
    });
  } catch (e) {
    res.status(500).json({ error: e.message, code: e.code });
  }
});

app.get('/debug/init-db', async (_req, res) => {
  try {
    const { pool } = await import('./config/db.js');
    const steps = [];

    const tables = [
      `CREATE TABLE IF NOT EXISTS usuarios (
        id INT AUTO_INCREMENT PRIMARY KEY,
        nombre VARCHAR(120) NOT NULL,
        email VARCHAR(150) NOT NULL UNIQUE,
        password_hash VARCHAR(255) NOT NULL,
        rol ENUM('admin','analista','viewer') DEFAULT 'analista',
        activo TINYINT DEFAULT 1,
        intentos_fallidos TINYINT DEFAULT 0,
        bloqueado_hasta DATETIME NULL,
        ultimo_login DATETIME NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )`,
      `CREATE TABLE IF NOT EXISTS login_auditoria (
        id INT AUTO_INCREMENT PRIMARY KEY,
        email VARCHAR(150) NOT NULL,
        ip VARCHAR(64),
        user_agent VARCHAR(500),
        exito TINYINT NOT NULL,
        motivo VARCHAR(120),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_email (email),
        INDEX idx_fecha (created_at)
      )`,
      `CREATE TABLE IF NOT EXISTS aplicativos (
        id INT AUTO_INCREMENT PRIMARY KEY,
        nombre VARCHAR(100) NOT NULL UNIQUE,
        activo TINYINT DEFAULT 1
      )`,
      `CREATE TABLE IF NOT EXISTS categorias (
        id INT AUTO_INCREMENT PRIMARY KEY,
        nombre VARCHAR(80) NOT NULL UNIQUE,
        color VARCHAR(20) DEFAULT '#3b82f6'
      )`,
      `CREATE TABLE IF NOT EXISTS sedes (
        id INT AUTO_INCREMENT PRIMARY KEY,
        nombre VARCHAR(100) NOT NULL UNIQUE
      )`,
      `CREATE TABLE IF NOT EXISTS analistas (
        id INT AUTO_INCREMENT PRIMARY KEY,
        nombre VARCHAR(120) NOT NULL,
        email VARCHAR(150) UNIQUE,
        nivel TINYINT NOT NULL,
        activo TINYINT DEFAULT 1
      )`,
      `CREATE TABLE IF NOT EXISTS tickets (
        id INT AUTO_INCREMENT PRIMARY KEY,
        codigo VARCHAR(20) NOT NULL UNIQUE,
        titulo VARCHAR(200) NOT NULL,
        aplicativo_id INT NOT NULL,
        categoria_id INT NOT NULL,
        sede_id INT NOT NULL,
        analista_id INT NULL,
        creado_por INT NULL,
        solicitante_id INT NULL,
        origen ENUM('PORTAL','MONITOREO','CORREO','CHATBOT','IMPORTACION','API') DEFAULT 'PORTAL',
        nivel TINYINT NOT NULL DEFAULT 1,
        prioridad ENUM('Baja','Media','Alta','Crítica') DEFAULT 'Media',
        estado ENUM('Abierto','En Proceso','Resuelto','Cerrado','Cancelado') DEFAULT 'Abierto',
        sla_horas INT NOT NULL DEFAULT 8,
        fecha_apertura DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        fecha_cierre DATETIME NULL,
        cumplio_sla TINYINT DEFAULT NULL,
        tiempo_atencion_horas DECIMAL(10,2) NULL,
        CONSTRAINT fk_ticket_app FOREIGN KEY (aplicativo_id) REFERENCES aplicativos(id),
        CONSTRAINT fk_ticket_cat FOREIGN KEY (categoria_id) REFERENCES categorias(id),
        CONSTRAINT fk_ticket_sede FOREIGN KEY (sede_id) REFERENCES sedes(id),
        CONSTRAINT fk_ticket_analista FOREIGN KEY (analista_id) REFERENCES analistas(id),
        CONSTRAINT fk_ticket_creador FOREIGN KEY (creado_por) REFERENCES usuarios(id),
        CONSTRAINT fk_ticket_solicitante FOREIGN KEY (solicitante_id) REFERENCES usuarios(id)
      )`,
      `CREATE TABLE IF NOT EXISTS tickets_historial (
        id INT AUTO_INCREMENT PRIMARY KEY,
        ticket_id INT NOT NULL,
        usuario_id INT NOT NULL,
        accion ENUM('CREADO','ASIGNADO','ESTADO_CAMBIADO','COMENTADO','CERRADO','REABIERTO') NOT NULL,
        valor_anterior VARCHAR(255) NULL,
        valor_nuevo VARCHAR(255) NULL,
        comentario TEXT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (ticket_id) REFERENCES tickets(id) ON DELETE CASCADE,
        FOREIGN KEY (usuario_id) REFERENCES usuarios(id)
      )`,
      `CREATE TABLE IF NOT EXISTS sla_reglas (
        id INT AUTO_INCREMENT PRIMARY KEY,
        prioridad ENUM('Baja','Media','Alta','Crítica') NOT NULL,
        categoria_id INT NULL,
        horas_objetivo INT NOT NULL,
        horas_alerta INT NOT NULL DEFAULT 0,
        activo TINYINT DEFAULT 1,
        FOREIGN KEY (categoria_id) REFERENCES categorias(id)
      )`,
    ];

    for (const sql of tables) {
      await pool.query(sql);
    }
    steps.push('9 tablas creadas/verificadas');

    const hash = '$2a$10$CYT6Yx2Gs/u5LZ0o044S0uwe5Iv99BeW.LGOa7tqM9d4cMefkT5K2';
    await pool.query(
      `INSERT IGNORE INTO usuarios (nombre, email, password_hash, rol, activo) VALUES
       ('Admin User', 'admin@empresa.com', ?, 'admin', 1),
       ('Ana Torres Rios', 'atorres@empresa.com', ?, 'analista', 1),
       ('Luis Mendoza Paz', 'lmendoza@empresa.com', ?, 'analista', 1),
       ('Sofia Ramos Vega', 'sramos@empresa.com', ?, 'viewer', 1),
       ('Diego Castro Gil', 'dcastro@empresa.com', ?, 'admin', 1),
       ('Maria Paredes Lujan', 'mparedes@empresa.com', ?, 'analista', 1),
       ('Pedro Silva Rojas', 'psilva@empresa.com', ?, 'analista', 0),
       ('Lucia Vega Castro', 'lvega@empresa.com', ?, 'viewer', 1),
       ('Carlos Rios Mena', 'crios@empresa.com', ?, 'analista', 1),
       ('Elena Vargas Soto', 'evargas@empresa.com', ?, 'viewer', 1)`,
      [hash, hash, hash, hash, hash, hash, hash, hash, hash, hash]
    );
    steps.push('10 usuarios insertados/verificados');

    const [count] = await pool.query('SELECT COUNT(*) AS total FROM usuarios');
    const [tbls] = await pool.query('SHOW TABLES');

    res.json({
      ok: true,
      host: process.env.DB_HOST,
      database: process.env.DB_NAME,
      tables: tbls.map(t => Object.values(t)[0]),
      usuarios_count: count[0].total,
      steps,
    });
  } catch (e) {
    res.status(500).json({
      ok: false,
      error: e.message,
      code: e.code,
    });
  }
});

// =====================================================
// RUTAS
// =====================================================
app.get('/', (_req, res) => res.json({ ok: true }));
app.use('/api/auth', authRoutes);
app.use('/api/kpi', kpiRoutes);
app.use('/api/sla', slaRoutes);
app.use('/api/tickets', ticketRoutes);
app.use('/api/usuarios', usuariosRoutes);

// 👇 ESTA LINEA FALTABA
export default app;