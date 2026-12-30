# Guía breve de uso — AquaDam Control

Documento exigido por el punto 14.9 del curso. Explica, en pasos cortos, cómo usar el sistema. Para instalar y ejecutar: `docs/GUIA-INSTALACION.md`. Los embalses, zonas y personas son ficticios.

## 1. Cómo entrar

| Modo | Para qué sirve | Cómo abrirlo |
|---|---|---|
| **Demostración** (sin servidor) | Probar todo sin base de datos; el dominio es el mismo de la API | `pnpm --filter @aquadam/web dev` y abrir `http://localhost:4200` |
| **Con la API real** | Datos de la base y del simulador | `pnpm servidor` (nginx en `http://localhost:8080`) o `pnpm --filter @aquadam/web dev:api` |
| **App móvil** (Android) | Misma consola en el teléfono | Instalar el APK de `pnpm mobile:apk:debug`, o `pnpm mobile:dev` en `http://localhost:8100` |

Usuarios de la demostración (contraseña pública de demostración `AquaDam-demo-2026`): `admin@aquadam.local` (administrador), `mvera@aquadam.local` y `lparedes@aquadam.local` (ingenieros), `dchavez@aquadam.local` (operador de campo). En el servidor real los usuarios y claves los define el administrador.

## 2. Sin iniciar sesión: el portal público

La primera pantalla muestra el **semáforo** de cada presa (verde, amarillo, rojo), el **mapa** con las presas y las **zonas de evacuación**. Cualquier persona puede verlo. Para trabajar, pulsar **Acceso**.

## 3. Iniciar y cerrar sesión

1. Escribir el correo y la clave y pulsar entrar. Tras 5 intentos fallidos la cuenta se bloquea 15 minutos.
2. La sesión dura 15 minutos y se renueva sola mientras se use.
3. Para salir, usar la opción de cerrar sesión del menú.

## 4. Qué ve cada rol

| Rol | Puede |
|---|---|
| Visitante y ciudadano | Ver el semáforo, el mapa y las alertas públicas |
| Operador | Ver lecturas, confirmar una apertura manual cuando el actuador falla, inspeccionar sensores |
| Ingeniero | Todo lo del operador, más solicitar, simular, autorizar y ejecutar maniobras, y declarar emergencias |
| Administrador | Gestionar usuarios, ver auditoría e indicadores |

El menú solo muestra lo que el rol permite; si se entra a una dirección sin permiso, aparece «sin permiso». El servidor vuelve a comprobarlo.

## 5. Pantallas de la consola

| Pantalla | Para qué |
|---|---|
| **Tablero** | Resumen: estado de los embalses, maniobras activas y alertas |
| **Mapa** | Presas y sensores sobre el mapa |
| **Embalses** | Nivel, caudal y lecturas de cada embalse (series por rango de fechas) |
| **Dispositivos** | Sensores y actuadores, y su estado |
| **Compuertas** | Apertura actual de cada compuerta |
| **Maniobras** | Historial filtrable y las acciones permitidas de cada maniobra |
| **Simulación** | Calcular el caudal que saldría con una apertura |
| **Alertas** | Alertas de riesgo, evacuación por zona y su confirmación |
| **Indicadores** | Panel de indicadores y exportación a CSV |
| **Usuarios** | Alta, edición, suspensión, bloqueo y cambio de rol (administrador) |
| **Seguridad** | Activar la verificación en dos pasos (MFA) |
| **Auditoría** | Registro filtrable de accesos y cambios de estado |

## 6. Activar la verificación en dos pasos (MFA)

Es obligatoria para las operaciones críticas.

1. Entrar a **Seguridad** y pedir el enrolamiento.
2. Escanear el código o copiar el secreto con una aplicación autenticadora (por ejemplo Google Authenticator).
3. Escribir el código de 6 dígitos que muestra la aplicación para confirmar.
4. Desde entonces, al solicitar, autorizar o ejecutar una maniobra, o al declarar una emergencia, el sistema pide un código vigente. Cada código sirve una sola vez, y 5 errores bloquean 15 minutos. La verificación vale 10 minutos.

El modo de demostración no tiene MFA real.

## 7. Abrir o cerrar una compuerta (maniobra)

Se necesitan **dos ingenieros distintos**.

1. **Solicitar** (ingeniero A): elegir la compuerta y la apertura deseada. El salto máximo es de 20 puntos por maniobra. Si la apertura pasa de 40 %, debe haber una evacuación confirmada aguas abajo. Pide el código MFA.
2. **Simular**: el sistema calcula el caudal. La simulación vale 15 minutos.
3. **Autorizar** (ingeniero B, otra persona): revisa y autoriza con su código MFA. El sistema no deja que A se autorice a sí mismo.
4. **Ejecutar**: un ingeniero ejecuta con MFA. La orden sale al actuador.
5. **Resultado:** si el actuador confirma en 30 segundos, queda **EJECUTADA**. Si no, pasa a **REQUIERE_MANUAL** y una persona en campo la confirma (**CONFIRMADA_MANUAL**).

Solo hay una maniobra activa por compuerta. Si el sistema rechaza algo, muestra el motivo con un código del catálogo de errores (por ejemplo `APERTURA_EXCEDE_LIMITE_SIN_EVACUACION`). Los botones disponibles son solo los que el servidor permite en ese momento.

## 8. Alerta de evacuación

1. En **Alertas** se ve, por zona, si hay alerta y su estado.
2. Cuando una autoridad confirma que la zona se evacuó, se registra la **confirmación**; sin ella no se permite abrir más de 40 %.
3. Al terminar la situación, se **cierra** la alerta.

## 9. Emergencia estructural

Un ingeniero o el administrador puede declarar una emergencia con justificación y MFA. Dura 60 minutos y permite maniobras de hasta 80 % (pasos de hasta 80 puntos) con las mismas autorizaciones. La regla no se debilita en otros casos.

## 10. Probar un fallo en la demostración

En el modo de demostración, el botón **Fallos simulados** (abajo a la izquierda) hace caer el actuador. Se puede ver cómo la maniobra pasa a apertura manual y cómo se confirma en campo.

## 11. En el teléfono

- Es la misma consola, adaptada a pantalla pequeña.
- El APK de demostración funciona sin servidor; el de modo API (`pnpm mobile:apk:api`) usa la API real.
- Si se pierde la red, la app avisa y tiene una cola para reenviar las operaciones del operador cuando vuelva la conexión (probada con pruebas unitarias, no con la red cortada en un teléfono).
- Limitación conocida: las notificaciones push, la cámara y el GPS nativos no están implementados en esta versión.

## 12. Problemas frecuentes

| Síntoma | Qué hacer |
|---|---|
| «Cuenta bloqueada» | Esperar 15 minutos o pedir al administrador que la desbloquee |
| Pide un código MFA y no hay | Activarlo en **Seguridad**; si se perdió el dispositivo, pedir al administrador |
| `MANIOBRA_ACTIVA_EXISTENTE` | La compuerta ya tiene una maniobra activa; esperar o cancelarla si aún no se ejecuta |
| `APERTURA_EXCEDE_LIMITE_SIN_EVACUACION` | Confirmar la evacuación de las zonas, o pedir una apertura de hasta 40 % |
| Simulación vencida | Simular de nuevo (vale 15 minutos) |
| El mapa de zonas se ve en blanco | Cambiar el tamaño de la ventana o recargar la página (observación conocida) |
| Mensaje de clave vacía en inglés | Observación conocida, no afecta al funcionamiento |
