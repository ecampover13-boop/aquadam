# Arquitectura — AquaDam Control

Elemento de configuración: **CI-ARQ-01** · Modelo de datos (diagrama entidad-relación y restricciones de integridad): [`modelo-datos.md`](modelo-datos.md)

## 1. Vista de contenedores

```mermaid
flowchart LR
  subgraph Clientes
    WEB[Web Angular<br/>consola + portal público]
    MOV[App móvil Ionic + Capacitor<br/>misma consola, ADR-08/09]
  end
  subgraph Backend
    API[API NestJS<br/>hexagonal]
    WS[(WebSocket<br/>/tiempo-real)]
  end
  DB[(PostgreSQL 16<br/>+ PostGIS)]
  SIM[Simulador de campo<br/>sensores + actuador]
  OM[Open-Meteo<br/>pronóstico]
  PUSH[FCM]

  WEB -- REST JSON + JWT --> API
  MOV -- REST JSON + JWT --> API
  API -- eventos --> WS --> WEB
  API -- Prisma --> DB
  SIM -- lecturas firmadas HMAC --> API
  API -- órdenes firmadas HMAC --> SIM
  SIM -- ACK firmado HMAC --> API
  API -- HTTPS, timeout + circuit breaker --> OM
  API -- push --> PUSH
```

## 2. Hexágono por módulo (backend)

```
modules/<contexto>/
  domain/                 TypeScript puro: agregados, value objects, políticas (RN-xx), eventos
  application/
    ports/in.ts           API pública del módulo (lo único que otros módulos pueden usar)
    ports/out.ts          lo que el módulo necesita (repositorios, actuador, otros módulos)
    use-cases/            casos de uso: permisos finos + transacción + auditoría + eventos
  infrastructure/
    in/                   adaptadores de entrada: HTTP, jobs, ACK de dispositivos
    out/                  adaptadores de salida: Prisma, HMAC, Open-Meteo, push, otros módulos
  <contexto>.module.ts    cableado puerto → adaptador
```

Reglas verificadas en CI por `.dependency-cruiser.cjs` (RNF-10):

1. `domain/` no importa nada fuera de `domain/` y `shared-kernel/domain/`.
2. `application/` no importa infraestructura ni frameworks.
3. Un módulo solo usa de otro su `application/ports/in.ts` (o su `*.module.ts` para el cableado).
4. Sin dependencias circulares.

| Módulo | Tablas | Puertos de entrada principales |
|---|---|---|
| identity-access | usuarios, roles (mfa_tokens en LB-2) | GestionSesion, GestionUsuarios |
| audit | audit_logs | AuditTrailPort (global), ConsultarAuditoria |
| hydrology | embalses, sensores_nivel, lecturas_hidrologicas, umbrales_alerta | IngestaLecturas, ConsultasHidrologia, ConsultarNivelEmbalse |
| hydraulic-simulation | — | SimularDescarga |
| risk-alerting | zonas_riesgo, ciudadanos_suscritos, alertas_evacuacion | GestionAlertas, ConsultarEstadoEvacuacion, ConsultarZonas |
| **gate-control** | compuertas, maniobras_compuertas | Solicitar/Simular/Autorizar/Ejecutar/ConfirmarEjecucion/ConfirmarAperturaManual/Cerrar/Vigilar |
| reporting | (solo lectura) | Indicadores |
| citizen-reports, field-ops, emergency | reportes_ciudadanos, inspecciones_campo, planes_contingencia | fase móvil |

## 3. Proceso crítico: máquina de estados de la maniobra

```mermaid
stateDiagram-v2
  [*] --> SOLICITADA: solicitar [RN-01, RN-02, RN-03, RN-04, RN-13]
  SOLICITADA --> SIMULADA: simular
  SIMULADA --> SIMULADA: re-simular
  SIMULADA --> AUTORIZADA: autorizar [RN-02, RN-05, RN-06]
  AUTORIZADA --> EN_EJECUCION: ejecutar [RN-02, RN-13]
  EN_EJECUCION --> EJECUTADA: ACK correcto
  EN_EJECUCION --> REQUIERE_MANUAL: sin ACK 30 s / fallo / desvío [RN-14]
  REQUIERE_MANUAL --> CONFIRMADA_MANUAL: operador en campo
  SOLICITADA --> RECHAZADA
  SIMULADA --> RECHAZADA: [RN-06]
  SOLICITADA --> CANCELADA
  SIMULADA --> CANCELADA
  AUTORIZADA --> CANCELADA
  EJECUTADA --> [*]
  CONFIRMADA_MANUAL --> [*]
  RECHAZADA --> [*]
  CANCELADA --> [*]
```

La tabla `TRANSICIONES` de `gate-control/domain/model/maniobra-estado.ts` es la especificación ejecutable;
`maniobra-estado.test.ts` la congela y verifica alcanzabilidad y ausencia de bloqueos. El modelo formal
(Fase 5) debe declarar exactamente los mismos estados y transiciones.

**Por qué RN-02 se verifica tres veces** (solicitar, autorizar, ejecutar): el estado de la evacuación puede
cambiar entre pasos. Verificar solo al solicitar dejaría una ventana en la que una alerta cancelada no impediría
abrir la compuerta (TOCTOU). Pruebas: TC-023, TC-031, TC-112.

## 4. Clientes Angular: consola compartida (ADR-09)

La consola vive en una biblioteca del workspace que usan la web y la app móvil; cada aplicación es un **marco delgado**.

```
packages/consola/src/          @aquadam/consola (Angular puro, sin Ionic ni Capacitor)
  core/            puertos (ports.ts), config (CONFIG_CONSOLA), sesión, guards, interceptores, errores, traza (appReq), tema día/noche
  application/     ConsolaStore: estado compartido y alarmas derivadas
  infrastructure/
    http/          adaptadores contra la API + WebSocket
    mock/          repositorios en memoria + casos de uso REALES del backend (modo demo) + control de fallos simulados
    providers.ts   proveerConsola(config): única elección de adaptadores
  shared/ui/       panel, estado, KPI, tendencia, sinóptico de presa, tabla, mapa, diálogo
  features/        una carpeta por pantalla
  rutas.ts         rutasConsola y rutasPublicas (los marcos las montan)
  estilos/         sistema visual (tokens, tema noche)
  index.ts         API pública

apps/web/src/app/  marco de escritorio: app.config (proveerConsola con el environment de la web), rutas, layout/ con barra de alarmas
apps/mobile/       marco Ionic (incremento M1 del plan móvil)
```

La biblioteca no lee ningún `environment`: recibe `ConfigConsola` (adaptadores, URL de la API y del canal en vivo, versión) por inyección.
`pnpm arch:check` revisa la API, la consola, la web y el móvil, cada uno con su tsconfig (reglas `consola-*`, `web-marco-delgado`, `movil-*`).
Excepción conocida y documentada en `.dependency-cruiser.cjs`: el tablero y la simulación usan la física pura de
`hydraulic-simulation/domain/hidraulica.ts` para la vista previa (heredado de la web; pendiente pasarlo a un puerto).

Principios de interfaz (ISA-101, HMI de alto rendimiento): fondo gris, color solo para lo anormal,
estado siempre con forma + texto, números tabulares, barra de alarmas siempre visible.
Las acciones de una maniobra se habilitan con `accionesPermitidas` que envía la API: la interfaz no decide reglas.

## 5. Decisiones registradas

| ID | Decisión | Motivo | Alternativa descartada |
|---|---|---|---|
| ADR-01 | Sesión sin tabla propia: hash del refresh token y `token_version` en `usuarios` | Mantener las 16 tablas pedidas | Tabla 17 `sesiones` |
| ADR-02 | MFA fuera de LB-1 | Es el cambio de emergencia obligatorio (RFC-001) | Implementarlo desde el inicio |
| ADR-03 | Simulación guardada en la propia maniobra | RN-05 sin tabla extra | Tabla `simulaciones` |
| ADR-04 | Evacuación sin zonas registradas = NO confirmada | A prueba de fallos | Verdad vacía |
| ADR-05 | Sin datos válidos de nivel → semáforo AMARILLO | La falta de información nunca se muestra como normal | VERDE o último valor |
| ADR-06 | Modo demo con el dominio real | Pruebas e2e reproducibles sin infraestructura y sin duplicar reglas | Mock de respuestas HTTP fijas |
| ADR-07 | `/health/ready` responde **200 con `estado: DEGRADADO`** si la base funciona pero el actuador no; responde 503 solo si cae la base. El monitor de disponibilidad lee `estado` y `dependencias`, no solo el código HTTP, y mide por separado la API (RNF-04) y el canal remoto al actuador (RNF-05) | Sin actuador la API sigue siendo útil: consultas, alertas, auditoría y la apertura manual (RN-14). Un 503 la sacaría de servicio justo cuando el operador la necesita y mezclaría la disponibilidad de la API con la del canal remoto | 503 ante cualquier dependencia caída; medir la disponibilidad solo con el código HTTP |
| ADR-08 | App móvil con **Ionic 8 + Angular + Capacitor**, Android 10+ (plan: `docs/10-movil/plan-app-movil.md`) | Reutiliza la arquitectura de puertos y adaptadores, los contratos y el conocimiento de Angular | Expo / React Native, Flutter |
| ADR-09 | La consola web completa se **extrae a `packages/consola`** y la montan la web y el móvil, cada uno con su marco | Un solo código para todas las vistas: un cambio se ve y se prueba una vez; dos versiones que divergen serían una inconsistencia crítica en la auditoría | Reescribir las pantallas en Ionic; abrir la web en un WebView |
| ADR-10 | El semáforo público se guarda 3 s en nginx (una sola petición hacia la API; copia vieja si la API falla), además de la caché de 3 s de la API | Una sola API en Node da unas 800 a 1 250 peticiones por segundo y no cumplía RNF-06 (p95 481 ms); con la caché, p95 de 65 a 67 ms. Origen: SC-027, `infra/docker/nginx.servidor.conf` | Subir réplicas de la API (más complejidad; un solo equipo) |
| ADR-11 | Confirmación manual: «la realidad física manda». Se acepta la apertura verificada en campo aunque viole RN-02 o RN-04, y se emite una alerta compensatoria (`AperturaFisicaFueraDeRegla`) y un registro de auditoría | Rechazar un hecho físico no cambia la compuerta y deja el sistema con una apertura falsa. Origen: hallazgo H-04, SC-025, `domain/policies/apertura-fisica.policy.ts` | Rechazar la confirmación (el sistema quedaría desincronizado de la presa) |
| ADR-12 | Segundo sensor de nivel en EMB-LJ (`LJ-NIV-02`) con generador aleatorio propio en la campaña de fallos | La función de nivel pasa de 99,291 % a 99,996 % (simulado) y los otros 9 componentes no cambian, lo que permite comparar antes y después. Origen: SC-029, `apps/simulator/src/campana.mjs` | Compartir el generador (cambiaría todas las cifras de la campaña) |
| ADR-13 | Cabeceras de seguridad en nginx con CSP propia y sin COEP | Cierran las alertas de ZAP; COEP bloquearía las losetas de OpenStreetMap. Origen: SC-024, `infra/docker/cabeceras-seguridad.conf` | Activar COEP y servir las losetas desde el propio dominio |
| ADR-14 | Pruebas de integración contra PostgreSQL real, una suite a la vez (`maxWorkers: 1`) y con datos propios que se borran | Las suites comparten una sola base y la misma compuerta; en paralelo se pisaban. Origen: SC-023 y SC-028, `apps/api/jest.integration.config.js` | Una base por suite (más lenta en CI) |
| ADR-15 | `@aquadam/contracts` se publica también como módulo ES (`dist-esm`, condición `import`) con `sideEffects: false`; la API sigue usando el CommonJS de `dist` | Al migrar a Zod 4 (SC-034, cierra el aviso de seguridad) el bundle inicial de la web pasó de 508 kB a 1,00 MB y superó el presupuesto de 900 kB. Como `contracts` era solo CommonJS, el empaquetador no podía descartar nada. Con el módulo ES el bundle inicial queda en 890 kB (200 kB estimados de transferencia) sin tocar el presupuesto. Origen: SC-035, `infra/ci/bundle.test.mjs` | Subir el presupuesto a 1,1 MB (descartada: baja el umbral de calidad); `zod/mini` (descartada: reescribe los 46 esquemas) |

ADR-07 en el código: `apps/api/src/platform/health/health.controller.ts`. Comprobado en la prueba del sistema completo (`docs/evidencias/sistema-completo/v0.1.0.md`, verificación 10): con el actuador caído respondió 200 `DEGRADADO` / `actuador: FALLA` y volvió a `OK` al restablecerlo. El monitor de disponibilidad todavía no está implementado.
