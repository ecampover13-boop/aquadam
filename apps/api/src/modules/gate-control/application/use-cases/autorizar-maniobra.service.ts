import { exigirPermiso } from '../../../../shared-kernel/application/autorizacion';
import { ejecutarAuditado } from '../../../../shared-kernel/application/ejecutar-auditado';
import type { Actor } from '../../../../shared-kernel/domain/actor';
import type { AutorizarManiobra } from '../ports/in';
import { cargarCompuerta, cargarManiobra, contextoSeguridad, datosAuditoria, publicar, type GateControlDeps } from './deps';

/**
 * P2-3 Autorizar (segundo ingeniero).
 * @req RN-02 @req RN-05 @req RN-06 @req RN-08
 */
export class AutorizarManiobraService implements AutorizarManiobra {
  constructor(private readonly d: GateControlDeps) {}

  async ejecutar(maniobraId: string, actor: Actor) {
    exigirPermiso(actor, 'MANIOBRA_AUTORIZAR');
    await this.d.mfa.exigirVerificado(actor); // RFC-001
    const ctx = { actor, accion: 'MANIOBRA_AUTORIZAR', entidad: 'Maniobra', entidadId: maniobraId };

    const maniobra = await ejecutarAuditado(this.d, ctx, async () => {
      const m = await cargarManiobra(this.d, maniobraId);
      const compuerta = await cargarCompuerta(this.d, m.compuertaId);
      const ctxSeg = await contextoSeguridad(this.d, m, compuerta);
      const { evacuacionConfirmada } = ctxSeg;
      m.autorizar(actor, ctxSeg);
      await this.d.maniobras.guardar(m);
      await this.d.audit.registrar({ ...ctx, resultado: 'OK', detalle: { ...datosAuditoria(m), evacuacionConfirmada } });
      return m;
    });

    await publicar(this.d, maniobra);
    return maniobra;
  }
}
