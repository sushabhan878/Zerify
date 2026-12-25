import { NestFactory } from '@nestjs/core';
import { ValidationPipe, Logger } from '@nestjs/common';
import { NestExpressApplication } from '@nestjs/platform-express';
import { json, urlencoded } from 'express';
import { AppModule } from './app.module';
import { isAllowedCorsOrigin } from './common/cors.config';
import { authRateLimits } from './modules/auth/auth-rate-limits';
import { jsonInteger } from './common/json-integer';

// Support BigInt serialization in JSON responses
(BigInt.prototype as any).toJSON = function () {
  return jsonInteger(this.valueOf());
};

async function bootstrap() {
  const logger = new Logger('Bootstrap');
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  app.enableShutdownHooks();

  // Raw-body capture: webhook signature verification (TRD §43) must see the
  // exact bytes the provider signed, so JSON bodies are preserved verbatim
  // alongside the parsed object.
  app.use(
    json({
      verify: (req: any, _res, buf) => {
        if (Buffer.isBuffer(buf)) {
          req.rawBody = buf;
        }
      },
    }),
  );
  app.use(urlencoded({ extended: true }));

  app.setGlobalPrefix('api/v1');
  const proxyHops = Number(process.env.TRUST_PROXY_HOPS ?? (process.env.RENDER === 'true' ? '1' : '0'));
  if (!Number.isInteger(proxyHops) || proxyHops < 0) throw new Error('TRUST_PROXY_HOPS must be a non-negative integer');
  app.set('trust proxy', proxyHops || false);
  const limits = authRateLimits();
  app.use('/api/v1/auth/send-verification-otp', limits.sendOtp);
  app.use('/api/v1/auth/password-reset/request', limits.requestPasswordReset);
  app.use('/api/v1/auth/password-reset/complete', limits.completePasswordReset);
  app.use('/api/v1/auth/verify-otp', limits.verifyOtp);
  app.use(['/api/v1/auth/login', '/api/v1/auth/brand/login', '/api/v1/auth/influencer/login', '/api/v1/auth/google'], limits.login);
  app.use('/api/v1/vip-access', limits.vipAccess);
  app.enableCors({
    origin: (origin, callback) => {
      if (isAllowedCorsOrigin(origin)) {
        callback(null, true);
        return;
      }
      callback(new Error(`Origin ${origin} not allowed by CORS`), false);
    },
    credentials: true,
    methods: ['GET', 'HEAD', 'PUT', 'PATCH', 'POST', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'Accept'],
  });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: false,
    }),
  );

  const port = Number(process.env.PORT) || 4000;
  try {
    await app.listen(port);
    logger.log(`Zerify Backend API is running on http://localhost:${port}/api/v1`);
  } catch (err: any) {
    if (err?.code === 'EADDRINUSE') {
      logger.error(
        `Port ${port} is already in use by another process. Stop the process listening on port ${port}, run "npm run dev:fresh", or start with a different PORT env variable.`,
      );
    } else {
      logger.error(`Failed to start Zerify Backend API on port ${port}`, err?.stack || err);
    }
    await app.close().catch(() => undefined);
    process.exit(1);
  }
}

bootstrap().catch((err) => {
  new Logger('Bootstrap').error('Fatal error during backend bootstrap', err?.stack || err);
  process.exit(1);
});
