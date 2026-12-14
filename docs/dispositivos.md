# Dispositivos de campo (RF-15)

## Jerarquía de gestión

```
Sitio (embalse)
 └─ Dispositivo   equipo físico con identidad y clave propias (p. ej. un ESP32)
     └─ Canal     un sensor del equipo (nivel, caudal, lluvia…); pertenece a UN solo dispositivo
```

- Los dispositivos pertenecen al **sitio**, no a un usuario: si alguien se va, el equipo sigue en campo.
- **ADMIN e INGENIERO** registran, rotan la clave y revocan (permiso `DISPOSITIVOS_GESTIONAR`). El resto de roles con `LECTURAS_VER` solo ve el estado.
- Quien registra queda en `registrado_por` y en la auditoría (`DISPOSITIVO_REGISTRAR`, `DISPOSITIVO_ROTAR_CLAVE`, `DISPOSITIVO_REVOCAR`).
- Se pueden registrar equipos de cualquier tipo (`SENSOR`, `ESTACION`, `ACTUADOR`, `GENERICO`) con hasta 12 canales; el canal reutiliza los tipos de sensor existentes, así que un equipo nuevo no exige cambiar código.

## Reglas

| ID | Regla |
|---|---|
| RN-D1 | Solo un dispositivo ACTIVO envía datos. REVOCADO es definitivo (hay que registrar uno nuevo). |
| RN-D2 | Un dispositivo solo envía lecturas de sus propios canales (`CANAL_AJENO`). |
| RN-D3 | Rotar la clave invalida la anterior de inmediato. |
| RN-D4 | Una firma (nonce) no se acepta dos veces (`FIRMA_REPETIDA`); ventana de tiempo de 60 s. |

## Clave y firma

- Clave del dispositivo = `HMAC-SHA256(INGEST_HMAC_SECRET, "dispositivo:<id>:<versión>")` en hex (64 caracteres). **No se guarda**: se deriva. Se muestra una sola vez al registrar o rotar; si se pierde, se rota.
- `INGEST_HMAC_SECRET` es la clave maestra del servidor: protéjala (en AWS, Secrets Manager).
- Petición: `POST /api/v1/dispositivos/lecturas`, cuerpo `{"lecturas":[{"sensorCodigo":"NV-RC-02","valor":3.2,"ts":"2026-12-14T12:00:00.000Z"}]}`.

| Cabecera | Valor |
|---|---|
| `X-Device-Id` | código del dispositivo |
| `X-Timestamp` | milisegundos Unix |
| `X-Nonce` | texto aleatorio único por petición |
| `X-Signature` | `hex(HMAC-SHA256(clave, "<ts>.<nonce>.<cuerpo exacto>"))`; la clave se usa como el texto de 64 caracteres |

El código `simulador-campo` y similares siguen con el secreto compartido heredado mientras `INGEST_SECRETO_COMPARTIDO=true` (por defecto). Para producción ponga `false`: solo valdrán dispositivos registrados. Un código registrado nunca puede usar el secreto compartido.

## Poner en marcha un ESP32

1. En la consola: **Dispositivos de campo → Registrar dispositivo**, plantilla «Sensor de nivel», elija el sitio y copie la clave.
2. Cree `firmware/esp32/aquadam_nivel/config.local.h` copiando `config.h` y complete WiFi, servidor, código, clave y canal.
3. Arduino IDE → placa «ESP32 Dev Module» → subir `aquadam_nivel.ino`. Cableado: HC-SR04 TRIG→GPIO5, ECHO→GPIO18 (ECHO a 3,3 V con divisor de tensión; el HC-SR04 saca 5 V), VCC 5 V, GND.
4. Monitor serie a 115200: debe verse `HTTP 202`. El canal aparece con valor y «hace unos segundos» en la consola.

Sin hardware: `node scripts/dispositivo-prueba.mjs --servidor http://localhost:8080 --codigo ESP32-RC-01 --clave <clave> --canal NV-RC-02 --valor 3.2 --n 3 --cada 2`.

## Base de datos existente

La BD no usa `prisma migrate`. En una BD ya creada ejecute una vez `apps/api/database/03_dispositivos.sql` (es idempotente). `pnpm servidor --limpiar` recrea todo con las tablas nuevas.
