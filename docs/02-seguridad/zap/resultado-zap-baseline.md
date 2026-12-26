# ZAP baseline contra el servidor local (2026-12-26)

**Qué es:** escaneo pasivo (`zap-baseline.py`, imagen `ghcr.io/zaproxy/zaproxy:stable`, digest `sha256:d0fa70b1d435b883ed66ab97f8b50a5406dc75e9fbaeef80a8884293c8f9437c`) contra `http://localhost:8080` (nginx del servidor de Docker con la web y la API). Rastrea y observa respuestas; **no ataca activamente**. Informe completo: `zap-baseline.html` y `zap-baseline.json`.

**Resultado:** 0 fallos, 10 advertencias, 58 comprobaciones pasadas. 12 alertas en total (1 alta, 2 medias, 7 bajas, 2 informativas). Todas son de **cabeceras HTTP y configuración de nginx**; no hay inyección, XSS ni autorización rota detectados por la parte pasiva.

| Riesgo | Alerta | Causa y tratamiento propuesto |
|---|---|---|
| Alto | nginx 1.27.5 con vulnerabilidades conocidas | Versión de la imagen; actualizar la imagen base de nginx |
| Medio | Sin Content-Security-Policy | `infra/docker/nginx.servidor.conf` no la envía; definirla y probarla con Angular antes de activarla |
| Medio | Sin cabecera anti-clickjacking | `nginx.servidor.conf` no envía `X-Frame-Options` (sí lo hace `nginx.conf`); agregar `DENY` |
| Bajo | Faltan COEP, COOP, CORP y Permissions-Policy | Agregar cabeceras |
| Bajo | Cabecera `Server` con la versión | `server_tokens off;` |
| Bajo | IP privada y marca de tiempo Unix en JS | Falsos positivos probables de código de librerías; revisar |
| Informativo | Aplicación moderna; contenido almacenable | Sin acción |

**Límites:** es la parte pasiva; no se hizo escaneo activo, ni autenticado, ni con las rutas protegidas. No sustituye una prueba de penetración. Los hallazgos **no están corregidos**: se declaran en el informe (sección 16.3).
