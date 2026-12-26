import { exigirPermiso } from '../../../../shared-kernel/application/autorizacion';
import { ejecutarAuditado } from '../../../../shared-kernel/application/ejecutar-auditado';
import type { Actor } from '../../../../shared-kernel/domain/actor';
import type { ConfirmarAperturaManual, ConfirmarManualCmd } from '../ports/in';
import { motivosAperturaFisicaFueraDeRegla } from '../../domain/policies/apertura-fisica.policy';
import { cargarCompuerta, cargarManiobra, datosAuditoria, publicar, type GateControlDeps } from './deps';

/**
 * P3 El operador de campo confirma la apertura manual de respaldo (app móvil).
 * @req RF-06 @req RN-08 @req RNF-12 @req H-04 (alerta compensatoria si la apertura física viola RN-02 o RN-04)
 */
export class ConfirmarAperturaManualService implements ConfirmarAperturaManual {
  constructor(private readonly d: GateControlDeps) {}

  async ejecutar(cmd: ConfirmarManualCmd, actor: Actor) {
    exigirPermiso(actor, 'MANIOBRA_CONFIRMAR_MANUAL');
    const ctx = { actor, accion: 'MANIOBRA_CONFIRMAR_MANUAL', entidad: 'Maniobra', entidadId: cmd.maniobraId };

    const { m, compuerta } = await ejecutarAuditado(this.d, ctx, async () => {
      const m = await cargarManiobra(this.d, cmd.maniobraId);
      const compuerta = await cargarCompuerta(this.d, m.compuertaId);
      const ahora = this.d.clock.now();
      const anteriorPct = compuerta.apertura.valor;
      m.confirmarManual(compuerta, actor, cmd.aperturaVerificadaPct, cmd.observaciones, ahora);
      await this.d.compuertas.guardar(compuerta);
      await this.d.maniobras.guardar(m);
      await this.d.audit.registrar({
        ...ctx,
        resultado: 'OK',
        detalle: { ...datosAuditoria(m), aperturaVerificadaPct: cmd.aperturaVerificadaPct },
      });
      // H-04: se acepta el hecho físico, pero si rompe RN-02 o RN-04 queda una alerta auditada y publicada.
      const motivos = motivosAperturaFisicaFueraDeRegla({
        anteriorPct,
        verificadaPct: cmd.aperturaVerificadaPct,
        evacuacionConfirmada: await this.d.evacuacion.confirmadaAguasAbajo(compuerta.embalseId),
        esEmergencia: m.esEmergencia,
      });
      if (motivos.length > 0) {
        m.registrarAperturaFisicaFueraDeRegla(motivos, cmd.aperturaVerificadaPct, ahora);
        await this.d.audit.registrar({
          ...ctx,
          accion: 'ALERTA_APERTURA_FISICA_FUERA_DE_REGLA',
          resultado: 'ERROR',
          detalle: { ...datosAuditoria(m), aperturaVerificadaPct: cmd.aperturaVerificadaPct, motivos },
        });
      }
      return { m, compuerta };
    });

    await publicar(this.d, m, compuerta);
    return m;
  }
}
