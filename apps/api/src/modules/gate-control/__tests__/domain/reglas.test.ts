/**
 * RF-05: las reglas de negocio viven en el dominio, con los valores del catálogo de requisitos.
 * La web no las replica; aquí se comprueba que el dominio las aplica solo, sin infraestructura.
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { REGLAS_MANIOBRA } from '../../domain/model/reglas';
import { AperturaPct } from '../../domain/model/apertura-pct';
import { exigirEvacuacionSiSuperaLimite } from '../../domain/policies/limite-apertura.policy';
import { exigirPasoMaximo } from '../../domain/policies/paso-maximo.policy';
import { DomainError } from '../../../../shared-kernel/domain/domain-error';

const catalogo = readFileSync(join(__dirname, '../../../../../../../docs/01-requisitos/catalogo-requisitos.md'), 'utf8');

describe('Reglas de negocio en el dominio (RF-05)', () => {
  it('[TC-1038][RF-05][RN-02][RN-04][RN-05] los parámetros del dominio coinciden con el catálogo', () => {
    assert.match(catalogo, /RN-02[^\n]*40\s?%/);
    assert.match(catalogo, /RN-04[^\n]*20/);
    assert.equal(REGLAS_MANIOBRA.LIMITE_APERTURA_SIN_EVACUACION_PCT, 40);
    assert.equal(REGLAS_MANIOBRA.PASO_MAXIMO_PCT, 20);
    assert.equal(REGLAS_MANIOBRA.VIGENCIA_SIMULACION_MIN, 15);
  });

  it('[TC-1039][RF-05][RN-02] más del 40 % exige evacuación confirmada; hasta 40 % no', () => {
    assert.doesNotThrow(() => exigirEvacuacionSiSuperaLimite(AperturaPct.de(40), false));
    assert.doesNotThrow(() => exigirEvacuacionSiSuperaLimite(AperturaPct.de(80), true));
    assert.throws(
      () => exigirEvacuacionSiSuperaLimite(AperturaPct.de(41), false),
      (e: unknown) => e instanceof DomainError && e.codigo === 'APERTURA_EXCEDE_LIMITE_SIN_EVACUACION',
    );
  });

  it('[TC-1040][RF-05][RN-04] el paso máximo es de 20 puntos por maniobra', () => {
    assert.doesNotThrow(() => exigirPasoMaximo(AperturaPct.de(30), AperturaPct.de(50)));
    assert.throws(
      () => exigirPasoMaximo(AperturaPct.de(30), AperturaPct.de(51)),
      (e: unknown) => e instanceof DomainError && e.codigo === 'PASO_MAXIMO_EXCEDIDO',
    );
  });
});
