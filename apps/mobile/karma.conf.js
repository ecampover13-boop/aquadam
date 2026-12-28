// Umbral de cobertura de la app móvil (RNF-11). Mide solo el código propio del teléfono (`apps/mobile/src`):
// la consola compartida vive en packages/consola y queda fuera del alcance de la cobertura de Angular.
// Valores medidos el 2026-12-27: sentencias 93,16 %, ramas 79,48 %, funciones 83,78 %, líneas 97,95 %.
module.exports = function (config) {
  config.set({
    basePath: '',
    frameworks: ['jasmine'],
    plugins: [require('karma-jasmine'), require('karma-chrome-launcher'), require('karma-coverage')],
    reporters: ['progress', 'coverage'],
    coverageReporter: {
      dir: require('path').join(__dirname, 'coverage'),
      reporters: [{ type: 'text-summary' }, { type: 'lcovonly' }],
      check: { global: { statements: 85, branches: 70, functions: 75, lines: 90 } },
    },
    browsers: ['ChromeHeadless'],
    restartOnFileChange: true,
  });
};
