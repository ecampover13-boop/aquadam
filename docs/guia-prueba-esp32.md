# Guía de prueba con un ESP32 real (RF-15)

Objetivo: comprobar con hardware real lo que hasta ahora solo se probó con un dispositivo simulado
(`scripts/dispositivo-prueba.mjs`). El programa que se carga lo genera la consola; no hay que escribir código.

**Tiempo estimado:** 30 min la prueba mínima (sin sensores) + 30 min con el sensor de nivel.
**Se prueba en dos fases**, para saber qué falla si algo falla:

| Fase | Qué hay conectado | Qué demuestra |
|---|---|---|
| A. Mínima | Solo el ESP32 con USB | WiFi, hora NTP, firma HMAC, ajustes remotos y el estado «En línea» |
| B. Con sensor | + HC-SR04 (nivel) | Lecturas reales firmadas llegando al tablero |

## 0. Materiales

- ESP32 DevKit (30 pines) y cable USB **de datos** (algunos cables solo cargan).
- Para la fase B: sensor HC-SR04, 1 resistencia de 1 kΩ y 1 de 2 kΩ (divisor de tensión), cables dupont, protoboard.
- Arduino IDE 2.x en el computador.
- Una red WiFi de **2,4 GHz** (el ESP32 no se conecta a 5 GHz). Evite redes con portal de acceso (hoteles, universidades).

## 1. El servidor debe ser alcanzable desde el ESP32

El ESP32 es otro equipo de la red: `localhost` no sirve. Use la dirección pública del túnel.

```powershell
pnpm servidor
```

Al terminar muestra la URL `https://….trycloudflare.com` (también queda en el archivo `.servidor-url`).
**Esa URL cambia cada vez que se reinicia `pnpm servidor`**; si cambia, hay que volver a descargar el programa.
Compruebe desde el navegador del teléfono (con datos móviles) que abre `…/health/live` y responde `{"estado":"OK",…}`.

## 2. Preparar Arduino IDE (una sola vez)

1. Archivo → Preferencias → «Gestor de URLs adicionales»: `https://espressif.github.io/arduino-esp32/package_esp32_index.json`
2. Herramientas → Placa → Gestor de tarjetas → instalar **esp32 by Espressif Systems**.
3. Herramientas → Placa → **ESP32 Dev Module**.
4. No se necesita instalar librerías: el programa usa solo las que vienen con la placa.
5. Conecte el ESP32 y elija el puerto en Herramientas → Puerto (en Windows aparece como `COMx`).
   Si no aparece ningún puerto, instale el controlador CP210x o CH340 según el chip de su placa.

## 3. Registrar el equipo desde la consola

1. Entre a la consola con un usuario **INGENIERO o ADMIN** → «Dispositivos de campo» → **+ Conectar un equipo**.
2. Paso 1: elija **Nivel (HC-SR04)**. Paso 2: elija el embalse y deje el código sugerido.
3. Paso 3: escriba el **nombre y la clave de su WiFi** y compruebe que el servidor sea la URL del túnel
   (la consola avisa si es `localhost`). Pulse **Descargar** → se guarda `<codigo>.ino`.
   La clave del equipo se muestra **una sola vez**; el WiFi no sale del archivo descargado.
4. Deje abierto el paso 4 («Comprobar»): consulta cada 3 s y avisará solo.

## 4. Fase A — prueba mínima (solo el ESP32)

1. Abra el `.ino` en Arduino IDE → **Subir** (flecha →). Si aparece «Connecting…», mantenga pulsado el botón **BOOT** de la placa hasta que empiece a escribir.
2. Abra Herramientas → **Monitor Serie** a **115200 baudios**.
3. Esperado, en este orden:

```
WiFi........ conectado
Ajustes v1: cada 30 s, muestras 5
  Nivel: sensor sin eco, no se envía
```

4. En la consola, el paso 4 pasa a **«¡Equipo conectado!»** y la tarjeta del equipo muestra **En línea**.
   Sin sensor no hay lecturas, pero la descarga firmada de ajustes ya prueba WiFi, hora, clave y servidor.
5. Pruebe un ajuste remoto: «Ajustes del equipo» → intervalo **5 s** o **En pausa**. En el siguiente ciclo el Monitor Serie debe mostrar `Ajustes v2: cada 5 s…` o `En pausa (ordenado desde la consola)`.

Si algo falla, vaya a «Si algo falla» (abajo) antes de seguir.

## 5. Fase B — con el sensor de nivel (HC-SR04)

Desconecte el USB antes de cablear.

| HC-SR04 | ESP32 |
|---|---|
| VCC | VIN (5 V) |
| GND | GND |
| TRIG | GPIO 5 |
| ECHO | GPIO 18 **a través del divisor**: ECHO → 1 kΩ → GPIO 18, y ese mismo punto → 2 kΩ → GND |

El divisor es obligatorio: ECHO entrega 5 V y el ESP32 tolera 3,3 V.

1. Apunte el sensor hacia una superficie plana a 20–100 cm (una pared sirve) y conecte el USB.
2. El Monitor Serie debe mostrar `<canal> = <valor>` y `Envío → HTTP 202`. El LED de la placa (GPIO 2) parpadea 1 vez por envío correcto (3 veces si hubo error).
3. Calibración: en «Ajustes del equipo» fije la **cota del sensor** (altura sobre el nivel de referencia) y la **calibración** hasta que el valor coincida con una medición manual con cinta métrica.
   El nivel enviado es `cota − distancia + calibración`. Un valor fuera del rango del sensor se marca DESCARTADA (RN-09) y no cuenta para el semáforo.
4. Mueva la mano delante del sensor: el valor debe cambiar en el siguiente envío, y verse en el tablero del embalse.

Lluvia (GPIO 27) y caudal (GPIO 26) siguen el mismo procedimiento; el cableado de cada uno aparece en el paso 3 del asistente.

## 6. Si algo falla

| Lo que ve | Causa probable | Qué hacer |
|---|---|---|
| `WiFi.......` sin fin y `SIN CONEXION` | Nombre o clave mal escritos, o red de 5 GHz | Revisar `WIFI_SSID` y `WIFI_CLAVE` en el `.ino`; usar 2,4 GHz |
| `SIN HORA NTP` | Sin Internet en esa WiFi (NTP bloqueado) | Probar con el punto de acceso del teléfono |
| `Ajustes: HTTP -1` | La URL no es alcanzable (túnel caído o URL vieja) | Reiniciar `pnpm servidor`, volver a descargar el programa |
| `HTTP 401` | Clave o código distinto, o hora incorrecta, o la clave fue rotada | Descargar de nuevo desde «Nueva clave y programa» |
| `HTTP 403` | Equipo revocado, o el canal no pertenece a este equipo | Registrar un equipo nuevo / revisar los canales |
| `HTTP 429` | Demasiadas peticiones desde la misma IP | Subir el intervalo a 30 s o más |
| `Nivel: sensor sin eco` | Cableado, divisor o distancia fuera del alcance del sensor | Revisar TRIG/ECHO y la alimentación de 5 V |
| Se sube pero no hay puerto | Cable solo de carga o falta el controlador | Cambiar el cable; instalar CP210x/CH340 |
| Error al subir «Failed to connect» | La placa no entra en modo de carga | Mantener **BOOT** pulsado mientras dice «Connecting…» |

## 7. Evidencia para el expediente

Guarde (principio del curso: lo que no tiene evidencia, no existe):

1. Captura del Monitor Serie con `WiFi… conectado`, `Ajustes v…` y `Envío → HTTP 202`.
2. Captura de la tarjeta del equipo **En línea** y del paso 4 con «¡Equipo conectado!».
3. Captura de un cambio de ajuste remoto (antes y después) y del tablero con la lectura real.
4. Una foto del montaje con el divisor de tensión.
5. Anote fecha, modelo de la placa, versión del núcleo `esp32` de Arduino y la versión de la API (`/health/live`).

Guárdelas en `docs/evidencias/` en una carpeta con la fecha y márquelas contra RF-15.

## 8. Al terminar

- Si fue una prueba, **revoque** el equipo desde la consola (botón «Revocar») y apague `pnpm servidor` si no lo necesita.
- La clave y el WiFi quedan escritos en el `.ino` descargado: **no lo suba a GitHub** ni lo comparta.

## Lo que esta guía NO garantiza

El programa generado no se había compilado ni cargado en una placa real antes de esta guía. Si el compilador marca un
error en el `.ino`, copie el mensaje completo: es el dato que hace falta para corregir el generador
(`packages/consola/src/features/dispositivos/firmware-esp32.ts`).
