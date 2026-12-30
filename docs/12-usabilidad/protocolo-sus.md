# Prueba de usabilidad SUS — protocolo (RNF-07)

**Estado:** **piloto ejecutado el 2026-12-29** con 4 estudiantes de TIC (resultados en la sección 6). Quedó por debajo de los 5 participantes del protocolo y sin las tareas guiadas ni la medición de la maniobra (ver límites).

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

## 6. Resultados del piloto (2026-12-29, SC-056)

Cuestionario aplicado como Google Forms anónimo (sin correo ni nombre; solo semestre) a estudiantes de Ingeniería en TIC de la Universidad Técnica de Machala de 6.º semestre en adelante. La redacción del formulario se adaptó ligeramente a la del protocolo. Exportación original: `formulario-sus-exportado-2026-12-29.csv`; planilla para el script: `respuestas-sus.csv`; cálculo: `node scripts/sus.mjs docs/12-usabilidad/respuestas-sus.csv`.

| Participante | Semestre | Puntaje SUS |
|---|---|---|
| P1 | 6.º | 65.0 |
| P2 | 6.º | 90.0 |
| P3 | 6.º | 85.0 |
| P4 | 6.º | 62.5 |

**Media 75.6**, mediana 75.0, desviación 13.9, n = 4. Intervalo de confianza del 95 % (t de Student, 3 grados de libertad): **53.5 a 97.7**. Frente al criterio SUS ≥ 70 de RNF-07 la media lo supera, pero con 4 personas el intervalo incluye valores por debajo de 70, así que **no es concluyente**: es un piloto.

**Observación sobre los datos.** P2 y P3 contestaron 1 (totalmente en desacuerdo) a «Pensé que el sistema era fácil de usar» y, a la vez, 5 en integración, rapidez de aprendizaje y seguridad y 1 en complejidad, ayuda técnica, inconsistencia, incomodidad y aprendizaje previo. Esa respuesta contradice las otras nueve y puede ser un malentendido de la escala. **No se corrigió**: los puntajes de arriba usan las respuestas tal como se enviaron. Para dimensionar el efecto: si esas dos respuestas fueran 5, P2 sería 100 y P3 95, y la media subiría a 80.6. Es solo un cálculo de sensibilidad, no el resultado.

**Límites que se declaran:**

- 4 participantes, todos de 6.º semestre, de una misma carrera y universidad; el protocolo pedía al menos 5 y roles distintos (ingeniero, operador, administrador). No hubo operadores reales.
- El formulario no registra qué tareas hicieron ni cuánto tiempo usaron el sistema, así que no se verificó que siguieran las tareas guiadas de la sección 2.
- El criterio de que el ingeniero complete una maniobra en ≤ 4 pasos y < 90 s no se midió en esta prueba (hay una prueba automática, TC-913).
- No se recogieron comentarios libres, por decisión del responsable, para mantener las preguntas cerradas.
- Un estudiante de TIC conoce más tecnología que un operador de presa; el resultado no se extrapola a ellos.
