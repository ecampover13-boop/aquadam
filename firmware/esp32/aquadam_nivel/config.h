// Configuración del dispositivo. Copie estos valores desde la consola web (Dispositivos de campo → Registrar).
// Para sus datos reales copie este archivo como config.local.h (git lo ignora).
#pragma once

#define WIFI_SSID        "su-red-wifi"
#define WIFI_CLAVE       "su-clave-wifi"

// Dirección del servidor SIN barra final y sin /api (el que muestra `pnpm servidor`).
// Con https:// se valida el certificado de Cloudflare con setInsecure() solo para pruebas (ver .ino).
#define SERVIDOR_URL     "https://su-servidor.trycloudflare.com"

#define DISPOSITIVO_ID   "ESP32-RC-01"   // código registrado (X-Device-Id)
#define CLAVE_HEX        "pegue-aqui-la-clave-de-64-caracteres-hex"
#define CANAL_NIVEL      "NV-RC-02"      // código del canal registrado en este dispositivo

// Sensor HC-SR04 y geometría: nivel = ALTURA_SENSOR_M - distancia al agua.
#define PIN_TRIG         5
#define PIN_ECHO         18
#define ALTURA_SENSOR_M  5.0f            // distancia del sensor al fondo, en metros
#define INTERVALO_S      30
