# Modelo de datos — AquaDam Control

Elemento de configuración: CI-ARQ-01 (junto con `arquitectura.md`). Fuente: `apps/api/database/01_estructura.sql` y las ampliaciones `03_dispositivos.sql`, `04_emergencia.sql` y `05_mfa.sql`. Motor: PostgreSQL con PostGIS. La base no se crea con `prisma migrate`: se crea con esos archivos SQL.

Se comprobó contra la base en ejecución el 2026-12-30: tiene **19 tablas de la aplicación** (las 15 de `01_estructura.sql` más `dispositivos`, `dispositivo_sensores`, `emergencias_estructurales` y `mfa_tokens`) y la tabla `spatial_ref_sys` que crea PostGIS.

Cubre el apartado 14.4 del documento del curso («base de datos con modelo documentado y restricciones de integridad pertinentes») y RNF-03 (integridad).

## 1. Diagrama entidad-relación

Se muestran las columnas clave de cada tabla (claves, relaciones, estados y los campos que sostienen una regla de negocio); las columnas completas están en el SQL. Los tipos enumerados (`EstadoManiobra`, `EstadoAlerta`, etc.) se declaran al inicio de `01_estructura.sql`.

```mermaid
erDiagram
  roles ||--o{ usuarios : "tiene"
  usuarios ||--o| mfa_tokens : "segundo factor"
  embalses ||--o{ compuertas : "controla"
  embalses ||--o{ sensores_nivel : "mide"
  embalses ||--o{ umbrales_alerta : "define"
  embalses ||--o{ zonas_riesgo : "amenaza"
  embalses ||--o{ planes_contingencia : "tiene"
  embalses ||--o{ dispositivos : "aloja"
  embalses ||--o{ emergencias_estructurales : "declara"
  sensores_nivel ||--o{ lecturas_hidrologicas : "registra"
  dispositivos ||--o{ dispositivo_sensores : "agrupa"
  sensores_nivel ||--o| dispositivo_sensores : "pertenece a"
  compuertas ||--o{ maniobras_compuertas : "recibe"
  emergencias_estructurales |o--o{ maniobras_compuertas : "habilita"
  usuarios ||--o{ maniobras_compuertas : "solicita"
  usuarios |o--o{ maniobras_compuertas : "autoriza"
  usuarios ||--o{ dispositivos : "registra"
  usuarios ||--o{ emergencias_estructurales : "declara"
  zonas_riesgo ||--o{ alertas_evacuacion : "recibe"
  usuarios ||--o{ alertas_evacuacion : "emite"
  usuarios ||--o{ ciudadanos_suscritos : "se suscribe"
  usuarios ||--o{ reportes_ciudadanos : "envía"
  usuarios ||--o{ inspecciones_campo : "ejecuta"
  sensores_nivel |o--o{ inspecciones_campo : "inspeccionado"
  compuertas |o--o{ inspecciones_campo : "inspeccionada"

  roles {
    uuid id PK
    enum codigo UK "VISITANTE CIUDADANO OPERADOR INGENIERO ADMIN"
    jsonb permisos
  }
  usuarios {
    uuid id PK
    string email UK "en minúsculas"
    text password_hash "Argon2id"
    uuid rol_id FK
    enum estado "ACTIVO BLOQUEADO SUSPENDIDO"
    int intentos_fallidos
    int token_version "invalida sesiones"
    int version "bloqueo optimista"
  }
  mfa_tokens {
    uuid usuario_id PK, FK
    text secreto_cifrado
    timestamp confirmado_en
    bigint ultimo_paso "evita reutilizar un código"
    timestamp verificado_hasta
  }
  embalses {
    uuid id PK
    string codigo UK
    numeric cota_coronacion_m
    numeric cota_critica_m
    jsonb curva_cota_volumen
  }
  compuertas {
    uuid id PK
    uuid embalse_id FK
    int apertura_pct "0 a 100 (RN-01)"
    enum estado "OPERATIVA EN_MANIOBRA FUERA_SERVICIO"
    int version "bloqueo optimista"
  }
  sensores_nivel {
    uuid id PK
    uuid embalse_id FK
    enum tipo
    enum estado
    numeric salto_maximo "RN-09"
  }
  lecturas_hidrologicas {
    bigint id PK
    uuid sensor_id FK
    timestamp ts "UK con sensor_id"
    numeric valor
    enum calidad "VALIDA SOSPECHOSA DESCARTADA"
  }
  umbrales_alerta {
    uuid id PK
    uuid embalse_id FK
    enum nivel "VERDE AMARILLO NARANJA ROJO"
    numeric valor_min_m
    numeric valor_max_m
  }
  maniobras_compuertas {
    uuid id PK
    uuid compuerta_id FK
    int apertura_objetivo_pct
    enum estado "SOLICITADA a EJECUTADA, REQUIERE_MANUAL"
    uuid idempotency_key UK
    uuid solicitada_por FK
    uuid autorizada_por FK "distinta de quien solicita (RN-06)"
    uuid emergencia_id FK "REQ-C02"
    int version
  }
  emergencias_estructurales {
    uuid id PK
    uuid embalse_id FK
    string justificacion "mínimo 20 caracteres"
    timestamp declarada_en
    timestamp caduca_en
    timestamp levantada_en
  }
  zonas_riesgo {
    uuid id PK
    uuid embalse_id FK
    enum nivel_riesgo
    int poblacion_estimada
    geometry geom "Polygon 4326"
    jsonb rutas_evacuacion
  }
  alertas_evacuacion {
    uuid id PK
    uuid zona_id FK
    enum estado "EMITIDA CONFIRMADA CERRADA CANCELADA"
    uuid emitida_por FK
    timestamp emitida_en
    timestamp confirmada_en "base de M-06"
    int enviados
    int entregados
  }
  ciudadanos_suscritos {
    uuid id PK
    uuid usuario_id FK
    geometry ubicacion "Point 4326"
    int radio_m "100 a 50000"
    bool activo
  }
  reportes_ciudadanos {
    uuid id PK
    uuid usuario_id FK
    geometry ubicacion
    enum estado "RECIBIDO VALIDADO DESCARTADO"
    uuid validado_por FK
  }
  inspecciones_campo {
    uuid id PK
    uuid operador_id FK
    uuid sensor_id FK
    uuid compuerta_id FK
    jsonb checklist
    uuid maniobra_id "sin clave foránea"
  }
  planes_contingencia {
    uuid id PK
    uuid embalse_id FK
    enum nivel_activacion
    enum estado "BORRADOR VIGENTE ACTIVADO CERRADO"
    uuid activado_por FK
  }
  dispositivos {
    uuid id PK
    string codigo UK
    string tipo "SENSOR ESTACION ACTUADOR GENERICO"
    string estado "ACTIVO REVOCADO"
    uuid embalse_id FK
    int clave_version "rotación de la clave HMAC"
    uuid registrado_por FK
  }
  dispositivo_sensores {
    uuid dispositivo_id PK, FK
    uuid sensor_id PK, FK, UK "un sensor, un dispositivo"
  }
  audit_logs {
    uuid id PK
    bigint secuencia UK
    uuid actor_id "sin clave foránea"
    string accion
    string entidad
    enum resultado "OK DENEGADO ERROR"
    char hash_previo "cadena SHA-256"
    char hash UK
  }
```

`audit_logs` queda aislada en el diagrama a propósito: no tiene claves foráneas, de modo que la bitácora se conserva aunque se suspenda o cambie un usuario (guarda el nombre y el rol del actor tal como eran en ese momento).

## 2. Restricciones de integridad que sostienen las reglas de negocio

Todas están en la base de datos, no solo en la aplicación, para que ninguna ruta de código pueda saltárselas (RNF-03).

| Restricción | Tabla | Qué impide | Regla o requisito |
|---|---|---|---|
| `chk_compuerta_apertura` | `compuertas` | Apertura fuera de 0 a 100 % | RN-01 |
| `chk_maniobra_apertura_obj` y `_ant` | `maniobras_compuertas` | Objetivo o apertura anterior fuera de 0 a 100 % | RN-01 |
| `chk_segregacion` | `maniobras_compuertas` | Que quien solicita una maniobra la autorice | RN-06 |
| `uq_maniobra_activa_por_compuerta` (índice único parcial) | `maniobras_compuertas` | Dos maniobras activas sobre la misma compuerta | RN-03, TC-1193 |
| `idempotency_key` única | `maniobras_compuertas` | Duplicar una solicitud reenviada | RNF-03 |
| `chk_maniobra_emergencia_tope` | `maniobras_compuertas` | Una maniobra de emergencia con apertura de 40 % o menos | REQ-C02 |
| `chk_emergencia_caducidad` y `chk_emergencia_levantada` | `emergencias_estructurales` | Caducidad anterior a la declaración; levantar sin quién lo levantó | REQ-C02 |
| `chk_cotas` | `embalses` | Cotas incoherentes (mínima, crítica, coronación) | RNF-03 |
| `chk_sensor_rango` | `sensores_nivel` | Rango invertido o salto máximo no positivo | RN-09 |
| `UNIQUE (sensor_id, ts)` | `lecturas_hidrologicas` | Que un reenvío duplique una lectura | RF-15 |
| `chk_entregas` | `alertas_evacuacion` | Más entregados que enviados | RN-10 |
| `chk_radio` | `ciudadanos_suscritos` | Radio fuera de 100 a 50 000 m | RF-13 |
| `chk_email_minusculas` y `email` único | `usuarios` | Correos duplicados por mayúsculas | RF-03 |
| `chk_dispositivo_revocado` | `dispositivos` | Estado revocado sin fecha, o fecha sin estar revocado | RF-15 |
| `chk_mfa_verificado` | `mfa_tokens` | Verificación vigente sin segundo factor confirmado | RFC-001 |
| `sensor_id` único en `dispositivo_sensores` | `dispositivo_sensores` | Un sensor asignado a dos dispositivos | RF-15 |
| Disparador `trg_audit_logs_no_update` y `REVOKE UPDATE, DELETE` | `audit_logs` | Modificar o borrar la bitácora, incluso desde la aplicación | RF-10 |
| `ON DELETE RESTRICT` en casi todas las claves foráneas | todas | Borrar un registro del que dependen otros | RNF-03 |

Bloqueo optimista: las tablas con columna `version` (`usuarios`, `compuertas`, `maniobras_compuertas`, `alertas_evacuacion`, `emergencias_estructurales`, `mfa_tokens`) rechazan una escritura hecha sobre una versión vieja.

## 3. Limitaciones del modelo

- `inspecciones_campo.maniobra_id` guarda el identificador de una maniobra pero **no tiene clave foránea** (la columna se declaró sin referencia en `01_estructura.sql`). La integridad de ese vínculo depende de la aplicación.
- `audit_logs.actor_id` no tiene clave foránea, por el motivo explicado arriba; es una decisión, no un olvido.
- El diagrama se escribió a mano a partir del SQL; no se genera automáticamente. Si el SQL cambia, este archivo debe actualizarse (la tabla de la sección 2 se puede comprobar contra el SQL con `git grep -n "CONSTRAINT" apps/api/database`).
