# Firmware ESP32

El programa del ESP32 **no se escribe a mano**: lo genera la consola ya configurado (código, clave, servidor, WiFi y canales).

1. Consola → **Dispositivos de campo → + Conectar un equipo** y siga el asistente.
2. En el paso 3 descargue `<codigo>.ino`, ábralo con Arduino IDE (placa «ESP32 Dev Module») y súbalo.

El generador vive en `packages/consola/src/features/dispositivos/firmware-esp32.ts` (plantilla C++ incluida y probada en `dispositivos.spec.ts`).
Qué mide: nivel (HC-SR04), lluvia (pluviómetro de cubeta) y caudal (YF-S201). El intervalo de envío, la pausa y la calibración se cambian
desde la consola sin volver a cargar el programa. Protocolo completo en `docs/dispositivos.md`.
