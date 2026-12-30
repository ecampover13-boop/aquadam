# Matriz maestra de evidencia (Fase 10)

Elemento de configuración **CI-TRZ-01**. **Archivo generado**: no se edita a mano. Se regenera con `pnpm matriz:maestra` y `pnpm matriz:maestra:verificar` falla si quedó desactualizado.

Cadena: **Requisito → Riesgo → Control → Especificación → Modelo → Prueba → Configuración → Versión → Métrica → Evidencia**. Una fila por requisito del catálogo (★ = crítico).

Cómo leer las celdas: «vía hijos» = lo verifica un requisito en que se descompone (RF-06 se descompone en RN-02 a RN-06, RN-13, RN-14 y REQ-C01); `*` en métrica = métrica de un requisito hijo; «Versión» es el primer tag que ya contiene una prueba o código del requisito, y «sin tag (develop)» significa que todavía no está en ninguna línea base; «Evidencia» cuenta los documentos y artefactos de `docs/` que mencionan el requisito (sin contar el catálogo, la gestión de configuración ni esta matriz). El detalle completo está en `matriz-maestra.csv`.

| Requisito | Riesgo | Control | Especificación | Modelo | Prueba | Configuración | Versión | Métrica | Evidencia |
|---|---|---|---|---|---|---|---|---|---|
| **RF-01** ★ Autenticación | R-04, R-05, R-18 | R-04 Sí, R-05 Sí, R-18 Sí | — | — | TC-310, TC-311, TC-313, TC-305… (21) | CI-COD-02, CI-COD-06, CI-COD-07, CI-TST-02 | v0.1.0 | — | 24 (02-seguridad, 08-cambio-emergencia, 10-movil; 7 capturas) |
| **RF-02** ★ Autorización | R-06, R-18 | R-06 Sí, R-18 Sí | — | — | TC-1013, TC-1023, TC-1155, TC-116… (12) | CI-COD-07, CI-TST-02, CI-TST-03, CI-TST-05 | v0.1.0 | — | 22 (02-seguridad, 08-cambio-emergencia, 11-informe-final; 7 capturas) |
| **RF-03** Usuarios | — | — | — | — | TC-304, TC-981 | CI-COD-02, CI-TST-03, CI-TST-05 | v0.1.0 | — | 13 (00-arquitectura, 10-movil, evidencias; 3 capturas) |
| **RF-04** Procesos de negocio | — | — | — | — | TC-500, TC-501, TC-502, TC-503… | CI-COD-03, CI-TST-05 | v0.1.0 | — | 12 (10-movil, evidencias; 3 capturas) |
| **RF-05** Reglas de negocio | vía R-10, R-01, R-19, R-02 | vía hijos | — | — | TC-1038, TC-1039, TC-1040, TC-1219… · 87 vía hijos (7) | CI-COD-01, CI-COD-02, CI-COD-03, CI-COD-07 | v0.1.0 | M-03 (No cumple)*, M-06 (Sin datos)*, M-11 (Cumple)*, M-12 (Cumple)*, M-13 (Cumple)*, M-14 (No cumple)* | 47 (04-especificacion, evidencias, 00-arquitectura; 15 capturas) |
| **RF-06** ★ Proceso crítico | R-01, R-02, R-03 · vía R-19, R-10 | R-01 Sí, R-02 Sí, R-03 Sí | vía hijos | 3 propiedades | TC-100, TC-115, TC-1256, TC-122… · 61 vía hijos (23) | CI-COD-01, CI-COD-03, CI-COD-07, CI-ESP-01 | v0.1.0 | M-11 (Cumple), M-12 (Cumple), M-13 (Cumple), M-14 (No cumple), M-03 (No cumple)* | 55 (02-seguridad, 04-especificacion, 05-modelo-formal; 24 capturas) |
| **RF-07** Trazabilidad | — | — | — | — | TC-922 | CI-TST-02 | v0.1.0 | M-07 (Cumple) | 12 (GUIA-INSTALACION.md, evidencias; 4 capturas) |
| **RF-08** Validaciones | R-10 | R-10 Sí | — | — | TC-062, TC-063, TC-064, TC-065… | CI-TST-05 | v0.1.0 | — | 5 (02-seguridad, evidencias) |
| **RF-09** Errores | R-12 | R-12 Sí | — | — | TC-060, TC-061, TC-965 | CI-COD-06, CI-TST-05 | v0.1.0 | — | 5 (02-seguridad, evidencias) |
| **RF-10** ★ Auditoría | R-07 | R-07 Sí | — | — | TC-200, TC-201, TC-202, TC-203… (12) | CI-COD-02, CI-COD-07, CI-TST-02, CI-TST-05 | v0.1.0 | — | 16 (00-arquitectura, 02-seguridad, 11-informe-final; 4 capturas) |
| **RF-11** Consultas | — | — | — | — | TC-130, TC-1252, TC-997, TC-1253… (8) | CI-COD-03, CI-COD-07, CI-TST-02, CI-TST-05 | v0.1.0 | — | 35 (evidencias; 25 capturas) |
| **RF-12** Reportes | — | — | — | — | TC-998, TC-1000, TC-1238, TC-921… (6) | CI-COD-07, CI-TST-02 | v0.1.0 | — | 25 (11-informe-final, evidencias; 14 capturas) |
| **RF-13** Notificaciones | — | — | — | — | TC-600, TC-1228, TC-065, TC-982… | CI-COD-03, CI-TST-03, CI-TST-05 | v0.1.0 | M-06 (Sin datos) | 18 (00-arquitectura, 10-movil, 11-informe-final; 6 capturas) |
| **RF-14** Integración | R-17 | R-17 Sí | — | — | TC-1030, TC-1031, TC-1032, TC-1033… (8) | CI-COD-03, CI-TST-05 | v0.1.0 | — | 8 (02-seguridad, 03-confiabilidad, 10-movil) |
| **RF-15** Dispositivos de campo | R-08 | R-08 Sí | — | — | TC-1013, TC-1014, TC-1015, TC-1016… (22) | CI-COD-03, CI-COD-07, CI-TST-02, CI-TST-05 | v1.0.0 | — | 23 (00-arquitectura, 02-seguridad, dispositivos.md; 10 capturas) |
| **RNF-01** Seguridad | R-13, R-14, R-20 | R-13 Sí, R-14 Parcial, R-20 Parcial | — | — | TC-1218, TC-064, TC-979, TC-1251… (15) | CI-COD-06, CI-TST-02, CI-TST-04, CI-TST-05 | v0.1.0 | — | 9 (02-seguridad, 10-movil, 11-informe-final) |
| **RNF-02** Confidencialidad | R-11 | R-11 Sí | — | — | TC-1020, TC-1242, TC-975, TC-978… | CI-COD-06, CI-TST-05 | v0.2.0 | — | 7 (02-seguridad, 10-movil, 11-informe-final) |
| **RNF-03** Integridad | R-07, R-10 | R-07 Sí, R-10 Sí | — | — | TC-202, TC-204, TC-1252 | CI-COD-07, CI-TST-05 | v0.1.0 | — | 8 (00-arquitectura, 02-seguridad, 04-especificacion) |
| **RNF-04** Disponibilidad | R-15, R-16 | R-15 Parcial, R-16 Sí | — | — | TC-1049, TC-1050, TC-1051, TC-1052… (11) | CI-CNF-02 | sin tag (develop) | M-01 (Sin datos), M-05 (No cumple), M-09 (Cumple) | 12 (00-arquitectura, 02-seguridad, 03-confiabilidad) |
| **RNF-05** Confiabilidad | — | — | — | — | TC-1114, TC-1089, TC-1090, TC-1091… (13) | CI-SIM-01, CI-TST-04, CI-TST-05 | v0.1.0 | M-02 (No cumple), M-03 (No cumple), M-04 (No cumple), M-05 (No cumple) | 8 (00-arquitectura, 03-confiabilidad, 06-cleanroom) |
| **RNF-06** Rendimiento | R-15 | R-15 Parcial | — | — | TC-1062, TC-1063, TC-1064, TC-1065… (18) | CI-CNF-02, CI-COD-03, CI-TST-04, CI-TST-05 | v1.0.0 | M-15 (No cumple) | 9 (00-arquitectura, 02-seguridad, 09-metricas) |
| **RNF-07** Usabilidad | — | — | — | — | TC-1205, TC-1206, TC-1235, TC-1236… (6) | CI-TST-02, CI-TST-04 | v1.0.0 | — | 7 (11-informe-final, 12-usabilidad, evidencias) |
| **RNF-08** Compatibilidad web | — | — | — | — | TC-1238, TC-982, TC-921, TC-900… | CI-TST-02, CI-TST-03 | v0.1.0 | — | 19 (10-movil, 11-informe-final, evidencias; 6 capturas) |
| **RNF-09** Compatibilidad móvil | — | — | — | — | TC-994, TC-995, TC-996, TC-960… (18) | CI-COD-02, CI-COD-06, CI-TST-03, CI-TST-04 | v0.2.0 | — | 13 (10-movil, 11-informe-final, GUIA-INSTALACION.md) |
| **RNF-10** Mantenibilidad | — | — | — | — | TC-992, TC-993, TC-991, TC-1085… (18) | CI-COD-06, CI-COD-07, CI-TST-04, CI-TST-05 | v1.0.0 | M-08 (Cumple), M-10 (Cumple) | 6 (00-arquitectura, 11-informe-final, evidencias) |
| **RNF-11** Trazabilidad | — | — | — | — | TC-1255, TC-1103, TC-1104, TC-1057… (24) | CI-TST-04 | sin tag (develop) | M-07 (Cumple) | 7 (05-modelo-formal, 11-informe-final, GUIA-ENTREGA.md) |
| **RNF-12** Recuperación | R-03, R-16 | R-03 Sí, R-16 Sí | — | 3 propiedades | TC-120, TC-122, TC-055, TC-033… (9) | CI-CNF-02, CI-COD-01, CI-MOD-01, CI-MOD-02 | v0.1.0 | M-03 (No cumple), M-09 (Cumple) | 20 (02-seguridad, 03-confiabilidad, 04-especificacion; 4 capturas) |
| **RNF-13** Evidencia | — | — | — | — | TC-1097, TC-1053, TC-1054, TC-1055… (9) | CI-TST-04 | sin tag (develop) | — | 6 (05-modelo-formal, 11-informe-final, evidencias) |
| **RN-01** La apertura de una compuerta es un ente… | R-10 | R-10 Sí | — | — | TC-001, TC-062 | CI-COD-01, CI-TST-05 | v0.1.0 | — | 12 (00-arquitectura, 02-seguridad, 04-especificacion) |
| **RN-02** ★ Una apertura objetivo mayor a 40 % exig… | R-01, R-19 | R-01 Sí, R-19 Sí | OP-1, OP-3, OP-4; INV-01, INV-02, INV-03, INV-05 | 2 propiedades | TC-1158, TC-1159, TC-1162, TC-1163… (32) | CI-COD-01, CI-COD-03, CI-COD-07, CI-ESP-01 | v0.1.0 | M-11 (Cumple), M-12 (Cumple), M-13 (Cumple) | 24 (00-arquitectura, 02-seguridad, 04-especificacion; 4 capturas) |
| **RN-03** ★ Solo una maniobra activa por compuerta | R-10 | R-10 Sí | OP-1; INV-02 | 1 propiedades | TC-114, TC-054, TC-1193, TC-1194… | CI-COD-01, CI-ESP-01, CI-MOD-01, CI-MOD-02 | v0.1.0 | M-13 (Cumple) | 14 (00-arquitectura, 02-seguridad, 04-especificacion) |
| **RN-04** Una maniobra no puede variar la apertur… | R-02 | R-02 Sí | OP-1; INV-08 | 2 propiedades | TC-1158, TC-1167, TC-1207, TC-1210… (12) | CI-COD-01, CI-ESP-01, CI-MOD-01, CI-MOD-02 | v0.1.0 | M-11 (Cumple), M-12 (Cumple), M-14 (No cumple) | 14 (00-arquitectura, 02-seguridad, 04-especificacion) |
| **RN-05** ★ Para autorizar se requiere una simulaci… | R-02 | R-02 Sí | OP-3; INV-05 | 2 propiedades | TC-1161, TC-1151, TC-021, TC-022… (8) | CI-COD-01, CI-COD-03, CI-ESP-01, CI-MOD-01 | v0.1.0 | M-11 (Cumple), M-12 (Cumple), M-13 (Cumple), M-14 (No cumple) | 23 (00-arquitectura, 02-seguridad, 03-confiabilidad) |
| **RN-06** ★ Quien solicita una maniobra no puede au… | R-02 | R-02 Sí | OP-3, OP-8; INV-04 | 2 propiedades | TC-1160, TC-113, TC-117, TC-1188… (10) | CI-COD-01, CI-COD-07, CI-ESP-01, CI-MOD-01 | v0.1.0 | M-11 (Cumple), M-12 (Cumple), M-13 (Cumple) | 35 (00-arquitectura, 02-seguridad, 04-especificacion; 7 capturas) |
| **RN-07** Las lecturas de sensores en FALLA o MAN… | R-09 | R-09 Sí | — | — | TC-411, TC-412, TC-413 | CI-COD-03, CI-TST-05 | v0.1.0 | — | 6 (02-seguridad, 04-especificacion, evidencias) |
| **RN-08** ★ Toda transición de una maniobra se audi… | R-07 | R-07 Sí | — | — | TC-1154, TC-1158, TC-100, TC-1209… (5) | CI-COD-01, CI-COD-02, CI-TST-05 | v0.1.0 | — | 7 (02-seguridad, 04-especificacion, 11-informe-final) |
| **RN-09** Lectura fuera del rango físico del sens… | R-09 | R-09 Sí | — | — | TC-400, TC-999 | CI-COD-03, CI-COD-07, CI-TST-05 | v0.1.0 | — | 9 (00-arquitectura, 02-seguridad, 04-especificacion) |
| **RN-10** Una alerta de evacuación se confirma so… | — | — | — | — | TC-600, TC-601, TC-1225 | CI-COD-03, CI-TST-05 | v0.1.0 | M-06 (Sin datos) | 8 (00-arquitectura, 02-seguridad, 04-especificacion) |
| **RN-11** Cinco intentos de login fallidos bloque… | R-04 | R-04 Sí | — | — | TC-1184, TC-312, TC-1172, TC-300… (11) | CI-COD-02, CI-COD-07, CI-TST-02, CI-TST-05 | v0.1.0 | — | 15 (02-seguridad, 04-especificacion, 08-cambio-emergencia; 4 capturas) |
| **RN-12** Un usuario no puede cambiar su propio r… | R-06 | R-06 Sí | — | — | TC-1186, TC-303 | CI-COD-02, CI-TST-05 | v0.1.0 | — | 5 (02-seguridad, evidencias) |
| **RN-13** Una compuerta FUERA_SERVICIO no admite… | — | — | OP-1, OP-4; INV-09 | 1 propiedades | TC-016 | CI-COD-01, CI-ESP-01, CI-MOD-01, CI-MOD-02 | v0.1.0 | M-13 (Cumple) | 10 (00-arquitectura, 04-especificacion, 05-modelo-formal) |
| **RN-14** ★ Sin ACK del actuador en N segundos la m… | R-03 | R-03 Sí | OP-5, OP-6, OP-7; INV-03, INV-06, INV-07 | 3 propiedades | TC-120, TC-121, TC-032, TC-033… (5) | CI-COD-01, CI-ESP-01, CI-MOD-01, CI-MOD-02 | v0.1.0 | M-03 (No cumple), M-11 (Cumple), M-12 (Cumple), M-13 (Cumple) | 20 (00-arquitectura, 02-seguridad, 03-confiabilidad) |
| **REQ-C01** Límite de apertura sin evacuación | R-01, R-19 | R-01 Sí, R-19 Sí | OP-1, OP-3, OP-4; INV-01, INV-02, INV-03, INV-05 | 5 propiedades | TC-1165, TC-110, TC-011, TC-800… (32) | CI-COD-01, CI-COD-03, CI-COD-07, CI-ESP-01 | v0.1.0 | M-11 (Cumple), M-12 (Cumple), M-13 (Cumple) | 25 (02-seguridad, 04-especificacion, 05-modelo-formal; 4 capturas) |
| **REQ-C02** Implementado (incidente posterior a LB-… | R-19 | R-19 Sí | — | 3 propiedades | TC-1154, TC-1155, TC-1156, TC-1157… (35) | CI-COD-01, CI-MOD-01, CI-MOD-02, CI-TST-04 | v2.0.0 | — | 18 (00-arquitectura, 02-seguridad, 04-especificacion) |
| **RFC-001** Implementado (cambio de emergencia; va… | R-18 | R-18 Sí | — | — | TC-1187, TC-1188, TC-1189, TC-1190… (26) | CI-COD-02, CI-TST-05 | v2.0.0 | M-01 (Sin datos), M-03 (No cumple), M-06 (Sin datos), M-09 (Cumple) | 20 (00-arquitectura, 02-seguridad, 08-cambio-emergencia; 2 capturas) |

## Huecos de trazabilidad

Se exigen todas las columnas a los requisitos formalizados (RF-06, RN-02, RN-03, RN-05, RN-06, RN-14, REQ-C01) y todas menos Especificación y Modelo a los demás críticos. Resultado: **0 huecos sin declarar** y **12 declarados**.

| Requisito | Columna | Tipo | Razón |
|---|---|---|---|
| RF-01 | Métrica | Declarado | Sin métrica cuantitativa en el catálogo: la evidencia de seguridad es cualitativa (pruebas y matriz de riesgos), según el perfil de calidad de docs/09-metricas, sección 6 |
| RF-01 | Especificación | Declarado | No formalizado: la Fase 4 pide al menos 3 requisitos críticos y se formalizaron los de la maniobra (RF-06) |
| RF-01 | Modelo | Declarado | Idem: el modelo formal es del proceso de maniobra |
| RF-02 | Métrica | Declarado | Sin métrica cuantitativa en el catálogo: la evidencia de seguridad es cualitativa (pruebas y matriz de riesgos), según el perfil de calidad de docs/09-metricas, sección 6 |
| RF-02 | Especificación | Declarado | No formalizado (ver RF-01) |
| RF-02 | Modelo | Declarado | No formalizado (ver RF-01) |
| RF-10 | Métrica | Declarado | Sin métrica cuantitativa en el catálogo: la evidencia de seguridad es cualitativa (pruebas y matriz de riesgos), según el perfil de calidad de docs/09-metricas, sección 6 |
| RF-10 | Especificación | Declarado | No formalizado (ver RF-01) |
| RF-10 | Modelo | Declarado | No formalizado (ver RF-01) |
| RN-08 | Métrica | Declarado | Sin métrica cuantitativa en el catálogo: la evidencia de seguridad es cualitativa (pruebas y matriz de riesgos), según el perfil de calidad de docs/09-metricas, sección 6 |
| RN-08 | Especificación | Declarado | No formalizado (ver RF-01) |
| RN-08 | Modelo | Declarado | No formalizado (ver RF-01) |

## Contradicciones entre artefactos

Ninguna detectada por las comprobaciones: (1) un requisito vigente sin prueba, (2) un requisito diferido con pruebas, (3) especificación sin modelo y (4) control marcado como implementado sin evidencia.

Riesgos con control **No implementado** (coherentes con los requisitos diferidos): ninguno.

## Resumen

- Requisitos en la matriz: **45** (críticos: 10; diferidos: 0).
- Con al menos una prueba (propia o vía hijos): **45**.
- Con riesgo asociado: **30**; con métrica: **20**; con versión en un tag: **42**.
- Huecos sin declarar en requisitos críticos: **0**.

