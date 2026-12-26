/**
 * Pruebas de integración de adaptadores (Prisma contra PostgreSQL real, controladores con supertest).
 * Requieren DATABASE_URL de pruebas (infra/compose.test.yml o el servicio de CI).
 */
module.exports = {
  rootDir: 'src',
  testRegex: '__tests__/infrastructure/.*\\.int-spec\\.ts$',
  transform: { '^.+\\.ts$': ['ts-jest', { tsconfig: { experimentalDecorators: true, emitDecoratorMetadata: true } }] },
  testEnvironment: 'node',
  // Las suites comparten una sola base y la misma compuerta de referencia: se ejecutan una tras otra.
  maxWorkers: 1,
  reporters: ['default', ['jest-junit', { outputDirectory: 'reports', outputName: 'junit-integracion.xml' }]],
};
