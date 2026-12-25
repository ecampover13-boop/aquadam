-- AquaDam Control · PASO 6 (opcional en bases ya creadas): verificación en dos pasos   (RFC-001, tabla 16)
--
-- Segundo factor TOTP (RFC 6238) por usuario. El secreto se guarda CIFRADO (AES-256-GCM, clave MFA_CLAVE_CIFRADO).
-- Los códigos de recuperación se guardan como hash SHA-256 y son de un solo uso.
-- Es idempotente: se puede ejecutar varias veces. En una base nueva lo ejecuta crear_todo.psql / Docker.
-- ════════════════════════════════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS mfa_tokens (
  usuario_id           uuid PRIMARY KEY REFERENCES usuarios(id) ON UPDATE CASCADE ON DELETE CASCADE,
  secreto_cifrado      text NOT NULL,
  confirmado_en        timestamp(3),
  ultimo_paso          bigint NOT NULL DEFAULT 0 CHECK (ultimo_paso >= 0),
  fallos               integer NOT NULL DEFAULT 0 CHECK (fallos >= 0),
  bloqueado_hasta      timestamp(3),
  verificado_hasta     timestamp(3),
  codigos_recuperacion jsonb NOT NULL DEFAULT '[]'::jsonb,
  version              integer NOT NULL DEFAULT 0,
  creado_en            timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  -- Sin confirmar no puede haber una verificación vigente
  CONSTRAINT chk_mfa_verificado CHECK (verificado_hasta IS NULL OR confirmado_en IS NOT NULL)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON mfa_tokens TO aquadam;

UPDATE roles SET permisos = permisos || '["MFA_RESTABLECER"]'::jsonb
 WHERE codigo = 'ADMIN' AND NOT permisos @> '["MFA_RESTABLECER"]'::jsonb;
