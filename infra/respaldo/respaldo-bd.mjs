#!/usr/bin/env node
/**
 * RNF-04 — Copia de seguridad y verificación de restauración de la base de datos (PostgreSQL en Docker).
 *
 *   node infra/respaldo/respaldo-bd.mjs                       crea backups/aquadam-AAAAMMDD-HHMMSS.dump y borra las más viejas
 *   node infra/respaldo/respaldo-bd.mjs --verificar <archivo> restaura en una BD temporal, compara tablas y la borra
 *
 * Opciones: --contenedor aquadam-servidor-db-1  --usuario aquadam  --bd aquadam  --carpeta backups  --conservar 14
 * La restauración se prueba SIEMPRE en una BD temporal: nunca toca la BD real.
 * Los respaldos contienen datos reales: la carpeta backups/ está en .gitignore.
 */
import { spawn, execFileSync } from 'node:child_process';
import { createWriteStream, createReadStream, existsSync, mkdirSync, readdirSync, statSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';
import { once } from 'node:events';
import { pipeline } from 'node:stream/promises';

const PATRON = /^aquadam-\d{8}-\d{6}\.dump$/;

export function nombreRespaldo(fecha = new Date()) {
  const p = (n, l = 2) => String(n).padStart(l, '0');
  return `aquadam-${fecha.getFullYear()}${p(fecha.getMonth() + 1)}${p(fecha.getDate())}-${p(fecha.getHours())}${p(fecha.getMinutes())}${p(fecha.getSeconds())}.dump`;
}

/** Devuelve los respaldos que sobran: conserva los `conservar` más recientes (el nombre ordena por fecha). Ignora otros archivos. */
export function aPurgar(nombres, conservar) {
  const validos = nombres.filter((n) => PATRON.test(n)).sort();
  return validos.slice(0, Math.max(0, validos.length - Math.max(1, conservar)));
}

export function leerArgumentos(argv) {
  const a = { contenedor: 'aquadam-servidor-db-1', usuario: 'aquadam', bd: 'aquadam', carpeta: 'backups', conservar: 14, verificar: null };
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i];
    if (!k.startsWith('--')) continue;
    const v = argv[i + 1];
    if (['contenedor', 'usuario', 'bd', 'carpeta', 'verificar'].includes(k.slice(2))) { a[k.slice(2)] = v; i++; }
    else if (k === '--conservar') { a.conservar = Number(v); i++; }
  }
  if (!Number.isInteger(a.conservar) || a.conservar < 1) throw new Error('--conservar debe ser un entero ≥ 1');
  // los nombres se pasan a `docker exec` sin shell, pero se restringen igualmente a caracteres seguros
  for (const k of ['contenedor', 'usuario', 'bd']) if (!/^[A-Za-z0-9_.-]+$/.test(a[k])) throw new Error(`--${k} con caracteres no válidos`);
  return a;
}

const docker = (args, opciones = {}) => execFileSync('docker', args, { encoding: 'utf8', ...opciones });
const psql = (a, bd, sql) => docker(['exec', a.contenedor, 'psql', '-U', a.usuario, '-d', bd, '-tAc', sql]).trim();

export async function crearRespaldo(a) {
  mkdirSync(a.carpeta, { recursive: true });
  const destino = join(a.carpeta, nombreRespaldo());
  const proc = spawn('docker', ['exec', a.contenedor, 'pg_dump', '-U', a.usuario, '-Fc', a.bd], { stdio: ['ignore', 'pipe', 'pipe'] });
  let err = '';
  proc.stderr.on('data', (d) => (err += d));
  // Se espera el cierre del proceso Y el vaciado completo del archivo (esperar solo uno deja la promesa colgada y Node sale sin avisar).
  const [[codigo]] = await Promise.all([once(proc, 'close'), pipeline(proc.stdout, createWriteStream(destino)).catch(() => {})]);
  const bytes = existsSync(destino) ? statSync(destino).size : 0;
  if (codigo !== 0 || bytes === 0) {
    if (existsSync(destino)) unlinkSync(destino);
    throw new Error(`pg_dump falló (código ${codigo}): ${err.trim() || 'sin salida'}`);
  }
  for (const viejo of aPurgar(readdirSync(a.carpeta), a.conservar)) unlinkSync(join(a.carpeta, viejo));
  return { destino, bytes };
}

export async function verificarRespaldo(a, archivo) {
  if (!existsSync(archivo)) throw new Error(`No existe ${archivo}`);
  const temporal = `verif_${Date.now()}`;
  psql(a, 'postgres', `CREATE DATABASE ${temporal} TEMPLATE template0`);
  try {
    const proc = spawn('docker', ['exec', '-i', a.contenedor, 'pg_restore', '-U', a.usuario, '-d', temporal, '--no-owner', '--exit-on-error'], { stdio: ['pipe', 'ignore', 'pipe'] });
    let err = '';
    proc.stderr.on('data', (d) => (err += d));
    createReadStream(archivo).pipe(proc.stdin);
    const [codigo] = await once(proc, 'close');
    if (codigo !== 0) throw new Error(`pg_restore falló (código ${codigo}): ${err.trim().slice(0, 400)}`);
    const contar = (bd) => Number(psql(a, bd, "SELECT count(*) FROM information_schema.tables WHERE table_schema = 'public'"));
    const filas = (bd) => Number(psql(a, bd, "SELECT coalesce(sum(n_live_tup),0)::bigint FROM pg_stat_user_tables WHERE schemaname = 'public'"));
    const resultado = { tablasRestauradas: contar(temporal), tablasOriginales: contar(a.bd), filasRestauradas: filas(temporal) };
    if (resultado.tablasRestauradas === 0 || resultado.tablasRestauradas !== resultado.tablasOriginales) {
      throw new Error(`La restauración no coincide: ${JSON.stringify(resultado)}`);
    }
    return resultado;
  } finally {
    psql(a, 'postgres', `DROP DATABASE IF EXISTS ${temporal}`);
  }
}

async function principal() {
  const a = leerArgumentos(process.argv.slice(2));
  if (a.verificar) {
    const r = await verificarRespaldo(a, a.verificar);
    console.log(`Restauración verificada: ${r.tablasRestauradas}/${r.tablasOriginales} tablas, ~${r.filasRestauradas} filas (BD temporal ya eliminada).`);
    return;
  }
  const { destino, bytes } = await crearRespaldo(a);
  console.log(`Respaldo creado: ${destino} (${(bytes / 1024).toFixed(0)} KiB). Se conservan los ${a.conservar} más recientes.`);
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].replaceAll('\\', '/').split('/').pop())) {
  principal().catch((e) => { console.error(`✘ ${e.message}`); process.exitCode = 1; });
}
