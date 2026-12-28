import { exigirPermiso } from '../../../../shared-kernel/application/autorizacion';
import { ejecutarAuditado } from '../../../../shared-kernel/application/ejecutar-auditado';
import { DomainError } from '../../../../shared-kernel/domain/domain-error';
import type { Actor } from '../../../../shared-kernel/domain/actor';
import { AperturaPct } from '../../domain/model/apertura-pct';
import { Maniobra } from '../../domain/model/maniobra';
import type { SolicitarManiobra, SolicitarManiobraCmd } from '../ports/in';
import { cargarCompuerta, datosAuditoria, publicar, type GateControlDeps } from './deps';

/**
 * P2-1 Solicitar maniobra.
 * @req RF-06 @req RN-02 @req RN-03 @req RN-04 @req RN-08 @req RN-13 @req REQ-C02 @req H-05
 */
export class SolicitarManiobraService implements SolicitarManiobra {
  constructor(private readonly d: GateControlDeps) {}

  async ejecutar(cmd: SolicitarManiobraCmd, actor: Actor): Promise<Maniobra> {
    exigirPermiso(actor, 'MANIOBRA_SOLICITAR');
    await this.d.mfa.exigirVerificado(actor); // RFC-001

    // Idempotencia: un reintento de red con la misma clave devuelve la misma maniobra, no crea otra.
    // @req H-05: si la clave se repite con OTRA compuerta u OTRA apertura no es un reintento: se responde conflicto
    // en vez de entregar una maniobra distinta de la que se pidió.
    const previa = await this.d.maniobras.porIdempotencyKey(cmd.idempotencyKey);
    if (previa) {
      if (previa.compuertaId !== cmd.compuertaId || !previa.aperturaObjetivo.igualA(AperturaPct.de(cmd.aperturaObjetivoPct))) {
        throw new DomainError('IDEMPOTENCIA_CONFLICTO', 'La clave de idempotencia ya se usó para otra solicitud', {
          maniobraId: previa.id,
        });
      }
      return previa;
    }

    const ctx = { actor, accion: 'MANIOBRA_SOLICITAR', entidad: 'Compuerta', entidadId: cmd.compuertaId };
    const maniobra = await ejecutarAuditado(this.d, ctx, async () => {
      const compuerta = await cargarCompuerta(this.d, cmd.compuertaId);

      const activa = await this.d.maniobras.activaDeCompuerta(compuerta.id);
      if (activa) {
        throw new DomainError('MANIOBRA_ACTIVA_EXISTENTE', 'Compuerta ocupada', { maniobraActivaId: activa.id });
      }

      const evacuacionConfirmada = await this.d.evacuacion.confirmadaAguasAbajo(compuerta.embalseId);
      // REQ-C02: una maniobra de emergencia exige una emergencia vigente en el embalse de la compuerta.
      const ahora = this.d.clock.now();
      const emergencia = cmd.emergencia ? await this.d.emergencias.vigenteDelEmbalse(compuerta.embalseId, ahora) : null;
      if (cmd.emergencia && !emergencia) {
        throw new DomainError('EMERGENCIA_NO_VIGENTE', 'No hay una emergencia vigente en el embalse de la compuerta', { embalseId: compuerta.embalseId });
      }
      const m = Maniobra.solicitar({
        id: this.d.ids.uuid(),
        compuerta,
        aperturaObjetivoPct: cmd.aperturaObjetivoPct,
        justificacion: cmd.justificacion,
        idempotencyKey: cmd.idempotencyKey,
        solicitante: actor,
        contexto: { evacuacionConfirmada, emergenciaVigente: !!emergencia, ahora },
        emergencia: emergencia ? { id: emergencia.id } : null,
      });

      await this.d.maniobras.guardar(m);
      await this.d.audit.registrar({
        ...ctx,
        entidad: 'Maniobra',
        entidadId: m.id,
        resultado: 'OK',
        detalle: { ...datosAuditoria(m), evacuacionConfirmada, emergencia: !!emergencia, justificacion: cmd.justificacion },
      });
      return m;
    });

    await publicar(this.d, maniobra);
    return maniobra;
  }
}
