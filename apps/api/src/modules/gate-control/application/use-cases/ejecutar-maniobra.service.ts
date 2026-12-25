import { exigirPermiso } from '../../../../shared-kernel/application/autorizacion';
import { ejecutarAuditado } from '../../../../shared-kernel/application/ejecutar-auditado';
import type { Actor } from '../../../../shared-kernel/domain/actor';
import type { EjecutarManiobra } from '../ports/in';
import { cargarCompuerta, cargarManiobra, contextoSeguridad, datosAuditoria, publicar, type GateControlDeps } from './deps';

/**
 * P2-4 Ejecutar: reserva la compuerta, confirma la transacción y LUEGO envía la orden al actuador.
 * Si el actuador no acepta la orden, la maniobra pasa de inmediato a apertura manual (P3).
 * Si la acepta pero nunca confirma, el watchdog (VigilarManiobrasService) la pasa a manual.
 * @req RF-06 @req RN-02 @req RN-08 @req RN-13 @req RN-14 @req RNF-12
 */
export class EjecutarManiobraService implements EjecutarManiobra {
  constructor(private readonly d: GateControlDeps) {}

  async ejecutar(maniobraId: string, actor: Actor) {
    exigirPermiso(actor, 'MANIOBRA_EJECUTAR');
    await this.d.mfa.exigirVerificado(actor); // RFC-001
    const ctx = { actor, accion: 'MANIOBRA_EJECUTAR', entidad: 'Maniobra', entidadId: maniobraId };

    const { m, compuerta } = await ejecutarAuditado(this.d, ctx, async () => {
      const m = await cargarManiobra(this.d, maniobraId);
      const compuerta = await cargarCompuerta(this.d, m.compuertaId);
      const ctxSeg = await contextoSeguridad(this.d, m, compuerta);
      const { evacuacionConfirmada } = ctxSeg;
      m.iniciarEjecucion(compuerta, ctxSeg);
      await this.d.compuertas.guardar(compuerta);
      await this.d.maniobras.guardar(m);
      await this.d.audit.registrar({ ...ctx, resultado: 'OK', detalle: { ...datosAuditoria(m), evacuacionConfirmada } });
      return { m, compuerta };
    });
    await publicar(this.d, m, compuerta);

    try {
      await this.d.actuador.enviarOrden({
        maniobraId: m.id,
        compuertaId: compuerta.id,
        compuertaCodigo: compuerta.codigo,
        aperturaPct: m.aperturaObjetivo.valor,
      });
      return m;
    } catch (err) {
      // Canal remoto caído: no se reintenta a ciegas sobre un activo físico → respaldo manual.
      const motivo = `Actuador no aceptó la orden: ${(err as Error).message}`.slice(0, 300);
      const fallida = await this.d.uow.run(async () => {
        const actual = await cargarManiobra(this.d, maniobraId);
        actual.marcarRequiereManual(motivo, this.d.clock.now());
        await this.d.maniobras.guardar(actual);
        await this.d.audit.registrar({ ...ctx, accion: 'MANIOBRA_REQUIERE_MANUAL', resultado: 'ERROR', detalle: { motivo } });
        return actual;
      });
      await publicar(this.d, fallida);
      return fallida;
    }
  }
}
