-- ════════════════════════════════════════════════════════════════════════════
-- AquaDam Control · PASO 4 (opcional en bases ya creadas): dispositivos de campo   (RF-15)
--
-- Sitio (embalse) → Dispositivo (equipo físico con clave propia) → Canal (sensor que le pertenece).
-- La CLAVE del dispositivo NO se guarda: se deriva de INGEST_HMAC_SECRET + id + clave_version (rotar = subir la versión).
-- Es idempotente: se puede ejecutar varias veces. En una base nueva lo ejecuta crear_todo.psql / Docker.
-- ════════════════════════════════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS dispositivos (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  codigo         varchar(40) NOT NULL UNIQUE,
  nombre         varchar(120) NOT NULL,
  tipo           varchar(12) NOT NULL CHECK (tipo IN ('SENSOR','ESTACION','ACTUADOR','GENERICO')),
  estado         varchar(10) NOT NULL DEFAULT 'ACTIVO' CHECK (estado IN ('ACTIVO','REVOCADO')),
  embalse_id     uuid NOT NULL REFERENCES embalses(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  clave_version  integer NOT NULL DEFAULT 1 CHECK (clave_version >= 1),
  ultima_senal   timestamp(3),
  registrado_por uuid NOT NULL REFERENCES usuarios(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  creado_en      timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  revocado_en    timestamp(3),
  CONSTRAINT chk_dispositivo_revocado CHECK ((estado = 'REVOCADO') = (revocado_en IS NOT NULL))
);
-- Ajustes remotos (paso 5 de la guía): el equipo los descarga firmados; config_version sube con cada cambio.
ALTER TABLE dispositivos ADD COLUMN IF NOT EXISTS configuracion jsonb NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE dispositivos ADD COLUMN IF NOT EXISTS config_version integer NOT NULL DEFAULT 1;
CREATE INDEX IF NOT EXISTS dispositivos_embalse_id_idx ON dispositivos (embalse_id);

-- Un sensor pertenece a un solo dispositivo (así un equipo no puede enviar lecturas de un canal ajeno).
CREATE TABLE IF NOT EXISTS dispositivo_sensores (
  dispositivo_id uuid NOT NULL REFERENCES dispositivos(id) ON UPDATE CASCADE ON DELETE CASCADE,
  sensor_id      uuid NOT NULL UNIQUE REFERENCES sensores_nivel(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  PRIMARY KEY (dispositivo_id, sensor_id)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON dispositivos, dispositivo_sensores TO aquadam;

-- Permiso nuevo para ADMIN e INGENIERO (no se duplica si ya está).
UPDATE roles SET permisos = permisos || '["DISPOSITIVOS_GESTIONAR"]'::jsonb
 WHERE codigo IN ('ADMIN', 'INGENIERO') AND NOT permisos @> '["DISPOSITIVOS_GESTIONAR"]'::jsonb;

-- Permiso para ajustar equipos sin poder registrarlos ni revocarlos.
UPDATE roles SET permisos = permisos || '["DISPOSITIVOS_CONFIGURAR"]'::jsonb
 WHERE codigo IN ('ADMIN', 'INGENIERO', 'OPERADOR') AND NOT permisos @> '["DISPOSITIVOS_CONFIGURAR"]'::jsonb;
