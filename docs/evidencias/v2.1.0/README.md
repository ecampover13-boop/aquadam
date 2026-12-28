# Paquete de evidencias de `v2.1.0`

| Dato | Valor |
|---|---|
| Versión | `v2.1.0` (línea base creada por el responsable) |
| Commit del tag | `3b0e5a9257aec4274799dbe5410f575f25981e04` (fusión en `main`) |
| Código evaluado | Idéntico al del tag: `git diff --quiet v2.1.0 -- apps packages tests scripts` sin diferencias; las pruebas se ejecutaron desde `develop` (`13f75e83e857c958bc32dacac6dc1551866143f6`) |
| Fecha | 2026-12-28 00:48 UTC (2026-12-27 19:48, hora de Ecuador) |
| Equipo | Windows 11 Pro 10.0.26300, Node v24.19.0, JDK 25.0.5.1, Docker 29.7.2 |

## Resultados

| Evidencia | Resultado | Archivo |
|---|---|---|
| Dominio y casos de uso (JUnit) | 188 pasan, 0 fallan | [dominio.txt](dominio.txt), [junit-dominio.xml](junit-dominio.xml) |
| Simulador | 11 pasan, 0 fallan | [simulador.txt](simulador.txt) |
| Web y móvil unitarias | 26 de 26 y 15 de 15 | [unitarias.txt](unitarias.txt) |
| Arquitectura hexagonal | 4 de 4 árboles sin violaciones | [arch-check.txt](arch-check.txt) |
| Matriz de trazabilidad | 44 requisitos, huecos: 0 | [matriz-trazabilidad.md](matriz-trazabilidad.md), [.csv](matriz-trazabilidad.csv), [trace-salida.txt](trace-salida.txt) |
| E2E web (Chromium, Firefox, móvil emulado) | 41 pasan (incluye 6 de accesibilidad con axe) | [junit-e2e-web.xml](junit-e2e-web.xml); capturas en `docs/evidencias/e2e/v2.1.0/` |
| E2E app móvil (Pixel 7 emulado) | 4 pasan | [junit-e2e-movil.xml](junit-e2e-movil.xml); capturas en `docs/evidencias/e2e-movil/v2.1.0/` |
| Accesibilidad (axe, WCAG 2.1 A y AA) | 0 violaciones, 411 reglas aprobadas en 16 combinaciones pantalla por navegador | `docs/evidencias/accesibilidad/v2.1.0/` |

## Lo que este paquete NO incluye

- **APK:** no se recompiló ni se calculó su SHA-256 para esta versión. El último APK probado en un teléfono real es de antes de `v2.1.0` (`docs/10-movil/prueba-telefono-real.md`) y no contiene los cambios de accesibilidad ni el bundle nuevo.
- **Pruebas con PostgreSQL real (30) y e2e contra la API real (5):** pasaron el 2026-12-27 durante el desarrollo, pero no se regeneraron aquí porque requieren la base de pruebas y la API levantadas; no hay JUnit de ellas en este paquete.
- **Herramientas de medición (85):** pasan en `pnpm verificar:rapido` (12 de 12 suites), cuya salida no se guardó en archivo.
- **Despliegue en la nube y medición de disponibilidad de 30 días:** no hechos (ver `docs/GUIA-ENTREGA.md`).
- Los commits de la matriz de trazabilidad indican `13f75e8` (rama `develop`) porque la herramienta lee el `HEAD` de la carpeta de trabajo; el contenido de código es el mismo que el del tag.

Para repetirlo desde cero: `pnpm test:domain:breve`, `pnpm test:sim:breve`, `pnpm arch:check`, `pnpm trace:matrix`, `E2E_VERSION=v2.1.0 pnpm test:e2e` y `E2E_VERSION=v2.1.0 pnpm test:e2e:movil`.
