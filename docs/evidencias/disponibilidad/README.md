# Medición de disponibilidad local (RNF-04, M-01) — parcial

Medición **parcial** hecha con `infra/monitor/disponibilidad.mjs` contra el servidor local del proyecto (`http://localhost:8080`, nginx más API, simulador y base de datos en Docker), consultando `/health/ready` cada 30 s.

| Dato | Valor |
|---|---|
| Inicio | 2026-12-29 19:33:29 UTC (14:33 Ecuador) |
| Fin | 2026-12-30 18:03:17 UTC (13:03 Ecuador) |
| Ventana | 22 h 30 min (no son las 48 h previstas ni los 30 días de la meta) |
| Muestras | 2 697, todas con estado 200 |
| Caídas | 0 |
| Disponibilidad | 100.000 % |
| Latencia de la consulta | mediana 7 ms, p95 11 ms, p99 18 ms, máximo 232 ms |
| Hueco del monitor | 91 s (23:22:12 a 23:23:42 UTC del 2026-12-29): el monitor estuvo apagado por un cierre de sesión; no es una caída del servidor y esas muestras no existen |
| Datos crudos | `disponibilidad-local-2026-12-29-a-30.jsonl` |

Cómo repetir el resumen: `node infra/monitor/disponibilidad.mjs --resumen --archivo docs/evidencias/disponibilidad/disponibilidad-local-2026-12-29-a-30.jsonl`.

## Qué prueba y qué no

- Prueba que, durante 22.5 h, el servidor local respondió siempre.
- **No demuestra la meta de M-01** (99.5 % mensual): faltan 30 días y no hubo un servidor en la nube. Es un solo equipo, de uso personal, que pudo suspenderse y que no sufrió fallos inducidos.
- No mide el canal del actuador ni los sensores (son simulados).
- La medición anterior del 2026-12-26 (invalidada por un error de despliegue, SC-026) no se usa.

Por eso M-01 sigue como **«No demostrado»**: se reporta el dato parcial, sin presentarlo como cumplimiento.
