# Guía de entrega (pasos que solo puede hacer el responsable del proyecto)

Estado: 2026-12-27. Fecha límite: lunes 2026-12-28 a las 18:00. Todo lo hecho después de `v2.0.0` está solo en la rama `develop` local; el repositorio público todavía muestra el estado anterior. Un auditor solo ve lo que está subido.

Claude Code no hace `git push`, no toca `main` y no crea etiquetas (regla del proyecto). Estos pasos son del responsable.

## 1. Comprobar que todo está en verde (2 minutos)

```powershell
pnpm verificar:rapido
```

Debe terminar con «12 de 12 suites en verde». Para la evidencia completa con las pruebas e2e (unos 10 minutos):

```powershell
pnpm verificar
```

## 2. Subir `develop` al repositorio

```powershell
git checkout develop
```

```powershell
git status
```

`git status` debe decir «nothing to commit». Después:

```powershell
git push origin develop
```

## 3. Ver que el CI de GitHub pasa

Abra `https://github.com/ecampover13-boop/aquadam/actions` y espere la ejecución de `develop`. Debe quedar verde en `verify` y `e2e-web`.

El trabajo `e2e-api` (e2e contra la API real) se escribió y pasó en local, pero nunca se ejecutó en GitHub y está marcado `continue-on-error`. Si queda verde, quite esa línea de `.github/workflows/ci.yml` en una rama nueva. Si falla, el resto del CI no se ve afectado; descargue su artefacto `evidencia-e2e-api-…` y revise `api-e2e.log`.

## 4. Publicar la línea base

Solo usted fusiona en `main` y crea la etiqueta:

```powershell
git checkout main
```

```powershell
git merge --no-ff develop -m "release: v2.1.0 [RNF-11]"
```

```powershell
git tag -a v2.1.0 -m "Línea base 2.1.0: accesibilidad, ingesta medida, e2e contra API real, pruebas con PostgreSQL"
```

```powershell
git push origin main --tags
```

Luego genere el paquete de evidencia de la etiqueta con la habilidad `evidencia-version` (se le pide a Claude Code: «genera la evidencia de v2.1.0»).

## 5. Entregar el informe

El informe es `docs/11-informe-final/informe-final.docx` (generado desde `informe-final.md` con `pnpm informe:word`). Revise a mano en Word, antes de entregarlo:

- Portada: nombres, curso y docente reales (Claude no los conoce con certeza).
- Que las cuatro figuras se vean y que el índice quede bien.
- Que las cifras coincidan con la ejecución de `pnpm verificar:rapido` de ese día.

## 6. Lo que el informe declara como no hecho (no lo oculte en la defensa)

| Tema | Estado | Por qué |
|---|---|---|
| Prueba SUS | Piloto hecho el 2026-12-29, **después** del informe (que, por estar congelado, todavía dice «no se hizo») | 6 estudiantes de TIC, media 72.9, intervalo del 95 % de 59.8 a 86.0: **no concluyente**; sin operadores reales (`docs/12-usabilidad/protocolo-sus.md`, sección 6) |
| 30 días de disponibilidad | Sin datos válidos | La medición de 4 horas se declara inválida |
| ESP32 y AWS | Simulado / bloqueado | Sin hardware y con la cuenta bloqueada |
| M-03 y H-05 | Decisión pendiente | Son del responsable (`docs/09-metricas/catalogo-metricas.md`) |
| Prisma 7 | Sin migrar: Prisma 6 funciona con 2 overrides declarados y `pnpm audit` da 0 vulnerabilidades | `docs/02-seguridad/dependencias-vulnerables.md` |

## 6 bis. Dónde está publicada la página (2026-12-27)

| Opción | Estado | Qué es en realidad |
|---|---|---|
| Túnel de Cloudflare (`pnpm servidor`) | **En uso** | El servidor corre en el equipo del responsable y Cloudflare lo expone con una dirección `trycloudflare.com` que **cambia en cada arranque** y deja de funcionar si el equipo se apaga o duerme. No es una nube propia. |
| AWS | Bloqueada | La cuenta no está habilitada |
| Un servidor en la nube (máquina virtual con Docker) | **No lograda: la cuenta de Oracle y la red están creadas, pero no había máquinas gratuitas disponibles en Santiago el 2026-12-28 («Out of capacity»)** | El mismo `infra/compose.servidor.yml` corre en cualquier máquina Linux con Docker (nginx, API, PostgreSQL con PostGIS y simulador). Opciones con nivel gratuito: Oracle Cloud «Always Free» (pide tarjeta para verificar), o una máquina pequeña de Hetzner, DigitalOcean o similar (de pago, unos 5 dólares al mes). |

**La guía paso a paso para Oracle Cloud «Always Free» es `docs/GUIA-NUBE-ORACLE.md`** (script `infra/nube/desplegar.sh`, probado hasta la compilación de la web; no probado en una máquina de Oracle). Pasos generales para cualquier proveedor (los hace el responsable porque crear la cuenta y pagar son suyos; después se puede pedir ayuda con los comandos):

1. Crear la cuenta y una máquina virtual con Ubuntu 22.04 o 24.04, 2 GB de memoria como mínimo, con los puertos 22 (SSH) y 80 abiertos.
2. Conectarse por SSH e instalar Docker (`curl -fsSL https://get.docker.com | sh`).
3. Copiar el proyecto a la máquina (`git clone` del repositorio una vez subido `develop`) y compilar la web ahí o copiar `apps/web/dist/web/browser`.
4. Crear `.servidor.env` en la máquina (lo genera `pnpm servidor` la primera vez; los secretos no se suben a git) y levantar con `docker compose -p aquadam-servidor -f infra/compose.servidor.yml --env-file .servidor.env up -d --build`.
5. Para HTTPS, poner delante un proxy con certificado (por ejemplo Caddy o un túnel de Cloudflare con dominio propio). Sin HTTPS el APK de depuración sí funciona (acepta HTTP) pero un navegador moderno marcará la página como no segura.
6. Anotar la dirección pública y usarla en la app móvil (Acceso del personal → Servidor).

**Límite honesto:** hasta que eso se haga, la página «en la nube» es un túnel hacia un equipo local y debe declararse así en la defensa.

## 7. Antes de la defensa

- Servidor del usuario: `docker ps` debe mostrar `aquadam-servidor-{api,db,nginx,simulador}-1`, y `http://localhost:8080` debe abrir la consola.
- Si usa el túnel de Cloudflare, su dirección cambia en cada arranque: actualice `AQUADAM_SERVER_URL` y recompile el APK (`pnpm mobile:apk:debug`) solo si va a mostrar el teléfono.
- Tenga a mano `docs/CONTEXTO.md` (dónde está cada cosa) y `docs/10-matriz/matriz-maestra.md` (requisito → prueba → evidencia).
