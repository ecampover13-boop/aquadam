/**
 * MUNDO SIMULADO del modo demo (ng serve --configuration mock).
 *
 * Compone, en el navegador, el mismo hexágono que la API:
 *   casos de uso REALES (apps/api/.../application) + dominio REAL + repositorios en memoria.
 * Añade un modelo físico simple (balance hídrico) que genera lecturas cada 4 s, un actuador simulado
 * con fallos configurables (modo caos) y el watchdog de maniobras.
 *
 * No es fuente de verdad de nada: sirve para demostrar la interfaz y correr las pruebas e2e sin backend.
 */
import { Injectable, signal } from '@angular/core';
import { Subject } from 'rxjs';
import { PERMISOS_POR_ROL, type EventoTiempoReal } from '@aquadam/contracts';
import type { DomainEvent } from '@kernel/domain/domain-event';
import { actorSistema, type Actor } from '@kernel/domain/actor';
import type { EventBusPort } from '@kernel/application/ports';
import { AperturaPct } from '@dominio/gate-control/domain/model/apertura-pct';
import type { GateControlDeps } from '@dominio/gate-control/application/use-cases/deps';
import { SolicitarManiobraService } from '@dominio/gate-control/application/use-cases/solicitar-maniobra.service';
import { SimularManiobraService } from '@dominio/gate-control/application/use-cases/simular-maniobra.service';
import { AutorizarManiobraService } from '@dominio/gate-control/application/use-cases/autorizar-maniobra.service';
import { EjecutarManiobraService } from '@dominio/gate-control/application/use-cases/ejecutar-maniobra.service';
import { ConfirmarEjecucionService } from '@dominio/gate-control/application/use-cases/confirmar-ejecucion.service';
import { ConfirmarAperturaManualService } from '@dominio/gate-control/application/use-cases/confirmar-apertura-manual.service';
import { CerrarManiobraService } from '@dominio/gate-control/application/use-cases/cerrar-maniobra.service';
import { VigilarManiobrasService } from '@dominio/gate-control/application/use-cases/vigilar-maniobras.service';
import { ConsultarCompuertasService, ConsultarManiobrasService } from '@dominio/gate-control/application/use-cases/consultas.service';
import { HidrologiaService } from '@dominio/hydrology/application/use-cases/hidrologia.service';
import type { Umbral } from '@dominio/hydrology/domain/hidrologia';
import { SimularDescargaService } from '@dominio/hydraulic-simulation/application/simular-descarga.service';
import { caudalCompuerta } from '@dominio/hydraulic-simulation/domain/hidraulica';
import { AlertasService } from '@dominio/risk-alerting/application/alertas.service';
import { SesionService } from '@dominio/identity-access/application/use-cases/sesion.service';
import { UsuariosService } from '@dominio/identity-access/application/use-cases/usuarios.service';
import { Usuario, type RolCodigo } from '@dominio/identity-access/domain/usuario';
import {
  AlertasMemoria,
  AuditoriaMemoria,
  CompuertasMemoria,
  EmbalsesMemoria,
  EmergenciasMemoria,
  LecturasMemoria,
  ManiobrasMemoria,
  SensoresMemoria,
  UoWMemoria,
  UsuariosMemoria,
  ZonasMemoria,
} from './repositorios-memoria';

/** Contraseña de TODOS los usuarios del modo demo. No es un secreto: la demo no tiene datos reales. */
export const CLAVE_DEMO = 'AquaDam-demo-2026';

export const USUARIOS_DEMO: { email: string; nombre: string; rol: RolCodigo }[] = [
  { email: 'admin@aquadam.local', nombre: 'Andrea Salazar', rol: 'ADMIN' },
  { email: 'mvera@aquadam.local', nombre: 'Ing. Marco Vera', rol: 'INGENIERO' },
  { email: 'lparedes@aquadam.local', nombre: 'Ing. Lucía Paredes', rol: 'INGENIERO' },
  { email: 'dchavez@aquadam.local', nombre: 'Diego Chávez', rol: 'OPERADOR' },
];

interface Fisica {
  embalseId: string;
  nivelM: number;
  areaKm2: number;
  qBase: number;
  respuesta: number;
  lluvia: (tSimH: number) => number;
}

const TICK_MS = 4000;
const ACELERACION = 30; // 1 s real = 30 s simulados

function traducir(e: DomainEvent): EventoTiempoReal | null {
  const d = e.datos as Record<string, any>;
  const ts = e.ocurridoEn.toISOString();
  switch (e.tipo) {
    case 'LecturaRegistrada': return { tipo: 'LECTURA', sensorId: e.agregadoId, embalseId: d['embalseId'], ts: d['ts'], valor: d['valor'], calidad: d['calidad'] };
    case 'SemaforoCambiado': return { tipo: 'SEMAFORO', embalseId: e.agregadoId, anterior: d['anterior'], actual: d['actual'], ts };
    case 'ManiobraCambioEstado': return { tipo: 'MANIOBRA', maniobraId: e.agregadoId, compuertaId: d['compuertaId'], estado: d['estado'], ts };
    case 'CompuertaActualizada': return { tipo: 'COMPUERTA', compuertaId: e.agregadoId, aperturaPct: d['aperturaPct'], estado: d['estado'], ts };
    case 'AlertaCambioEstado': return { tipo: 'ALERTA', alertaId: e.agregadoId, zonaId: d['zonaId'], estado: d['estado'], ts };
    case 'SensorCambioEstado': return { tipo: 'SENSOR', sensorId: e.agregadoId, estado: d['estado'], ts };
    default: return null;
  }
}

@Injectable({ providedIn: 'root' })
export class MundoSimulado {
  readonly eventos = new Subject<EventoTiempoReal>();
  /** Inyección de fallos para demostrar la recuperación (RNF-12). */
  readonly caos = signal({ actuadorCaido: false, sinAck: false, determinista: false });

  // repositorios
  readonly uow = new UoWMemoria();
  readonly audit = new AuditoriaMemoria();
  readonly usuarios = new UsuariosMemoria();
  readonly sensores = new SensoresMemoria();
  readonly lecturas = new LecturasMemoria();
  readonly embalses: EmbalsesMemoria;
  readonly zonas: ZonasMemoria;
  readonly alertas: AlertasMemoria;
  readonly compuertas: CompuertasMemoria;
  readonly emergencias = new EmergenciasMemoria();
  readonly maniobras: ManiobrasMemoria;

  // casos de uso (los mismos del backend)
  readonly sesion: SesionService;
  readonly gestionUsuarios: UsuariosService;
  readonly hidrologia: HidrologiaService;
  readonly alertasSvc: AlertasService;
  readonly simulador: SimularDescargaService;
  readonly gc: {
    solicitar: SolicitarManiobraService; simular: SimularManiobraService; autorizar: AutorizarManiobraService;
    ejecutar: EjecutarManiobraService; ack: ConfirmarEjecucionService; manual: ConfirmarAperturaManualService;
    cerrar: CerrarManiobraService; vigilar: VigilarManiobrasService; consultas: ConsultarManiobrasService; compuertas: ConsultarCompuertasService;
  };
    readonly listo: Promise<void>;

  private readonly fisica: Fisica[];
  private tSimH = 0;
  readonly inicio = Date.now();

  constructor() {
    const reloj = { now: () => new Date() };
    const ids = { uuid: () => crypto.randomUUID() };
    const bus: EventBusPort = {
      publish: async (es) => es.forEach((e) => { const t = traducir(e); if (t) this.eventos.next(t); }),
    };

    // ── Datos base (ficticios, iguales a prisma/seed.ts) ──
    const E1 = 'e1000000-0000-4000-8000-000000000001';
    const E2 = 'e1000000-0000-4000-8000-000000000002';
    this.embalses = new EmbalsesMemoria(
      [
        { id: E1, codigo: 'EMB-RC', nombre: 'Embalse Río Claro', rio: 'Río Claro', cotaCoronacionM: 112, cotaCriticaM: 109.5, nivelMinOperacionM: 82, capacidadHm3: 420, latitud: -1.4521, longitud: -79.8834 },
        { id: E2, codigo: 'EMB-LJ', nombre: 'Presa Las Juntas', rio: 'Río Verde', cotaCoronacionM: 64, cotaCriticaM: 62, nivelMinOperacionM: 45, capacidadHm3: 95, latitud: -1.9012, longitud: -79.5521 },
      ],
      new Map<string, Umbral[]>([
        [E1, [
          { nivel: 'VERDE', valorMinM: 80, valorMaxM: 103 }, { nivel: 'AMARILLO', valorMinM: 103, valorMaxM: 106.5 },
          { nivel: 'NARANJA', valorMinM: 106.5, valorMaxM: 109.5 }, { nivel: 'ROJO', valorMinM: 109.5, valorMaxM: 113 },
        ]],
        [E2, [
          { nivel: 'VERDE', valorMinM: 44, valorMaxM: 57 }, { nivel: 'AMARILLO', valorMinM: 57, valorMaxM: 60 },
          { nivel: 'NARANJA', valorMinM: 60, valorMaxM: 62 }, { nivel: 'ROJO', valorMinM: 62, valorMaxM: 65 },
        ]],
      ]),
    );

    const poligono = (lon: number, lat: number, d = 0.012): { type: 'Polygon'; coordinates: number[][][] } => ({
      type: 'Polygon',
      coordinates: [[[lon - d, lat - d], [lon + d, lat - d], [lon + d * 1.3, lat + d], [lon - d * 0.8, lat + d * 1.2], [lon - d, lat - d]]],
    });
    this.zonas = new ZonasMemoria([
      { id: 'z1000000-0000-4000-8000-000000000001', nombre: 'San Gabriel (ribera)', embalseId: E1, nivelRiesgo: 'ALTO', poblacionEstimada: 4200, distanciaPresaKm: 6.5, geometria: poligono(-79.905, -1.475), rutasEvacuacion: ['Vía a la loma Santa Ana', 'Escuela fiscal 14 (albergue)'] },
      { id: 'z1000000-0000-4000-8000-000000000002', nombre: 'La Esperanza', embalseId: E1, nivelRiesgo: 'MEDIO', poblacionEstimada: 2600, distanciaPresaKm: 11.2, geometria: poligono(-79.935, -1.505), rutasEvacuacion: ['Camino vecinal al cerro', 'Coliseo parroquial'] },
      { id: 'z1000000-0000-4000-8000-000000000003', nombre: 'Puerto Lindo', embalseId: E1, nivelRiesgo: 'ALTO', poblacionEstimada: 7800, distanciaPresaKm: 18, geometria: poligono(-79.965, -1.54, 0.016), rutasEvacuacion: ['Avenida del Ejército', 'Unidad educativa central'] },
      { id: 'z1000000-0000-4000-8000-000000000004', nombre: 'Barrio El Vado', embalseId: E2, nivelRiesgo: 'ALTO', poblacionEstimada: 1900, distanciaPresaKm: 3.1, geometria: poligono(-79.565, -1.918), rutasEvacuacion: ['Puente peatonal norte', 'Casa comunal'] },
      { id: 'z1000000-0000-4000-8000-000000000005', nombre: 'Santa Rita', embalseId: E2, nivelRiesgo: 'BAJO', poblacionEstimada: 3100, distanciaPresaKm: 9.4, geometria: poligono(-79.6, -1.955), rutasEvacuacion: ['Vía principal hacia el sur'] },
    ]);
    const suscritos = new Map(this.zonas.lista.map((z, i) => [z.id, [312, 140, 655, 98, 201][i]!]));
    this.alertas = new AlertasMemoria(suscritos);

    this.maniobras = new ManiobrasMemoria(
      (id) => this.compuertas.filas.get(id)?.codigo ?? '?',
      (id) => this.compuertas.filas.get(id)?.embalseId ?? '',
    );
    this.compuertas = new CompuertasMemoria(
      (id) => this.embalses.lista.find((e) => e.id === id)?.nombre ?? '',
      (id) => this.maniobras.activaId(id),
    );
    const cmp = (n: number, codigo: string, embalseId: string, tipo: string, anchoM: number, alturaMaxM: number, cotaUmbralM: number, pct: number) =>
      this.compuertas.filas.set(`c1000000-0000-4000-8000-00000000000${n}`, {
        id: `c1000000-0000-4000-8000-00000000000${n}`, codigo, embalseId, tipo, apertura: AperturaPct.de(pct), estado: 'OPERATIVA',
        anchoM, alturaMaxM, cotaUmbralM, coefDescarga: 0.61, version: 0,
      });
    cmp(1, 'RC-CA1', E1, 'Radial de alivio', 12, 8, 100, 10);
    cmp(2, 'RC-CA2', E1, 'Radial de alivio', 12, 8, 100, 0);
    cmp(3, 'RC-DF1', E1, 'Desagüe de fondo', 3, 4, 84, 30);
    cmp(4, 'LJ-CA1', E2, 'Plana de alivio', 8, 5, 56, 0);
    cmp(5, 'LJ-CA2', E2, 'Plana de alivio', 8, 5, 56, 0);

    const sensor = (n: number, codigo: string, embalseId: string, tipo: any, unidad: string, rangoMin: number, rangoMax: number, saltoMaximo: number) =>
      this.sensores.filas.set(`s1000000-0000-4000-8000-00000000000${n}`, {
        id: `s1000000-0000-4000-8000-00000000000${n}`, codigo, embalseId, tipo, estado: 'OK', unidad, rangoMin, rangoMax, saltoMaximo,
        ultimoHeartbeat: null, ultimoValor: null,
      });
    sensor(1, 'RC-NIV-01', E1, 'NIVEL', 'm', 75, 115, 0.5);
    sensor(2, 'RC-NIV-02', E1, 'NIVEL', 'm', 75, 115, 0.5);
    sensor(3, 'RC-QIN-01', E1, 'CAUDAL', 'm³/s', 0, 4000, 400);
    sensor(4, 'RC-PLU-01', E1, 'PRECIPITACION', 'mm/h', 0, 300, 80);
    sensor(5, 'RC-PZM-01', E1, 'PIEZOMETRO', 'kPa', 0, 900, 60);
    sensor(6, 'LJ-NIV-01', E2, 'NIVEL', 'm', 40, 66, 0.4);
    sensor(7, 'LJ-QIN-01', E2, 'CAUDAL', 'm³/s', 0, 1500, 200);
    sensor(8, 'LJ-PLU-01', E2, 'PRECIPITACION', 'mm/h', 0, 300, 80);
    sensor(9, 'LJ-NIV-02', E2, 'NIVEL', 'm', 40, 66, 0.4);

    const campana = (inicioH: number, durH: number, picoMmH: number) => (t: number) =>
      t < inicioH || t > inicioH + durH ? 0 : picoMmH * Math.sin((Math.PI * (t - inicioH)) / durH);
    this.fisica = [
      { embalseId: E1, nivelM: 101.4, areaKm2: 22, qBase: 210, respuesta: 85, lluvia: (t) => campana(-30, 20, 9)(t) + campana(40, 16, 22)(t) },
      { embalseId: E2, nivelM: 55.6, areaKm2: 6.5, qBase: 48, respuesta: 22, lluvia: (t) => campana(-20, 12, 7)(t) + campana(46, 10, 18)(t) },
    ];

    this.uow.registrar(this.audit, this.usuarios, this.sensores, this.alertas, this.compuertas, this.emergencias, this.maniobras);

    // ── Usuarios demo (mismo agregado de dominio que la API) ──
    for (const u of USUARIOS_DEMO) {
      const usuario = Usuario.crear({ id: crypto.randomUUID(), nombre: u.nombre, email: u.email, rol: u.rol, passwordHash: `demo:${CLAVE_DEMO}`, ahora: new Date() });
      this.usuarios.filas.set(usuario.id, { ...usuario.snapshot() });
    }

    // ── Casos de uso ──
    let n = 0;
    this.sesion = new SesionService({
      usuarios: this.usuarios,
      roles: { permisosDe: async (r) => [...PERMISOS_POR_ROL[r]] },
      hasher: { hash: async (p) => `demo:${p}`, verificar: async (h, p) => h === `demo:${p}` },
      tokens: { emitirAcceso: async (p) => ({ token: `mock.${p.sub}.${++n}`, expiraEn: new Date(Date.now() + 15 * 60_000) }) },
      secretos: { aleatorio: () => crypto.randomUUID(), hash: (v) => sha(v) },
      uow: this.uow, audit: this.audit, clock: reloj,
      politica: { maxIntentos: 5, bloqueoMinutos: 15, refreshDias: 7 },
    });
    this.gestionUsuarios = new UsuariosService({
      usuarios: this.usuarios, hasher: { hash: async (p) => `demo:${p}`, verificar: async (h, p) => h === `demo:${p}` },
      uow: this.uow, audit: this.audit, clock: reloj, ids,
    });
    this.hidrologia = new HidrologiaService({
      embalses: this.embalses, sensores: this.sensores, lecturas: this.lecturas,
      pronostico: { precipitacion24hMm: async (lat) => ({ mm: lat < -1.6 ? 38.5 : 61.2, fuente: 'CACHE' }) },
      uow: this.uow, audit: this.audit, bus, clock: reloj,
    });
    this.alertasSvc = new AlertasService({
      zonas: this.zonas, alertas: this.alertas,
      suscriptores: { tokensEnZona: async (zonaId) => Array.from({ length: suscritos.get(zonaId) ?? 0 }, (_, i) => `tok-${i}`) },
      push: { enviar: async (t) => ({ enviados: t.length, entregados: Math.floor(t.length * (0.72 + Math.random() * 0.26)) }) },
      uow: this.uow, audit: this.audit, bus, clock: reloj, ids,
    });
    this.simulador = new SimularDescargaService(
      this.hidrologia,
      { deEmbalse: async (id) => (await this.zonas.deEmbalse(id)).map((z) => ({ zonaId: z.id, nombre: z.nombre, nivelRiesgo: z.nivelRiesgo, distanciaPresaKm: z.distanciaPresaKm })) },
      reloj,
    );

    const deps: GateControlDeps = {
      maniobras: this.maniobras,
      compuertas: this.compuertas,
      emergencias: this.emergencias,
      actuador: {
        enviarOrden: async (o) => {
          if (this.caos().actuadorCaido) throw new Error('Actuador sin respuesta (modo caos)');
          setTimeout(() => void this.respuestaActuador(o.maniobraId, o.aperturaPct), 2500 + Math.random() * 3500);
        },
      },
      evacuacion: { confirmadaAguasAbajo: (id) => this.alertasSvc.evacuacionConfirmadaAguasAbajo(id) },
      // RFC-001: el modo demo no tiene sesiones reales ni segundo factor; la API real sí lo exige (ver docs/11-mfa).
      mfa: { exigirVerificado: async () => undefined },
      simulacion: {
        simular: (c, pct) => this.simulador.ejecutar({ compuertaId: c.id, embalseId: c.embalseId, geometria: c.geometria, aperturaPct: pct }) as any,
      },
      uow: this.uow, audit: this.audit, bus, clock: reloj, ids,
      config: { ackTimeoutSeg: 30 },
    };
    this.gc = {
      solicitar: new SolicitarManiobraService(deps), simular: new SimularManiobraService(deps), autorizar: new AutorizarManiobraService(deps),
      ejecutar: new EjecutarManiobraService(deps), ack: new ConfirmarEjecucionService(deps), manual: new ConfirmarAperturaManualService(deps),
      cerrar: new CerrarManiobraService(deps), vigilar: new VigilarManiobrasService(deps), consultas: new ConsultarManiobrasService(deps),
      compuertas: new ConsultarCompuertasService(deps),
    };

    // Gancho para pruebas e2e (solo existe en modo demo): permite fijar el escenario de fallos.
    (globalThis as Record<string, unknown>)['__aquadamDemo'] = { caos: this.caos };

      this.listo = this.precargarHistoria().then(() => {
      setInterval(() => void this.tick(), TICK_MS);
      setInterval(() => void this.gc.vigilar.ejecutar(), 5000);
    });
  }

  /** Busca el actor demo a partir del token emitido por el SesionService simulado. */
  actorDesdeToken(token: string | null): Actor | null {
    const id = token?.split('.')[1];
    const u = id ? this.usuarios.filas.get(id) : undefined;
    if (!u) return null;
    return { id: u.id, nombre: u.nombre, rol: u.rol, permisos: new Set(PERMISOS_POR_ROL[u.rol]), ip: '127.0.0.1' };
  }

  private async respuestaActuador(maniobraId: string, aperturaPct: number) {
    const azar = !this.caos().determinista;
    if (this.caos().sinAck || (azar && Math.random() < 0.08)) return; // el watchdog debe actuar
    const reportada = azar && Math.random() < 0.04 ? Math.max(0, aperturaPct - 3) : aperturaPct;
    await this.gc.ack.ejecutar({ maniobraId, exito: true, aperturaReportadaPct: reportada }, actorSistema('actuador-01', ['MANIOBRA_ACK']));
  }

  /** 48 h de historia a pasos de 6 min, para que los gráficos tengan contexto desde el primer instante. */
  private async precargarHistoria() {
    const pasos = 480;
    const dtS = 360;
    const inicio = Date.now() - pasos * dtS * 1000;
    this.tSimH = -pasos * (dtS / 3600);
    const lote: { sensorCodigo: string; valor: number; ts: Date }[] = [];
    for (let i = 0; i < pasos; i++) {
      this.avanzarFisica(dtS);
      lote.push(...this.medir(new Date(inicio + i * dtS * 1000)));
    }
    const sistema = actorSistema('simulador', ['LECTURAS_INGESTAR']);
    for (let i = 0; i < lote.length; i += 400) await this.hidrologia.registrar(lote.slice(i, i + 400), sistema);
  }

  private async tick() {
    this.avanzarFisica((TICK_MS / 1000) * ACELERACION);
    await this.hidrologia.registrar(this.medir(new Date()), actorSistema('simulador', ['LECTURAS_INGESTAR']));
  }

  private avanzarFisica(dtS: number) {
    this.tSimH += dtS / 3600;
    for (const f of this.fisica) {
      const qIn = f.qBase + f.lluvia(this.tSimH) * f.respuesta;
      const qOut = [...this.compuertas.filas.values()]
        .filter((c) => c.embalseId === f.embalseId)
        .reduce((s, c) => s + caudalCompuerta(c, c.apertura.valor, f.nivelM).caudalM3s, 0);
      f.nivelM = Math.max(46, Math.min(f.nivelM + ((qIn - qOut) * dtS) / (f.areaKm2 * 1e6), f.embalseId.endsWith('1') ? 112.4 : 64.4));
      (f as Fisica & { qIn?: number }).qIn = qIn;
    }
  }

  private medir(ts: Date) {
    const ruido = (a: number) => (Math.random() - 0.5) * 2 * a;
    const lecturas: { sensorCodigo: string; valor: number; ts: Date }[] = [];
    for (const s of this.sensores.filas.values()) {
      const f = this.fisica.find((x) => x.embalseId === s.embalseId)! as Fisica & { qIn?: number };
      if (s.codigo === 'RC-NIV-02' && Math.sin(ts.getTime() / 3.6e6) > 0.93) continue; // pérdida de señal intermitente
      const valor =
        s.tipo === 'NIVEL' ? f.nivelM + ruido(0.02)
        : s.tipo === 'CAUDAL' ? Math.max(0, (f.qIn ?? f.qBase) + ruido(5))
        : s.tipo === 'PRECIPITACION' ? Math.max(0, f.lluvia(this.tSimH) + ruido(0.3))
        : 250 + (f.nivelM - 82) * 9.81 + ruido(1.2);
      lecturas.push({ sensorCodigo: s.codigo, valor: Math.round(valor * 1000) / 1000, ts });
    }
    return lecturas;
  }
}

/** Hash no criptográfico suficiente para el refresh simulado (no sale del navegador). */
function sha(v: string): string {
  let h = 2166136261;
  for (let i = 0; i < v.length; i++) h = Math.imul(h ^ v.charCodeAt(i), 16777619);
  return (h >>> 0).toString(16);
}
