# Entrega de la app móvil: APK, huella, otro teléfono y firma de liberación

Estado: 2026-12-27. Versión de la app: **2.1.0** (`versionCode 3`, antes figuraba 0.2.0).

## 1. Qué se compiló (hecho)

| APK | Comando | Resultado |
|---|---|---|
| Depuración, modo API, servidor editable | `AQUADAM_SERVER_URL=<dirección> AQUADAM_SERVER_ELEGIBLE=1 pnpm mobile:apk:api` | Compila (BUILD SUCCESSFUL). Lleva la accesibilidad, el bundle nuevo y Zod 4 |
| Liberación **sin firmar** | `pnpm mobile:apk:release` | Compila (BUILD SUCCESSFUL). Un APK sin firmar **no se puede instalar**: hay que firmarlo (sección 4) |

Con `AQUADAM_SERVER_ELEGIBLE=1` la dirección del servidor queda como valor inicial pero se puede cambiar en la app (Acceso del personal → Servidor). Así el APK sigue sirviendo cuando la dirección temporal del túnel cambie.

## 2. Huella SHA-256 del APK (la haces tú)

En este entorno no se puede leer la carpeta de salida de Gradle, así que **no hay SHA-256 calculado por Claude**. Hágalo usted en PowerShell, en la raíz del proyecto:

```powershell
Get-FileHash apps\mobile\android\app\build\outputs\apk\debug\app-debug.apk -Algorithm SHA256
```

Guarde la línea resultante en `docs/evidencias/apk/v2.1.0/app-debug.apk.sha256` con el formato de la versión anterior (`<hash>  app-debug.apk`) y cópiela al README de esa carpeta junto con el tamaño del archivo. No copie el APK al repositorio.

## 3. Instalar y probar en otro teléfono (lo haces tú)

Un solo modelo (Xiaomi 25062PC34G, Android 16) está probado. Para una segunda comprobación:

1. Otro teléfono Android, con **Depuración USB** activada (Ajustes → Acerca del teléfono → pulsar 7 veces «Número de compilación» → Opciones de desarrollador → Depuración USB). Si no tiene otro teléfono, sirve el emulador de Android Studio (Device Manager → Create Device → un teléfono con otra versión, por ejemplo Android 13 o 14).
2. Conéctelo por USB y compruebe que aparece:

```powershell
& "$env:LOCALAPPDATA\Android\Sdk\platform-tools\adb.exe" devices
```

3. Instale:

```powershell
& "$env:LOCALAPPDATA\Android\Sdk\platform-tools\adb.exe" install -r apps\mobile\android\app\build\outputs\apk\debug\app-debug.apk
```

4. Abra la app → Acceso del personal → Servidor → pegue la dirección del servidor → «Probar conexión» → «Guardar y recargar». Inicie sesión y revise: portal público, tablero, compuertas.
5. Anote modelo, versión de Android y qué funcionó en `docs/10-movil/prueba-telefono-real.md` (una tabla nueva «Segundo dispositivo»). Si algo falla, copie el mensaje y se corrige.

## 4. APK de liberación firmado (lo haces tú, una vez)

La llave de firma identifica a la app y **no se puede recuperar si se pierde**: guárdela fuera del repositorio y con copia. El repositorio la ignora (`*.jks`, `*.keystore`) y la prueba TC-1251 vigila que `build.gradle` no lleve claves escritas.

1. Crear la llave (pregunta las claves y sus datos; elija claves largas y anótelas en un administrador de contraseñas):

```powershell
keytool -genkeypair -v -keystore $env:USERPROFILE\claves\aquadam-release.jks -alias aquadam -keyalg RSA -keysize 2048 -validity 10000
```

2. Compilar firmado (las claves solo en esta sesión de PowerShell):

```powershell
$env:AQUADAM_KEYSTORE = "$env:USERPROFILE\claves\aquadam-release.jks"; $env:AQUADAM_KEYSTORE_PASSWORD = Read-Host "Clave del keystore"; $env:AQUADAM_KEY_ALIAS = "aquadam"; $env:AQUADAM_KEY_PASSWORD = Read-Host "Clave de la llave"; $env:AQUADAM_SERVER_ELEGIBLE = "1"; pnpm mobile:apk:release
```

3. El APK queda en `apps\mobile\android\app\build\outputs\apk\release\app-release.apk`. Instálelo como en la sección 3 y calcule su huella como en la sección 2.

## Estado al 2026-12-28
- Huella del APK de depuración y del APK de liberación firmado registradas en `docs/evidencias/apk/v2.1.0/`. La firma de liberación se verificó con `apksigner` (esquema v2, 1 firmante).
- APK de liberación firmado probado en el mismo Xiaomi (portal público, mapa con presas, inicio de sesión): ver `prueba-telefono-real.md`.
- Instalado también en el emulador de Android Studio (Android API 37), con el portal, el mapa, el inicio de sesión, el tablero y las compuertas correctos: ver `prueba-telefono-real.md`. No hay un segundo teléfono físico.

## Límites
- El APK de depuración usa la clave de depuración de Android; el de liberación solo existe firmado después del paso 4.
- No se probó en un segundo dispositivo ni se calculó ninguna huella: ambos pasos son del responsable.
- El APK en modo API habla con la dirección que se le indique; con la dirección temporal del túnel deja de conectar cuando esta cambia.
