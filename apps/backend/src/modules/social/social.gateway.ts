import { PrismaService } from '../../database/prisma.service';
import { expireRealtimeConnection, verifyRealtimeTicket } from '../auth/realtime-ticket';
import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  OnGatewayConnection,
  OnGatewayDisconnect,
} from '@nestjs/websockets';
import { Logger, Optional } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Server, Socket } from 'socket.io';
import { isAllowedCorsOrigin } from '../../common/cors.config';

const SENSITIVE_FIELDS = new Set([
  'accessToken',
  'refreshToken',
  'webhookSecret',
  'rawData',
]);

function sanitizeMetricsPayload(data: any) {
  if (!data || typeof data !== 'object') return data;
  const out: Record<string, any> = {};
  for (const [k, v] of Object.entries(data)) {
    if (!SENSITIVE_FIELDS.has(k)) {
      out[k] = v;
    }
  }
  return out;
}

@WebSocketGateway({
  cors: {
    origin: (origin, callback) => {
      if (isAllowedCorsOrigin(origin)) {
        callback(null, true);
        return;
      }
      callback(new Error(`Origin ${origin} not allowed`), false);
    },
    credentials: true,
  },
  namespace: '/social',
})
export class SocialGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  private readonly logger = new Logger(SocialGateway.name);

  constructor(
    @Optional() private readonly jwtService?: JwtService,
    private readonly prisma?: PrismaService,
  ) {}

  async handleConnection(client: Socket) {
    try {
      if (!this.jwtService) {
        client.disconnect(true);
        return;
      }
      const rawToken =
        (typeof client.handshake?.auth?.token === 'string' && client.handshake.auth.token) ||
        (typeof client.handshake?.headers?.authorization === 'string' &&
          client.handshake.headers.authorization) ||
        '';
      const token = rawToken.replace(/^Bearer\s+/i, '').trim();
      if (!token) {
        client.disconnect(true);
        return;
      }

      const payload = await verifyRealtimeTicket(this.jwtService, token, this.prisma);

      if (!payload?.sub) {
        client.disconnect(true);
        return;
      }

      client.data = client.data || {};
      expireRealtimeConnection(client, payload);
      client.data.userId = payload.sub;
      client.join(`user:${payload.sub}`);
      this.logger.log(`Authenticated social WebSocket client: ${client.id}`);
    } catch {
      client.disconnect(true);
    }
  }

  handleDisconnect(client: Socket) {
    this.logger.log(`WebSocket client disconnected: ${client.id}`);
  }

  @SubscribeMessage('subscribe_account')
  handleSubscribeAccount(client: Socket, payload: { socialAccountId: string }) {
    if (!client.data?.userId) {
      client.disconnect(true);
      return;
    }
    if (payload?.socialAccountId) {
      client.join(`user:${client.data.userId}`);
    }
  }

  emitAccountMetricsUpdated(socialAccountId: string, data: any) {
    if (!this.server) {
      this.logger.debug(`WebSocket server not attached; skipping broadcast for ${socialAccountId}`);
      return;
    }

    const userId = data?.userId;
    if (!userId) {
      this.logger.debug(`Skipping social metrics emit without owner userId for ${socialAccountId}`);
      return;
    }

    const safeData = sanitizeMetricsPayload(data);
    this.server.to(`user:${userId}`).emit('social_stats_updated', {
      socialAccountId,
      ...safeData,
      timestamp: new Date().toISOString(),
    });
  }
}
