/**
 * Datos iniciales controlados (CI-DATA-01). Embalses y zonas son FICTICIOS.
 * La contraseña de los usuarios demo se toma de SEED_PASSWORD (nunca versionada).
 * Uso: SEED_PASSWORD='...' pnpm prisma:seed
 */
import { PrismaClient, RolCodigo } from '@prisma/client';
import * as argon2 from 'argon2';
import { PERMISOS_POR_ROL } from '@aquadam/contracts';

const prisma = new PrismaClient();

async function main() {
  const password = process.env.SEED_PASSWORD;
  if (!password || password.length < 12) throw new Error('Defina SEED_PASSWORD (mínimo 12 caracteres)');
  const hash = await argon2.hash(password, { type: argon2.argon2id });

  // Roles con su matriz de permisos
  const roles: Record<string, string> = {};
  for (const codigo of Object.keys(PERMISOS_POR_ROL) as RolCodigo[]) {
    const r = await prisma.rol.upsert({
      where: { codigo },
      update: { permisos: [...PERMISOS_POR_ROL[codigo]] },
      create: { codigo, nombre: codigo.charAt(0) + codigo.slice(1).toLowerCase(), permisos: [...PERMISOS_POR_ROL[codigo]] },
    });
    roles[codigo] = r.id;
  }

  const usuarios = [
    { nombre: 'Andrea Salazar', email: 'admin@aquadam.local', rol: 'ADMIN' },
    { nombre: 'Ing. Marco Vera', email: 'mvera@aquadam.local', rol: 'INGENIERO' },
    { nombre: 'Ing. Lucía Paredes', email: 'lparedes@aquadam.local', rol: 'INGENIERO' },
    { nombre: 'Diego Chávez', email: 'dchavez@aquadam.local', rol: 'OPERADOR' },
    { nombre: 'Rosa Mendoza', email: 'rmendoza@correo.local', rol: 'CIUDADANO' },
  ] as const;
  for (const u of usuarios) {
    await prisma.usuario.upsert({
      where: { email: u.email },
      update: {},
      create: { nombre: u.nombre, email: u.email, passwordHash: hash, rolId: roles[u.rol] },
    });
  }

  // Embalses ficticios
  const e1 = await prisma.embalse.upsert({
    where: { codigo: 'EMB-RC' },
    update: {},
    create: {
      codigo: 'EMB-RC', nombre: 'Embalse Río Claro', rio: 'Río Claro',
      cotaCoronacionM: 112, cotaCriticaM: 109.5, nivelMinOperacionM: 82, capacidadHm3: 420,
      curvaCotaVolumen: [{ cotaM: 80, volumenHm3: 40 }, { cotaM: 95, volumenHm3: 190 }, { cotaM: 112, volumenHm3: 420 }],
      latitud: -1.4521, longitud: -79.8834,
    },
  });
  const e2 = await prisma.embalse.upsert({
    where: { codigo: 'EMB-LJ' },
    update: {},
    create: {
      codigo: 'EMB-LJ', nombre: 'Presa Las Juntas', rio: 'Río Verde',
      cotaCoronacionM: 64, cotaCriticaM: 62, nivelMinOperacionM: 45, capacidadHm3: 95,
      curvaCotaVolumen: [{ cotaM: 44, volumenHm3: 8 }, { cotaM: 55, volumenHm3: 45 }, { cotaM: 64, volumenHm3: 95 }],
      latitud: -1.9012, longitud: -79.5521,
    },
  });

  const umbrales = (id: string, v: [number, number, number, number, number]) => [
    { embalseId: id, nivel: 'VERDE' as const, valorMinM: v[0], valorMaxM: v[1] },
    { embalseId: id, nivel: 'AMARILLO' as const, valorMinM: v[1], valorMaxM: v[2] },
    { embalseId: id, nivel: 'NARANJA' as const, valorMinM: v[2], valorMaxM: v[3] },
    { embalseId: id, nivel: 'ROJO' as const, valorMinM: v[3], valorMaxM: v[4] },
  ];
  await prisma.umbralAlerta.deleteMany({});
  await prisma.umbralAlerta.createMany({
    data: [...umbrales(e1.id, [80, 103, 106.5, 109.5, 113]), ...umbrales(e2.id, [44, 57, 60, 62, 65])],
  });

  const compuertas = [
    { codigo: 'RC-CA1', embalseId: e1.id, tipo: 'Radial de alivio', anchoM: 12, alturaMaxM: 8, cotaUmbralM: 100 },
    { codigo: 'RC-CA2', embalseId: e1.id, tipo: 'Radial de alivio', anchoM: 12, alturaMaxM: 8, cotaUmbralM: 100 },
    { codigo: 'RC-DF1', embalseId: e1.id, tipo: 'Desagüe de fondo', anchoM: 3, alturaMaxM: 4, cotaUmbralM: 84 },
    { codigo: 'LJ-CA1', embalseId: e2.id, tipo: 'Plana de alivio', anchoM: 8, alturaMaxM: 5, cotaUmbralM: 56 },
    { codigo: 'LJ-CA2', embalseId: e2.id, tipo: 'Plana de alivio', anchoM: 8, alturaMaxM: 5, cotaUmbralM: 56 },
  ];
  for (const c of compuertas) {
    await prisma.compuerta.upsert({ where: { codigo: c.codigo }, update: {}, create: c });
  }

  const sensores = [
    { codigo: 'RC-NIV-01', embalseId: e1.id, tipo: 'NIVEL', unidad: 'm', rangoMin: 75, rangoMax: 115, saltoMaximo: 0.5 },
    { codigo: 'RC-NIV-02', embalseId: e1.id, tipo: 'NIVEL', unidad: 'm', rangoMin: 75, rangoMax: 115, saltoMaximo: 0.5 },
    { codigo: 'RC-QIN-01', embalseId: e1.id, tipo: 'CAUDAL', unidad: 'm3/s', rangoMin: 0, rangoMax: 4000, saltoMaximo: 400 },
    { codigo: 'RC-PLU-01', embalseId: e1.id, tipo: 'PRECIPITACION', unidad: 'mm', rangoMin: 0, rangoMax: 300, saltoMaximo: 80 },
    { codigo: 'RC-PZM-01', embalseId: e1.id, tipo: 'PIEZOMETRO', unidad: 'kPa', rangoMin: 0, rangoMax: 900, saltoMaximo: 60 },
    { codigo: 'LJ-NIV-01', embalseId: e2.id, tipo: 'NIVEL', unidad: 'm', rangoMin: 40, rangoMax: 66, saltoMaximo: 0.4 },
    { codigo: 'LJ-NIV-02', embalseId: e2.id, tipo: 'NIVEL', unidad: 'm', rangoMin: 40, rangoMax: 66, saltoMaximo: 0.4 },
    { codigo: 'LJ-QIN-01', embalseId: e2.id, tipo: 'CAUDAL', unidad: 'm3/s', rangoMin: 0, rangoMax: 1500, saltoMaximo: 200 },
    { codigo: 'LJ-PLU-01', embalseId: e2.id, tipo: 'PRECIPITACION', unidad: 'mm', rangoMin: 0, rangoMax: 300, saltoMaximo: 80 },
  ] as const;
  for (const s of sensores) {
    await prisma.sensorNivel.upsert({ where: { codigo: s.codigo }, update: {}, create: { ...s } });
  }

  // Zonas de riesgo aguas abajo (polígonos ficticios, WGS84)
  const zonas = [
    { nombre: 'San Gabriel (ribera)', embalseId: e1.id, riesgo: 'ALTO', pob: 4200, km: 6.5, cota: 41, lon: -79.92, lat: -1.49 },
    { nombre: 'La Esperanza', embalseId: e1.id, riesgo: 'MEDIO', pob: 2600, km: 11.2, cota: 47, lon: -79.95, lat: -1.53 },
    { nombre: 'Puerto Lindo', embalseId: e1.id, riesgo: 'ALTO', pob: 7800, km: 18.0, cota: 36, lon: -79.99, lat: -1.58 },
    { nombre: 'Barrio El Vado', embalseId: e2.id, riesgo: 'ALTO', pob: 1900, km: 3.1, cota: 22, lon: -79.57, lat: -1.92 },
    { nombre: 'Santa Rita', embalseId: e2.id, riesgo: 'BAJO', pob: 3100, km: 9.4, cota: 30, lon: -79.61, lat: -1.97 },
  ];
  for (const z of zonas) {
    const existe = await prisma.zonaRiesgo.findFirst({ where: { nombre: z.nombre }, select: { id: true } });
    if (existe) continue;
    const d = 0.012;
    const wkt = `POLYGON((${z.lon - d} ${z.lat - d}, ${z.lon + d} ${z.lat - d}, ${z.lon + d} ${z.lat + d}, ${z.lon - d} ${z.lat + d}, ${z.lon - d} ${z.lat - d}))`;
    await prisma.$executeRaw`
      INSERT INTO zonas_riesgo (id, nombre, embalse_id, nivel_riesgo, poblacion_estimada, distancia_presa_km, cota_terreno_m, geom, rutas_evacuacion)
      VALUES (gen_random_uuid(), ${z.nombre}, ${z.embalseId}::uuid, ${z.riesgo}::"NivelRiesgoZona", ${z.pob}, ${z.km}, ${z.cota},
              ST_GeomFromText(${wkt}, 4326), ${JSON.stringify(['Vía a la loma', 'Escuela municipal (albergue)'])}::jsonb)`;
  }

  console.log('Seed completado: 5 roles, 5 usuarios, 2 embalses, 5 compuertas, 9 sensores, 5 zonas.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
