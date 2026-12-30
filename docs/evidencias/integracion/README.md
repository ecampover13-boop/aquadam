# Pruebas de integración contra PostgreSQL real — versión `v2.1.2`

Fecha: 2026-12-30. Cubre la prueba de los flujos con base real que quedaba pendiente después de la corrección H-05.

| Dato | Valor |
|---|---|
| Código evaluado | el de `v2.1.2` (`babcf0b`): `git diff v2.1.2 HEAD -- apps packages tests scripts` está vacío; el commit de trabajo era `6782256` y solo añadió documentación y datos |
| Base de datos | PostgreSQL 16 con PostGIS 3.4, efímera (`infra/compose.test.yml`, sin volumen, puerto 55432), creada con los 5 scripts SQL de `apps/api/database` en el mismo orden que el CI |
| Ambiente | Windows 11, Node, Docker Desktop. La base y las claves son las de pruebas que ya están en el repositorio y en el flujo del CI; no se usó el servidor del responsable |
| Orden de ejecución | `pnpm --filter @aquadam/api test:integration` |
| Resultado | **7 suites y 30 pruebas aprobadas, 0 fallidas** (16.7 s) |
| Informe | [`junit-integracion-v2.1.2-2026-12-30.xml`](junit-integracion-v2.1.2-2026-12-30.xml) |

Suites: sesión y refresh rotativo, MFA, emergencia estructural (REQ-C02), alertas de evacuación, dispositivos de campo, lecturas hidrológicas y persistencia de maniobras (incluye la concurrencia sobre una misma compuerta).

**Límites.** Son pruebas de los adaptadores contra la base, no de la aplicación completa de extremo a extremo con el navegador; esas se registran aparte en `docs/evidencias/e2e/v2.1.2/`. La base se destruyó al terminar, así que el resultado se reproduce con los comandos de arriba y no se conserva el volumen.
