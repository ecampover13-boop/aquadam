import type { TipoSensor } from '@aquadam/contracts';

/**
 * Genera el programa (sketch de Arduino) del ESP32 YA configurado: el usuario descarga UN archivo, lo abre en
 * Arduino IDE y lo sube a la placa. Los datos de WiFi se escriben solo en el archivo (no viajan al servidor).
 * El equipo firma cada petición (HMAC-SHA256) y descarga sus ajustes de la consola en cada ciclo (RF-15).
 */
export interface OpcionesFirmware {
  servidor: string;
  codigo: string;
  clave: string;
  wifi: string;
  wifiClave: string;
  canales: { codigo: string; tipo: TipoSensor }[];
}

const PLANTILLA = String.raw`// ═══════════════════════════════════════════════════════════════════════════
// AquaDam Control · Dispositivo de campo __CODIGO__   (generado desde la consola)
// Placa: "ESP32 Dev Module" · Solo usa librerías incluidas en el núcleo ESP32.
// NO comparta este archivo: contiene la clave del dispositivo y la clave del WiFi.
// ═══════════════════════════════════════════════════════════════════════════
#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <HTTPClient.h>
#include <time.h>
#include <sys/time.h>
#include "mbedtls/md.h"

// ── Conexión ──────────────────────────────────────────────────────────────
#define WIFI_SSID      "__WIFI__"
#define WIFI_CLAVE     "__WIFI_CLAVE__"
#define SERVIDOR_URL   "__SERVIDOR__"      // sin barra final
#define DISPOSITIVO_ID "__CODIGO__"
#define CLAVE_HEX      "__CLAVE__"
#define PIN_LED        2                    // parpadea al enviar con éxito

// ── Canales y pines (cámbielos solo si cablea distinto) ──────────────────
__CANALES__

// ── Ajustes iniciales; la consola los reemplaza apenas el equipo se conecta ─
struct Ajustes { long version; int intervaloS; bool enPausa; float alturaSensorM; float ajusteM; int muestras; };
static Ajustes aj = { 0, 30, false, 5.0f, 0.0f, 5 };

static String aHex(const unsigned char* b, size_t n) {
  static const char* H = "0123456789abcdef";
  String s; s.reserve(n * 2);
  for (size_t i = 0; i < n; i++) { s += H[b[i] >> 4]; s += H[b[i] & 15]; }
  return s;
}

// HMAC-SHA256; la clave se usa como el texto de 64 caracteres, igual que en el servidor.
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

static unsigned long long ahoraMs() {
  struct timeval tv; gettimeofday(&tv, nullptr);
  return (unsigned long long)tv.tv_sec * 1000ULL + tv.tv_usec / 1000;
}

static String isoDe(unsigned long long ms) {
  time_t seg = (time_t)(ms / 1000); struct tm t; gmtime_r(&seg, &t);
  char iso[32];
  snprintf(iso, sizeof(iso), "%04d-%02d-%02dT%02d:%02d:%02d.%03dZ", t.tm_year + 1900, t.tm_mon + 1, t.tm_mday, t.tm_hour, t.tm_min, t.tm_sec, (int)(ms % 1000));
  return String(iso);
}

// Petición firmada: X-Device-Id, X-Timestamp (ms), X-Nonce y X-Signature = HMAC(clave, "<ts>.<nonce>.<cuerpo>").
static int pedir(bool post, const char* ruta, const String& cuerpo, String& respuesta) {
  unsigned char r[12]; esp_fill_random(r, sizeof(r));
  String nonce = aHex(r, sizeof(r));
  char buf[24]; unsigned long long ts = ahoraMs(); snprintf(buf, sizeof(buf), "%llu", ts);
  String tsTxt = buf;
  String firma = firmar(tsTxt + "." + nonce + "." + cuerpo);

  WiFiClientSecure seguro; seguro.setInsecure();  // con túnel https; para producción use setCACert() con el certificado raíz
  WiFiClient plano;
  HTTPClient http;
  String url = String(SERVIDOR_URL) + ruta;
  if (url.startsWith("https")) http.begin(seguro, url); else http.begin(plano, url);
  http.setTimeout(15000);
  http.addHeader("Content-Type", "application/json");
  http.addHeader("X-Device-Id", DISPOSITIVO_ID);
  http.addHeader("X-Timestamp", tsTxt);
  http.addHeader("X-Nonce", nonce);
  http.addHeader("X-Signature", firma);
  int code = post ? http.POST(cuerpo) : http.GET();
  respuesta = code > 0 ? http.getString() : String("");
  http.end();
  return code;
}

// Lectura mínima de JSON plano: {"intervaloS":30,"enPausa":false,...}
static bool buscar(const String& j, const char* clave, String& valor) {
  String k = String("\"") + clave + "\":";
  int i = j.indexOf(k);
  if (i < 0) return false;
  i += k.length();
  int f = i;
  while (f < (int)j.length() && j[f] != ',' && j[f] != '}') f++;
  valor = j.substring(i, f);
  return true;
}

// Descarga los ajustes que se cambian desde la consola (intervalo, pausa, calibración).
static bool descargarAjustes() {
  String resp;
  int code = pedir(false, "/api/v1/dispositivos/configuracion", "", resp);
  if (code != 200) {
    Serial.printf("Ajustes: HTTP %d %s\n", code, resp.c_str());
    if (code == 401) Serial.println("  → 401: revise CLAVE_HEX, el código del dispositivo y que la hora NTP sea correcta.");
    if (code == 403) Serial.println("  → 403: el dispositivo fue revocado en la consola.");
    return false;
  }
  String v;
  if (buscar(resp, "version", v)) aj.version = v.toInt();
  if (buscar(resp, "intervaloS", v)) aj.intervaloS = constrain(v.toInt(), 5, 3600);
  if (buscar(resp, "enPausa", v)) aj.enPausa = v.startsWith("t");
  if (buscar(resp, "alturaSensorM", v)) aj.alturaSensorM = v.toFloat();
  if (buscar(resp, "ajusteM", v)) aj.ajusteM = v.toFloat();
  if (buscar(resp, "muestras", v)) aj.muestras = constrain(v.toInt(), 1, 15);
  Serial.printf("Ajustes v%ld: cada %d s%s, muestras %d\n", aj.version, aj.intervaloS, aj.enPausa ? " (EN PAUSA)" : "", aj.muestras);
  return true;
}

#ifdef CANAL_NIVEL
// Nivel con HC-SR04: mediana de varias mediciones (filtra ecos falsos). nivel = cota − distancia + ajuste.
static bool medirNivel(float& nivelM) {
  float m[15]; int k = 0;
  for (int i = 0; i < aj.muestras; i++) {
    digitalWrite(PIN_TRIG, LOW); delayMicroseconds(3);
    digitalWrite(PIN_TRIG, HIGH); delayMicroseconds(10);
    digitalWrite(PIN_TRIG, LOW);
    long us = pulseIn(PIN_ECHO, HIGH, 30000);
    if (us > 0) m[k++] = us * 0.000343f / 2.0f;
    delay(60);
  }
  if (k < (aj.muestras + 1) / 2) return false;
  for (int i = 0; i < k; i++) for (int j = i + 1; j < k; j++) if (m[j] < m[i]) { float t = m[i]; m[i] = m[j]; m[j] = t; }
  nivelM = aj.alturaSensorM - m[k / 2] + aj.ajusteM;
  return true;
}
#endif

#ifdef CANAL_LLUVIA
// Pluviómetro de cubeta: cada vuelco cierra un contacto (interruptor reed). Antirrebote de 50 ms.
static volatile uint32_t pulsosLluvia = 0;
static volatile unsigned long ultimoPulsoLluvia = 0;
static void IRAM_ATTR isrLluvia() { unsigned long t = millis(); if (t - ultimoPulsoLluvia > 50) { pulsosLluvia++; ultimoPulsoLluvia = t; } }
#endif

#ifdef CANAL_CAUDAL
// Caudalímetro YF-S201: ~7,5 pulsos por segundo por cada litro/minuto.
static volatile uint32_t pulsosCaudal = 0;
static void IRAM_ATTR isrCaudal() { pulsosCaudal++; }
#endif

static unsigned long inicioCiclo = 0;

static void conectarWifi() {
  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_CLAVE);
  Serial.print("WiFi");
  for (int i = 0; i < 60 && WiFi.status() != WL_CONNECTED; i++) { delay(500); Serial.print('.'); }
  Serial.println(WiFi.status() == WL_CONNECTED ? " conectado" : " SIN CONEXION (revise WIFI_SSID y WIFI_CLAVE)");
}

static void parpadear(int veces) {
  for (int i = 0; i < veces; i++) { digitalWrite(PIN_LED, HIGH); delay(120); digitalWrite(PIN_LED, LOW); delay(120); }
}

static void esperar(int segundos) {
  for (int i = 0; i < segundos; i++) delay(1000);
}

void setup() {
  Serial.begin(115200);
  pinMode(PIN_LED, OUTPUT);
#ifdef CANAL_NIVEL
  pinMode(PIN_TRIG, OUTPUT); pinMode(PIN_ECHO, INPUT);
#endif
#ifdef CANAL_LLUVIA
  pinMode(PIN_LLUVIA, INPUT_PULLUP); attachInterrupt(digitalPinToInterrupt(PIN_LLUVIA), isrLluvia, FALLING);
#endif
#ifdef CANAL_CAUDAL
  pinMode(PIN_CAUDAL, INPUT_PULLUP); attachInterrupt(digitalPinToInterrupt(PIN_CAUDAL), isrCaudal, RISING);
#endif
  conectarWifi();
  configTime(0, 0, "pool.ntp.org", "time.google.com");  // la firma lleva la hora: sin NTP el servidor la rechaza
  for (int i = 0; i < 40 && time(nullptr) < 1700000000; i++) delay(500);
  if (time(nullptr) < 1700000000) Serial.println("SIN HORA NTP: el servidor rechazará las firmas");
  inicioCiclo = millis();
}

void loop() {
  if (WiFi.status() != WL_CONNECTED) conectarWifi();
  descargarAjustes();  // también le avisa a la consola que el equipo está en línea
  if (aj.enPausa) {
    Serial.println("En pausa (ordenado desde la consola)");
#ifdef CANAL_LLUVIA
    pulsosLluvia = 0;
#endif
#ifdef CANAL_CAUDAL
    pulsosCaudal = 0;
#endif
    inicioCiclo = millis();
    esperar(min(aj.intervaloS, 30));
    return;
  }

  String lecturas = "";
  String iso = isoDe(ahoraMs());
  float seg = (millis() - inicioCiclo) / 1000.0f;
  if (seg < 1) seg = 1;
  auto agregar = [&](const char* canal, float valor) {
    if (lecturas.length()) lecturas += ",";
    lecturas += String("{\"sensorCodigo\":\"") + canal + "\",\"valor\":" + String(valor, 3) + ",\"ts\":\"" + iso + "\"}";
    Serial.printf("  %s = %.3f\n", canal, valor);
  };
#ifdef CANAL_NIVEL
  float nivel;
  if (medirNivel(nivel)) agregar(CANAL_NIVEL, nivel); else Serial.println("  Nivel: sensor sin eco, no se envía");
#endif
#ifdef CANAL_LLUVIA
  { uint32_t p = pulsosLluvia; pulsosLluvia = 0; agregar(CANAL_LLUVIA, p * MM_POR_VUELCO * 3600.0f / seg); }  // mm/h
#endif
#ifdef CANAL_CAUDAL
  { uint32_t p = pulsosCaudal; pulsosCaudal = 0; agregar(CANAL_CAUDAL, (p / seg) / 7.5f); }  // L/min
#endif
  inicioCiclo = millis();

  if (lecturas.length()) {
    String resp;
    int code = pedir(true, "/api/v1/dispositivos/lecturas", String("{\"lecturas\":[") + lecturas + "]}", resp);
    Serial.printf("Envío → HTTP %d %s\n", code, code >= 400 ? resp.c_str() : "");
    if (code >= 200 && code < 300) parpadear(1); else parpadear(3);
  }
  esperar(aj.intervaloS);
}
`;

const ESCAPAR = (t: string) => t.replace(/\\/g, '\\\\').replace(/"/g, '\\"');

export function generarSketch(o: OpcionesFirmware): string {
  const nivel = o.canales.find((c) => c.tipo === 'NIVEL');
  const lluvia = o.canales.find((c) => c.tipo === 'PRECIPITACION');
  const caudal = o.canales.find((c) => c.tipo === 'CAUDAL');
  const l: string[] = [];
  if (nivel) l.push(`#define CANAL_NIVEL   "${nivel.codigo}"`, '#define PIN_TRIG      5     // HC-SR04 TRIG', '#define PIN_ECHO      18    // HC-SR04 ECHO (con divisor de tensión: el sensor da 5 V)');
  if (lluvia) l.push(`#define CANAL_LLUVIA  "${lluvia.codigo}"`, '#define PIN_LLUVIA    27    // pluviómetro (contacto a GND)', '#define MM_POR_VUELCO 0.2794f  // mm de lluvia por vuelco de la cubeta (ver ficha del pluviómetro)');
  if (caudal) l.push(`#define CANAL_CAUDAL  "${caudal.codigo}"`, '#define PIN_CAUDAL    26    // YF-S201, cable amarillo');
  const sin = o.canales.filter((c) => c !== nivel && c !== lluvia && c !== caudal);
  for (const c of sin) l.push(`// El canal ${c.codigo} (${c.tipo}) no lo mide este programa; use un programa propio con la misma firma.`);
  const reemplazos: [string, string][] = [
    ['__CODIGO__', ESCAPAR(o.codigo)], ['__WIFI_CLAVE__', ESCAPAR(o.wifiClave)], ['__WIFI__', ESCAPAR(o.wifi)],
    ['__SERVIDOR__', ESCAPAR(o.servidor.replace(/\/+$/, ''))], ['__CLAVE__', ESCAPAR(o.clave)], ['__CANALES__', l.join('\n')],
  ];
  return reemplazos.reduce((t, [k, v]) => t.split(k).join(v), PLANTILLA);
}

/** Cableado por tipo de canal, en lenguaje llano (se muestra en el asistente). */
export function guiaCableado(canales: { tipo: TipoSensor }[]): { sensor: string; pasos: string[] }[] {
  const g: { sensor: string; pasos: string[] }[] = [];
  if (canales.some((c) => c.tipo === 'NIVEL'))
    g.push({ sensor: 'Nivel · sensor ultrasónico HC-SR04', pasos: ['VCC → pin VIN (5 V) del ESP32', 'GND → GND', 'TRIG → GPIO 5', 'ECHO → GPIO 18 pasando por un divisor de tensión (1 kΩ + 2 kΩ), porque el sensor entrega 5 V y el ESP32 tolera 3,3 V'] });
  if (canales.some((c) => c.tipo === 'PRECIPITACION'))
    g.push({ sensor: 'Lluvia · pluviómetro de cubeta', pasos: ['Un cable del pluviómetro → GPIO 27', 'El otro cable → GND (no necesita resistencia: se activa la interna)'] });
  if (canales.some((c) => c.tipo === 'CAUDAL'))
    g.push({ sensor: 'Caudal · YF-S201', pasos: ['Rojo → VIN (5 V)', 'Negro → GND', 'Amarillo → GPIO 26 (la señal es de 5 V: use el mismo divisor de tensión)'] });
  return g;
}
