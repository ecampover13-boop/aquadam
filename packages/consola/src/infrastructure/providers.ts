import type { Provider } from '@angular/core';
import { CONFIG_CONSOLA, DATOS_DEMO_ACCESO, type ConfigConsola } from '../core/config';
import {
  AlertasPort,
  AuditoriaPort,
  AuthPort,
  MfaPort,
  CompuertasPort,
  DispositivosPort,
  HidrologiaPort,
  IndicadoresPort,
  ManiobrasPort,
  PublicoPort,
  TiempoRealPort,
  UsuariosPort,
} from '../core/ports';
import * as H from './http/http.adapters';
import { SocketTiempoRealAdapter } from './http/socket-tiempo-real.adapter';
import * as M from './mock/mock.adapters';
import { CLAVE_DEMO, USUARIOS_DEMO } from './mock/mundo-simulado';

/**
 * ÚNICO punto donde se decide qué adaptador implementa cada puerto (raíz de composición del cliente).
 * Cambiar de backend real a demo es cambiar `config.adaptadores`, sin tocar un solo componente.
 * Lo usan la web y el móvil (ADR-09); cada marco pasa la configuración de su propio ambiente.
 */
export function proveerConsola(config: ConfigConsola): Provider[] {
  return [{ provide: CONFIG_CONSOLA, useValue: config }, ...proveerAdaptadores(config)];
}

export function proveerAdaptadores(config: Pick<ConfigConsola, 'adaptadores'>): Provider[] {
  if (config.adaptadores === 'mock') {
    return [
      { provide: DATOS_DEMO_ACCESO, useValue: { clave: CLAVE_DEMO, usuarios: USUARIOS_DEMO } },
      { provide: AuthPort, useClass: M.MockAuthAdapter },
      { provide: PublicoPort, useClass: M.MockPublicoAdapter },
      { provide: HidrologiaPort, useClass: M.MockHidrologiaAdapter },
      { provide: CompuertasPort, useClass: M.MockCompuertasAdapter },
      { provide: ManiobrasPort, useClass: M.MockManiobrasAdapter },
      { provide: AlertasPort, useClass: M.MockAlertasAdapter },
      { provide: UsuariosPort, useClass: M.MockUsuariosAdapter },
      { provide: MfaPort, useClass: M.MockMfaAdapter },
      { provide: DispositivosPort, useClass: M.MockDispositivosAdapter },
      { provide: AuditoriaPort, useClass: M.MockAuditoriaAdapter },
      { provide: IndicadoresPort, useClass: M.MockIndicadoresAdapter },
      { provide: TiempoRealPort, useClass: M.MockTiempoRealAdapter },
    ];
  }
  return [
    { provide: AuthPort, useClass: H.HttpAuthAdapter },
    { provide: PublicoPort, useClass: H.HttpPublicoAdapter },
    { provide: HidrologiaPort, useClass: H.HttpHidrologiaAdapter },
    { provide: CompuertasPort, useClass: H.HttpCompuertasAdapter },
    { provide: ManiobrasPort, useClass: H.HttpManiobrasAdapter },
    { provide: AlertasPort, useClass: H.HttpAlertasAdapter },
    { provide: UsuariosPort, useClass: H.HttpUsuariosAdapter },
    { provide: MfaPort, useClass: H.HttpMfaAdapter },
    { provide: DispositivosPort, useClass: H.HttpDispositivosAdapter },
    { provide: AuditoriaPort, useClass: H.HttpAuditoriaAdapter },
    { provide: IndicadoresPort, useClass: H.HttpIndicadoresAdapter },
    { provide: TiempoRealPort, useClass: SocketTiempoRealAdapter },
  ];
}
