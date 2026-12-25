-- AquaDam Control · PASO 5 (opcional en bases ya creadas): emergencia estructural   (REQ-C02)
--
-- Una emergencia declarada sobre un embalse habilita maniobras de emergencia: hasta 80 % sin evacuación confirmada.
-- Cada maniobra de emergencia sigue exigiendo simulación vigente (RN-05) y un segundo ingeniero (RN-06).
-- Análisis y decisiones D-1 a D-4: docs/05-modelo-formal/incidente-req-c02.md
-- Es idempotente: se puede ejecutar varias veces. En una base nueva lo ejecuta crear_todo.psql / Docker.
-- ════════════════════════════════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS emergencias_estructurales (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  embalse_id            uuid NOT NULL REFERENCES embalses(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  justificacion         varchar(500) NOT NULL CHECK (char_length(justificacion) >= 20),
  declarada_por         uuid NOT NULL REFERENCES usuarios(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  declarada_en          timestamp(3) NOT NULL,
  caduca_en             timestamp(3) NOT NULL,
  levantada_por         uuid REFERENCES usuarios(id) ON UPDATE CASCADE ON DELETE SET NULL,
  levantada_en          timestamp(3),
  motivo_levantamiento  varchar(500),
  version               integer NOT NULL DEFAULT 0,
  CONSTRAINT chk_emergencia_caducidad CHECK (caduca_en > declarada_en),
  CONSTRAINT chk_emergencia_levantada CHECK ((levantada_en IS NULL) = (levantada_por IS NULL))
);
CREATE INDEX IF NOT EXISTS emergencias_embalse_idx ON emergencias_estructurales (embalse_id, declarada_en DESC);

-- Una maniobra de emergencia apunta a la emergencia que la habilita (NULL = maniobra ordinaria).
ALTER TABLE maniobras_compuertas ADD COLUMN IF NOT EXISTS emergencia_id uuid
  REFERENCES emergencias_estructurales(id) ON UPDATE CASCADE ON DELETE RESTRICT;

-- Respaldo en la base de las reglas REQ-C02: sin emergencia, nunca más de 40 % sin pasar por el dominio; con ella, nunca más de 80 %.
-- (La evacuación confirmada vive en otro módulo, por eso aquí solo se acota el tope absoluto de emergencia.)
DO $$ BEGIN
  ALTER TABLE maniobras_compuertas ADD CONSTRAINT chk_maniobra_emergencia_tope
    CHECK (emergencia_id IS NULL OR apertura_objetivo_pct > 40);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

GRANT SELECT, INSERT, UPDATE ON emergencias_estructurales TO aquadam;

UPDATE roles SET permisos = permisos || '["EMERGENCIA_GESTIONAR"]'::jsonb
 WHERE codigo IN ('ADMIN', 'INGENIERO') AND NOT permisos @> '["EMERGENCIA_GESTIONAR"]'::jsonb;
