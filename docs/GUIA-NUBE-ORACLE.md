# Guía: poner AquaDam Control en Oracle Cloud «Always Free» (paso a paso)

Estado: 2026-12-27. Costo: **0 dólares** mientras se queden dentro de los recursos «Always Free». Oracle pide una tarjeta solo para comprobar que usted es una persona; no cobra si no pasa a un plan de pago (no marque «actualizar a pago»).

**Quién hace qué.** Los pasos 1 a 3 los hace el responsable del proyecto (crear la cuenta y la máquina es suyo). Del paso 4 en adelante es copiar y pegar un comando. Claude Code no puede crear cuentas, ni poner la tarjeta, ni subir `develop` a GitHub.

## Antes de empezar
- Una tarjeta de débito o crédito (solo verificación).
- Un teléfono para recibir un código por mensaje.
- **Subir `develop` a GitHub** (`git push origin develop`): el script de la máquina baja el código desde ahí. Si no lo sube, la máquina tendrá la versión vieja.

## Paso 1 — Crear la cuenta
1. Abra https://www.oracle.com/cloud/free/ y pulse «Start for free».
2. Complete sus datos. En **«Home Region»** (región de inicio) elija una cercana (por ejemplo São Paulo o Santiago). **No se puede cambiar después.**
3. Ponga la tarjeta cuando la pida. Puede ver un cobro de 1 dólar que se devuelve.
4. Espere el correo de «cuenta lista» (de 2 minutos a un par de horas).

## Paso 2 — Crear la máquina virtual
1. Entre a https://cloud.oracle.com. Menú ☰ → **Compute** → **Instances** → **Create instance**.
2. Nombre: `aquadam`.
3. **Image and shape** → Edit:
   - Image: **Ubuntu 24.04** (o 22.04).
   - Shape: pulse «Change shape» → **Ampere** → `VM.Standard.A1.Flex` → **2 OCPU y 12 GB de memoria** (el límite gratuito es 4 OCPU y 24 GB en total).
4. **Networking**: deje lo que viene y confirme que **«Assign a public IPv4 address»** esté activo.
5. **Add SSH keys** → «Generate a key pair for me» → pulse **«Save private key»** y guarde el archivo `.key` (por ejemplo en `C:\Users\<usted>\claves\aquadam.key`). **Sin ese archivo no puede entrar.**
6. Pulse **Create**. Cuando el estado sea «Running», copie la **Public IP address**.

Si sale el error «Out of capacity for shape VM.Standard.A1.Flex», no es culpa suya: esa región no tiene máquinas libres ahora. Pruebe con 1 OCPU y 6 GB, o en otra hora (de madrugada suele haber).

## Paso 3 — Entrar a la máquina
En PowerShell de su computador (cambie la ruta y la IP):

```powershell
ssh -i C:\Users\TU_USUARIO\claves\aquadam.key ubuntu@LA_IP_PUBLICA
```

La primera vez pregunta «Are you sure…»: escriba `yes`. Si Windows se queja de permisos del archivo `.key`, ejecute `icacls C:\Users\TU_USUARIO\claves\aquadam.key /inheritance:r /grant:r "%USERNAME%:R"`.

## Paso 4 — Instalar y levantar todo (un solo comando)
Ya dentro de la máquina (el símbolo cambia a `ubuntu@aquadam`), pegue:

```bash
curl -fsSL https://raw.githubusercontent.com/ecampover13-boop/aquadam/develop/infra/nube/desplegar.sh | bash
```

Tarda **de 15 a 30 minutos la primera vez** (instala Docker, compila la web y construye las imágenes). Al final imprime un recuadro con la **dirección pública `https://…trycloudflare.com`**.

## Paso 5 — Comprobar
1. Abra esa dirección en el navegador: debe verse el portal público con el semáforo.
2. La clave de los usuarios demo se ve así (en la máquina): `grep SEED_PASSWORD ~/aquadam/.servidor.env`. Los usuarios son `admin@aquadam.local`, `mvera@aquadam.local` y `dchavez@aquadam.local`.
3. En la app móvil: Acceso del personal → Servidor → pegar la dirección → «Probar conexión» → «Guardar y recargar».

## Para actualizar después
Dentro de la máquina: `bash ~/aquadam/infra/nube/desplegar.sh` (baja lo nuevo, recompila y reinicia; conserva la base de datos).

## Intento del 2026-12-28 (resultado)
- Hecho por el responsable: cuenta creada (región **Chile Central (Santiago)**), red `aquadam-vcn` con subred pública creada con el asistente de redes, llave SSH propia (`ed25519`) generada en su equipo y pegada en el asistente.
- **No se pudo crear la máquina:** `VM.Standard.A1.Flex` respondió «Out of capacity» con 2 núcleos y 12 GB y con 1 núcleo y 6 GB, en AD-1 y en los 3 dominios de fallos (FD-1, FD-2 y FD-3); también apareció una vez «Too many requests for the tenant» por reintentar seguido. Capturas: `docs/evidencias/nube/`.
- Opciones que quedan: reintentar de madrugada, o pasar la cuenta a «Pay As You Go» (da prioridad de capacidad y exige activar la facturación con tarjeta; los recursos «Always Free» siguen sin costo mientras no se superen).
- Para crear la red conviene el asistente «Start VCN Wizard → Create VCN with Internet Connectivity»: el formulario del propio asistente de la máquina bloqueaba la IP pública.
- La llave SSH es mejor generarla en el equipo (`ssh-keygen -t ed25519`) y pegar solo la pública, en lugar de descargar el par desde Oracle.

## Límites honestos (decláralos en la defensa)
- La dirección `trycloudflare.com` es **temporal**: cambia si el servicio del túnel se reinicia o se reinicia la máquina. Para una dirección fija hace falta un dominio propio y un túnel con nombre de Cloudflare (gratis, pero con cuenta y dominio).
- Oracle puede **reclamar máquinas «Always Free» que casi no se usan** (uso de procesador muy bajo durante 7 días). El simulador genera actividad constante, lo que ayuda, pero no es una garantía.
- La imagen de la base de datos en ARM es una compilación comunitaria (`imresamu/postgis`), no la oficial de PostGIS, que solo existe para x86.
- El script se probó aquí hasta la compilación de la web desde cero (889,87 kB, igual que en el equipo); **no se pudo probar en una máquina de Oracle** porque requiere su cuenta. Si algo falla, copie el error y se corrige.
- Los datos de la nube son de prueba (simulador); no hay ESP32 real.
