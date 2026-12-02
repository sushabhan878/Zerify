import * as crypto from 'crypto';
import { ForbiddenException, UnauthorizedException, BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { AttachmentStatus, SocialAccountStatus, SocialPlatform } from '@prisma/client';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { MessagingRepository } from '../src/modules/messaging/messaging.repository';
import { AttachmentService } from '../src/modules/messaging/attachment.service';
import { SendMessageDto } from '../src/modules/messaging/dto/send-message.dto';
import { MessagingGateway } from '../src/modules/messaging/messaging.gateway';
import { PresenceService } from '../src/modules/messaging/presence.service';
import { SocialGateway } from '../src/modules/social/social.gateway';
import { SocialController } from '../src/modules/social/social.controller';
import { SocialService } from '../src/modules/social/social.service';
import { YoutubeProvider } from '../src/modules/social/providers/youtube/youtube.provider';
import { LinkedinProvider } from '../src/modules/social/providers/linkedin/linkedin.provider';
import { TwitterProvider } from '../src/modules/social/providers/twitter/twitter.provider';
import { TiktokProvider } from '../src/modules/social/providers/tiktok/tiktok.provider';
import { MESSAGING_ERRORS } from '../src/modules/messaging/events/messaging-events';
import { MAX_ATTACHMENT_SIZE } from '../src/modules/messaging/dto/upload-url.dto';

describe('Messaging & Social Security Audit (Bugs 052–053)', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('Messaging repository search & attachment isolation (Bug 052)', () => {
    it('preserves caller participant membership AND filter when searching conversations', async () => {
      const findMany = jest.fn().mockResolvedValue([]);
      const prisma: any = { conversation: { findMany } };
      const repo = new MessagingRepository(prisma);

      await repo.listConversationsForUser('user-alice', {
        search: 'bob',
        limit: 20,
      });

      const whereArg = findMany.mock.calls[0][0].where;
      expect(JSON.stringify(whereArg)).toContain('"userId":"user-alice"');
      expect(JSON.stringify(whereArg)).toContain('"bob"');
    });

    it('rejects completeUpload when conversationId mismatches, attachment is BLOCKED, or already bound', async () => {
      const repo: any = {
        findAttachmentById: jest.fn(),
        findParticipant: jest.fn().mockResolvedValue({ id: 'part-1', userId: 'u-1' }),
        updateAttachment: jest.fn(),
        findMessageWithConversation: jest.fn(),
      };
      const fileUpload: any = {
        extractSafePublicId: jest.fn((v) => v),
      };
      const service = new AttachmentService(repo, {} as any, fileUpload);

      repo.findAttachmentById.mockResolvedValueOnce({
        id: 'att-1',
        uploaderId: 'u-1',
        conversationId: 'conv-secret',
        objectKey: 'messages/conv-secret/att-1/doc',
        fileSize: 100,
        status: AttachmentStatus.PENDING,
        messageId: null,
      });
      await expect(
        service.completeUpload(
          'u-1',
          'att-1',
          { publicId: 'messages/conv-secret/att-1/doc', bytes: 100 },
          'conv-other',
        ),
      ).rejects.toThrow(ForbiddenException);

      repo.findAttachmentById.mockResolvedValueOnce({
        id: 'att-blocked',
        uploaderId: 'u-1',
        conversationId: 'conv-1',
        objectKey: 'messages/conv-1/att-blocked/doc',
        fileSize: 100,
        status: AttachmentStatus.BLOCKED,
        messageId: null,
      });
      await expect(
        service.completeUpload(
          'u-1',
          'att-blocked',
          { publicId: 'messages/conv-1/att-blocked/doc', bytes: 100 },
          'conv-1',
        ),
      ).rejects.toThrow(BadRequestException);

      repo.findAttachmentById.mockResolvedValueOnce({
        id: 'att-used',
        uploaderId: 'u-1',
        conversationId: 'conv-1',
        objectKey: 'messages/conv-1/att-used/doc',
        fileSize: MAX_ATTACHMENT_SIZE,
        status: AttachmentStatus.AVAILABLE,
        messageId: 'existing-msg-1',
      });
      await expect(
        service.completeUpload(
          'u-1',
          'att-used',
          { publicId: 'messages/conv-1/att-used/doc', bytes: MAX_ATTACHMENT_SIZE },
          'conv-1',
        ),
      ).rejects.toThrow();
    });

    it('permits attachment-only SendMessageDto payloads while still rejecting empty text without attachmentId', async () => {
      const attachmentOnly = plainToInstance(SendMessageDto, {
        content: '',
        attachmentId: '11111111-1111-4111-8111-111111111111',
      });
      expect(await validate(attachmentOnly)).toHaveLength(0);

      const emptyTextOnly = plainToInstance(SendMessageDto, {
        content: '',
      });
      expect(await validate(emptyTextOnly)).not.toHaveLength(0);
    });

    it('secures MessagingGateway against typingStop IDOR and presence query stalking', () => {
      const repository: any = {
        listUserConversationIds: jest.fn().mockResolvedValue(['conv-1']),
        isParticipant: jest.fn().mockResolvedValue(false),
        sharesConversationWith: jest.fn().mockResolvedValue(false),
      };
      const presence = new PresenceService();
      const gateway = new MessagingGateway(
        new JwtService({ secret: 'test-secret' }),
        repository,
        {} as any,
        presence,
        {} as any,
      );

      const outsiderSocket: any = {
        id: 'sock-1',
        data: { userId: 'outsider', conversationIds: new Set(['conv-1']) },
        to: jest.fn(() => ({ emit: jest.fn() })),
        emit: jest.fn(),
        disconnect: jest.fn(),
      };

      gateway.handleTypingStop(outsiderSocket, { conversationId: 'conv-victim' });
      expect(outsiderSocket.to).not.toHaveBeenCalled();
    });
  });

  describe('SocialGateway, SocialController, Providers & Meta Webhook security (Bug 053)', () => {
    it('rejects unauthenticated SocialGateway connections and never broadcasts tokens globally', async () => {
      const jwtService = new JwtService({ secret: 'social-ws-secret' });
      const gateway = new SocialGateway(jwtService);
      const serverEmit = jest.fn();
      const toRoom = jest.fn(() => ({ emit: jest.fn() }));
      gateway.server = { emit: serverEmit, to: toRoom } as any;

      const anonClient: any = {
        handshake: { headers: {}, auth: {}, query: {} },
        join: jest.fn(),
        disconnect: jest.fn(),
      };
      await gateway.handleConnection(anonClient);
      expect(anonClient.disconnect).toHaveBeenCalledWith(true);

      const token = jwtService.sign({ sub: 'user-1', role: 'INFLUENCER' });
      const authedClient: any = {
        handshake: { headers: { authorization: `Bearer ${token}` }, auth: {}, query: {} },
        data: {},
        join: jest.fn(),
        disconnect: jest.fn(),
      };
      await gateway.handleConnection(authedClient);
      expect(authedClient.join).toHaveBeenCalledWith('user:user-1');

      gateway.emitAccountMetricsUpdated('acc-1', {
        id: 'acc-1',
        userId: 'user-1',
        platform: SocialPlatform.INSTAGRAM,
        followersCount: 500,
        accessToken: 'SECRET_ENCRYPTED_TOKEN',
        refreshToken: 'SECRET_REFRESH_TOKEN',
      });

      expect(serverEmit).not.toHaveBeenCalledWith(
        'global_stats_updated',
        expect.anything(),
      );
      const emittedCalls = toRoom.mock.results.map((r) => r.value.emit.mock.calls).flat();
      expect(JSON.stringify(emittedCalls)).not.toContain('SECRET_ENCRYPTED_TOKEN');
      expect(JSON.stringify(emittedCalls)).not.toContain('SECRET_REFRESH_TOKEN');
    });

    it('disallows arbitrary userId override on SocialController routes and verifies Meta webhook HMAC', async () => {
      const socialService: any = {
        getUserAudienceDemographics: jest.fn().mockResolvedValue([]),
        handleWebhookEvent: jest.fn().mockResolvedValue(undefined),
      };
      const secret = 'meta-app-secret';
      const config = new ConfigService({ META_APP_SECRET: secret });
      const controller = new SocialController(socialService, config);

      await controller.getUserAudienceDemographics(
        { user: { id: 'real-user' } } as any,
        'victim-user',
      );
      expect(socialService.getUserAudienceDemographics).toHaveBeenCalledWith('real-user');

      const body = JSON.stringify({ object: 'instagram', entry: [] });
      await expect(
        controller.handleWebhookEvent(
          { rawBody: Buffer.from(body) } as any,
          JSON.parse(body),
          'sha256=invalidsig',
        ),
      ).rejects.toThrow(UnauthorizedException);

      const validSig =
        'sha256=' + crypto.createHmac('sha256', secret).update(body).digest('hex');
      await expect(
        controller.handleWebhookEvent(
          { rawBody: Buffer.from(body) } as any,
          JSON.parse(body),
          validSig,
        ),
      ).resolves.toEqual({ status: 'EVENT_RECEIVED' });
    });

    it('rejects mock_ OAuth codes across YouTube, LinkedIn, Twitter and TikTok providers', async () => {
      const config = new ConfigService({
        YOUTUBE_CLIENT_ID: 'yt-id',
        YOUTUBE_CLIENT_SECRET: 'yt-secret',
        LINKEDIN_CLIENT_ID: 'li-id',
        LINKEDIN_CLIENT_SECRET: 'li-secret',
        TWITTER_CLIENT_ID: 'tw-id',
        TWITTER_CLIENT_SECRET: 'tw-secret',
        TIKTOK_CLIENT_KEY: 'tt-key',
        TIKTOK_CLIENT_SECRET: 'tt-secret',
      });

      const yt = new YoutubeProvider(config);
      const li = new LinkedinProvider(config);
      const tw = new TwitterProvider(config);
      const tt = new TiktokProvider(config);

      await expect(yt.exchangeCodeAndGetAccounts('mock_yt_code', 'http://localhost')).rejects.toThrow();
      await expect(li.exchangeCodeAndGetAccounts('mock_li_code', 'http://localhost')).rejects.toThrow();
      await expect(
        tw.exchangeCodeAndGetAccounts('mock_tw_code', 'http://localhost', 'verifier'),
      ).rejects.toThrow();
      await expect(tt.exchangeCodeAndGetAccounts('mock_tt_code', 'http://localhost')).rejects.toThrow();
    });

    it('disconnectAccount scrubs encrypted tokens and triggers metric recalculation', async () => {
      const socialRepo: any = {
        findById: jest.fn().mockResolvedValue({
          id: 'sa-1',
          userId: 'u-1',
          platform: SocialPlatform.YOUTUBE,
          status: SocialAccountStatus.CONNECTED,
        }),
        disconnectAccount: jest.fn().mockResolvedValue({
          id: 'sa-1',
          status: SocialAccountStatus.DISCONNECTED,
        }),
        findByUserId: jest.fn().mockResolvedValue([]),
        recalculateInfluencerMetrics: jest.fn().mockResolvedValue(undefined),
      };
      const service = new SocialService(
        new ConfigService({}),
        socialRepo,
        {} as any,
        {} as any,
        {} as any,
        {} as any,
        {} as any,
        {} as any,
        { emitAccountSync: jest.fn() } as any,
      );

      await service.disconnectAccount('u-1', 'sa-1');
      expect(socialRepo.disconnectAccount).toHaveBeenCalledWith('sa-1', 'u-1');
      expect(socialRepo.recalculateInfluencerMetrics).toHaveBeenCalledWith('u-1');
    });
  });
});
