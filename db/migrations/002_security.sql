USE gestion_incidencias;

ALTER TABLE usuarios
  ADD COLUMN intentos_fallidos TINYINT DEFAULT 0,
  ADD COLUMN bloqueado_hasta DATETIME NULL,
  ADD COLUMN ultimo_login DATETIME NULL;

CREATE TABLE IF NOT EXISTS login_auditoria (
  id INT AUTO_INCREMENT PRIMARY KEY,
  email VARCHAR(150) NOT NULL,
  ip VARCHAR(45),
  user_agent VARCHAR(255),
  exito TINYINT NOT NULL,
  motivo VARCHAR(120),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_email (email),
  INDEX idx_fecha (created_at)
);