# Matriz de trazabilidad generada

Commit: `3cfe08b` · Generada: 2026-12-28T20:50:51.078Z

| ID | Crít. | Dominio | Aplicación | Infra | Web | Tests | E2E | Estado |
|---|---|---|---|---|---|---|---|---|
| REQ-C01 |  | 2 | 1 | 0 | 0 | 5 | 1 | TRAZADO |
| REQ-C02 |  | 5 | 5 | 3 | 1 | 11 | 0 | TRAZADO |
| RF-01 | sí | 1 | 1 | 4 | 7 | 7 | 2 | TRAZADO |
| RF-02 | sí | 0 | 1 | 3 | 15 | 8 | 3 | TRAZADO |
| RF-03 |  | 1 | 1 | 2 | 10 | 1 | 1 | TRAZADO |
| RF-04 |  | 0 | 1 | 0 | 15 | 1 | 1 | TRAZADO |
| RF-05 |  | 4 | 0 | 0 | 0 | 4 | 0 | TRAZADO |
| RF-06 | sí | 3 | 3 | 3 | 27 | 6 | 2 | TRAZADO |
| RF-07 |  | 0 | 0 | 0 | 6 | 0 | 1 | TRAZADO |
| RF-08 |  | 0 | 0 | 1 | 6 | 1 | 0 | TRAZADO |
| RF-09 |  | 0 | 0 | 2 | 2 | 2 | 0 | TRAZADO |
| RF-10 | sí | 1 | 4 | 4 | 30 | 6 | 1 | TRAZADO |
| RF-11 |  | 0 | 2 | 0 | 47 | 4 | 4 | TRAZADO |
| RF-12 |  | 0 | 0 | 0 | 31 | 2 | 4 | TRAZADO |
| RF-13 |  | 1 | 2 | 2 | 32 | 3 | 1 | TRAZADO |
| RF-14 |  | 0 | 2 | 1 | 1 | 1 | 0 | TRAZADO |
| RF-15 |  | 1 | 1 | 3 | 12 | 4 | 2 | TRAZADO |
| RN-01 |  | 2 | 0 | 3 | 5 | 2 | 0 | TRAZADO |
| RN-02 | sí | 5 | 6 | 0 | 18 | 13 | 1 | TRAZADO |
| RN-03 | sí | 1 | 2 | 3 | 0 | 5 | 0 | TRAZADO |
| RN-04 |  | 4 | 2 | 0 | 5 | 9 | 1 | TRAZADO |
| RN-05 | sí | 5 | 3 | 1 | 10 | 7 | 2 | TRAZADO |
| RN-06 | sí | 4 | 2 | 3 | 7 | 7 | 3 | TRAZADO |
| RN-07 |  | 1 | 1 | 1 | 10 | 1 | 0 | TRAZADO |
| RN-08 | sí | 1 | 11 | 1 | 0 | 3 | 0 | TRAZADO |
| RN-09 |  | 1 | 1 | 2 | 12 | 2 | 0 | TRAZADO |
| RN-10 |  | 1 | 1 | 2 | 5 | 2 | 0 | TRAZADO |
| RN-11 |  | 2 | 2 | 2 | 10 | 7 | 1 | TRAZADO |
| RN-12 |  | 1 | 1 | 0 | 5 | 2 | 0 | TRAZADO |
| RN-13 |  | 2 | 2 | 2 | 0 | 1 | 0 | TRAZADO |
| RN-14 | sí | 1 | 4 | 1 | 10 | 3 | 1 | TRAZADO |
| RNF-01 |  | 0 | 0 | 2 | 0 | 8 | 0 | TRAZADO |
| RNF-02 |  | 0 | 3 | 4 | 1 | 3 | 0 | TRAZADO |
| RNF-03 |  | 2 | 0 | 1 | 5 | 2 | 0 | TRAZADO |
| RNF-04 |  | 0 | 0 | 5 | 11 | 2 | 0 | TRAZADO |
| RNF-05 |  | 0 | 0 | 2 | 15 | 6 | 0 | TRAZADO |
| RNF-06 |  | 0 | 1 | 6 | 0 | 6 | 0 | TRAZADO |
| RNF-07 |  | 0 | 0 | 0 | 5 | 1 | 2 | TRAZADO |
| RNF-08 |  | 0 | 0 | 1 | 10 | 1 | 4 | TRAZADO |
| RNF-09 |  | 0 | 0 | 1 | 2 | 4 | 1 | TRAZADO |
| RNF-10 |  | 0 | 0 | 4 | 14 | 5 | 0 | TRAZADO |
| RNF-11 |  | 0 | 0 | 2 | 2 | 6 | 0 | TRAZADO |
| RNF-12 |  | 1 | 3 | 1 | 7 | 4 | 1 | TRAZADO |
| RNF-13 |  | 0 | 0 | 1 | 0 | 3 | 0 | TRAZADO |

## Detalle por requisito

### REQ-C01
- dominio: `apps\api\src\modules\gate-control\domain\model\reglas.ts`
- dominio: `apps\api\src\modules\gate-control\domain\policies\limite-apertura.policy.ts`
- aplicacion: `apps\api\src\shared-kernel\application\ejecutar-auditado.ts`
- test: `apps\api\src\modules\gate-control\__tests__\application\emergencia-flujo.test.ts`
- test: `apps\api\src\modules\gate-control\__tests__\application\flujo-maniobra.test.ts`
- test: `apps\api\src\modules\gate-control\__tests__\domain\maniobra.test.ts`
- test: `packages\consola\src\infrastructure\mock\mundo-simulado.spec.ts`
- test: `infra\ci\matriz.test.mjs`
- e2e: `tests\e2e-web\specs\maniobra.spec.ts`

### REQ-C02
- dominio: `apps\api\src\modules\gate-control\domain\model\emergencia.ts`
- dominio: `apps\api\src\modules\gate-control\domain\model\maniobra.ts`
- dominio: `apps\api\src\modules\gate-control\domain\model\reglas.ts`
- dominio: `apps\api\src\modules\gate-control\domain\policies\limite-apertura.policy.ts`
- dominio: `apps\api\src\modules\gate-control\domain\policies\paso-maximo.policy.ts`
- aplicacion: `apps\api\src\modules\gate-control\application\ports\in.ts`
- aplicacion: `apps\api\src\modules\gate-control\application\ports\out.ts`
- aplicacion: `apps\api\src\modules\gate-control\application\use-cases\deps.ts`
- aplicacion: `apps\api\src\modules\gate-control\application\use-cases\emergencia.services.ts`
- aplicacion: `apps\api\src\modules\gate-control\application\use-cases\solicitar-maniobra.service.ts`
- infraestructura: `apps\api\database\04_emergencia.sql`
- infraestructura: `apps\api\prisma\schema.prisma`
- infraestructura: `apps\api\src\modules\gate-control\infrastructure\in\http\emergencias.controller.ts`
- web: `packages\consola\src\infrastructure\mock\repositorios-memoria.ts`
- test: `apps\api\src\modules\gate-control\__tests__\application\emergencia-flujo.test.ts`
- test: `apps\api\src\modules\gate-control\__tests__\application\h04-apertura-fisica.test.ts`
- test: `apps\api\src\modules\gate-control\__tests__\application\mfa-operaciones.test.ts`
- test: `apps\api\src\modules\gate-control\__tests__\cleanroom\certificar.ts`
- test: `apps\api\src\modules\gate-control\__tests__\cleanroom\motor.ts`
- test: `apps\api\src\modules\gate-control\__tests__\domain\emergencia.test.ts`
- test: `apps\api\src\modules\gate-control\__tests__\domain\uso-estadistico.test.ts`
- test: `apps\api\src\modules\gate-control\__tests__\fakes.ts`
- test: `apps\api\src\modules\gate-control\__tests__\infrastructure\emergencia-postgres.int-spec.ts`
- test: `infra\ci\matriz.test.mjs`
- test: `infra\ci\modelo-c02.test.mjs`
- otro: `packages\contracts\dist-esm\schemas.js`
- otro: `packages\contracts\src\dtos.ts`
- otro: `packages\contracts\src\schemas.ts`

### RF-01
- dominio: `apps\api\src\modules\identity-access\domain\usuario.ts`
- aplicacion: `apps\api\src\modules\identity-access\application\use-cases\sesion.service.ts`
- infraestructura: `apps\api\database\01_estructura.sql`
- infraestructura: `apps\api\prisma\schema.prisma`
- infraestructura: `apps\api\src\modules\identity-access\infrastructure\in\auth.controller.ts`
- infraestructura: `apps\api\src\platform\security\jwt-auth.guard.ts`
- web: `apps\mobile\android\app\build\intermediates\assets\debug\mergeDebugAssets\public\chunk-M475BD2R.js`
- web: `apps\mobile\android\app\build\intermediates\assets\release\mergeReleaseAssets\public\chunk-Q657PJT4.js`
- web: `apps\mobile\android\app\src\main\assets\public\chunk-Q657PJT4.js`
- web: `apps\mobile\src\app\core\dispositivo.ports.ts`
- web: `apps\mobile\www\browser\chunk-Q657PJT4.js`
- web: `packages\consola\src\core\sesion.store.ts`
- web: `packages\consola\src\features\acceso\login.page.ts`
- test: `apps\api\src\modules\identity-access\__tests__\application\sesion.test.ts`
- test: `apps\api\src\modules\identity-access\__tests__\domain\usuario.test.ts`
- test: `apps\api\src\modules\identity-access\__tests__\infrastructure\sesion-postgres.int-spec.ts`
- test: `apps\api\src\shared-kernel\__tests__\domain\contratos.test.ts`
- test: `apps\mobile\src\app\infrastructure\http\auth-movil.adapter.spec.ts`
- test: `packages\consola\src\core\sesion.store.spec.ts`
- test: `tests\e2e-api\specs\api-real.spec.ts`
- e2e: `tests\e2e-movil\specs\consola-movil.spec.ts`
- e2e: `tests\e2e-web\specs\publico-y-acceso.spec.ts`
- otro: `packages\contracts\dist-esm\errores.js`
- otro: `packages\contracts\src\errores.ts`

### RF-02
- aplicacion: `apps\api\src\shared-kernel\application\autorizacion.ts`
- infraestructura: `apps\api\database\01_estructura.sql`
- infraestructura: `apps\api\prisma\schema.prisma`
- infraestructura: `apps\api\src\platform\security\jwt-auth.guard.ts`
- web: `apps\mobile\android\app\build\intermediates\assets\debug\mergeDebugAssets\public\chunk-23XSOE4V.js`
- web: `apps\mobile\android\app\build\intermediates\assets\debug\mergeDebugAssets\public\chunk-BCTDF3FP.js`
- web: `apps\mobile\android\app\build\intermediates\assets\debug\mergeDebugAssets\public\chunk-IMVLYXWT.js`
- web: `apps\mobile\android\app\build\intermediates\assets\release\mergeReleaseAssets\public\chunk-7LRX7Q5J.js`
- web: `apps\mobile\android\app\build\intermediates\assets\release\mergeReleaseAssets\public\chunk-MTR3VMZZ.js`
- web: `apps\mobile\android\app\build\intermediates\assets\release\mergeReleaseAssets\public\chunk-RPGW4PVK.js`
- web: `apps\mobile\android\app\src\main\assets\public\chunk-7LRX7Q5J.js`
- web: `apps\mobile\android\app\src\main\assets\public\chunk-MTR3VMZZ.js`
- web: `apps\mobile\android\app\src\main\assets\public\chunk-RPGW4PVK.js`
- web: `apps\mobile\www\browser\chunk-7LRX7Q5J.js`
- web: `apps\mobile\www\browser\chunk-MTR3VMZZ.js`
- web: `apps\mobile\www\browser\chunk-RPGW4PVK.js`
- web: `packages\consola\src\features\compuertas\asistente-maniobra.component.ts`
- web: `packages\consola\src\features\sin-permiso.page.ts`
- web: `packages\consola\src\features\usuarios\usuarios.page.ts`
- test: `apps\api\src\modules\device-registry\__tests__\application\dispositivos.test.ts`
- test: `apps\api\src\modules\gate-control\__tests__\application\emergencia-flujo.test.ts`
- test: `apps\api\src\modules\gate-control\__tests__\application\flujo-maniobra.test.ts`
- test: `apps\api\src\modules\gate-control\__tests__\domain\emergencia.test.ts`
- test: `apps\api\src\modules\gate-control\__tests__\domain\maniobra.test.ts`
- test: `apps\api\src\modules\hydrology\__tests__\infrastructure\lecturas-postgres.int-spec.ts`
- test: `packages\consola\src\core\sesion.store.spec.ts`
- test: `tests\e2e-api\specs\api-real.spec.ts`
- e2e: `tests\e2e-movil\specs\consola-movil.spec.ts`
- e2e: `tests\e2e-web\specs\dispositivos.spec.ts`
- e2e: `tests\e2e-web\specs\publico-y-acceso.spec.ts`
- otro: `packages\contracts\dist-esm\permisos.js`
- otro: `packages\contracts\src\permisos.ts`

### RF-03
- dominio: `apps\api\src\modules\identity-access\domain\usuario.ts`
- aplicacion: `apps\api\src\modules\identity-access\application\use-cases\usuarios.service.ts`
- infraestructura: `apps\api\database\01_estructura.sql`
- infraestructura: `apps\api\prisma\schema.prisma`
- web: `apps\mobile\android\app\build\intermediates\assets\debug\mergeDebugAssets\public\chunk-BCTDF3FP.js`
- web: `apps\mobile\android\app\build\intermediates\assets\debug\mergeDebugAssets\public\chunk-X5N2ANE5.js`
- web: `apps\mobile\android\app\build\intermediates\assets\release\mergeReleaseAssets\public\chunk-5TGTFXOC.js`
- web: `apps\mobile\android\app\build\intermediates\assets\release\mergeReleaseAssets\public\chunk-RPGW4PVK.js`
- web: `apps\mobile\android\app\src\main\assets\public\chunk-5TGTFXOC.js`
- web: `apps\mobile\android\app\src\main\assets\public\chunk-RPGW4PVK.js`
- web: `apps\mobile\www\browser\chunk-5TGTFXOC.js`
- web: `apps\mobile\www\browser\chunk-RPGW4PVK.js`
- web: `packages\consola\src\features\usuarios\usuarios.page.ts`
- web: `packages\consola\src\rutas.ts`
- test: `apps\api\src\modules\identity-access\__tests__\domain\usuario.test.ts`
- e2e: `tests\e2e-movil\specs\consola-movil.spec.ts`
- otro: `packages\contracts\dist-esm\errores.js`
- otro: `packages\contracts\src\errores.ts`

### RF-04
- aplicacion: `apps\api\src\modules\hydraulic-simulation\application\simular-descarga.service.ts`
- web: `apps\mobile\android\app\build\intermediates\assets\debug\mergeDebugAssets\public\chunk-23XSOE4V.js`
- web: `apps\mobile\android\app\build\intermediates\assets\debug\mergeDebugAssets\public\chunk-WDTE45AE.js`
- web: `apps\mobile\android\app\build\intermediates\assets\debug\mergeDebugAssets\public\chunk-X5N2ANE5.js`
- web: `apps\mobile\android\app\build\intermediates\assets\release\mergeReleaseAssets\public\chunk-5TGTFXOC.js`
- web: `apps\mobile\android\app\build\intermediates\assets\release\mergeReleaseAssets\public\chunk-7LRX7Q5J.js`
- web: `apps\mobile\android\app\build\intermediates\assets\release\mergeReleaseAssets\public\chunk-JE3ATY33.js`
- web: `apps\mobile\android\app\src\main\assets\public\chunk-5TGTFXOC.js`
- web: `apps\mobile\android\app\src\main\assets\public\chunk-7LRX7Q5J.js`
- web: `apps\mobile\android\app\src\main\assets\public\chunk-JE3ATY33.js`
- web: `apps\mobile\www\browser\chunk-5TGTFXOC.js`
- web: `apps\mobile\www\browser\chunk-7LRX7Q5J.js`
- web: `apps\mobile\www\browser\chunk-JE3ATY33.js`
- web: `packages\consola\src\features\compuertas\asistente-maniobra.component.ts`
- web: `packages\consola\src\features\simulacion\simulacion.page.ts`
- web: `packages\consola\src\rutas.ts`
- test: `apps\api\src\modules\hydraulic-simulation\__tests__\domain\hidraulica.test.ts`
- e2e: `tests\e2e-movil\specs\consola-movil.spec.ts`

### RF-05
- dominio: `apps\api\src\modules\gate-control\domain\model\reglas.ts`
- dominio: `apps\api\src\modules\hydrology\domain\hidrologia.ts`
- dominio: `apps\api\src\modules\identity-access\domain\usuario.ts`
- dominio: `apps\api\src\modules\risk-alerting\domain\alerta-evacuacion.ts`
- test: `apps\api\src\modules\gate-control\__tests__\domain\reglas.test.ts`
- test: `apps\api\src\modules\identity-access\__tests__\infrastructure\sesion-postgres.int-spec.ts`
- test: `infra\ci\especificacion.test.mjs`
- test: `infra\ci\modelo-formal.test.mjs`

### RF-06
- dominio: `apps\api\src\modules\gate-control\domain\model\maniobra-estado.ts`
- dominio: `apps\api\src\modules\gate-control\domain\model\maniobra.ts`
- dominio: `apps\api\src\modules\gate-control\domain\model\reglas.ts`
- aplicacion: `apps\api\src\modules\gate-control\application\use-cases\confirmar-apertura-manual.service.ts`
- aplicacion: `apps\api\src\modules\gate-control\application\use-cases\ejecutar-maniobra.service.ts`
- aplicacion: `apps\api\src\modules\gate-control\application\use-cases\solicitar-maniobra.service.ts`
- infraestructura: `apps\api\database\01_estructura.sql`
- infraestructura: `apps\api\prisma\schema.prisma`
- infraestructura: `apps\api\src\modules\gate-control\infrastructure\in\http\maniobras.controller.ts`
- web: `apps\mobile\android\app\build\intermediates\assets\debug\mergeDebugAssets\public\chunk-23XSOE4V.js`
- web: `apps\mobile\android\app\build\intermediates\assets\debug\mergeDebugAssets\public\chunk-5FUZIJ7D.js`
- web: `apps\mobile\android\app\build\intermediates\assets\debug\mergeDebugAssets\public\chunk-U5K5AMXL.js`
- web: `apps\mobile\android\app\build\intermediates\assets\debug\mergeDebugAssets\public\chunk-VWFYHI7P.js`
- web: `apps\mobile\android\app\build\intermediates\assets\debug\mergeDebugAssets\public\chunk-X5N2ANE5.js`
- web: `apps\mobile\android\app\build\intermediates\assets\release\mergeReleaseAssets\public\chunk-5TGTFXOC.js`
- web: `apps\mobile\android\app\build\intermediates\assets\release\mergeReleaseAssets\public\chunk-7LRX7Q5J.js`
- web: `apps\mobile\android\app\build\intermediates\assets\release\mergeReleaseAssets\public\chunk-G3IPFX5F.js`
- web: `apps\mobile\android\app\build\intermediates\assets\release\mergeReleaseAssets\public\chunk-HSJQ5NTD.js`
- web: `apps\mobile\android\app\build\intermediates\assets\release\mergeReleaseAssets\public\chunk-SP7ZFIA3.js`
- web: `apps\mobile\android\app\src\main\assets\public\chunk-5TGTFXOC.js`
- web: `apps\mobile\android\app\src\main\assets\public\chunk-7LRX7Q5J.js`
- web: `apps\mobile\android\app\src\main\assets\public\chunk-G3IPFX5F.js`
- web: `apps\mobile\android\app\src\main\assets\public\chunk-HSJQ5NTD.js`
- web: `apps\mobile\android\app\src\main\assets\public\chunk-SP7ZFIA3.js`
- web: `apps\mobile\www\browser\chunk-5TGTFXOC.js`
- web: `apps\mobile\www\browser\chunk-7LRX7Q5J.js`
- web: `apps\mobile\www\browser\chunk-G3IPFX5F.js`
- web: `apps\mobile\www\browser\chunk-HSJQ5NTD.js`
- web: `apps\mobile\www\browser\chunk-SP7ZFIA3.js`
- web: `packages\consola\src\core\traza.ts`
- web: `packages\consola\src\features\compuertas\asistente-maniobra.component.ts`
- web: `packages\consola\src\features\compuertas\compuertas.page.ts`
- web: `packages\consola\src\features\indicadores\indicadores.page.ts`
- web: `packages\consola\src\features\maniobras\maniobras.page.ts`
- web: `packages\consola\src\features\tablero\tablero.page.ts`
- web: `packages\consola\src\rutas.ts`
- test: `apps\api\src\modules\gate-control\__tests__\application\flujo-maniobra.test.ts`
- test: `apps\api\src\modules\gate-control\__tests__\domain\maniobra-estado.test.ts`
- test: `apps\api\src\modules\gate-control\__tests__\domain\maniobra.test.ts`
- test: `apps\api\src\modules\gate-control\__tests__\domain\uso-estadistico.test.ts`
- test: `infra\ci\cleanroom.test.mjs`
- test: `infra\ci\modelo-formal.test.mjs`
- e2e: `tests\e2e-movil\specs\consola-movil.spec.ts`
- e2e: `tests\e2e-web\specs\maniobra.spec.ts`
- otro: `packages\contracts\dist-esm\enums.js`
- otro: `packages\contracts\dist-esm\errores.js`
- otro: `packages\contracts\dist-esm\schemas.js`
- otro: `packages\contracts\src\enums.ts`
- otro: `packages\contracts\src\errores.ts`
- otro: `packages\contracts\src\schemas.ts`

### RF-07
- web: `apps\mobile\android\app\build\intermediates\assets\debug\mergeDebugAssets\public\chunk-5FUZIJ7D.js`
- web: `apps\mobile\android\app\build\intermediates\assets\release\mergeReleaseAssets\public\chunk-SP7ZFIA3.js`
- web: `apps\mobile\android\app\src\main\assets\public\chunk-SP7ZFIA3.js`
- web: `apps\mobile\www\browser\chunk-SP7ZFIA3.js`
- web: `packages\consola\src\core\traza.ts`
- web: `packages\consola\src\features\maniobras\maniobras.page.ts`
- e2e: `tests\e2e-web\specs\auditoria-y-paneles.spec.ts`

### RF-08
- infraestructura: `apps\api\src\platform\http\zod-body.pipe.ts`
- web: `apps\mobile\android\app\build\intermediates\assets\debug\mergeDebugAssets\public\chunk-23XSOE4V.js`
- web: `apps\mobile\android\app\build\intermediates\assets\release\mergeReleaseAssets\public\chunk-7LRX7Q5J.js`
- web: `apps\mobile\android\app\src\main\assets\public\chunk-7LRX7Q5J.js`
- web: `apps\mobile\www\browser\chunk-7LRX7Q5J.js`
- web: `packages\consola\src\features\compuertas\asistente-maniobra.component.ts`
- web: `packages\consola\src\shared\zod-form.ts`
- test: `apps\api\src\shared-kernel\__tests__\domain\contratos.test.ts`
- otro: `packages\contracts\dist-esm\schemas.js`
- otro: `packages\contracts\src\schemas.ts`

### RF-09
- infraestructura: `apps\api\src\platform\http\domain-error.filter.ts`
- infraestructura: `apps\api\src\platform\http\trace-id.middleware.ts`
- web: `packages\consola\src\core\errores.ts`
- web: `packages\consola\src\core\http.interceptors.ts`
- test: `apps\api\src\shared-kernel\__tests__\domain\catalogo-errores.test.ts`
- test: `apps\mobile\src\app\core\cola-sin-conexion.spec.ts`
- otro: `packages\contracts\dist-esm\errores.js`
- otro: `packages\contracts\src\errores.ts`

### RF-10
- dominio: `apps\api\src\modules\audit\domain\cadena-auditoria.ts`
- aplicacion: `apps\api\src\modules\audit\application\use-cases\auditoria.service.ts`
- aplicacion: `apps\api\src\modules\identity-access\application\use-cases\mfa.service.ts`
- aplicacion: `apps\api\src\modules\identity-access\application\use-cases\sesion.service.ts`
- aplicacion: `apps\api\src\shared-kernel\application\ports.ts`
- infraestructura: `apps\api\database\01_estructura.sql`
- infraestructura: `apps\api\prisma\restricciones.sql`
- infraestructura: `apps\api\prisma\schema.prisma`
- infraestructura: `apps\api\src\platform\http\domain-error.filter.ts`
- web: `apps\mobile\android\app\build\intermediates\assets\debug\mergeDebugAssets\public\chunk-23XSOE4V.js`
- web: `apps\mobile\android\app\build\intermediates\assets\debug\mergeDebugAssets\public\chunk-5FUZIJ7D.js`
- web: `apps\mobile\android\app\build\intermediates\assets\debug\mergeDebugAssets\public\chunk-A47YOQOP.js`
- web: `apps\mobile\android\app\build\intermediates\assets\debug\mergeDebugAssets\public\chunk-QDFMSNO6.js`
- web: `apps\mobile\android\app\build\intermediates\assets\debug\mergeDebugAssets\public\chunk-U5K5AMXL.js`
- web: `apps\mobile\android\app\build\intermediates\assets\debug\mergeDebugAssets\public\chunk-X5N2ANE5.js`
- web: `apps\mobile\android\app\build\intermediates\assets\release\mergeReleaseAssets\public\chunk-5TGTFXOC.js`
- web: `apps\mobile\android\app\build\intermediates\assets\release\mergeReleaseAssets\public\chunk-7LRX7Q5J.js`
- web: `apps\mobile\android\app\build\intermediates\assets\release\mergeReleaseAssets\public\chunk-CJA6UUJT.js`
- web: `apps\mobile\android\app\build\intermediates\assets\release\mergeReleaseAssets\public\chunk-HSJQ5NTD.js`
- web: `apps\mobile\android\app\build\intermediates\assets\release\mergeReleaseAssets\public\chunk-JP74OH6G.js`
- web: `apps\mobile\android\app\build\intermediates\assets\release\mergeReleaseAssets\public\chunk-SP7ZFIA3.js`
- web: `apps\mobile\android\app\src\main\assets\public\chunk-5TGTFXOC.js`
- web: `apps\mobile\android\app\src\main\assets\public\chunk-7LRX7Q5J.js`
- web: `apps\mobile\android\app\src\main\assets\public\chunk-CJA6UUJT.js`
- web: `apps\mobile\android\app\src\main\assets\public\chunk-HSJQ5NTD.js`
- web: `apps\mobile\android\app\src\main\assets\public\chunk-JP74OH6G.js`
- web: `apps\mobile\android\app\src\main\assets\public\chunk-SP7ZFIA3.js`
- web: `apps\mobile\www\browser\chunk-5TGTFXOC.js`
- web: `apps\mobile\www\browser\chunk-7LRX7Q5J.js`
- web: `apps\mobile\www\browser\chunk-CJA6UUJT.js`
- web: `apps\mobile\www\browser\chunk-HSJQ5NTD.js`
- web: `apps\mobile\www\browser\chunk-JP74OH6G.js`
- web: `apps\mobile\www\browser\chunk-SP7ZFIA3.js`
- web: `packages\consola\src\features\alertas\alertas.page.ts`
- web: `packages\consola\src\features\auditoria\auditoria.page.ts`
- web: `packages\consola\src\features\compuertas\asistente-maniobra.component.ts`
- web: `packages\consola\src\features\maniobras\maniobras.page.ts`
- web: `packages\consola\src\features\tablero\tablero.page.ts`
- web: `packages\consola\src\rutas.ts`
- test: `apps\api\src\modules\audit\__tests__\domain\cadena-auditoria.test.ts`
- test: `apps\api\src\modules\identity-access\__tests__\application\mfa.test.ts`
- test: `apps\api\src\modules\identity-access\__tests__\application\sesion.test.ts`
- test: `apps\api\src\modules\identity-access\__tests__\infrastructure\sesion-postgres.int-spec.ts`
- test: `packages\consola\src\infrastructure\mock\mundo-simulado.spec.ts`
- test: `tests\e2e-api\specs\api-real.spec.ts`
- e2e: `tests\e2e-web\specs\auditoria-y-paneles.spec.ts`

### RF-11
- aplicacion: `apps\api\src\modules\gate-control\application\use-cases\consultas.service.ts`
- aplicacion: `apps\api\src\modules\hydrology\application\use-cases\hidrologia.service.ts`
- web: `apps\mobile\android\app\build\intermediates\assets\debug\mergeDebugAssets\public\chunk-23XSOE4V.js`
- web: `apps\mobile\android\app\build\intermediates\assets\debug\mergeDebugAssets\public\chunk-5FUZIJ7D.js`
- web: `apps\mobile\android\app\build\intermediates\assets\debug\mergeDebugAssets\public\chunk-A47YOQOP.js`
- web: `apps\mobile\android\app\build\intermediates\assets\debug\mergeDebugAssets\public\chunk-E5SAFBCA.js`
- web: `apps\mobile\android\app\build\intermediates\assets\debug\mergeDebugAssets\public\chunk-JL4LAGXT.js`
- web: `apps\mobile\android\app\build\intermediates\assets\debug\mergeDebugAssets\public\chunk-LNBT3GST.js`
- web: `apps\mobile\android\app\build\intermediates\assets\debug\mergeDebugAssets\public\chunk-QDFMSNO6.js`
- web: `apps\mobile\android\app\build\intermediates\assets\debug\mergeDebugAssets\public\chunk-U5K5AMXL.js`
- web: `apps\mobile\android\app\build\intermediates\assets\debug\mergeDebugAssets\public\chunk-X5N2ANE5.js`
- web: `apps\mobile\android\app\build\intermediates\assets\release\mergeReleaseAssets\public\chunk-5TGTFXOC.js`
- web: `apps\mobile\android\app\build\intermediates\assets\release\mergeReleaseAssets\public\chunk-7LRX7Q5J.js`
- web: `apps\mobile\android\app\build\intermediates\assets\release\mergeReleaseAssets\public\chunk-CJA6UUJT.js`
- web: `apps\mobile\android\app\build\intermediates\assets\release\mergeReleaseAssets\public\chunk-HSJQ5NTD.js`
- web: `apps\mobile\android\app\build\intermediates\assets\release\mergeReleaseAssets\public\chunk-IRYJT3ND.js`
- web: `apps\mobile\android\app\build\intermediates\assets\release\mergeReleaseAssets\public\chunk-J4F2APK3.js`
- web: `apps\mobile\android\app\build\intermediates\assets\release\mergeReleaseAssets\public\chunk-JP74OH6G.js`
- web: `apps\mobile\android\app\build\intermediates\assets\release\mergeReleaseAssets\public\chunk-SP7ZFIA3.js`
- web: `apps\mobile\android\app\build\intermediates\assets\release\mergeReleaseAssets\public\chunk-XKTDC66E.js`
- web: `apps\mobile\android\app\src\main\assets\public\chunk-5TGTFXOC.js`
- web: `apps\mobile\android\app\src\main\assets\public\chunk-7LRX7Q5J.js`
- web: `apps\mobile\android\app\src\main\assets\public\chunk-CJA6UUJT.js`
- web: `apps\mobile\android\app\src\main\assets\public\chunk-HSJQ5NTD.js`
- web: `apps\mobile\android\app\src\main\assets\public\chunk-IRYJT3ND.js`
- web: `apps\mobile\android\app\src\main\assets\public\chunk-J4F2APK3.js`
- web: `apps\mobile\android\app\src\main\assets\public\chunk-JP74OH6G.js`
- web: `apps\mobile\android\app\src\main\assets\public\chunk-SP7ZFIA3.js`
- web: `apps\mobile\android\app\src\main\assets\public\chunk-XKTDC66E.js`
- web: `apps\mobile\www\browser\chunk-5TGTFXOC.js`
- web: `apps\mobile\www\browser\chunk-7LRX7Q5J.js`
- web: `apps\mobile\www\browser\chunk-CJA6UUJT.js`
- web: `apps\mobile\www\browser\chunk-HSJQ5NTD.js`
- web: `apps\mobile\www\browser\chunk-IRYJT3ND.js`
- web: `apps\mobile\www\browser\chunk-J4F2APK3.js`
- web: `apps\mobile\www\browser\chunk-JP74OH6G.js`
- web: `apps\mobile\www\browser\chunk-SP7ZFIA3.js`
- web: `apps\mobile\www\browser\chunk-XKTDC66E.js`
- web: `packages\consola\src\features\alertas\alertas.page.ts`
- web: `packages\consola\src\features\auditoria\auditoria.page.ts`
- web: `packages\consola\src\features\compuertas\compuertas.page.ts`
- web: `packages\consola\src\features\embalses\embalses.page.ts`
- web: `packages\consola\src\features\maniobras\maniobras.page.ts`
- web: `packages\consola\src\features\mapa\mapa.page.ts`
- web: `packages\consola\src\features\publico\publico.page.ts`
- web: `packages\consola\src\features\tablero\tablero.page.ts`
- web: `packages\consola\src\rutas.ts`
- web: `packages\consola\src\shared\ui\mapa-zonas.component.ts`
- web: `packages\consola\src\shared\ui\tabla.component.ts`
- test: `apps\api\src\modules\gate-control\__tests__\application\flujo-maniobra.test.ts`
- test: `packages\consola\src\shared\formato.spec.ts`
- test: `packages\consola\src\shared\mapa-sitios.spec.ts`
- test: `packages\consola\src\shared\ui\mapa-zonas.component.spec.ts`
- e2e: `tests\e2e-movil\specs\consola-movil.spec.ts`
- e2e: `tests\e2e-web\specs\auditoria-y-paneles.spec.ts`
- e2e: `tests\e2e-web\specs\mapa.spec.ts`
- e2e: `tests\e2e-web\specs\publico-y-acceso.spec.ts`
- otro: `packages\contracts\src\dtos.ts`

### RF-12
- web: `apps\mobile\android\app\build\intermediates\assets\debug\mergeDebugAssets\public\chunk-E5SAFBCA.js`
- web: `apps\mobile\android\app\build\intermediates\assets\debug\mergeDebugAssets\public\chunk-JL4LAGXT.js`
- web: `apps\mobile\android\app\build\intermediates\assets\debug\mergeDebugAssets\public\chunk-U5K5AMXL.js`
- web: `apps\mobile\android\app\build\intermediates\assets\debug\mergeDebugAssets\public\chunk-VWFYHI7P.js`
- web: `apps\mobile\android\app\build\intermediates\assets\debug\mergeDebugAssets\public\chunk-WDTE45AE.js`
- web: `apps\mobile\android\app\build\intermediates\assets\debug\mergeDebugAssets\public\chunk-X5N2ANE5.js`
- web: `apps\mobile\android\app\build\intermediates\assets\release\mergeReleaseAssets\public\chunk-5TGTFXOC.js`
- web: `apps\mobile\android\app\build\intermediates\assets\release\mergeReleaseAssets\public\chunk-G3IPFX5F.js`
- web: `apps\mobile\android\app\build\intermediates\assets\release\mergeReleaseAssets\public\chunk-HSJQ5NTD.js`
- web: `apps\mobile\android\app\build\intermediates\assets\release\mergeReleaseAssets\public\chunk-IRYJT3ND.js`
- web: `apps\mobile\android\app\build\intermediates\assets\release\mergeReleaseAssets\public\chunk-JE3ATY33.js`
- web: `apps\mobile\android\app\build\intermediates\assets\release\mergeReleaseAssets\public\chunk-XKTDC66E.js`
- web: `apps\mobile\android\app\src\main\assets\public\chunk-5TGTFXOC.js`
- web: `apps\mobile\android\app\src\main\assets\public\chunk-G3IPFX5F.js`
- web: `apps\mobile\android\app\src\main\assets\public\chunk-HSJQ5NTD.js`
- web: `apps\mobile\android\app\src\main\assets\public\chunk-IRYJT3ND.js`
- web: `apps\mobile\android\app\src\main\assets\public\chunk-JE3ATY33.js`
- web: `apps\mobile\android\app\src\main\assets\public\chunk-XKTDC66E.js`
- web: `apps\mobile\www\browser\chunk-5TGTFXOC.js`
- web: `apps\mobile\www\browser\chunk-G3IPFX5F.js`
- web: `apps\mobile\www\browser\chunk-HSJQ5NTD.js`
- web: `apps\mobile\www\browser\chunk-IRYJT3ND.js`
- web: `apps\mobile\www\browser\chunk-JE3ATY33.js`
- web: `apps\mobile\www\browser\chunk-XKTDC66E.js`
- web: `packages\consola\src\features\indicadores\indicadores.page.ts`
- web: `packages\consola\src\features\mapa\mapa.page.ts`
- web: `packages\consola\src\features\publico\publico.page.ts`
- web: `packages\consola\src\features\simulacion\simulacion.page.ts`
- web: `packages\consola\src\features\tablero\tablero.page.ts`
- web: `packages\consola\src\rutas.ts`
- web: `packages\consola\src\shared\ui\tabla.component.ts`
- test: `packages\consola\src\shared\mapa-sitios.spec.ts`
- test: `tests\e2e-api\specs\api-real.spec.ts`
- e2e: `tests\e2e-movil\specs\consola-movil.spec.ts`
- e2e: `tests\e2e-web\specs\auditoria-y-paneles.spec.ts`
- e2e: `tests\e2e-web\specs\mapa.spec.ts`
- e2e: `tests\e2e-web\specs\publico-y-acceso.spec.ts`
- otro: `apps\api\src\modules\reporting\reporting.module.ts`

### RF-13
- dominio: `apps\api\src\modules\risk-alerting\domain\alerta-evacuacion.ts`
- aplicacion: `apps\api\src\modules\risk-alerting\application\alertas.service.ts`
- aplicacion: `apps\api\src\modules\risk-alerting\application\ports\out.ts`
- infraestructura: `apps\api\database\01_estructura.sql`
- infraestructura: `apps\api\prisma\schema.prisma`
- web: `apps\mobile\android\app\build\intermediates\assets\debug\mergeDebugAssets\public\chunk-7KYRIOFC.js`
- web: `apps\mobile\android\app\build\intermediates\assets\debug\mergeDebugAssets\public\chunk-E5SAFBCA.js`
- web: `apps\mobile\android\app\build\intermediates\assets\debug\mergeDebugAssets\public\chunk-QDFMSNO6.js`
- web: `apps\mobile\android\app\build\intermediates\assets\debug\mergeDebugAssets\public\chunk-U5K5AMXL.js`
- web: `apps\mobile\android\app\build\intermediates\assets\debug\mergeDebugAssets\public\chunk-WDTE45AE.js`
- web: `apps\mobile\android\app\build\intermediates\assets\debug\mergeDebugAssets\public\chunk-X5N2ANE5.js`
- web: `apps\mobile\android\app\build\intermediates\assets\release\mergeReleaseAssets\public\chunk-5TGTFXOC.js`
- web: `apps\mobile\android\app\build\intermediates\assets\release\mergeReleaseAssets\public\chunk-HSJQ5NTD.js`
- web: `apps\mobile\android\app\build\intermediates\assets\release\mergeReleaseAssets\public\chunk-IRYJT3ND.js`
- web: `apps\mobile\android\app\build\intermediates\assets\release\mergeReleaseAssets\public\chunk-JE3ATY33.js`
- web: `apps\mobile\android\app\build\intermediates\assets\release\mergeReleaseAssets\public\chunk-JP74OH6G.js`
- web: `apps\mobile\android\app\build\intermediates\assets\release\mergeReleaseAssets\public\chunk-NOKMWIGC.js`
- web: `apps\mobile\android\app\src\main\assets\public\chunk-5TGTFXOC.js`
- web: `apps\mobile\android\app\src\main\assets\public\chunk-HSJQ5NTD.js`
- web: `apps\mobile\android\app\src\main\assets\public\chunk-IRYJT3ND.js`
- web: `apps\mobile\android\app\src\main\assets\public\chunk-JE3ATY33.js`
- web: `apps\mobile\android\app\src\main\assets\public\chunk-JP74OH6G.js`
- web: `apps\mobile\android\app\src\main\assets\public\chunk-NOKMWIGC.js`
- web: `apps\mobile\src\app\core\dispositivo.ports.ts`
- web: `apps\mobile\src\app\layout\shell-movil.component.ts`
- web: `apps\mobile\www\browser\chunk-5TGTFXOC.js`
- web: `apps\mobile\www\browser\chunk-HSJQ5NTD.js`
- web: `apps\mobile\www\browser\chunk-IRYJT3ND.js`
- web: `apps\mobile\www\browser\chunk-JE3ATY33.js`
- web: `apps\mobile\www\browser\chunk-JP74OH6G.js`
- web: `apps\mobile\www\browser\chunk-NOKMWIGC.js`
- web: `apps\web\src\app\layout\shell.component.ts`
- web: `packages\consola\src\features\alertas\alertas.page.ts`
- web: `packages\consola\src\features\publico\publico.page.ts`
- web: `packages\consola\src\features\simulacion\simulacion.page.ts`
- web: `packages\consola\src\features\tablero\tablero.page.ts`
- web: `packages\consola\src\rutas.ts`
- test: `apps\api\src\modules\risk-alerting\__tests__\domain\alerta.test.ts`
- test: `apps\api\src\modules\risk-alerting\__tests__\infrastructure\alertas-postgres.int-spec.ts`
- test: `apps\api\src\shared-kernel\__tests__\domain\contratos.test.ts`
- e2e: `tests\e2e-movil\specs\consola-movil.spec.ts`
- otro: `packages\contracts\dist-esm\schemas.js`
- otro: `packages\contracts\src\schemas.ts`

### RF-14
- aplicacion: `apps\api\src\modules\hydrology\application\ports\out.ts`
- aplicacion: `apps\api\src\modules\hydrology\application\use-cases\hidrologia.service.ts`
- infraestructura: `apps\api\prisma\schema.prisma`
- web: `packages\consola\src\core\ports.ts`
- test: `apps\api\src\modules\hydrology\__tests__\application\open-meteo.test.ts`

### RF-15
- dominio: `apps\api\src\modules\device-registry\domain\dispositivo.ts`
- aplicacion: `apps\api\src\modules\device-registry\application\use-cases\dispositivos.service.ts`
- infraestructura: `apps\api\database\03_dispositivos.sql`
- infraestructura: `apps\api\src\modules\device-registry\infrastructure\in\dispositivos.controller.ts`
- infraestructura: `apps\api\src\platform\security\device-signature.guard.ts`
- web: `apps\mobile\android\app\build\intermediates\assets\debug\mergeDebugAssets\public\chunk-RYPLQIEB.js`
- web: `apps\mobile\android\app\build\intermediates\assets\debug\mergeDebugAssets\public\chunk-X5N2ANE5.js`
- web: `apps\mobile\android\app\build\intermediates\assets\release\mergeReleaseAssets\public\chunk-5TGTFXOC.js`
- web: `apps\mobile\android\app\build\intermediates\assets\release\mergeReleaseAssets\public\chunk-JYH4HGRY.js`
- web: `apps\mobile\android\app\src\main\assets\public\chunk-5TGTFXOC.js`
- web: `apps\mobile\android\app\src\main\assets\public\chunk-JYH4HGRY.js`
- web: `apps\mobile\www\browser\chunk-5TGTFXOC.js`
- web: `apps\mobile\www\browser\chunk-JYH4HGRY.js`
- web: `packages\consola\src\features\dispositivos\asistente-esp32.component.ts`
- web: `packages\consola\src\features\dispositivos\dispositivos.page.ts`
- web: `packages\consola\src\features\dispositivos\firmware-esp32.ts`
- web: `packages\consola\src\rutas.ts`
- test: `apps\api\src\modules\device-registry\__tests__\application\dispositivos.test.ts`
- test: `apps\api\src\modules\device-registry\__tests__\domain\dispositivo.test.ts`
- test: `apps\api\src\modules\device-registry\__tests__\infrastructure\dispositivos-postgres.int-spec.ts`
- test: `packages\consola\src\features\dispositivos\dispositivos.spec.ts`
- e2e: `tests\e2e-movil\specs\consola-movil.spec.ts`
- e2e: `tests\e2e-web\specs\dispositivos.spec.ts`
- otro: `packages\contracts\dist-esm\enums.js`
- otro: `packages\contracts\dist-esm\errores.js`
- otro: `packages\contracts\dist-esm\schemas.js`
- otro: `packages\contracts\src\dtos.ts`
- otro: `packages\contracts\src\enums.ts`
- otro: `packages\contracts\src\errores.ts`
- otro: `packages\contracts\src\schemas.ts`

### RN-01
- dominio: `apps\api\src\modules\gate-control\domain\model\apertura-pct.ts`
- dominio: `apps\api\src\modules\gate-control\domain\model\maniobra.ts`
- infraestructura: `apps\api\database\01_estructura.sql`
- infraestructura: `apps\api\prisma\restricciones.sql`
- infraestructura: `apps\api\prisma\schema.prisma`
- web: `apps\mobile\android\app\build\intermediates\assets\debug\mergeDebugAssets\public\chunk-23XSOE4V.js`
- web: `apps\mobile\android\app\build\intermediates\assets\release\mergeReleaseAssets\public\chunk-7LRX7Q5J.js`
- web: `apps\mobile\android\app\src\main\assets\public\chunk-7LRX7Q5J.js`
- web: `apps\mobile\www\browser\chunk-7LRX7Q5J.js`
- web: `packages\consola\src\features\compuertas\asistente-maniobra.component.ts`
- test: `apps\api\src\modules\gate-control\__tests__\domain\maniobra.test.ts`
- test: `apps\api\src\shared-kernel\__tests__\domain\contratos.test.ts`
- otro: `packages\contracts\dist-esm\errores.js`
- otro: `packages\contracts\dist-esm\schemas.js`
- otro: `packages\contracts\src\errores.ts`
- otro: `packages\contracts\src\schemas.ts`

### RN-02
- dominio: `apps\api\src\modules\gate-control\domain\model\maniobra.ts`
- dominio: `apps\api\src\modules\gate-control\domain\model\reglas.ts`
- dominio: `apps\api\src\modules\gate-control\domain\policies\apertura-fisica.policy.ts`
- dominio: `apps\api\src\modules\gate-control\domain\policies\limite-apertura.policy.ts`
- dominio: `apps\api\src\modules\risk-alerting\domain\alerta-evacuacion.ts`
- aplicacion: `apps\api\src\modules\gate-control\application\use-cases\autorizar-maniobra.service.ts`
- aplicacion: `apps\api\src\modules\gate-control\application\use-cases\confirmar-apertura-manual.service.ts`
- aplicacion: `apps\api\src\modules\gate-control\application\use-cases\ejecutar-maniobra.service.ts`
- aplicacion: `apps\api\src\modules\gate-control\application\use-cases\solicitar-maniobra.service.ts`
- aplicacion: `apps\api\src\modules\risk-alerting\application\alertas.service.ts`
- aplicacion: `apps\api\src\modules\risk-alerting\application\ports\in.ts`
- web: `apps\mobile\android\app\build\intermediates\assets\debug\mergeDebugAssets\public\chunk-23XSOE4V.js`
- web: `apps\mobile\android\app\build\intermediates\assets\debug\mergeDebugAssets\public\chunk-QDFMSNO6.js`
- web: `apps\mobile\android\app\build\intermediates\assets\debug\mergeDebugAssets\public\chunk-WDTE45AE.js`
- web: `apps\mobile\android\app\build\intermediates\assets\release\mergeReleaseAssets\public\chunk-7LRX7Q5J.js`
- web: `apps\mobile\android\app\build\intermediates\assets\release\mergeReleaseAssets\public\chunk-JE3ATY33.js`
- web: `apps\mobile\android\app\build\intermediates\assets\release\mergeReleaseAssets\public\chunk-JP74OH6G.js`
- web: `apps\mobile\android\app\src\main\assets\public\chunk-7LRX7Q5J.js`
- web: `apps\mobile\android\app\src\main\assets\public\chunk-JE3ATY33.js`
- web: `apps\mobile\android\app\src\main\assets\public\chunk-JP74OH6G.js`
- web: `apps\mobile\www\browser\chunk-7LRX7Q5J.js`
- web: `apps\mobile\www\browser\chunk-JE3ATY33.js`
- web: `apps\mobile\www\browser\chunk-JP74OH6G.js`
- web: `apps\web\src\environments\environment.mock.ts`
- web: `packages\consola\src\core\traza.ts`
- web: `packages\consola\src\features\alertas\alertas.page.ts`
- web: `packages\consola\src\features\compuertas\asistente-maniobra.component.ts`
- web: `packages\consola\src\features\compuertas\compuertas.page.ts`
- web: `packages\consola\src\features\simulacion\simulacion.page.ts`
- test: `apps\api\src\modules\gate-control\__tests__\application\emergencia-flujo.test.ts`
- test: `apps\api\src\modules\gate-control\__tests__\application\flujo-maniobra.test.ts`
- test: `apps\api\src\modules\gate-control\__tests__\application\h04-apertura-fisica.test.ts`
- test: `apps\api\src\modules\gate-control\__tests__\application\limite-l1-sistema.test.ts`
- test: `apps\api\src\modules\gate-control\__tests__\application\mfa-operaciones.test.ts`
- test: `apps\api\src\modules\gate-control\__tests__\cleanroom\motor.ts`
- test: `apps\api\src\modules\gate-control\__tests__\domain\emergencia.test.ts`
- test: `apps\api\src\modules\gate-control\__tests__\domain\maniobra.test.ts`
- test: `apps\api\src\modules\gate-control\__tests__\domain\reglas.test.ts`
- test: `apps\api\src\modules\gate-control\__tests__\domain\uso-estadistico.test.ts`
- test: `apps\api\src\modules\risk-alerting\__tests__\domain\alerta.test.ts`
- test: `packages\consola\src\infrastructure\mock\mundo-simulado.spec.ts`
- test: `infra\ci\scm.test.mjs`
- e2e: `tests\e2e-web\specs\maniobra.spec.ts`
- otro: `packages\contracts\src\dtos.ts`

### RN-03
- dominio: `apps\api\src\modules\gate-control\domain\model\maniobra-estado.ts`
- aplicacion: `apps\api\src\modules\gate-control\application\ports\out.ts`
- aplicacion: `apps\api\src\modules\gate-control\application\use-cases\solicitar-maniobra.service.ts`
- infraestructura: `apps\api\database\01_estructura.sql`
- infraestructura: `apps\api\prisma\restricciones.sql`
- infraestructura: `apps\api\src\platform\persistence\prisma-unit-of-work.ts`
- test: `apps\api\src\modules\gate-control\__tests__\application\flujo-maniobra.test.ts`
- test: `apps\api\src\modules\gate-control\__tests__\cleanroom\motor.ts`
- test: `apps\api\src\modules\gate-control\__tests__\domain\maniobra-estado.test.ts`
- test: `apps\api\src\modules\gate-control\__tests__\fakes.ts`
- test: `apps\api\src\modules\gate-control\__tests__\infrastructure\prisma-maniobra.int-spec.ts`

### RN-04
- dominio: `apps\api\src\modules\gate-control\domain\model\maniobra.ts`
- dominio: `apps\api\src\modules\gate-control\domain\model\reglas.ts`
- dominio: `apps\api\src\modules\gate-control\domain\policies\apertura-fisica.policy.ts`
- dominio: `apps\api\src\modules\gate-control\domain\policies\paso-maximo.policy.ts`
- aplicacion: `apps\api\src\modules\gate-control\application\use-cases\confirmar-apertura-manual.service.ts`
- aplicacion: `apps\api\src\modules\gate-control\application\use-cases\solicitar-maniobra.service.ts`
- web: `apps\mobile\android\app\build\intermediates\assets\debug\mergeDebugAssets\public\chunk-23XSOE4V.js`
- web: `apps\mobile\android\app\build\intermediates\assets\release\mergeReleaseAssets\public\chunk-7LRX7Q5J.js`
- web: `apps\mobile\android\app\src\main\assets\public\chunk-7LRX7Q5J.js`
- web: `apps\mobile\www\browser\chunk-7LRX7Q5J.js`
- web: `packages\consola\src\features\compuertas\asistente-maniobra.component.ts`
- test: `apps\api\src\modules\gate-control\__tests__\application\emergencia-flujo.test.ts`
- test: `apps\api\src\modules\gate-control\__tests__\application\h04-apertura-fisica.test.ts`
- test: `apps\api\src\modules\gate-control\__tests__\application\limite-l1-sistema.test.ts`
- test: `apps\api\src\modules\gate-control\__tests__\domain\emergencia.test.ts`
- test: `apps\api\src\modules\gate-control\__tests__\domain\maniobra.test.ts`
- test: `apps\api\src\modules\gate-control\__tests__\domain\reglas.test.ts`
- test: `apps\api\src\modules\gate-control\__tests__\domain\uso-estadistico.test.ts`
- test: `packages\consola\src\infrastructure\mock\mundo-simulado.spec.ts`
- test: `infra\ci\scm.test.mjs`
- e2e: `tests\e2e-web\specs\maniobra.spec.ts`
- otro: `packages\contracts\src\dtos.ts`

### RN-05
- dominio: `apps\api\src\modules\gate-control\domain\model\emergencia.ts`
- dominio: `apps\api\src\modules\gate-control\domain\model\maniobra.ts`
- dominio: `apps\api\src\modules\gate-control\domain\model\reglas.ts`
- dominio: `apps\api\src\modules\gate-control\domain\policies\simulacion-vigente.policy.ts`
- dominio: `apps\api\src\modules\identity-access\domain\factor-mfa.ts`
- aplicacion: `apps\api\src\modules\gate-control\application\use-cases\autorizar-maniobra.service.ts`
- aplicacion: `apps\api\src\modules\gate-control\application\use-cases\simular-maniobra.service.ts`
- aplicacion: `apps\api\src\modules\hydraulic-simulation\application\simular-descarga.service.ts`
- infraestructura: `apps\api\database\04_emergencia.sql`
- web: `apps\mobile\android\app\build\intermediates\assets\debug\mergeDebugAssets\public\chunk-23XSOE4V.js`
- web: `apps\mobile\android\app\build\intermediates\assets\debug\mergeDebugAssets\public\chunk-WDTE45AE.js`
- web: `apps\mobile\android\app\build\intermediates\assets\release\mergeReleaseAssets\public\chunk-7LRX7Q5J.js`
- web: `apps\mobile\android\app\build\intermediates\assets\release\mergeReleaseAssets\public\chunk-JE3ATY33.js`
- web: `apps\mobile\android\app\src\main\assets\public\chunk-7LRX7Q5J.js`
- web: `apps\mobile\android\app\src\main\assets\public\chunk-JE3ATY33.js`
- web: `apps\mobile\www\browser\chunk-7LRX7Q5J.js`
- web: `apps\mobile\www\browser\chunk-JE3ATY33.js`
- web: `packages\consola\src\features\compuertas\asistente-maniobra.component.ts`
- web: `packages\consola\src\features\simulacion\simulacion.page.ts`
- test: `apps\api\src\modules\gate-control\__tests__\application\emergencia-flujo.test.ts`
- test: `apps\api\src\modules\gate-control\__tests__\domain\emergencia.test.ts`
- test: `apps\api\src\modules\gate-control\__tests__\domain\maniobra.test.ts`
- test: `apps\api\src\modules\gate-control\__tests__\domain\reglas.test.ts`
- test: `apps\api\src\modules\gate-control\__tests__\domain\uso-estadistico.test.ts`
- test: `apps\api\src\modules\identity-access\__tests__\domain\factor-mfa.test.ts`
- test: `infra\ci\scm.test.mjs`
- e2e: `tests\e2e-movil\specs\consola-movil.spec.ts`
- e2e: `tests\e2e-web\specs\maniobra.spec.ts`

### RN-06
- dominio: `apps\api\src\modules\gate-control\domain\model\emergencia.ts`
- dominio: `apps\api\src\modules\gate-control\domain\model\maniobra.ts`
- dominio: `apps\api\src\modules\gate-control\domain\policies\segregacion.policy.ts`
- dominio: `apps\api\src\shared-kernel\domain\actor.ts`
- aplicacion: `apps\api\src\modules\gate-control\application\use-cases\autorizar-maniobra.service.ts`
- aplicacion: `apps\api\src\modules\gate-control\application\use-cases\cerrar-maniobra.service.ts`
- infraestructura: `apps\api\database\01_estructura.sql`
- infraestructura: `apps\api\database\04_emergencia.sql`
- infraestructura: `apps\api\prisma\restricciones.sql`
- web: `apps\mobile\android\app\build\intermediates\assets\debug\mergeDebugAssets\public\chunk-23XSOE4V.js`
- web: `apps\mobile\android\app\build\intermediates\assets\release\mergeReleaseAssets\public\chunk-7LRX7Q5J.js`
- web: `apps\mobile\android\app\src\main\assets\public\chunk-7LRX7Q5J.js`
- web: `apps\mobile\www\browser\chunk-7LRX7Q5J.js`
- web: `apps\web\src\environments\environment.mock.ts`
- web: `packages\consola\src\features\compuertas\asistente-maniobra.component.ts`
- web: `packages\consola\src\features\compuertas\compuertas.page.ts`
- test: `apps\api\src\modules\gate-control\__tests__\application\emergencia-flujo.test.ts`
- test: `apps\api\src\modules\gate-control\__tests__\application\flujo-maniobra.test.ts`
- test: `apps\api\src\modules\gate-control\__tests__\application\mfa-operaciones.test.ts`
- test: `apps\api\src\modules\gate-control\__tests__\domain\emergencia.test.ts`
- test: `apps\api\src\modules\gate-control\__tests__\domain\maniobra.test.ts`
- test: `apps\api\src\modules\gate-control\__tests__\domain\uso-estadistico.test.ts`
- test: `packages\consola\src\infrastructure\mock\mundo-simulado.spec.ts`
- e2e: `tests\e2e-movil\specs\consola-movil.spec.ts`
- e2e: `tests\e2e-web\evidencia.ts`
- e2e: `tests\e2e-web\specs\maniobra.spec.ts`
- otro: `packages\contracts\dist-esm\errores.js`
- otro: `packages\contracts\src\errores.ts`

### RN-07
- dominio: `apps\api\src\modules\hydrology\domain\hidrologia.ts`
- aplicacion: `apps\api\src\modules\hydrology\application\use-cases\hidrologia.service.ts`
- infraestructura: `apps\api\database\02_datos_referencia.sql`
- web: `apps\mobile\android\app\build\intermediates\assets\debug\mergeDebugAssets\public\chunk-LNBT3GST.js`
- web: `apps\mobile\android\app\build\intermediates\assets\debug\mergeDebugAssets\public\chunk-U5K5AMXL.js`
- web: `apps\mobile\android\app\build\intermediates\assets\release\mergeReleaseAssets\public\chunk-HSJQ5NTD.js`
- web: `apps\mobile\android\app\build\intermediates\assets\release\mergeReleaseAssets\public\chunk-J4F2APK3.js`
- web: `apps\mobile\android\app\src\main\assets\public\chunk-HSJQ5NTD.js`
- web: `apps\mobile\android\app\src\main\assets\public\chunk-J4F2APK3.js`
- web: `apps\mobile\www\browser\chunk-HSJQ5NTD.js`
- web: `apps\mobile\www\browser\chunk-J4F2APK3.js`
- web: `packages\consola\src\features\embalses\embalses.page.ts`
- web: `packages\consola\src\features\tablero\tablero.page.ts`
- test: `apps\api\src\modules\hydrology\__tests__\domain\hidrologia.test.ts`
- otro: `packages\contracts\dist-esm\errores.js`
- otro: `packages\contracts\src\errores.ts`

### RN-08
- dominio: `apps\api\src\modules\gate-control\domain\model\maniobra.ts`
- aplicacion: `apps\api\src\modules\audit\application\use-cases\auditoria.service.ts`
- aplicacion: `apps\api\src\modules\gate-control\application\use-cases\autorizar-maniobra.service.ts`
- aplicacion: `apps\api\src\modules\gate-control\application\use-cases\cerrar-maniobra.service.ts`
- aplicacion: `apps\api\src\modules\gate-control\application\use-cases\confirmar-apertura-manual.service.ts`
- aplicacion: `apps\api\src\modules\gate-control\application\use-cases\confirmar-ejecucion.service.ts`
- aplicacion: `apps\api\src\modules\gate-control\application\use-cases\ejecutar-maniobra.service.ts`
- aplicacion: `apps\api\src\modules\gate-control\application\use-cases\emergencia.services.ts`
- aplicacion: `apps\api\src\modules\gate-control\application\use-cases\simular-maniobra.service.ts`
- aplicacion: `apps\api\src\modules\gate-control\application\use-cases\solicitar-maniobra.service.ts`
- aplicacion: `apps\api\src\shared-kernel\application\ejecutar-auditado.ts`
- aplicacion: `apps\api\src\shared-kernel\application\ports.ts`
- infraestructura: `apps\api\src\platform\persistence\prisma-unit-of-work.ts`
- test: `apps\api\src\modules\gate-control\__tests__\application\emergencia-flujo.test.ts`
- test: `apps\api\src\modules\gate-control\__tests__\application\flujo-maniobra.test.ts`
- test: `apps\api\src\modules\gate-control\__tests__\application\h04-apertura-fisica.test.ts`

### RN-09
- dominio: `apps\api\src\modules\hydrology\domain\hidrologia.ts`
- aplicacion: `apps\api\src\modules\hydrology\application\use-cases\hidrologia.service.ts`
- infraestructura: `apps\api\database\01_estructura.sql`
- infraestructura: `apps\api\prisma\schema.prisma`
- web: `apps\mobile\android\app\build\intermediates\assets\debug\mergeDebugAssets\public\chunk-LNBT3GST.js`
- web: `apps\mobile\android\app\build\intermediates\assets\debug\mergeDebugAssets\public\chunk-U5K5AMXL.js`
- web: `apps\mobile\android\app\build\intermediates\assets\release\mergeReleaseAssets\public\chunk-HSJQ5NTD.js`
- web: `apps\mobile\android\app\build\intermediates\assets\release\mergeReleaseAssets\public\chunk-J4F2APK3.js`
- web: `apps\mobile\android\app\src\main\assets\public\chunk-HSJQ5NTD.js`
- web: `apps\mobile\android\app\src\main\assets\public\chunk-J4F2APK3.js`
- web: `apps\mobile\www\browser\chunk-HSJQ5NTD.js`
- web: `apps\mobile\www\browser\chunk-J4F2APK3.js`
- web: `packages\consola\src\features\embalses\embalses.page.ts`
- web: `packages\consola\src\features\tablero\tablero.page.ts`
- web: `packages\consola\src\shared\mapa-sitios.ts`
- web: `packages\consola\src\shared\ui\tendencia.component.ts`
- test: `apps\api\src\modules\hydrology\__tests__\domain\hidrologia.test.ts`
- test: `packages\consola\src\shared\mapa-sitios.spec.ts`
- otro: `packages\contracts\dist-esm\errores.js`
- otro: `packages\contracts\src\errores.ts`

### RN-10
- dominio: `apps\api\src\modules\risk-alerting\domain\alerta-evacuacion.ts`
- aplicacion: `apps\api\src\modules\risk-alerting\application\alertas.service.ts`
- infraestructura: `apps\api\database\01_estructura.sql`
- infraestructura: `apps\api\prisma\schema.prisma`
- web: `apps\mobile\android\app\build\intermediates\assets\debug\mergeDebugAssets\public\chunk-QDFMSNO6.js`
- web: `apps\mobile\android\app\build\intermediates\assets\release\mergeReleaseAssets\public\chunk-JP74OH6G.js`
- web: `apps\mobile\android\app\src\main\assets\public\chunk-JP74OH6G.js`
- web: `apps\mobile\www\browser\chunk-JP74OH6G.js`
- web: `packages\consola\src\features\alertas\alertas.page.ts`
- test: `apps\api\src\modules\risk-alerting\__tests__\domain\alerta.test.ts`
- test: `apps\api\src\modules\risk-alerting\__tests__\infrastructure\alertas-postgres.int-spec.ts`
- otro: `packages\contracts\dist-esm\errores.js`
- otro: `packages\contracts\dist-esm\schemas.js`
- otro: `packages\contracts\src\errores.ts`
- otro: `packages\contracts\src\schemas.ts`

### RN-11
- dominio: `apps\api\src\modules\identity-access\domain\factor-mfa.ts`
- dominio: `apps\api\src\modules\identity-access\domain\usuario.ts`
- aplicacion: `apps\api\src\modules\identity-access\application\use-cases\mfa.service.ts`
- aplicacion: `apps\api\src\modules\identity-access\application\use-cases\sesion.service.ts`
- infraestructura: `apps\api\database\01_estructura.sql`
- infraestructura: `apps\api\prisma\schema.prisma`
- web: `apps\mobile\android\app\build\intermediates\assets\debug\mergeDebugAssets\public\chunk-BCTDF3FP.js`
- web: `apps\mobile\android\app\build\intermediates\assets\debug\mergeDebugAssets\public\chunk-M475BD2R.js`
- web: `apps\mobile\android\app\build\intermediates\assets\release\mergeReleaseAssets\public\chunk-Q657PJT4.js`
- web: `apps\mobile\android\app\build\intermediates\assets\release\mergeReleaseAssets\public\chunk-RPGW4PVK.js`
- web: `apps\mobile\android\app\src\main\assets\public\chunk-Q657PJT4.js`
- web: `apps\mobile\android\app\src\main\assets\public\chunk-RPGW4PVK.js`
- web: `apps\mobile\www\browser\chunk-Q657PJT4.js`
- web: `apps\mobile\www\browser\chunk-RPGW4PVK.js`
- web: `packages\consola\src\features\acceso\login.page.ts`
- web: `packages\consola\src\features\usuarios\usuarios.page.ts`
- test: `apps\api\src\modules\identity-access\__tests__\application\mfa.test.ts`
- test: `apps\api\src\modules\identity-access\__tests__\application\sesion.test.ts`
- test: `apps\api\src\modules\identity-access\__tests__\domain\factor-mfa.test.ts`
- test: `apps\api\src\modules\identity-access\__tests__\domain\usuario.test.ts`
- test: `apps\api\src\modules\identity-access\__tests__\infrastructure\sesion-postgres.int-spec.ts`
- test: `packages\consola\src\infrastructure\mock\mundo-simulado.spec.ts`
- test: `tests\e2e-api\specs\api-real.spec.ts`
- e2e: `tests\e2e-web\specs\publico-y-acceso.spec.ts`
- otro: `packages\contracts\dist-esm\errores.js`
- otro: `packages\contracts\src\errores.ts`

### RN-12
- dominio: `apps\api\src\modules\identity-access\domain\usuario.ts`
- aplicacion: `apps\api\src\modules\identity-access\application\use-cases\usuarios.service.ts`
- web: `apps\mobile\android\app\build\intermediates\assets\debug\mergeDebugAssets\public\chunk-BCTDF3FP.js`
- web: `apps\mobile\android\app\build\intermediates\assets\release\mergeReleaseAssets\public\chunk-RPGW4PVK.js`
- web: `apps\mobile\android\app\src\main\assets\public\chunk-RPGW4PVK.js`
- web: `apps\mobile\www\browser\chunk-RPGW4PVK.js`
- web: `packages\consola\src\features\usuarios\usuarios.page.ts`
- test: `apps\api\src\modules\identity-access\__tests__\application\mfa.test.ts`
- test: `apps\api\src\modules\identity-access\__tests__\domain\usuario.test.ts`
- otro: `packages\contracts\dist-esm\errores.js`
- otro: `packages\contracts\src\errores.ts`

### RN-13
- dominio: `apps\api\src\modules\gate-control\domain\model\compuerta.ts`
- dominio: `apps\api\src\modules\gate-control\domain\model\maniobra.ts`
- aplicacion: `apps\api\src\modules\gate-control\application\use-cases\ejecutar-maniobra.service.ts`
- aplicacion: `apps\api\src\modules\gate-control\application\use-cases\solicitar-maniobra.service.ts`
- infraestructura: `apps\api\database\01_estructura.sql`
- infraestructura: `apps\api\prisma\schema.prisma`
- test: `apps\api\src\modules\gate-control\__tests__\domain\maniobra.test.ts`
- otro: `packages\contracts\dist-esm\errores.js`
- otro: `packages\contracts\src\errores.ts`

### RN-14
- dominio: `apps\api\src\modules\gate-control\domain\model\maniobra.ts`
- aplicacion: `apps\api\src\modules\gate-control\application\ports\out.ts`
- aplicacion: `apps\api\src\modules\gate-control\application\use-cases\confirmar-ejecucion.service.ts`
- aplicacion: `apps\api\src\modules\gate-control\application\use-cases\ejecutar-maniobra.service.ts`
- aplicacion: `apps\api\src\modules\gate-control\application\use-cases\vigilar-maniobras.service.ts`
- infraestructura: `apps\api\src\modules\gate-control\infrastructure\in\jobs\watchdog.job.ts`
- web: `apps\mobile\android\app\build\intermediates\assets\debug\mergeDebugAssets\public\chunk-U5K5AMXL.js`
- web: `apps\mobile\android\app\build\intermediates\assets\debug\mergeDebugAssets\public\chunk-X5N2ANE5.js`
- web: `apps\mobile\android\app\build\intermediates\assets\release\mergeReleaseAssets\public\chunk-5TGTFXOC.js`
- web: `apps\mobile\android\app\build\intermediates\assets\release\mergeReleaseAssets\public\chunk-HSJQ5NTD.js`
- web: `apps\mobile\android\app\src\main\assets\public\chunk-5TGTFXOC.js`
- web: `apps\mobile\android\app\src\main\assets\public\chunk-HSJQ5NTD.js`
- web: `apps\mobile\www\browser\chunk-5TGTFXOC.js`
- web: `apps\mobile\www\browser\chunk-HSJQ5NTD.js`
- web: `packages\consola\src\features\tablero\tablero.page.ts`
- web: `packages\consola\src\infrastructure\mock\control-caos.component.ts`
- test: `apps\api\src\modules\gate-control\__tests__\application\flujo-maniobra.test.ts`
- test: `apps\api\src\modules\gate-control\__tests__\cleanroom\motor.ts`
- test: `apps\api\src\modules\gate-control\__tests__\domain\maniobra.test.ts`
- e2e: `tests\e2e-web\specs\maniobra.spec.ts`
- otro: `packages\contracts\dist-esm\errores.js`
- otro: `packages\contracts\src\errores.ts`

### RNF-01
- infraestructura: `apps\api\database\00_crear_base.sql`
- infraestructura: `.github\workflows\ci.yml`
- test: `apps\api\src\modules\identity-access\__tests__\infrastructure\sesion-postgres.int-spec.ts`
- test: `apps\api\src\shared-kernel\__tests__\domain\contratos.test.ts`
- test: `apps\mobile\src\app\infrastructure\http\auth-movil.adapter.spec.ts`
- test: `tests\e2e-api\specs\api-real.spec.ts`
- test: `infra\ci\apk-liberacion.test.mjs`
- test: `infra\ci\audit-excepciones.test.mjs`
- test: `infra\ci\nginx-servidor.test.mjs`
- test: `infra\ci\seguridad.test.mjs`

### RNF-02
- aplicacion: `apps\api\src\modules\device-registry\application\ports\out.ts`
- aplicacion: `apps\api\src\modules\risk-alerting\application\alertas.service.ts`
- aplicacion: `apps\api\src\modules\risk-alerting\application\ports\out.ts`
- infraestructura: `apps\api\database\01_estructura.sql`
- infraestructura: `apps\api\prisma\schema.prisma`
- infraestructura: `apps\api\src\modules\identity-access\infrastructure\in\usuarios.controller.ts`
- infraestructura: `apps\api\src\platform\realtime\realtime.gateway.ts`
- web: `apps\mobile\src\app\core\dispositivo.ports.ts`
- test: `apps\api\src\modules\device-registry\__tests__\application\dispositivos.test.ts`
- test: `apps\api\src\modules\device-registry\__tests__\infrastructure\dispositivos-postgres.int-spec.ts`
- test: `apps\mobile\src\app\infrastructure\http\auth-movil.adapter.spec.ts`

### RNF-03
- dominio: `apps\api\src\modules\audit\domain\cadena-auditoria.ts`
- dominio: `apps\api\src\shared-kernel\domain\aggregate-root.ts`
- infraestructura: `apps\api\src\platform\persistence\prisma-unit-of-work.ts`
- web: `apps\mobile\android\app\build\intermediates\assets\debug\mergeDebugAssets\public\chunk-A47YOQOP.js`
- web: `apps\mobile\android\app\build\intermediates\assets\release\mergeReleaseAssets\public\chunk-CJA6UUJT.js`
- web: `apps\mobile\android\app\src\main\assets\public\chunk-CJA6UUJT.js`
- web: `apps\mobile\www\browser\chunk-CJA6UUJT.js`
- web: `packages\consola\src\features\auditoria\auditoria.page.ts`
- test: `apps\api\src\modules\audit\__tests__\domain\cadena-auditoria.test.ts`
- test: `packages\consola\src\shared\formato.spec.ts`

### RNF-04
- infraestructura: `apps\api\src\platform\health\health.controller.ts`
- infraestructura: `.github\workflows\ci.yml`
- infraestructura: `infra\compose.servidor.yml`
- infraestructura: `infra\monitor\disponibilidad.mjs`
- infraestructura: `infra\respaldo\respaldo-bd.mjs`
- web: `apps\mobile\android\app\build\intermediates\assets\debug\mergeDebugAssets\public\chunk-7KYRIOFC.js`
- web: `apps\mobile\android\app\build\intermediates\assets\debug\mergeDebugAssets\public\chunk-VWFYHI7P.js`
- web: `apps\mobile\android\app\build\intermediates\assets\release\mergeReleaseAssets\public\chunk-G3IPFX5F.js`
- web: `apps\mobile\android\app\build\intermediates\assets\release\mergeReleaseAssets\public\chunk-NOKMWIGC.js`
- web: `apps\mobile\android\app\src\main\assets\public\chunk-G3IPFX5F.js`
- web: `apps\mobile\android\app\src\main\assets\public\chunk-NOKMWIGC.js`
- web: `apps\mobile\src\app\layout\shell-movil.component.ts`
- web: `apps\mobile\www\browser\chunk-G3IPFX5F.js`
- web: `apps\mobile\www\browser\chunk-NOKMWIGC.js`
- web: `apps\web\src\app\layout\shell.component.ts`
- web: `packages\consola\src\features\indicadores\indicadores.page.ts`
- test: `infra\monitor\disponibilidad.test.mjs`
- test: `infra\respaldo\respaldo-bd.test.mjs`

### RNF-05
- infraestructura: `apps\api\src\platform\health\health.controller.ts`
- infraestructura: `infra\monitor\recuperacion.mjs`
- web: `apps\mobile\android\app\build\intermediates\assets\debug\mergeDebugAssets\public\chunk-LNBT3GST.js`
- web: `apps\mobile\android\app\build\intermediates\assets\debug\mergeDebugAssets\public\chunk-U5K5AMXL.js`
- web: `apps\mobile\android\app\build\intermediates\assets\debug\mergeDebugAssets\public\chunk-VWFYHI7P.js`
- web: `apps\mobile\android\app\build\intermediates\assets\release\mergeReleaseAssets\public\chunk-G3IPFX5F.js`
- web: `apps\mobile\android\app\build\intermediates\assets\release\mergeReleaseAssets\public\chunk-HSJQ5NTD.js`
- web: `apps\mobile\android\app\build\intermediates\assets\release\mergeReleaseAssets\public\chunk-J4F2APK3.js`
- web: `apps\mobile\android\app\src\main\assets\public\chunk-G3IPFX5F.js`
- web: `apps\mobile\android\app\src\main\assets\public\chunk-HSJQ5NTD.js`
- web: `apps\mobile\android\app\src\main\assets\public\chunk-J4F2APK3.js`
- web: `apps\mobile\www\browser\chunk-G3IPFX5F.js`
- web: `apps\mobile\www\browser\chunk-HSJQ5NTD.js`
- web: `apps\mobile\www\browser\chunk-J4F2APK3.js`
- web: `packages\consola\src\features\embalses\embalses.page.ts`
- web: `packages\consola\src\features\indicadores\indicadores.page.ts`
- web: `packages\consola\src\features\tablero\tablero.page.ts`
- test: `apps\api\src\modules\gate-control\__tests__\domain\uso-estadistico.test.ts`
- test: `apps\simulator\src\campana.test.mjs`
- test: `apps\simulator\src\confiabilidad.test.mjs`
- test: `apps\simulator\src\modelo.test.mjs`
- test: `infra\ci\confiabilidad-informe.test.mjs`
- test: `infra\monitor\recuperacion.test.mjs`
- otro: `apps\simulator\src\campana.mjs`
- otro: `apps\simulator\src\confiabilidad.mjs`
- otro: `apps\simulator\src\escenario.mjs`

### RNF-06
- aplicacion: `apps\api\src\modules\hydrology\application\use-cases\hidrologia.service.ts`
- infraestructura: `apps\api\src\platform\config\env.ts`
- infraestructura: `apps\api\src\platform\config\limite-tasa.ts`
- infraestructura: `apps\api\src\platform\config\proxy.ts`
- infraestructura: `.github\workflows\ci.yml`
- infraestructura: `infra\carga\carga.mjs`
- infraestructura: `infra\compose.servidor.yml`
- test: `apps\api\src\modules\hydrology\__tests__\application\cache-estados.test.ts`
- test: `apps\api\src\platform\config\__tests__\application\limite-tasa.test.ts`
- test: `apps\api\src\platform\config\__tests__\application\proxy.test.ts`
- test: `infra\carga\carga.test.mjs`
- test: `infra\ci\bundle.test.mjs`
- test: `infra\ci\nginx-servidor.test.mjs`
- otro: `apps\api\src\app.module.ts`
- otro: `apps\api\src\main.ts`
- otro: `apps\api\src\modules\hydrology\hydrology.module.ts`

### RNF-07
- web: `apps\mobile\android\app\build\intermediates\assets\debug\mergeDebugAssets\public\chunk-23XSOE4V.js`
- web: `apps\mobile\android\app\build\intermediates\assets\release\mergeReleaseAssets\public\chunk-7LRX7Q5J.js`
- web: `apps\mobile\android\app\src\main\assets\public\chunk-7LRX7Q5J.js`
- web: `apps\mobile\www\browser\chunk-7LRX7Q5J.js`
- web: `packages\consola\src\features\compuertas\asistente-maniobra.component.ts`
- test: `infra\ci\sus.test.mjs`
- e2e: `tests\e2e-web\specs\accesibilidad.spec.ts`
- e2e: `tests\e2e-web\specs\maniobra.spec.ts`

### RNF-08
- infraestructura: `.github\workflows\ci.yml`
- web: `apps\mobile\android\app\build\intermediates\assets\debug\mergeDebugAssets\public\chunk-7KYRIOFC.js`
- web: `apps\mobile\android\app\build\intermediates\assets\debug\mergeDebugAssets\public\chunk-E5SAFBCA.js`
- web: `apps\mobile\android\app\build\intermediates\assets\release\mergeReleaseAssets\public\chunk-IRYJT3ND.js`
- web: `apps\mobile\android\app\build\intermediates\assets\release\mergeReleaseAssets\public\chunk-NOKMWIGC.js`
- web: `apps\mobile\android\app\src\main\assets\public\chunk-IRYJT3ND.js`
- web: `apps\mobile\android\app\src\main\assets\public\chunk-NOKMWIGC.js`
- web: `apps\mobile\src\app\layout\shell-movil.component.ts`
- web: `apps\mobile\www\browser\chunk-IRYJT3ND.js`
- web: `apps\mobile\www\browser\chunk-NOKMWIGC.js`
- web: `packages\consola\src\features\publico\publico.page.ts`
- test: `tests\e2e-api\specs\api-real.spec.ts`
- e2e: `tests\e2e-movil\specs\consola-movil.spec.ts`
- e2e: `tests\e2e-web\playwright.config.ts`
- e2e: `tests\e2e-web\specs\auditoria-y-paneles.spec.ts`
- e2e: `tests\e2e-web\specs\publico-y-acceso.spec.ts`

### RNF-09
- infraestructura: `apps\api\src\modules\identity-access\infrastructure\in\cliente-movil.ts`
- web: `apps\mobile\capacitor.config.ts`
- web: `apps\mobile\src\app\infrastructure\http\auth-movil.adapter.ts`
- test: `apps\api\src\modules\identity-access\__tests__\application\cliente-movil.test.ts`
- test: `apps\mobile\src\app\core\cola-sin-conexion.spec.ts`
- test: `apps\mobile\src\app\infrastructure\http\auth-movil.adapter.spec.ts`
- test: `infra\ci\apk-liberacion.test.mjs`
- e2e: `tests\e2e-movil\specs\consola-movil.spec.ts`

### RNF-10
- infraestructura: `apps\api\src\platform\config\origenes.ts`
- infraestructura: `.github\workflows\ci.yml`
- infraestructura: `infra\compose.servidor.yml`
- infraestructura: `.dependency-cruiser.cjs`
- web: `apps\mobile\android\app\build\intermediates\assets\debug\mergeDebugAssets\public\chunk-M475BD2R.js`
- web: `apps\mobile\android\app\build\intermediates\assets\release\mergeReleaseAssets\public\chunk-Q657PJT4.js`
- web: `apps\mobile\android\app\src\main\assets\public\chunk-Q657PJT4.js`
- web: `apps\mobile\capacitor.config.ts`
- web: `apps\mobile\scripts\escribir-config.mjs`
- web: `apps\mobile\src\app\app.config.ts`
- web: `apps\mobile\src\app\infrastructure\http\auth-movil.adapter.ts`
- web: `apps\mobile\src\main.ts`
- web: `apps\mobile\www\browser\chunk-Q657PJT4.js`
- web: `apps\web\src\app\app.config.ts`
- web: `apps\web\src\main.ts`
- web: `packages\consola\src\core\servidor.ts`
- web: `packages\consola\src\features\acceso\login.page.ts`
- web: `packages\consola\src\shared\ui\origen-datos.component.ts`
- test: `apps\api\src\platform\config\__tests__\application\origenes.test.ts`
- test: `apps\mobile\src\app\infrastructure\http\auth-movil.adapter.spec.ts`
- test: `packages\consola\src\core\servidor.spec.ts`
- test: `infra\ci\mantenibilidad.test.mjs`
- test: `infra\ci\nube.test.mjs`
- otro: `apps\api\eslint.config.mjs`
- otro: `apps\simulator\src\main.mjs`

### RNF-11
- infraestructura: `.github\workflows\ci.yml`
- infraestructura: `infra\compose.servidor.yml`
- web: `apps\mobile\karma.conf.js`
- web: `packages\consola\src\core\traza.ts`
- test: `infra\ci\apk-liberacion.test.mjs`
- test: `infra\ci\especificacion.test.mjs`
- test: `infra\ci\evidencia.test.mjs`
- test: `infra\ci\matriz.test.mjs`
- test: `infra\ci\metricas.test.mjs`
- test: `infra\ci\scm.test.mjs`

### RNF-12
- dominio: `apps\api\src\modules\gate-control\domain\model\maniobra.ts`
- aplicacion: `apps\api\src\modules\gate-control\application\use-cases\confirmar-apertura-manual.service.ts`
- aplicacion: `apps\api\src\modules\gate-control\application\use-cases\ejecutar-maniobra.service.ts`
- aplicacion: `apps\api\src\modules\gate-control\application\use-cases\vigilar-maniobras.service.ts`
- infraestructura: `infra\monitor\recuperacion.mjs`
- web: `apps\mobile\android\app\build\intermediates\assets\debug\mergeDebugAssets\public\chunk-X5N2ANE5.js`
- web: `apps\mobile\android\app\build\intermediates\assets\release\mergeReleaseAssets\public\chunk-5TGTFXOC.js`
- web: `apps\mobile\android\app\src\main\assets\public\chunk-5TGTFXOC.js`
- web: `apps\mobile\src\app\core\dispositivo.ports.ts`
- web: `apps\mobile\www\browser\chunk-5TGTFXOC.js`
- web: `packages\consola\src\infrastructure\mock\control-caos.component.ts`
- web: `packages\consola\src\infrastructure\mock\mundo-simulado.ts`
- test: `apps\api\src\modules\gate-control\__tests__\application\flujo-maniobra.test.ts`
- test: `apps\api\src\modules\gate-control\__tests__\domain\maniobra-estado.test.ts`
- test: `apps\api\src\modules\gate-control\__tests__\domain\maniobra.test.ts`
- test: `infra\monitor\recuperacion.test.mjs`
- e2e: `tests\e2e-web\specs\maniobra.spec.ts`
- otro: `apps\simulator\src\main.mjs`

### RNF-13
- infraestructura: `.github\workflows\ci.yml`
- test: `infra\ci\confiabilidad-informe.test.mjs`
- test: `infra\ci\evidencia.test.mjs`
- test: `infra\ci\modelo-formal.test.mjs`

## Huecos de trazabilidad

Ninguno.