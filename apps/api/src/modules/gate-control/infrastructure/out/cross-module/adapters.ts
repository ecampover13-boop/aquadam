/**
 * Adaptadores entre módulos. gate-control declara lo que necesita (puertos de salida) y aquí
 * se conecta con el puerto de ENTRADA público de otro módulo. Si mañana risk-alerting fuese
 * un microservicio, solo cambia este archivo.
 */
import type { Actor } from '../../../../../shared-kernel/domain/actor';
import type { ExigirMfa } from '../../../../identity-access/application/ports/in';
import type { EvacuacionStatusPort, MfaPort, ResultadoSimulacion, SimulacionHidraulicaPort } from '../../../application/ports/out';
import type { Compuerta } from '../../../domain/model/compuerta';
import type { ConsultarEstadoEvacuacion } from '../../../../risk-alerting/application/ports/in';
import type { SimularDescarga } from '../../../../hydraulic-simulation/application/ports/in';

export class EvacuacionStatusAdapter implements EvacuacionStatusPort {
  constructor(private readonly riskAlerting: ConsultarEstadoEvacuacion) {}

  confirmadaAguasAbajo(embalseId: string): Promise<boolean> {
    return this.riskAlerting.evacuacionConfirmadaAguasAbajo(embalseId);
  }
}

/** RFC-001: gate-control usa el puerto público de identity-access, no su dominio. */
export class MfaAdapter implements MfaPort {
  constructor(private readonly identidad: ExigirMfa) {}

  exigirVerificado(actor: Actor): Promise<void> {
    return this.identidad.exigirVerificado(actor);
  }
}

export class SimulacionHidraulicaAdapter implements SimulacionHidraulicaPort {
  constructor(private readonly simulador: SimularDescarga) {}

  async simular(compuerta: Compuerta, aperturaPct: number): Promise<ResultadoSimulacion> {
    const r = await this.simulador.ejecutar({
      compuertaId: compuerta.id,
      embalseId: compuerta.embalseId,
      geometria: compuerta.geometria,
      aperturaPct,
    });
    return { ...r, caudalM3s: r.caudalM3s };
  }
}
