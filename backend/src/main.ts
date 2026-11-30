import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';
import {
  HttpErrorFilter,
  validationExceptionFactory,
} from './common/http-error.filter';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // The browser calls the backend directly using NEXT_PUBLIC_BACKEND_API_URL.
  const defaultCorsOrigins = [
    'http://localhost:3000',
    'http://test-maggiefrontend-sgapw4-1228ed-169-58-167-64.sslip.io',
  ];
  const allowedOrigins = (
    process.env.CORS_ORIGIN ??
    process.env.FRONTEND_URL ??
    defaultCorsOrigins.join(',')
  )
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
  app.enableCors({
    origin: allowedOrigins,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'Idempotency-Key'],
    credentials: true,
  });

  app.useGlobalFilters(new HttpErrorFilter());

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      exceptionFactory: validationExceptionFactory,
      transformOptions: {
        enableImplicitConversion: true,
      },
    }),
  );

  const config = new DocumentBuilder()
    .setTitle('YENDAROUTE BACKEND SYSTEM')
    .setDescription('Group FF3 — Backend')
    .setVersion('1.1')
    .addBearerAuth(
      {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        name: 'JWT',
        description: 'Enter JWT token',
        in: 'header',
      },
      'access-token', // <--- THIS IS THE FIX
    )
    .build();

  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('docs', app, document);

  // Keep this in sync with frontend/.env.local BACKEND_API_URL (localhost:3001).
  const port = Number(process.env.PORT ?? 3001);
  await app.listen(port);
  console.log(`🚀 Server running on http://localhost:${port}`);
  console.log(`📚 Swagger docs at http://localhost:${port}/docs`);
}
void bootstrap();