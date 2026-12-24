# Dispositivos de campo (RF-15)

## Jerarquía de gestión

```
Sitio (embalse)
 └─ Dispositivo   equipo físico con identidad y clave propias (p. ej. un ESP32)
     └─ Canal     un sensor del equipo (nivel, caudal, lluvia…); pertenece a UN solo dispositivo
```

- Los dispositivos pertenecen al **sitio**, no a un usuario: si alguien se va, el equipo sigue en campo.
- **ADMIN e INGENIERO** conectan equipos, generan clave nueva y revocan (`DISPOSITIVOS_GESTIONAR`). **OPERADOR, INGENIERO y ADMIN** ajustan a distancia (`DISPOSITIVOS_CONFIGURAR`). El resto de roles con `LECTURAS_VER` solo ve el estado.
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

## Poner en marcha un ESP32 (con el asistente)

> Primera prueba con una placa real, paso a paso y con lista de errores: [guia-prueba-esp32.md](guia-prueba-esp32.md).

1. Consola → **Dispositivos de campo → + Conectar un equipo**.
2. **Equipo**: elija nivel, lluvia, caudal o estación completa. **Datos**: sitio y nombre (el código y los canales ya vienen sugeridos).
3. **Conectar**: copie la clave, escriba su WiFi (2,4 GHz) y descargue `<codigo>.ino`: ya incluye servidor, código, clave y canales. Siga la guía de cableado que muestra la pantalla.
4. En Arduino IDE (placa «ESP32 Dev Module», instale «esp32 by Espressif Systems») abra el archivo y pulse Subir. Monitor Serie a 115200.
5. **Comprobar**: la pantalla se actualiza sola y muestra «¡Equipo conectado!» cuando el ESP32 habla por primera vez.

El ESP32 usa pines: HC-SR04 TRIG→GPIO5 y ECHO→GPIO18 (con divisor de tensión), pluviómetro→GPIO27, YF-S201→GPIO26.

## Ajustes remotos (sin tocar la placa)

En la tarjeta del equipo → **Ajustes del equipo**: intervalo de envío (5 s a 1 h), pausa, cota del sensor de nivel, calibración y número de mediciones.
El ESP32 los descarga en cada ciclo con `GET /api/v1/dispositivos/configuracion` (firmado igual que un envío, con el cuerpo vacío) y responde
`{version, intervaloS, enPausa, alturaSensorM, ajusteM, muestras, horaServidorMs}`. Esa consulta también lo marca «En línea» antes de enviar datos.
Quien tiene `DISPOSITIVOS_CONFIGURAR` (OPERADOR, INGENIERO, ADMIN) ajusta; solo `DISPOSITIVOS_GESTIONAR` (INGENIERO, ADMIN) conecta, genera clave nueva y revoca.
Cada cambio queda en la auditoría (`DISPOSITIVO_CONFIGURAR`) con el valor anterior y el nuevo.

**Estados:** En línea (habló hace menos de 3 ciclos, mínimo 1 min) · En pausa · Sin señal · Esperando primera conexión · Revocado.

Sin hardware: `node scripts/dispositivo-prueba.mjs --servidor http://localhost:8080 --codigo ESP32-RC-01 --clave <clave> --canal NV-RC-02 --valor 3.2 --n 3 --cada 2 --ajustes`.

## Base de datos existente

La BD no usa `prisma migrate`. En una BD ya creada ejecute una vez (también agrega las columnas de ajustes remotos) `apps/api/database/03_dispositivos.sql` (es idempotente). `pnpm servidor --limpiar` recrea todo con las tablas nuevas.
