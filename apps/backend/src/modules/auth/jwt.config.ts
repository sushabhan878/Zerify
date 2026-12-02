import { ConfigService } from '@nestjs/config';

export function jwtOptions(config: ConfigService) {
  const secret = config.get<string>('JWT_SECRET');
  if (!secret?.trim()) throw new Error('JWT_SECRET must be configured');
  return { secret, signOptions: { expiresIn: '7d' as const } };
}
