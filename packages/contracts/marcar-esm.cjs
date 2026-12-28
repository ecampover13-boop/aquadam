// Marca dist-esm como módulo ES para que los empaquetadores (Angular) lo traten bien. Lo ejecuta el script build.
require('node:fs').writeFileSync(__dirname + '/dist-esm/package.json', JSON.stringify({ type: 'module' }));
