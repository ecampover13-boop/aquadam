// AquaDam Control · Dispositivo de campo ESP32 + HC-SR04 (RF-15)
// Envía el nivel firmado con HMAC-SHA256: firma = HMAC(clave, "<ts_ms>.<nonce>.<cuerpo>") en hex.
// Cabeceras: X-Device-Id, X-Timestamp (ms Unix), X-Nonce, X-Signature. Ver docs/dispositivos.md.
// Placa: "ESP32 Dev Module". Librerías: solo las del núcleo ESP32 (WiFi, HTTPClient, mbedtls).
#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <HTTPClient.h>
#include <time.h>
#include "mbedtls/md.h"
#if __has_include("config.local.h")
#include "config.local.h"   // copia local de config.h con sus datos reales (ignorada por git)
#else
#include "config.h"
#endif

static String aHex(const unsigned char* b, size_t n) {
  static const char* H = "0123456789abcdef";
  String s; s.reserve(n * 2);
  for (size_t i = 0; i < n; i++) { s += H[b[i] >> 4]; s += H[b[i] & 15]; }
  return s;
}

// HMAC-SHA256 con la clave tal como se muestra (64 caracteres, usados como texto — igual que el servidor).
static String firmar(const String& mensaje) {
  unsigned char out[32];
  mbedtls_md_context_t ctx;
  mbedtls_md_init(&ctx);
  mbedtls_md_setup(&ctx, mbedtls_md_info_from_type(MBEDTLS_MD_SHA256), 1);
  mbedtls_md_hmac_starts(&ctx, (const unsigned char*)CLAVE_HEX, strlen(CLAVE_HEX));
  mbedtls_md_hmac_update(&ctx, (const unsigned char*)mensaje.c_str(), mensaje.length());
  mbedtls_md_hmac_finish(&ctx, out);
  mbedtls_md_free(&ctx);
  return aHex(out, 32);
}

static String nonceAleatorio() {
  unsigned char b[12];
  esp_fill_random(b, sizeof(b));
  return aHex(b, sizeof(b));
}

// Distancia en metros (mediana de 5 muestras para filtrar ecos espurios). <0 si falla.
static float medirDistanciaM() {
  float m[5]; int k = 0;
  for (int i = 0; i < 5; i++) {
    digitalWrite(PIN_TRIG, LOW); delayMicroseconds(3);
    digitalWrite(PIN_TRIG, HIGH); delayMicroseconds(10);
    digitalWrite(PIN_TRIG, LOW);
    long us = pulseIn(PIN_ECHO, HIGH, 30000);
    if (us > 0) m[k++] = us * 0.000343f / 2.0f;  // 343 m/s
    delay(60);
  }
  if (k < 3) return -1;
  for (int i = 0; i < k; i++) for (int j = i + 1; j < k; j++) if (m[j] < m[i]) { float t = m[i]; m[i] = m[j]; m[j] = t; }
  return m[k / 2];
}

static void conectarWifi() {
  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_CLAVE);
  Serial.print("WiFi");
  for (int i = 0; i < 60 && WiFi.status() != WL_CONNECTED; i++) { delay(500); Serial.print('.'); }
  Serial.println(WiFi.status() == WL_CONNECTED ? " conectado" : " SIN CONEXION");
}

// La firma incluye la hora: sin hora correcta el servidor rechaza (ventana de 60 s).
static bool sincronizarHora() {
  configTime(0, 0, "pool.ntp.org", "time.google.com");
  for (int i = 0; i < 40; i++) { if (time(nullptr) > 1700000000) return true; delay(500); }
  return false;
}

static unsigned long long ahoraMs() {
  struct timeval tv; gettimeofday(&tv, nullptr);
  return (unsigned long long)tv.tv_sec * 1000ULL + tv.tv_usec / 1000;
}

static void enviarNivel(float nivelM) {
  unsigned long long ts = ahoraMs();
  time_t seg = (time_t)(ts / 1000); struct tm t; gmtime_r(&seg, &t);
  char iso[32]; snprintf(iso, sizeof(iso), "%04d-%02d-%02dT%02d:%02d:%02d.%03dZ", t.tm_year + 1900, t.tm_mon + 1, t.tm_mday, t.tm_hour, t.tm_min, t.tm_sec, (int)(ts % 1000));

  String cuerpo = String("{\"lecturas\":[{\"sensorCodigo\":\"") + CANAL_NIVEL + "\",\"valor\":" + String(nivelM, 3) + ",\"ts\":\"" + iso + "\"}]}";
  char buf[24]; snprintf(buf, sizeof(buf), "%llu", ts);
  String tsTxt = buf;
  String nonce = nonceAleatorio();
  String firma = firmar(tsTxt + "." + nonce + "." + cuerpo);

  WiFiClientSecure seguro; seguro.setInsecure();  // pruebas con túnel; en producción cargue el certificado raíz con setCACert()
  WiFiClient plano;
  HTTPClient http;
  String url = String(SERVIDOR_URL) + "/api/v1/dispositivos/lecturas";
  if (url.startsWith("https")) http.begin(seguro, url); else http.begin(plano, url);
  http.addHeader("Content-Type", "application/json");
  http.addHeader("X-Device-Id", DISPOSITIVO_ID);
  http.addHeader("X-Timestamp", tsTxt);
  http.addHeader("X-Nonce", nonce);
  http.addHeader("X-Signature", firma);
  int code = http.POST(cuerpo);
  Serial.printf("nivel=%.3f m → HTTP %d\n", nivelM, code);
  if (code >= 400) Serial.println(http.getString());
  http.end();
}

void setup() {
  Serial.begin(115200);
  pinMode(PIN_TRIG, OUTPUT); pinMode(PIN_ECHO, INPUT);
  conectarWifi();
  if (!sincronizarHora()) Serial.println("SIN HORA NTP: el servidor rechazará las firmas");
}

void loop() {
  if (WiFi.status() != WL_CONNECTED) conectarWifi();
  float d = medirDistanciaM();
  if (d < 0) Serial.println("Sensor sin eco: no se envía (el servidor marcará el canal sin datos)");
  else {
    float nivel = ALTURA_SENSOR_M - d;
    if (nivel < 0) nivel = 0;
    enviarNivel(nivel);
  }
  delay(INTERVALO_S * 1000UL);
}
