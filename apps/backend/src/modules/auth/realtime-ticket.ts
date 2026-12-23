import { JwtService } from '@nestjs/jwt';
import { Socket } from 'socket.io';
import { PrismaService } from '../../database/prisma.service';

type RealtimeClaims = { sub?: string; aud?: string; jti?: string; sessionId?: string };

export async function verifyRealtimeTicket(
  jwt: JwtService, token: string, prisma?: PrismaService,
): Promise<RealtimeClaims> {
  const claims = await jwt.verifyAsync<RealtimeClaims>(token, { algorithms: ['HS256'] });
  if (!claims?.sub || claims.jti || (claims.aud && claims.aud !== 'zerify-realtime')) {
    throw new Error('Invalid realtime credentials');
  }
  if (claims.sessionId && (!prisma || await prisma.revokedSession.findUnique({ where: { id: claims.sessionId } }))) {
    throw new Error('Realtime session has expired');
  }
  return claims;
}

export function expireRealtimeConnection(client: Socket, claims: RealtimeClaims) {
  if (claims.aud !== 'zerify-realtime') return;
  // Periodically reauthenticate so a disconnected or revoked browser session cannot keep a socket indefinitely.
  const timer = setTimeout(() => client.disconnect(true), 5 * 60 * 1000);
  timer.unref?.();
  client.once('disconnect', () => clearTimeout(timer));
}
