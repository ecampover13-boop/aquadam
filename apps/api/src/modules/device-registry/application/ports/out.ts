import type { ConfigDispositivoInput, EstadoSensor, TipoSensor } from '@aquadam/contracts';
import type { EstadoDispositivo } from '../../domain/dispositivo';

export interface CanalVista {
  sensorId: string;
  codigo: string;
  tipo: TipoSensor;
  unidad: string;
  estado: EstadoSensor;
  ultimoValor: number | null;
}

export interface DispositivoVista {
  id: string;
  codigo: string;
  nombre: string;
  tipo: 'SENSOR' | 'ESTACION' | 'ACTUADOR' | 'GENERICO';
  estado: EstadoDispositivo;
  embalseId: string;
  embalseNombre: string;
  claveVersion: number;
  ultimaSenal: Date | null;
  registradoPor: string;
  creadoEn: Date;
  revocadoEn: Date | null;
  canales: CanalVista[];
  configuracion: ConfigDispositivoInput;
  configVersion: number;
}

export interface CanalNuevo {
  codigo: string;
  tipo: TipoSensor;
  unidad: string;
  rangoMin: number;
  rangoMax: number;
  saltoMaximo: number;
}

export interface DispositivoNuevo {
  id: string;
  codigo: string;
  nombre: string;
  tipo: DispositivoVista['tipo'];
  embalseId: string;
  registradoPor: string;
  canales: CanalNuevo[];
}

export interface DispositivoRepository {
  embalseExiste(embalseId: string): Promise<boolean>;
  /** Crea el dispositivo y sus canales (sensores) en la misma transacción. Lanza DISPOSITIVO_DUPLICADO si el código ya existe. */
  crear(d: DispositivoNuevo): Promise<DispositivoVista>;
  porId(id: string): Promise<DispositivoVista | null>;
  porCodigo(codigo: string): Promise<DispositivoVista | null>;
  listar(): Promise<DispositivoVista[]>;
  subirVersion(id: string, version: number): Promise<void>;
  revocar(id: string, cuando: Date): Promise<void>;
  tocarSenal(id: string, cuando: Date): Promise<void>;
  guardarConfig(id: string, config: ConfigDispositivoInput, version: number): Promise<void>;
}

/** Deriva la clave de un dispositivo; no se almacena (RNF-02). */
export interface GeneradorClave {
  derivar(dispositivoId: string, version: number): string;
}
