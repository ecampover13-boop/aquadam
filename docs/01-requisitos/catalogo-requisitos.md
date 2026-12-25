# Catálogo de requisitos — AquaDam Control

Elemento de configuración: **CI-REQ-01** · Estado: borrador para LB-1

Cada ID de este catálogo aparece en el código (`@req`), en los nombres de los tests (`[RN-02]`),
en los commits y en la interfaz (`appReq`). `pnpm trace:matrix` recorre el repositorio y genera la
matriz de trazabilidad a partir de esas marcas.

## 1. Requisitos funcionales

| ID | Requisito | Implementación en AquaDam | Módulo | Crit. |
|---|---|---|---|---|
| RF-01 | Autenticación | Login/logout, Argon2id, JWT 15 min + refresh rotativo en cookie httpOnly | identity-access | Alta |
| RF-02 | Autorización | 5 roles (VISITANTE, CIUDADANO, OPERADOR, INGENIERO, ADMIN), permisos verificados en el backend | identity-access | Alta |
| RF-03 | Usuarios | Alta, edición, suspensión, bloqueo y desbloqueo, cambio de rol | identity-access | Media |
| RF-04 | Procesos de negocio | P1 ingesta y semáforo · P2 maniobra remota · P3 apertura manual · P4 alerta de evacuación · P5 simulación de caudales · P6 reporte ciudadano · P7 inspección de campo · P8 plan de contingencia | varios | Alta |
| RF-05 | Reglas de negocio | RN-01 … RN-14 (sección 3) | varios | Alta |
| RF-06 | Proceso crítico | Maniobra de compuertas de alivio (P2 + P3) | gate-control | **Crítica** |
| RF-07 | Trazabilidad | IDs en código, tests, commits y UI; matriz generada | transversal | Alta |
| RF-08 | Validaciones | Esquemas Zod compartidos (`@aquadam/contracts`) en web, móvil y API | transversal | Alta |
| RF-09 | Errores | Filtro global: `{codigo, mensaje, traceId}`, sin trazas; transacciones con rollback | platform | Alta |
| RF-10 | Auditoría | `audit_logs` con cadena de hashes SHA-256 y verificación de integridad | audit | Alta |
| RF-11 | Consultas | Series de lecturas por rango, historial de maniobras filtrable, auditoría filtrable | hydrology, gate-control, audit | Media |
| RF-12 | Reportes | Panel de indicadores: maniobras, disponibilidad de sensores, latencia de alertas; exportación CSV | reports (web) | Media |
| RF-13 | Notificaciones | Push geolocalizado a ciudadanos; aviso al operador cuando se requiere apertura manual | risk-alerting | Alta |
| RF-14 | Integración | Pronóstico de precipitación (Open-Meteo) con timeout, circuit breaker y caché; push (Expo/FCM) | hydrology, risk-alerting | Media |
| RF-15 | Dispositivos de campo | Registro Sitio → Dispositivo → Canal; clave HMAC propia por equipo, rotación y revocación; el equipo solo envía datos de sus canales; ESP32 de referencia | device-registry | Alta |

## 2. Requisitos no funcionales

| ID | Atributo | Meta verificable |
|---|---|---|
| RNF-01 | Seguridad | Matriz de riesgos (docs/02-seguridad) con controles implementados y probados |
| RNF-02 | Confidencialidad | Datos personales y ubicación de ciudadanos visibles solo para INGENIERO/ADMIN |
| RNF-03 | Integridad | Bloqueo optimista en compuertas, transacción única maniobra + auditoría, cadena de hashes |
| RNF-04 | Disponibilidad | API crítica ≥ 99,5 % mensual, medida con `/health/live` cada 30 s |
| RNF-05 | Confiabilidad | MTTF, MTTR, MTBF por componente, calculados desde `apps/simulator/out/fallos.csv` y los registros de salud |
| RNF-06 | Rendimiento | Semáforo público p95 < 300 ms con 200 VU; ingesta p95 < 200 ms; alerta push entregada en < 60 s |
| RNF-07 | Usabilidad | El ingeniero completa una maniobra en ≤ 4 pasos y < 90 s; SUS ≥ 70 |
| RNF-08 | Compatibilidad web | Chromium y Firefox actuales; 360 px a 1920 px |
| RNF-09 | Compatibilidad móvil | Android 10+ (fase móvil) |
| RNF-10 | Mantenibilidad | Hexagonal verificada por dependency-cruiser en CI |
| RNF-11 | Trazabilidad | 100 % de requisitos críticos con al menos un test enlazado |
| RNF-12 | Recuperación | Sin ACK del actuador en 30 s → la maniobra pasa a apertura manual y se notifica al operador |
| RNF-13 | Evidencia | Cada ejecución de CI publica un paquete con commit, ambiente y resultados |

## 3. Reglas de negocio

| ID | Regla | Dónde se impone |
|---|---|---|
| RN-01 | La apertura de una compuerta es un entero entre 0 y 100 % | `AperturaPct` (dominio) + `CHECK` en BD + esquema Zod |
| **RN-02** | **Una apertura objetivo mayor a 40 % exige evacuación confirmada en las zonas aguas abajo** (= REQ-C01). Se verifica al solicitar, al autorizar y al ejecutar. **Excepción REQ-C02:** una maniobra de emergencia, con la emergencia declarada y vigente, puede llegar a 80 % sin evacuación (nunca más) | `LimiteAperturaPolicy` (`exigirAperturaSegura`) |
| RN-03 | Solo una maniobra activa por compuerta | caso de uso + índice único parcial en BD |
| RN-04 | Una maniobra no puede variar la apertura más de 20 puntos, y el objetivo debe ser distinto de la apertura actual (`SIN_CAMBIO_DE_APERTURA`). En una maniobra de emergencia el paso máximo es de 80 puntos (REQ-C02) | `PasoMaximoPolicy` |
| RN-05 | Para autorizar se requiere una simulación de menos de 15 minutos | `SimulacionVigentePolicy` |
| RN-06 | Quien solicita una maniobra no puede autorizarla | `SegregacionPolicy` |
| RN-07 | Las lecturas de sensores en FALLA o MANTENIMIENTO no cuentan para el semáforo | `SemaforoCalculator` |
| RN-08 | Toda transición de una maniobra se audita en la misma transacción | casos de uso + `UnitOfWork` |
| RN-09 | Lectura fuera del rango físico del sensor → DESCARTADA; salto mayor al permitido → SOSPECHOSA | `Lectura` (dominio) |
| RN-10 | Una alerta de evacuación se confirma solo con ≥ 80 % de entregas o con justificación escrita | `AlertaEvacuacion` |
| RN-11 | Cinco intentos de login fallidos bloquean la cuenta 15 minutos | `Usuario` |
| RN-12 | Un usuario no puede cambiar su propio rol ni su propio estado | `GestionUsuariosPolicy` |
| RN-13 | Una compuerta FUERA_SERVICIO no admite maniobras remotas | `Compuerta` |
| RN-14 | Sin ACK del actuador en N segundos la maniobra pasa a REQUIERE_MANUAL | `VigilarManiobrasService` |

## 4. Requisitos críticos con criterios de aceptación

### REQ-C01 / RN-02 — Límite de apertura sin evacuación
- **Given** una compuerta al 30 % y una zona aguas abajo sin alerta de evacuación confirmada
- **When** un ingeniero solicita llevarla al 45 %
- **Then** la solicitud se rechaza con `APERTURA_EXCEDE_LIMITE_SIN_EVACUACION`, la compuerta sigue al 30 % y el intento queda auditado.

### RN-06 — Segregación de funciones
- **Given** una maniobra solicitada y simulada por el ingeniero A
- **When** el ingeniero A intenta autorizarla
- **Then** se rechaza con `SEGREGACION_FUNCIONES` y la maniobra sigue SIMULADA.

### REQ-C02 — Apertura de emergencia (excepción acotada a REQ-C01)
- **Given** una compuerta cerrada, sin evacuación confirmada y una emergencia estructural declarada y vigente en su embalse
- **When** un ingeniero solicita una maniobra de emergencia al 80 %, otro ingeniero la autoriza tras una simulación vigente y se ejecuta
- **Then** la compuerta llega a 80 %, todo queda auditado y la emergencia no autoriza nada por sí sola; sin emergencia vigente, o por encima de 80 %, se rechaza con `EMERGENCIA_NO_VIGENTE` o `APERTURA_EXCEDE_TOPE_EMERGENCIA`.

### RN-14 / RNF-12 — Recuperación ante fallo del actuador
- **Given** una maniobra EN_EJECUCION cuyo actuador no responde
- **When** pasan 30 s sin ACK
- **Then** la maniobra pasa a REQUIERE_MANUAL, la compuerta queda EN_MANIOBRA y se notifica al operador de campo.

## 5. Requisitos reservados para incidentes y cambios impuestos

| ID | Estado | Nota |
|---|---|---|
| REQ-C02 | Implementado (incidente posterior a LB-1; va en la línea base LB-2) | Apertura de emergencia al 80 % por riesgo de colapso estructural. Análisis y decisiones D-1 a D-4 en `docs/05-modelo-formal/incidente-req-c02.md` |
| RFC-001 | Implementado (cambio de emergencia; va en la línea base LB-2) | MFA (TOTP, RFC 6238) obligatoria para solicitar, autorizar y ejecutar maniobras y declarar emergencias; códigos de recuperación; ventana de verificación de 10 min; bloqueo tras 5 fallos; restablecimiento solo por ADMIN. Agrega la tabla `mfa_tokens` (`05_mfa.sql`) → LB-2 |
