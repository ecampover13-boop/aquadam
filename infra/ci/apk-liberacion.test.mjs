import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const leer = (r) => readFileSync(new URL(`../../${r}`, import.meta.url), 'utf8');

test('[TC-1251][RNF-09][RNF-01] el APK de liberación se firma solo con llaves de variables de entorno y el repositorio ignora llaves; la versión de Android es la del producto', () => {
  const gradle = leer('apps/mobile/android/app/build.gradle');
  for (const v of ['AQUADAM_KEYSTORE', 'AQUADAM_KEYSTORE_PASSWORD', 'AQUADAM_KEY_ALIAS', 'AQUADAM_KEY_PASSWORD']) assert.match(gradle, new RegExp(`System\\.getenv\\("${v}"\\)`));
  assert.doesNotMatch(gradle, /storePassword\s+["'][^"']/); // ninguna clave escrita en el archivo
  const ignorado = leer('.gitignore');
  assert.match(ignorado, /^\*\.jks$/m);
  assert.match(ignorado, /^\*\.keystore$/m);
  assert.match(JSON.parse(leer('apps/mobile/package.json')).scripts['apk:release'], /assembleRelease/);
  assert.match(JSON.parse(leer('package.json')).scripts['mobile:apk:release'], /apk:release/);
  assert.match(gradle, /versionName "2\.1\./);
});

test('[TC-1255][RNF-09][RNF-11] la versión que muestran la web y la app móvil es la misma versionName del APK (no quedan etiquetas atrasadas)', () => {
  const versionApk = /versionName "([^"]+)"/.exec(leer('apps/mobile/android/app/build.gradle'))[1];
  for (const archivo of ['apps/mobile/src/environments/environment.ts', 'apps/mobile/src/environments/environment.mock.ts', 'apps/web/src/environments/environment.ts', 'apps/web/src/environments/environment.mock.ts']) {
    const mostrada = /version: '([^']+)'/.exec(leer(archivo))[1];
    assert.equal(mostrada.replace('-mock', ''), versionApk, `${archivo} muestra ${mostrada} y el APK es ${versionApk}`);
  }
});
