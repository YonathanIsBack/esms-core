import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import RsaManager from './config/RsaManager';
import { HttpExceptionFilter } from './core/HttpExceptionFilter';
import { requestContextMiddleware } from './core/RequestContextMiddleware';

async function bootstrap(): Promise<void> {
  RsaManager.initialize();

  const app = await NestFactory.create(AppModule, { cors: true });

  app.use(requestContextMiddleware);
  app.useGlobalFilters(new HttpExceptionFilter());

  await app.listen(process.env.SERVER_PORT ?? 3000);
}

void bootstrap();
