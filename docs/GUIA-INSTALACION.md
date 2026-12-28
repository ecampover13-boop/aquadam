# Guía de instalación, ejecución y pruebas — AquaDam Control

Manual técnico (14.9). Probado para Windows 10/11 con PowerShell; en Linux/macOS los comandos son iguales salvo donde se indica.

## 0. Programas necesarios

| Programa | Versión | Para qué | Comprobar |
|---|---|---|---|
| Node.js | 22 LTS | ejecutar todo | `node -v` |
| pnpm | 9 | instalar el monorepo | `pnpm -v` (instalar: `npm install -g pnpm@9`) |
| PostgreSQL + pgAdmin | 16 o superior (probado con 18.6) | base de datos | pgAdmin abre y conecta |
| PostGIS | 3.4 o superior, para su versión de PostgreSQL (probado con 3.7) | mapas y zonas | ver paso 3.1 |
| Google Chrome | actual | pruebas unitarias web y móvil | — |
| Android Studio | actual (probado con JDK 25 y SDK 36) | solo para generar e instalar el APK (sección 2.2) | abre `apps\mobile\android` |
| Git | actual | control de versiones | `git --version` |

## 1. Descomprimir e instalar dependencias

```powershell
# 1. Descomprima aquadam-control.zip, por ejemplo en C:\proyectos\aquadam-control
cd C:\proyectos\aquadam-control

# 2. Inicie el repositorio (control de versiones desde el primer día)
git init
git add .
git commit -m "chore: incremento 0, estructura inicial del monorepo [RF-07]"

# 3. Instale todas las dependencias del monorepo (tarda unos minutos la primera vez)
pnpm install

# 4. Compile los contratos compartidos (la API, la web y la app móvil los necesitan)
pnpm --filter @aquadam/contracts build
```

Si usa pnpm 10 y `pnpm install` avisa de scripts de compilación bloqueados (argon2, prisma), ejecute `pnpm approve-builds`, acepte `argon2`, `@prisma/client`, `prisma` y `@nestjs/core`, y repita `pnpm install`.

## 2. Modo rápido: solo la web, sin base de datos

```powershell
pnpm --filter @aquadam/web dev
```

Abra http://localhost:4200. La web usa datos en memoria con las mismas reglas de la API. Contraseña de todos los usuarios demo: `AquaDam-demo-2026` (la pantalla de acceso tiene botones para rellenarlos).

Recorrido sugerido:
1. Portal público (`/`): semáforo y mapa sin iniciar sesión.
2. Entre como **Ing. Marco Vera** → Compuertas → `RC-DF1` → pida 45 % → la regla del 40 % la rechaza.
3. Pida `RC-CA2` al 15 % → Simular → cierre sesión → entre como **Ing. Lucía Paredes** → Autorizar → Ejecutar.
4. Botón **Fallos simulados** → "Actuador sin respuesta" → repita una maniobra → pasa a apertura manual y aparece la alarma roja.
5. Alt+Shift+R muestra los requisitos de cada panel.
6. Entre como **admin** → Auditoría → Verificar integridad.

## 2.1 App móvil en el navegador, sin teléfono ni base de datos

La app móvil (`apps/mobile`, Ionic 8 + Angular + Capacitor 8, ADR-08) muestra **la misma consola que la web** (ADR-09: las pantallas vienen de `@aquadam/consola`) dentro de un marco Ionic, y también tiene modo demostración. Desde la raíz:

```powershell
pnpm mobile:dev
```

Abre http://localhost:8100 (`ionic serve` con la configuración `mock`). En Chrome pulse F12 y active la vista de dispositivo (Ctrl+Shift+M) para verla con tamaño de teléfono. Los datos son ficticios y los puertos del teléfono (GPS, cámara, push, almacenamiento seguro, red) son simulados; las reglas de negocio se ejecutan con el dominio real de la API, igual que en la web demo.

Recorrido del incremento M1 (lo mismo que hace la prueba `pnpm test:e2e:movil`):
1. Inicio: el portal público de la web (semáforos, mapa de zonas y rutas de evacuación) en una columna.
2. **Acceso del personal** → toque **Ing. Marco Vera** → **Iniciar sesión**. Contraseña demo: `AquaDam-demo-2026`.
3. Arriba, la barra de alarmas: tóquela para ver la lista y reconocerlas. El botón ☰ abre el menú lateral, filtrado por el rol (el ingeniero no ve Usuarios ni Auditoría). El icono de luna/sol cambia a turno noche/día.
4. Recorra las vistas del menú. En **Compuertas** → RC-CA2 → 15 % → justificación → **Solicitar maniobra** → **Simular**.
5. Menú → **Cerrar sesión** → entre como **Ing. Lucía Paredes** → Compuertas → RC-CA2 → **Autorizar** → **Ejecutar** (el diálogo ocupa toda la pantalla) → **Ejecutar maniobra** → queda *Ejecutada*.
6. Con **Andrea Salazar** (administradora) aparecen además Usuarios y Auditoría.

Contra la API real (con la API en marcha, ver sección 3): `pnpm --filter @aquadam/mobile dev:api`. La API entrega el refresh token en el cuerpo cuando la petición trae `X-Cliente: movil` (A1): la sesión del teléfono se renueva sola y sobrevive al reabrir la app.

## 2.2 Instalar la app móvil (Android)

La app Android vive en `apps/mobile/android` (Capacitor 8, ADR-08): `ec.aquadam.control`, «AquaDam Control», versión 0.2.0 (código 2), Android 10 o superior (minSdk 29, RNF-09).

**Programas (una sola vez):** Android Studio (trae el JDK y el Android SDK). El script encuentra el SDK en la ruta por defecto (`%LOCALAPPDATA%\Android\Sdk`) y crea `apps/mobile/android/local.properties`; si está en otra ruta, defina `ANDROID_HOME`. Gradle 9.2.1 se descarga solo la primera vez (unos minutos).

**1. Generar el APK de depuración** (desde la raíz):

```powershell
pnpm mobile:apk:debug
```

Hace `ng build --configuration demo` → `cap sync android` → `gradlew assembleDebug`. Resultado:

```
apps\mobile\android\app\build\outputs\apk\debug\app-debug.apk
```

**2. Verificar el archivo** y comparar con `docs/evidencias/apk/<versión>/`:

```powershell
Get-FileHash apps\mobile\android\app\build\outputs\apk\debug\app-debug.apk -Algorithm SHA256
```

**3. Instalarlo**, con una de estas opciones:
- **Teléfono por USB:** active *Opciones de desarrollador → Depuración USB*, conéctelo y ejecute `& "$env:LOCALAPPDATA\Android\Sdk\platform-tools\adb.exe" install -r apps\mobile\android\app\build\outputs\apk\debug\app-debug.apk`.
- **Copiando el archivo:** pase el APK al teléfono y ábralo; Android pedirá permitir «instalar apps desconocidas» para el explorador de archivos.
- **Android Studio:** *File → Open* → `apps\mobile\android`, elija un emulador o teléfono y pulse *Run*. Antes de abrirlo, ejecute el paso 1 (o `pnpm --filter @aquadam/mobile build:demo` y `npx cap sync android` dentro de `apps\mobile`) para que lleve la última versión web.

**4. Usarla:** abre el portal público; *Acceso del personal* → toque un usuario demo (contraseña `AquaDam-demo-2026`) y siga el recorrido de la sección 2.1. El mapa necesita Internet (teselas de OpenStreetMap).

**Modo demo o API real.** El APK usa el **modo demo** (configuración `demo` de `apps/mobile/angular.json`: compilación optimizada con `environment.mock.ts`), porque la API todavía no entrega el refresh al teléfono (`X-Cliente: movil`, incremento M2). Para la API real, cuando exista M2:
- `pnpm --filter @aquadam/mobile build` (configuración `production`, `environment.ts` con adaptadores `http`) y luego `npx cap sync android` y `node scripts/gradle.mjs assembleDebug` dentro de `apps\mobile`.
- En `environment.ts`, `apiUrl` y `tiempoRealUrl` deben ser la URL completa de la API (en el teléfono no hay proxy: `/api/v1` apuntaría a la propia app).

El APK de depuración va firmado con la clave de depuración de Android: sirve para pruebas, no para distribuir. El APK y cualquier keystore están en `.gitignore`; de cada versión evaluada solo se versiona su huella SHA-256.

## 2.3 Servidor configurable: probar sin AWS y pasar a AWS sin tocar código

La dirección del servidor **no está escrita en el código**: es un valor de configuración en cada pieza. Se escribe solo la *origen* (`https://host[:puerto]`, sin `/api/v1`).

| Pieza | Dónde se cambia | Cuándo se aplica |
|---|---|---|
| **App móvil (Android)** | Pantalla **Acceso → Servidor** (se guarda en el teléfono); o al compilar: `AQUADAM_SERVER_URL=https://… pnpm mobile:apk:api` | Al guardar la app se recarga; la compilación fija el valor inicial |
| **Web** | Pantalla **Acceso → Servidor**; o `config.json` junto a la web (`{"servidorUrl": "https://…"}`, en `apps/web/public/` o en la carpeta publicada) | Al recargar la página |
| **Firmware (simulador de campo)** | Variable `API_URL` (en `apps/api/.env`, que el simulador también lee, o en la terminal) | Al reiniciar `pnpm sim` |
| **API (CORS)** | `WEB_ORIGIN` en `apps/api/.env`: uno o varios orígenes de clientes separados por coma | Al reiniciar la API |

Prioridad en la web y la app: lo guardado en *Acceso → Servidor* > `config.json` > la misma dirección que sirve la página (modo normal con el proxy de desarrollo). En modo demostración (`mock`) no se usa servidor.

**Con la API en el ordenador (puerto 3000), sin AWS:**

| Cliente | Dirección del servidor |
|---|---|
| Emulador de Android | `http://10.0.2.2:3000` (10.0.2.2 es el ordenador visto desde el emulador). Android solo permite HTTP en claro hacia esa dirección y `localhost`; ver `network_security_config.xml` |
| Teléfono físico | un túnel HTTPS: instale `cloudflared` y ejecute `cloudflared tunnel --url http://localhost:3000`; copie la URL `https://xxxx.trycloudflare.com` que imprime. **Cambia cada vez que se inicia el túnel**, por eso se escribe desde *Acceso → Servidor* y no se recompila |
| Simulador / firmware | `API_URL=http://localhost:3000` (misma máquina) o la URL del túnel |

Pasos para el emulador: (1) API en marcha con `WEB_ORIGIN=http://localhost:4200,https://localhost` (la app Android se sirve desde `https://localhost`); (2) `pnpm mobile:apk:api` compila con la API real (o instale el APK de demo y cambie el servidor en *Acceso*); (3) en la app: *Acceso → Servidor* → `http://10.0.2.2:3000` → *Guardar y recargar*.

**Para pasar a AWS:** poner la URL HTTPS definitiva en `AQUADAM_SERVER_URL` (APK), en `config.json` (web) y en `API_URL` (firmware), y agregar el dominio de la web a `WEB_ORIGIN`. No hay que cambiar código.

Límites conocidos (probado: web contra un servidor distinto, validación de la dirección, X-Cliente con URL absoluta; **no** probado: emulador ni `cloudflared`, que no estaban disponibles):
- La cookie de renovación de la web es `SameSite=Strict`: con la web en `localhost:4200` y la API en otro dominio, la sesión dura solo los 15 min del token de acceso. Para probar la web con un túnel, tunelice la **web** (`cloudflared tunnel --url http://localhost:4200`; su proxy ya enruta `/api`) en lugar de la API.
- La app móvil no se ve afectada por esa cookie, pero hasta el incremento M2 la API no entrega el token de renovación al teléfono: la sesión dura lo que el token de acceso.
- El repositorio no contiene firmware de microcontrolador; el «firmware» es `apps/simulator` (sensores y actuador). Un firmware real usaría la misma `API_URL`.

## 2.4 Arrancar el servidor y entrar desde web y móvil

Un solo comando enciende todo y da **una dirección** para la web y la app, con la misma forma que tendrá en AWS (`/` = web, `/api` y `/socket.io` = API). Como web y API comparten origen, la cookie de la web funciona y no hay CORS.

**Necesita:** Docker Desktop (encendido) y cloudflared (`winget install --id Cloudflare.cloudflared -e`; luego cierre y abra la terminal). Si falta alguno, el comando lo dice y no hace nada más.

```powershell
pnpm servidor
```

Qué hace, en orden: compila la web → levanta con Docker Compose (`infra/compose.servidor.yml`) nginx + API + PostgreSQL/PostGIS + simulador, crea la base y los usuarios demo → espera a `/health/ready` → abre el túnel de cloudflared → muestra la dirección `https://xxxx.trycloudflare.com` grande con un QR y la guarda en `.servidor-url`. La primera vez construye imágenes (varios minutos); después tarda menos de un minuto.

- **Web:** abra esa dirección en el navegador e inicie sesión (por ejemplo `mvera@aquadam.local`; la clave es `SEED_PASSWORD` de `.servidor.env`, por defecto la de la sección 3.4).
- **App móvil:** en la app, *Acceso del personal → Servidor* → pegue la dirección → **Probar conexión** (debe decir «Conectado») → **Guardar y recargar** → inicie sesión. No hace falta cable USB ni recompilar.
- **Detener:** Ctrl+C (baja todo de forma ordenada y borra `.servidor-url`; los datos se conservan). `--limpiar` borra también la base; `--sin-web` no recompila la web; `--sin-tunel` deja el servidor solo en `http://localhost:8080`.
- **Registros:** en `reports/servidor/` (`servicios.log`, `cloudflared.log`, `compose-up.log`), no en pantalla.
- **Sesión de 1 hora:** `JWT_ACCESS_TTL_SECONDS=3600` en `.servidor.env` (máximo permitido; pruebas). El teléfono además renueva su sesión solo (A1).
- **Secretos:** `.servidor.env` se crea una vez con claves aleatorias y está ignorado por git. Para empezar de cero, bórrelo y use `--limpiar`.
- La dirección del túnel **cambia en cada arranque** y es pública mientras dure: úselo solo con datos de prueba.

**Si el teléfono dice «No hay conexión con el servidor»:** pulse *Probar conexión*. «No se encontró el servidor» = dirección mal escrita, servidor apagado o sin Internet. «El servidor rechazó la app (CORS)» = el origen `https://localhost` de la app no está en `WEB_ORIGIN` (ya lo está en este servidor; en la API de la sección 3 hay que agregarlo y reiniciarla, porque el modo watch no vuelve a leer el `.env`). «La app solo se conecta por https» = use la dirección del túnel y no `http://IP`.

**Si ya tenía un servidor levantado de una versión anterior** (el volumen de la base ya existía), PostgreSQL no vuelve a ejecutar los scripts de creación. Aplique a mano los nuevos, que son idempotentes, y reconstruya la API y la web:

```powershell
Get-Content apps/api/database/04_emergencia.sql | docker exec -i aquadam-servidor-db-1 psql -U aquadam -d aquadam -v ON_ERROR_STOP=1 -q
Get-Content apps/api/database/05_mfa.sql | docker exec -i aquadam-servidor-db-1 psql -U aquadam -d aquadam -v ON_ERROR_STOP=1 -q
```

Para el segundo sensor de nivel de Las Juntas (`LJ-NIV-02`, SC-029) **no** vuelva a ejecutar todo el script de datos de referencia (duplicaría las zonas). Inserte solo ese sensor y reconstruya el simulador; sin esa fila la API rechaza sus lecturas:

```powershell
docker exec aquadam-servidor-db-1 psql -U aquadam -d aquadam -c "INSERT INTO sensores_nivel (codigo, embalse_id, tipo, unidad, rango_min, rango_max, salto_maximo) SELECT 'LJ-NIV-02', id, 'NIVEL', 'm', 40, 66, 0.4 FROM embalses WHERE codigo = 'EMB-LJ' ON CONFLICT (codigo) DO NOTHING"
```

Sin los dos primeros la verificación en dos pasos y las emergencias fallan (hallazgo de la prueba en teléfono real, `docs/10-movil/prueba-telefono-real.md`).

## 2.5 Registrar un dispositivo (ESP32) y verlo en vivo

Guía completa: [dispositivos.md](dispositivos.md). Resumen: entre como ingeniero o administrador → **Dispositivos de campo → + Conectar un equipo** y siga el asistente (elige el equipo, descarga el programa del ESP32 ya configurado y espera la primera conexión en vivo). Si su base ya existía, ejecute antes `apps/api/database/03_dispositivos.sql`.

## 3. Modo completo: base de datos + API + simulador + web

### 3.1 Instalar PostGIS (una sola vez)

Windows: menú Inicio → **Application Stack Builder** → elija su PostgreSQL → *Spatial Extensions* → **PostGIS Bundle** (3.4 o superior) → Siguiente hasta terminar.
Linux: `sudo apt install postgresql-<versión>-postgis-3` (por ejemplo `postgresql-16-postgis-3`).

Instalar PostGIS en el servidor no lo activa en la base: lo activa `01_estructura.sql` (paso 3.2), y por eso ese script lo ejecuta `postgres`.

### 3.2 Crear la base de datos con pgAdmin

Los scripts están en `apps/api/database/`.

1. **`00_crear_base.sql`** — antes de ejecutarlo, cambie `CAMBIE_ESTA_CLAVE` por una contraseña suya.
   pgAdmin → Servers → PostgreSQL (su versión) → Databases → **postgres** → clic derecho → *Query Tool* → abrir el archivo (icono de carpeta) → **F5**.
   Si el usuario `aquadam` ya existía, el script **no** le cambia la clave (ver «Problemas frecuentes»).
2. Clic derecho en **Databases** → *Refresh*. Debe aparecer `aquadam`.
3. **`01_estructura.sql`** — clic derecho en **aquadam** → *Query Tool* → abrir → **F5**. Crea las 15 tablas, restricciones, índices y el disparador de auditoría.
4. **`02_datos_referencia.sql`** — en el mismo Query Tool de `aquadam` → abrir → **F5**. La tabla final debe mostrar: 15 tablas, 5 roles, 2 embalses, 8 umbrales, 5 compuertas, 9 sensores, 5 zonas.

Alternativa con psql (los tres pasos de una vez). `psql` busca los archivos en la carpeta actual, así que primero entre en `apps\api\database`. En Windows `psql` no suele estar en el PATH: use la ruta completa.

```powershell
cd apps\api\database
& "C:\Program Files\PostgreSQL\<versión>\bin\psql.exe" -U postgres -f crear_todo.psql
```

Comprobar que la base quedó completa (como `aquadam` o `postgres`, en la base `aquadam`):

```sql
SELECT count(*) FROM information_schema.tables
 WHERE table_schema = 'public' AND table_type = 'BASE TABLE' AND table_name <> 'spatial_ref_sys';  -- debe dar 15
SELECT extversion FROM pg_extension WHERE extname = 'postgis';                                    -- debe dar 3.4 o superior
```

Para empezar de cero: `99_borrar_todo.sql` sobre la base `postgres`.

### 3.3 Configurar la API

```powershell
cd apps\api
copy .env.example .env              # Linux/macOS: cp .env.example .env
```

Edite `apps/api/.env` y complete:

| Variable | Valor |
|---|---|
| `DATABASE_URL` | `postgresql://aquadam:SU_CLAVE@localhost:5432/aquadam?schema=public` |
| `JWT_ACCESS_SECRET` | 48 caracteres aleatorios (ver abajo) |
| `INGEST_HMAC_SECRET` | otro valor aleatorio |
| `ACTUATOR_HMAC_SECRET` | otro valor aleatorio |

Generar valores aleatorios:

```powershell
node -e "console.log(require('crypto').randomBytes(36).toString('base64'))"
```

`.env` nunca se sube a Git (ya está en `.gitignore`).

### 3.4 Generar el cliente Prisma y crear los usuarios

```powershell
pnpm prisma generate                                   # NO ejecute "prisma migrate": la base ya la creó el script
$env:SEED_PASSWORD = 'Clave-De-Prueba-2026'            # Linux/macOS: export SEED_PASSWORD='Clave-De-Prueba-2026'
pnpm prisma:seed
```

El seed crea los 5 usuarios con contraseña cifrada con Argon2id:
`admin@aquadam.local`, `mvera@aquadam.local`, `lparedes@aquadam.local`, `dchavez@aquadam.local`, `rmendoza@correo.local`, todos con la clave que puso en `SEED_PASSWORD`.

### 3.5 Arrancar los tres procesos (tres terminales)

```powershell
# Terminal 1 — API (http://localhost:3000, documentación en http://localhost:3000/docs)
cd apps\api
pnpm dev

# Terminal 2 — simulador de sensores y actuador (http://localhost:4100/salud)
cd apps\simulator
pnpm start

# Terminal 3 — web conectada a la API real
cd apps\web
pnpm dev:api
```

Comprobaciones:
- http://localhost:3000/health/ready → `"estado": "OK"` con `baseDatos` y `actuador` en OK.
- La terminal del simulador muestra cada 5 s `N lecturas → HTTP 202`.
- En pgAdmin: `SELECT count(*) FROM lecturas_hidrologicas;` crece.
- En http://localhost:4200 la barra superior dice **En vivo**.

## 4. Pruebas

Ejecute los comandos desde la raíz del proyecto salvo que se indique otra cosa.

| # | Prueba | Comando | Qué esperar | Evidencia que se genera |
|---|---|---|---|---|
| 1 | Dominio y casos de uso (unitarias) | `pnpm test:domain` | 71 pruebas, 0 fallos | `apps/api/reports/junit-dominio.xml` |
| 2 | Simulador | `pnpm --filter @aquadam/simulator test` | 3 pruebas OK | consola |
| 3 | Web (unitarias) | `pnpm --filter @aquadam/web test:ci` | pruebas de sesión, modo demo y SHA-256 | `apps/web/coverage/` |
| 3b | App móvil (unitarias: sesión en el teléfono, cola sin conexión) | `pnpm mobile:test` | 14 pruebas, 0 fallos | `apps/mobile/coverage/` |
| 4 | E2E web (Chromium, Firefox, móvil) | `pnpm exec playwright install chromium firefox` (una vez) y luego `pnpm test:e2e` | 12 pruebas por navegador | `docs/evidencias/e2e/local/*.png` + `indice.jsonl`, informe en `tests/e2e-web/playwright-report/index.html` |
| 4b | E2E app móvil (Pixel 7, `ionic serve` en modo demo) | `pnpm test:e2e:movil` (con `E2E_VERSION=vX.Y.Z` para la evidencia de una versión) | 4 pruebas: portal y acceso, todas las vistas, alarmas y turno noche, maniobra completa | `docs/evidencias/e2e-movil/local/*.png` + `indice.jsonl`, informe en `tests/e2e-movil/playwright-report/index.html` |
| 5 | Arquitectura hexagonal (API, consola compartida, web y app móvil) | `pnpm arch:check` | "no dependency violations found" cuatro veces | salida de consola |
| 6 | Matriz de trazabilidad | `pnpm trace:matrix` | lista de huecos (los pendientes son de fases futuras) | `reports/trace/matriz.md` y `.csv` |
| 7 | Restricciones de la base | ver abajo | cada intento indebido da ERROR | captura de pgAdmin |

### 4.1 Pruebas manuales de la base de datos (evidencia para RN-01, RN-03, RN-06, RF-10)

En el Query Tool de `aquadam`, ejecute una por una y capture el error de cada una:

```sql
-- RN-01: apertura fuera de rango → ERROR chk_compuerta_apertura
UPDATE compuertas SET apertura_pct = 120 WHERE codigo = 'RC-CA1';

-- RF-10: la bitácora no se puede modificar → ERROR "audit_logs es de solo inserción"
UPDATE audit_logs SET accion = 'ALTERADO';

-- RN-06 y RN-03: necesitan dos usuarios (después del seed)
INSERT INTO maniobras_compuertas (compuerta_id, apertura_anterior_pct, apertura_objetivo_pct, justificacion, idempotency_key, solicitada_por)
SELECT c.id, 10, 20, 'prueba de restricciones', gen_random_uuid(), u.id
FROM compuertas c, usuarios u WHERE c.codigo = 'LJ-CA1' AND u.email = 'mvera@aquadam.local';
-- repetirla → ERROR uq_maniobra_activa_por_compuerta (RN-03)
UPDATE maniobras_compuertas SET autorizada_por = solicitada_por;   -- ERROR chk_segregacion (RN-06)
-- limpiar la prueba
UPDATE maniobras_compuertas SET estado = 'CANCELADA' WHERE justificacion = 'prueba de restricciones';
```

### 4.2 Prueba de recuperación con el sistema completo (RNF-12)

```powershell
# Con API + simulador + web en marcha, "tumbe" el actuador:
curl -X POST http://localhost:4100/caos -H "content-type: application/json" -d "{\"actuadorCaido\":true}"
```

Ejecute una maniobra desde la web → debe quedar en **Requiere apertura manual** y aparecer la alarma roja.
Para la variante "ACK perdido" use `{"sinAck":true}`: la maniobra pasa a manual a los 30 s (watchdog).
Restablecer: `{"actuadorCaido":false,"sinAck":false}`.

Los fallos inyectados quedan en `apps/simulator/out/fallos.csv` y `actuador.csv`: son la fuente de datos para MTTF, MTTR y MTBF.

### 4.3 e2e de la web contra la API real y PostgreSQL

Prueba lo que el modo demo no puede: la web, la API y la base reales juntas (TC-1238 a TC-1241). Necesita una base de pruebas con los scripts SQL 01 a 05 cargados y los usuarios del seed:

```powershell
docker compose -f infra/compose.test.yml up -d
```

Cargue los 5 scripts de `apps/api/database` (01 a 05) en la base `aquadam_test` y los usuarios con `SEED_PASSWORD` (una clave de al menos 12 caracteres, solo de prueba):

```powershell
$env:DATABASE_URL = "postgresql://aquadam:test-only-password@localhost:55432/aquadam_test"; $env:SEED_PASSWORD = "una-clave-de-prueba-123"; pnpm --filter @aquadam/api exec tsx prisma/seed.ts
```

Levante la API compilada (`pnpm --filter @aquadam/api build`) en el puerto 3000 con `WEB_ORIGIN=http://localhost:4201` y esa misma base, y ejecute:

```powershell
$env:E2E_SEED_PASSWORD = "una-clave-de-prueba-123"; pnpm test:e2e:api
```

En el CI lo hace el trabajo `e2e-api` de `.github/workflows/ci.yml` (todavía sin ejecutar en GitHub: no bloquea hasta su primera ejecución verde). La base de pruebas pierde sus tablas al detenerse el contenedor: hay que volver a cargar los scripts.

## 5. Problemas frecuentes

| Síntoma | Causa | Solución |
|---|---|---|
| `type "geometry" does not exist` al ejecutar `01_estructura.sql` | PostGIS no está instalado | Paso 3.1 y volver a ejecutar |
| `permission denied to create extension "postgis"` | Ejecutó el paso 2 con el usuario aquadam | Conéctese como `postgres` |
| La API dice `Configuración inválida. Revise su archivo .env` | Falta una variable o el secreto JWT es corto | Lea la lista que imprime; complete `apps/api/.env` |
| `P1000 Authentication failed` | Clave distinta en `.env` y en `00_crear_base.sql` | Igualarlas |
| `P1000 Authentication failed` aunque `.env` y `00_crear_base.sql` tienen la misma clave | El usuario `aquadam` ya existía (de una instalación anterior) y conserva su clave vieja: `00_crear_base.sql` solo lo crea si no existe | Como `postgres`: `ALTER ROLE aquadam PASSWORD 'su-clave';` con la misma clave de `DATABASE_URL` |
| El seed o la API fallan con `P2021 … does not exist` o «no existe la relación» | Base vacía: solo se ejecutó `00_crear_base.sql`, o `01_estructura.sql` falló y se deshizo completo (va en una transacción), por ejemplo por PostGIS | Compruebe con la consulta del paso 3.2 (da 0 tablas) y ejecute `01` y `02` como `postgres` sobre la base `aquadam` |
| `psql: error: 01_estructura.sql: No such file or directory` | `psql` se ejecutó desde otra carpeta | `cd apps\api\database`, o pase la ruta: `-f apps\api\database\01_estructura.sql` |
| `/health/ready` responde 200 pero con `"estado": "DEGRADADO"` | La base funciona pero el actuador (simulador) no responde | Arranque el simulador o restablezca `/caos`. Solo responde 503 si cae la base (ADR-07) |
| Login responde "Correo o contraseña incorrectos" con la API real | No ejecutó el seed, o usa una clave distinta de su `SEED_PASSWORD` | `pnpm prisma:seed` y use su `SEED_PASSWORD` |
| La web muestra "Sin conexión en vivo" | API apagada o puerto distinto | Revise la terminal 1 y http://localhost:3000/health/live |
| `Cannot find module '@aquadam/contracts'` | No se compilaron los contratos | `pnpm --filter @aquadam/contracts build` |
| `ng test` no encuentra Chrome | Chrome no instalado | Instálelo o defina `CHROME_BIN` |
