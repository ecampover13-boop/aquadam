import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { HASH_GENESIS, canonico, contenidoAHashear, verificarCadena, type EntradaAuditoria } from '../../domain/cadena-auditoria';

const sha = (t: string) => createHash('sha256').update(t).digest('hex');

function cadena(n: number): EntradaAuditoria[] {
  const out: EntradaAuditoria[] = [];
  let previo = HASH_GENESIS;
  for (let i = 1; i <= n; i++) {
    const base = {
      ts: new Date(Date.UTC(2026, 11, 6, 10, i)),
      actorId: 'u-1', actorNombre: 'Ing. A', actorRol: 'INGENIERO',
      accion: 'MANIOBRA_SOLICITAR', entidad: 'Maniobra', entidadId: `m-${i}`,
      resultado: 'OK' as const, detalle: { objetivo: 30 + i }, hashPrevio: previo,
    };
    const e = { ...base, secuencia: i, hash: sha(contenidoAHashear(base)) };
    out.push(e);
    previo = e.hash;
  }
  return out;
}

describe('Cadena de auditoría', () => {
  it('[TC-200][RF-10] la canonicalización no depende del orden de las claves', () => {
    assert.equal(canonico({ b: 1, a: { d: 2, c: [3, { f: 1, e: 0 }] } }), canonico({ a: { c: [3, { e: 0, f: 1 }], d: 2 }, b: 1 }));
  });

  it('[TC-201][RF-10] una cadena íntegra se verifica completa', () => {
    const r = verificarCadena(cadena(50), sha);
    assert.deepEqual(r, { integra: true, registrosVerificados: 50, primerQuiebre: null });
  });

  it('[TC-202][RF-10][RNF-03] modificar el detalle de un registro se detecta en ese registro', () => {
    const c = cadena(10);
    c[6]!.detalle = { objetivo: 99 };
    const r = verificarCadena(c, sha);
    assert.equal(r.integra, false);
    assert.equal(r.primerQuiebre!.secuencia, 7);
  });

  it('[TC-203][RF-10] borrar un registro intermedio rompe la cadena en el siguiente', () => {
    const c = cadena(10);
    c.splice(3, 1);
    const r = verificarCadena(c, sha);
    assert.equal(r.integra, false);
    assert.equal(r.primerQuiebre!.secuencia, 5);
  });
  it('[TC-204][RF-10][RNF-03] el orden de las claves es estable y no depende del idioma', () => {
    const base = {
      ts: new Date(Date.UTC(2026, 11, 6, 10, 0)),
      actorId: 'u-1', actorNombre: 'Ing. A', actorRol: 'INGENIERO',
      accion: 'MANIOBRA_SOLICITAR', entidad: 'Maniobra', entidadId: 'm-1',
      resultado: 'OK' as const, detalle: { zeta: 1, Alfa: 2, 'ñandú': 3, beta: [{ y: 1, X: 2 }] },
      hashPrevio: HASH_GENESIS,
    };
    assert.equal(canonico(base.detalle), '{"Alfa":2,"beta":[{"X":2,"y":1}],"zeta":1,"ñandú":3}');
    assert.equal(sha(contenidoAHashear(base)), 'e9b36c136300ea500d4df699221c7d288f28a17e2eb0df7e03d6f11a8b10b152');
  });
});
