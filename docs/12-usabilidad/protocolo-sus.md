# Prueba de usabilidad SUS — protocolo (RNF-07)

**Estado:** preparada, **sin ejecutar**. No hay respuestas de personas todavía; la planilla `respuestas-sus.csv` está vacía y no se inventa ningún puntaje.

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
