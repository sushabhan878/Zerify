import { NestFactory } from '@nestjs/core';
import { ValidationPipe, Logger } from '@nestjs/common';
import { NestExpressApplication } from '@nestjs/platform-express';
import { json, urlencoded } from 'express';
import { AppModule } from './app.module';
import { authRateLimits } from './modules/auth/auth-rate-limits';

// Support BigInt serialization in JSON responses
(BigInt.prototype as any).toJSON = function () {
  return Number(this) <= Number.MAX_SAFE_INTEGER ? Number(this) : this.toString();
};

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);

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
  app.use('/api/v1/auth/verify-otp', limits.verifyOtp);
  app.use(['/api/v1/auth/login', '/api/v1/auth/brand/login', '/api/v1/auth/influencer/login', '/api/v1/auth/google'], limits.login);
  app.enableCors();
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: false,
    }),
  );

  const port = process.env.PORT || 4000;
  await app.listen(port);
  new Logger('Bootstrap').log(
    `Zerify Backend API is running on http://localhost:${port}/api/v1`,
  );
}

bootstrap();
