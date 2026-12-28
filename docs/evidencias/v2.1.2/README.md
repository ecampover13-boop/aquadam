# Paquete de evidencias de `v2.1.2`

| Dato | Valor |
|---|---|
| Versión | `v2.1.2` (línea base de entrega, creada por el responsable) |
| Commit del tag | `babcf0ba3244cb8c1f2df64910ed8a40519a38b7` (fusión del PR 15 en `main`) |
| Código evaluado | Idéntico al del tag: `git diff v2.1.2 develop -- apps packages tests scripts` sin diferencias; las pruebas se ejecutaron desde `develop` (`3cfe08b`) |
| Contiene | La corrección de H-05 (`IDEMPOTENCIA_CONFLICTO`, SC-045). `v2.1.1` no la contiene y se declara intermedia (SC-047) |
| Fecha | 2026-12-28 20:53 UTC (15:53, hora de Ecuador) |
| Equipo | Windows 11 Pro 10.0.26300, Node v24.19.0, JDK 25.0.5.1 |

## Resultados

| Evidencia | Resultado | Archivo |
|---|---|---|
| Dominio y casos de uso (JUnit) | 189 pasan, 0 fallan | [dominio.txt](dominio.txt), [junit-dominio.xml](junit-dominio.xml) |
| Simulador | 11 pasan, 0 fallan | [simulador.txt](simulador.txt) |
| Web y móvil unitarias | 29 de 29 y 15 de 15 | [unitarias.txt](unitarias.txt) |
| Arquitectura hexagonal | 4 de 4 árboles sin violaciones | [arch-check.txt](arch-check.txt) |
| Matriz de trazabilidad | 44 requisitos, huecos: 0 | [matriz-trazabilidad.md](matriz-trazabilidad.md), [.csv](matriz-trazabilidad.csv), [trace-salida.txt](trace-salida.txt) |
| E2E web (Chromium, Firefox, móvil emulado) | 41 pasan, 0 fallan (incluye accesibilidad con axe) | [junit-e2e-web.xml](junit-e2e-web.xml), [e2e-web-salida.txt](e2e-web-salida.txt); capturas en `docs/evidencias/e2e/v2.1.2/` |
| E2E app móvil (Pixel 7 emulado) | 4 pasan | [junit-e2e-movil.xml](junit-e2e-movil.xml), [e2e-movil-salida.txt](e2e-movil-salida.txt); capturas en `docs/evidencias/e2e-movil/v2.1.2/` |
| Accesibilidad (axe, WCAG 2.1 A y AA) | 0 violaciones, 411 reglas aprobadas en 16 combinaciones pantalla por navegador | `docs/evidencias/accesibilidad/v2.1.2/` |

## Qué cambió respecto a `v2.1.0`

- H-05 corregida (TC-1256, dominio 188 a 189) y la métrica M-14 pasa a 0.
- Decisión sobre M-03 (se mantiene la meta, se declara no cumplida, SC-046).
- Correcciones de la prueba en teléfono (tiempo negativo, mapa, embalses en el mapa público, versión mostrada) y APK 2.1.0 firmado. Su evidencia está en `docs/evidencias/apk/v2.1.0/` (SHA-256 del APK de liberación `d19ac54f82e80a889e21c2ad4017086a7d3097bb7d280ceb49ce08447278c916`, probado en un Xiaomi con Android 16 y en un emulador con Android API 37).

## Lo que este paquete NO incluye

- **APK:** no se recompiló para esta etiqueta. El APK entregado es el de `docs/evidencias/apk/v2.1.0/`; su código de aplicación no cambió después (los cambios de H-05 son de la API).
- **Pruebas con PostgreSQL real (30) y e2e contra la API real (5):** no se regeneraron aquí porque requieren la base de pruebas; la integración continua de GitHub ejecuta las 5 e2e de la API y pasó sobre este commit.
- **Herramientas de medición (87):** pasan en `pnpm verificar:rapido`; su salida no se guardó en archivo.
- **Estabilidad de una prueba:** en GitHub, la ejecución del PR 15 (#56) falló en 2 pruebas e2e de maniobra (TC-912, TC-910) por tiempo de espera; la misma prueba pasó en `main` (#57) y en el tag (#58), y aquí pasó 41 de 41. Se declara como prueba inestable en el servidor de integración, sin causa confirmada.
- **Despliegue en la nube, medición de disponibilidad de 30 días, SUS y ESP32 real:** no hechos (ver `docs/GUIA-ENTREGA.md`).
- Los commits de la matriz de trazabilidad indican `3cfe08b` (`develop`) porque la herramienta lee el `HEAD` de la carpeta de trabajo; el código es el mismo que el del tag.

Para repetirlo: `pnpm test:domain:breve`, `pnpm test:sim:breve`, `pnpm arch:check`, `pnpm trace:matrix`, `E2E_VERSION=v2.1.2 pnpm test:e2e` y `E2E_VERSION=v2.1.2 pnpm test:e2e:movil`.
