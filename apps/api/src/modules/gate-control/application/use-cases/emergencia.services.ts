import { exigirPermiso } from '../../../../shared-kernel/application/autorizacion';
import { ejecutarAuditado } from '../../../../shared-kernel/application/ejecutar-auditado';
import { DomainError } from '../../../../shared-kernel/domain/domain-error';
import type { Actor } from '../../../../shared-kernel/domain/actor';
import { EmergenciaEstructural } from '../../domain/model/emergencia';
import type { ConsultarEmergencia, DeclararEmergencia, LevantarEmergencia } from '../ports/in';
import type { GateControlDeps } from './deps';

/**
 * REQ-C02 (D-2): declarar una emergencia estructural. Rol con EMERGENCIA_GESTIONAR (INGENIERO o ADMIN),
 * justificación escrita, auditada en la misma transacción (RN-08) y con caducidad automática.
 * Declarar NO abre nada: solo habilita maniobras de emergencia, que siguen exigiendo simulación y segundo ingeniero.
 * @req REQ-C02 @req RN-08
 */
export class DeclararEmergenciaService implements DeclararEmergencia {
  constructor(private readonly d: GateControlDeps) {}

  async ejecutar(cmd: { embalseId: string; justificacion: string }, actor: Actor): Promise<EmergenciaEstructural> {
    exigirPermiso(actor, 'EMERGENCIA_GESTIONAR');
    await this.d.mfa.exigirVerificado(actor); // RFC-001
    const ctx = { actor, accion: 'EMERGENCIA_DECLARAR', entidad: 'Embalse', entidadId: cmd.embalseId };
    return ejecutarAuditado(this.d, ctx, async () => {
      const ahora = this.d.clock.now();
      const activa = await this.d.emergencias.vigenteDelEmbalse(cmd.embalseId, ahora);
      if (activa) throw new DomainError('EMERGENCIA_YA_ACTIVA', 'El embalse ya tiene una emergencia vigente', { emergenciaId: activa.id });
      const e = EmergenciaEstructural.declarar({ id: this.d.ids.uuid(), embalseId: cmd.embalseId, justificacion: cmd.justificacion, declarante: actor, ahora });
      await this.d.emergencias.guardar(e);
      await this.d.audit.registrar({
        ...ctx,
        entidad: 'Emergencia',
        entidadId: e.id,
        resultado: 'OK',
        detalle: { embalseId: cmd.embalseId, caducaEn: e.caducaEn.toISOString(), justificacion: e.snapshot().justificacion },
      });
      return e;
    });
  }
}

/** @req REQ-C02 @req RN-08 */
export class LevantarEmergenciaService implements LevantarEmergencia {
  constructor(private readonly d: GateControlDeps) {}

  async ejecutar(emergenciaId: string, motivo: string, actor: Actor): Promise<EmergenciaEstructural> {
    exigirPermiso(actor, 'EMERGENCIA_GESTIONAR');
    const ctx = { actor, accion: 'EMERGENCIA_LEVANTAR', entidad: 'Emergencia', entidadId: emergenciaId };
    return ejecutarAuditado(this.d, ctx, async () => {
      const e = await this.d.emergencias.porId(emergenciaId);
      if (!e) throw new DomainError('NO_ENCONTRADO', `Emergencia ${emergenciaId} no existe`, { emergenciaId });
      e.levantar(actor, motivo, this.d.clock.now());
      await this.d.emergencias.guardar(e);
      await this.d.audit.registrar({ ...ctx, resultado: 'OK', detalle: { embalseId: e.embalseId, motivo } });
      return e;
    });
  }
}

export class ConsultarEmergenciaService implements ConsultarEmergencia {
  constructor(private readonly d: GateControlDeps) {}

  async vigenteDelEmbalse(embalseId: string, actor: Actor): Promise<EmergenciaEstructural | null> {
    exigirPermiso(actor, 'TABLERO_VER');
    return this.d.emergencias.vigenteDelEmbalse(embalseId, this.d.clock.now());
  }
}
