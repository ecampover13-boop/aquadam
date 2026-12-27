-- ════════════════════════════════════════════════════════════════════════════
-- AquaDam Control · PASO 3 de 3: datos de referencia (FICTICIOS)        (CI-DATA-01)
--
-- Dónde ejecutarlo: igual que el paso 2, sobre la base "aquadam".
-- Se puede ejecutar varias veces: no duplica (ON CONFLICT / NOT EXISTS).
--
-- NO crea usuarios: las contraseñas deben guardarse con Argon2id y eso lo hace
--   SEED_PASSWORD='...' pnpm prisma:seed      (ver la guía de instalación)
-- ════════════════════════════════════════════════════════════════════════════

BEGIN;

-- ── Roles y permisos (idénticos a packages/contracts/src/permisos.ts) ────────
INSERT INTO roles (codigo, nombre, descripcion, permisos) VALUES
  ('VISITANTE', 'Visitante', 'Consulta pública del semáforo y zonas de evacuación', '["SEMAFORO_VER"]'),
  ('CIUDADANO', 'Ciudadano', 'Suscripción a alertas por ubicación y reportes con foto (app móvil)', '["SEMAFORO_VER","ALERTA_VER","SUSCRIPCION_GESTIONAR","REPORTE_CIUDADANO_CREAR"]'),
  ('OPERADOR', 'Operador de campo', 'Inspecciones y apertura manual de respaldo (app móvil)', '["SEMAFORO_VER","LECTURAS_VER","ALERTA_VER","INSPECCION_EJECUTAR","MANIOBRA_CONFIRMAR_MANUAL","SENSORES_GESTIONAR","DISPOSITIVOS_CONFIGURAR"]'),
  ('INGENIERO', 'Ingeniero hidrólogo', 'Operación de compuertas, simulación y gestión de emergencias', '["SEMAFORO_VER","TABLERO_VER","LECTURAS_VER","MANIOBRA_SOLICITAR","MANIOBRA_SIMULAR","MANIOBRA_AUTORIZAR","MANIOBRA_EJECUTAR","MANIOBRA_CANCELAR","ALERTA_EMITIR","ALERTA_CONFIRMAR","ALERTA_VER","REPORTE_CIUDADANO_VALIDAR","INSPECCION_PROGRAMAR","PLAN_CONTINGENCIA_ACTIVAR","INDICADORES_VER","DISPOSITIVOS_GESTIONAR","DISPOSITIVOS_CONFIGURAR"]'),
  ('ADMIN', 'Administrador', 'Usuarios, umbrales, sensores y auditoría. No opera compuertas', '["SEMAFORO_VER","TABLERO_VER","LECTURAS_VER","UMBRALES_GESTIONAR","SENSORES_GESTIONAR","USUARIOS_GESTIONAR","AUDITORIA_VER","INDICADORES_VER","ALERTA_VER","DISPOSITIVOS_GESTIONAR","DISPOSITIVOS_CONFIGURAR"]')
ON CONFLICT (codigo) DO UPDATE SET nombre = EXCLUDED.nombre, descripcion = EXCLUDED.descripcion, permisos = EXCLUDED.permisos;

-- ── Embalses ─────────────────────────────────────────────────────────────────
INSERT INTO embalses (codigo, nombre, rio, cota_coronacion_m, cota_critica_m, nivel_min_operacion_m, capacidad_hm3, curva_cota_volumen, latitud, longitud) VALUES
  ('EMB-RC', 'Embalse Río Claro', 'Río Claro', 112, 109.5, 82, 420,
   '[{"cotaM":80,"volumenHm3":40},{"cotaM":95,"volumenHm3":190},{"cotaM":112,"volumenHm3":420}]', -1.452100, -79.883400),
  ('EMB-LJ', 'Presa Las Juntas', 'Río Verde', 64, 62, 45, 95,
   '[{"cotaM":44,"volumenHm3":8},{"cotaM":55,"volumenHm3":45},{"cotaM":64,"volumenHm3":95}]', -1.901200, -79.552100)
ON CONFLICT (codigo) DO NOTHING;

-- ── Umbrales del semáforo (RN-07) ────────────────────────────────────────────
INSERT INTO umbrales_alerta (embalse_id, nivel, valor_min_m, valor_max_m)
SELECT e.id, u.nivel::"NivelSemaforo", u.minimo, u.maximo
FROM embalses e
JOIN (VALUES
  ('EMB-RC', 'VERDE', 80, 103), ('EMB-RC', 'AMARILLO', 103, 106.5), ('EMB-RC', 'NARANJA', 106.5, 109.5), ('EMB-RC', 'ROJO', 109.5, 113),
  ('EMB-LJ', 'VERDE', 44, 57),  ('EMB-LJ', 'AMARILLO', 57, 60),     ('EMB-LJ', 'NARANJA', 60, 62),       ('EMB-LJ', 'ROJO', 62, 65)
) AS u(codigo, nivel, minimo, maximo) ON u.codigo = e.codigo
WHERE NOT EXISTS (SELECT 1 FROM umbrales_alerta x WHERE x.embalse_id = e.id AND x.nivel = u.nivel::"NivelSemaforo");

-- ── Compuertas ───────────────────────────────────────────────────────────────
INSERT INTO compuertas (codigo, embalse_id, tipo, apertura_pct, ancho_m, altura_max_m, cota_umbral_m)
SELECT c.codigo, e.id, c.tipo, c.apertura, c.ancho, c.alto, c.umbral
FROM (VALUES
  ('RC-CA1', 'EMB-RC', 'Radial de alivio', 10, 12, 8, 100),
  ('RC-CA2', 'EMB-RC', 'Radial de alivio', 0, 12, 8, 100),
  ('RC-DF1', 'EMB-RC', 'Desagüe de fondo', 30, 3, 4, 84),
  ('LJ-CA1', 'EMB-LJ', 'Plana de alivio', 0, 8, 5, 56),
  ('LJ-CA2', 'EMB-LJ', 'Plana de alivio', 0, 8, 5, 56)
) AS c(codigo, embalse, tipo, apertura, ancho, alto, umbral)
JOIN embalses e ON e.codigo = c.embalse
ON CONFLICT (codigo) DO NOTHING;

-- ── Sensores ─────────────────────────────────────────────────────────────────
INSERT INTO sensores_nivel (codigo, embalse_id, tipo, unidad, rango_min, rango_max, salto_maximo)
SELECT s.codigo, e.id, s.tipo::"TipoSensor", s.unidad, s.rmin, s.rmax, s.salto
FROM (VALUES
  ('RC-NIV-01', 'EMB-RC', 'NIVEL', 'm', 75, 115, 0.5),
  ('RC-NIV-02', 'EMB-RC', 'NIVEL', 'm', 75, 115, 0.5),
  ('RC-QIN-01', 'EMB-RC', 'CAUDAL', 'm3/s', 0, 4000, 400),
  ('RC-PLU-01', 'EMB-RC', 'PRECIPITACION', 'mm', 0, 300, 80),
  ('RC-PZM-01', 'EMB-RC', 'PIEZOMETRO', 'kPa', 0, 900, 60),
  ('LJ-NIV-01', 'EMB-LJ', 'NIVEL', 'm', 40, 66, 0.4),
  ('LJ-NIV-02', 'EMB-LJ', 'NIVEL', 'm', 40, 66, 0.4),
  ('LJ-QIN-01', 'EMB-LJ', 'CAUDAL', 'm3/s', 0, 1500, 200),
  ('LJ-PLU-01', 'EMB-LJ', 'PRECIPITACION', 'mm', 0, 300, 80)
) AS s(codigo, embalse, tipo, unidad, rmin, rmax, salto)
JOIN embalses e ON e.codigo = s.embalse
ON CONFLICT (codigo) DO NOTHING;

-- ── Zonas de riesgo aguas abajo (polígonos WGS84) ────────────────────────────
INSERT INTO zonas_riesgo (nombre, embalse_id, nivel_riesgo, poblacion_estimada, distancia_presa_km, cota_terreno_m, geom, rutas_evacuacion)
SELECT z.nombre, e.id, z.riesgo::"NivelRiesgoZona", z.poblacion, z.km, z.cota,
       ST_GeomFromText(format('POLYGON((%s %s, %s %s, %s %s, %s %s, %s %s))',
         z.lon - 0.012, z.lat - 0.012, z.lon + 0.012, z.lat - 0.012, z.lon + 0.012, z.lat + 0.012,
         z.lon - 0.012, z.lat + 0.012, z.lon - 0.012, z.lat - 0.012), 4326),
       z.rutas::jsonb
FROM (VALUES
  ('San Gabriel (ribera)', 'EMB-RC', 'ALTO', 4200, 6.5, 41, -79.905, -1.475, '["Vía a la loma Santa Ana","Escuela fiscal 14 (albergue)"]'),
  ('La Esperanza',         'EMB-RC', 'MEDIO', 2600, 11.2, 47, -79.935, -1.505, '["Camino vecinal al cerro","Coliseo parroquial"]'),
  ('Puerto Lindo',         'EMB-RC', 'ALTO', 7800, 18.0, 36, -79.965, -1.540, '["Avenida del Ejército","Unidad educativa central"]'),
  ('Barrio El Vado',       'EMB-LJ', 'ALTO', 1900, 3.1, 22, -79.565, -1.918, '["Puente peatonal norte","Casa comunal"]'),
  ('Santa Rita',           'EMB-LJ', 'BAJO', 3100, 9.4, 30, -79.600, -1.955, '["Vía principal hacia el sur"]')
) AS z(nombre, embalse, riesgo, poblacion, km, cota, lon, lat, rutas)
JOIN embalses e ON e.codigo = z.embalse
WHERE NOT EXISTS (SELECT 1 FROM zonas_riesgo x WHERE x.nombre = z.nombre);

COMMIT;

-- ── Verificación rápida (debe mostrar 15 tablas y los conteos esperados) ─────
SELECT 'tablas' AS que, count(*)::text AS cuantos FROM information_schema.tables
  WHERE table_schema = 'public' AND table_type = 'BASE TABLE' AND table_name <> 'spatial_ref_sys'
UNION ALL SELECT 'roles (5)', count(*)::text FROM roles
UNION ALL SELECT 'embalses (2)', count(*)::text FROM embalses
UNION ALL SELECT 'umbrales (8)', count(*)::text FROM umbrales_alerta
UNION ALL SELECT 'compuertas (5)', count(*)::text FROM compuertas
UNION ALL SELECT 'sensores (9)', count(*)::text FROM sensores_nivel
UNION ALL SELECT 'zonas (5)', count(*)::text FROM zonas_riesgo;
