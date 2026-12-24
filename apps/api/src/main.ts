import './cargar-env'; // primero: deja listo process.env
import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { Logger } from 'nestjs-pino';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { AppModule } from './app.module';
import { env } from './platform/config/env';
import { origenesPermitidos } from './platform/config/origenes';
import { configurarProxy } from './platform/config/proxy';

async function bootstrap() {
  const config = env(); // falla rápido si la configuración es inválida (14.4)

  // rawBody: necesario para verificar firmas HMAC de dispositivos sobre el cuerpo exacto recibido.
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { rawBody: true, bufferLogs: true });
  configurarProxy(app); // RNF-06: IP real del visitante detrás de nginx y el túnel (TRUST_PROXY_SALTOS)
  app.useLogger(app.get(Logger));
  app.use(helmet());
  app.use(cookieParser());
  app.enableCors({ origin: origenesPermitidos(config.WEB_ORIGIN), credentials: true });
  app.enableShutdownHooks();

  if (config.NODE_ENV !== 'evaluation' && config.NODE_ENV !== 'production') {
    const doc = new DocumentBuilder()
      .setTitle('AquaDam Control API')
      .setDescription('Contrato de servicios compartido por la web y la app móvil (14.4 / 14.5)')
      .setVersion(config.APP_VERSION)
      .addBearerAuth()
      .build();
    SwaggerModule.setup('docs', app, SwaggerModule.createDocument(app, doc));
  }

  await app.listen(config.API_PORT);
}

// Un fallo al arrancar (configuración inválida, puerto ocupado) debe verse y terminar con código 1, no quedar como promesa sin atender.
bootstrap().catch((e: unknown) => {
  console.error('La API no pudo iniciar:', e);
  process.exit(1);
});
