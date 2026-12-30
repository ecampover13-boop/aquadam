# Prueba de usabilidad SUS — protocolo (RNF-07)

**Estado:** **piloto ejecutado el 2026-12-29 y el 2026-12-30** con 11 estudiantes (resultados en la sección 6). Supera los 5 participantes del protocolo, pero sin roles distintos, sin tareas guiadas registradas y sin la medición de la maniobra (ver límites).

## 1. Qué se mide y con quién

- Medida: SUS (System Usability Scale), 10 preguntas, escala 1 a 5. Resultado de 0 a 100; el promedio de la industria es 68.
- Participantes: al menos 5 personas que no hayan programado el sistema (compañeros de otro equipo, docente, un operador real si se consigue). Anotar el rol que representan: INGENIERO, OPERADOR o ADMIN.
- Producto: consola web en modo demo (`pnpm --filter @aquadam/web dev`) o contra la API (`dev:api`); app móvil si hay teléfono.

## 2. Tareas guiadas (10 minutos, sin ayuda)

1. Entrar con el usuario del rol asignado y ubicar el nivel actual de un embalse.
2. Solicitar una maniobra de apertura de una compuerta (hasta 20 puntos) y simularla.
3. Con un segundo usuario, autorizar la maniobra (RN-06) y ver su estado.
4. Reconocer una alerta activa.
5. Encontrar en la auditoría quién hizo la maniobra.

Registrar para cada tarea: ¿la terminó sola? (sí/no) y el tiempo. Eso complementa el puntaje SUS.

## 3. Cuestionario (pegar tal cual a cada participante)

Responda de 1 (totalmente en desacuerdo) a 5 (totalmente de acuerdo):

1. Creo que me gustaría usar este sistema con frecuencia.
2. Encontré el sistema innecesariamente complejo.
3. Pensé que el sistema era fácil de usar.
4. Creo que necesitaría el apoyo de una persona técnica para poder usarlo.
5. Encontré que las funciones del sistema estaban bien integradas.
6. Pensé que había demasiada inconsistencia en el sistema.
7. Imagino que la mayoría de las personas aprendería a usar este sistema muy rápido.
8. Encontré el sistema muy incómodo de usar.
9. Me sentí muy seguro usando el sistema.
10. Necesité aprender muchas cosas antes de poder empezar con el sistema.

## 4. Cómo se calcula

Cada pregunta impar aporta (respuesta − 1) y cada par aporta (5 − respuesta). Se suman las 10 y se multiplica por 2,5. La media del grupo es el resultado.

1. Copiar cada respuesta como una fila de `respuestas-sus.csv` (`participante,rol,p1…p10`).
2. Ejecutar:

```powershell
node scripts/sus.mjs docs/12-usabilidad/respuestas-sus.csv
```

3. Guardar la salida y una foto o PDF de las hojas firmadas como evidencia, y citarla en el informe (sección 16).

## 5. Criterio

Cumple si la media es ≥ 70 (criterio de RNF-07; el promedio general de la industria es 68). Además, el ingeniero debe completar una maniobra en ≤ 4 pasos y < 90 s: medir la tarea 2. Si no, los comentarios libres de los participantes se convierten en hallazgos con ID y entran al plan de mejora.

## 6. Resultados del piloto (2026-12-29 y 2026-12-30, SC-056, SC-057 y SC-065)

Cuestionario aplicado como Google Forms anónimo (sin correo ni nombre; solo semestre) a estudiantes de Ingeniería en TIC de la Universidad Técnica de Machala de 6.º semestre en adelante. La redacción se adaptó ligeramente a la del protocolo. Exportación original: `formulario-sus-exportado-2026-12-29.csv`; planilla para el script: `respuestas-sus.csv`; cálculo: `node scripts/sus.mjs docs/12-usabilidad/respuestas-sus.csv`. Exportaciones originales: `formulario-sus-exportado-2026-12-29.csv` (6 respuestas) y `formulario-sus-exportado-2026-12-30.csv` (11 respuestas, que incluyen las 6 anteriores sin cambios). Primero hubo 4 respuestas (SC-056); luego 6 (SC-057); el 2026-12-30 la exportación llegó a 11 (SC-065: P7 y P8 de la noche del 12-29, y P9 a P11 del 12-30 entre las 13:25 y las 13:27, hora de Ecuador).

| Participante | Semestre | Puntaje SUS |
|---|---|---|
| P1 | 6.º | 65.0 |
| P2 | 6.º | 90.0 |
| P3 | 6.º | 85.0 |
| P4 | 6.º | 62.5 |
| P5 | 6.º | 60.0 |
| P6 | 6.º | 75.0 |
| P7 | 8.º | 100.0 |
| P8 | no indicado | 90.0 |
| P9 | 6.º | 67.5 |
| P10 | 6.º | 90.0 |
| P11 | 6.º | 95.0 |

**Media 80.0**, mediana 85.0, desviación 14.4, mínimo 60.0, máximo 100.0, n = 11; 7 de 11 puntajes son 70 o más. Intervalo de confianza del 95 % (t de Student, 10 grados de libertad): **70.4 a 89.6**, que excluye 70 por 0.4 puntos. Con 4 personas la media era 75.6 y con 6, 72.9: los datos se agregaron sin quitar ninguna respuesta. **Lectura:** en esta muestra se cumple el criterio SUS ≥ 70 de RNF-07, y el intervalo lo respalda de forma ajustada. No se generaliza a operadores de presa ni a otros roles: la muestra es de estudiantes, y el margen sobre el umbral es pequeño.

**Observación sobre los datos.** Tres de los once participantes (P2, P3 y P5) contestaron 1 (totalmente en desacuerdo) a «Pensé que el sistema era fácil de usar» y, a la vez, dieron respuestas favorables al resto (poca complejidad, buena integración, seguridad). Esa respuesta contradice las demás y se repite en 3 de 11, lo que sugiere un posible problema con la pregunta o con su escala en el formulario y no solo un descuido individual. **No se corrigió**: los puntajes usan las respuestas tal como se enviaron. Para dimensionar el efecto: si esas tres respuestas fueran 5, los puntajes serían P2 100, P3 95 y P5 70, y la media subiría a 82.7 (80.0 sin ajustar). Es solo un cálculo de sensibilidad, no el resultado.

**Límites que se declaran:**

- 11 participantes: 9 de 6.º semestre, 1 de 8.º y 1 que no indicó semestre; el formulario es anónimo y no permite saber si alguien contestó dos veces. Misma universidad y, por la difusión, la misma carrera, sin roles distintos (ingeniero, operador, administrador). No hubo operadores reales.
- El formulario no registra qué tareas hicieron ni cuánto tiempo usaron el sistema, así que no se verificó que siguieran las tareas guiadas de la sección 2.
- El criterio de que el ingeniero complete una maniobra en ≤ 4 pasos y < 90 s no se midió en esta prueba (hay una prueba automática, TC-913).
- No se recogieron comentarios libres, por decisión del responsable, para mantener las preguntas cerradas.
- Un estudiante de TIC conoce más tecnología que un operador de presa; el resultado no se extrapola a ellos.
