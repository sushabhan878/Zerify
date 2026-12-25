import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { SocialRepository } from './social.repository';
import { SocialService } from './social.service';

const INTERVAL_MS = 15 * 60 * 1000;
const HEARTBEAT_MS = 60 * 1000;
const CONCURRENCY = 4;

@Injectable()
export class SocialSyncScheduler implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(SocialSyncScheduler.name);
  private timer?: ReturnType<typeof setInterval>;
  private running = false;
  private stopped = false;

  constructor(
    private readonly repository: SocialRepository,
    private readonly social: SocialService,
  ) {}

  onModuleInit() {
    if (this.timer) return;
    if (process.env.SOCIAL_SYNC_ENABLED === 'false') {
      this.logger.warn('Scheduled social sync is off (SOCIAL_SYNC_ENABLED=false)');
      return;
    }
    this.timer = setInterval(() => {
      void this.run().catch((error) => this.logger.error('Scheduled social sync failed', error));
    }, INTERVAL_MS);
    this.timer.unref?.();
  }

  onModuleDestroy() {
    this.stopped = true;
    clearInterval(this.timer);
    this.timer = undefined;
  }

  async run(): Promise<void> {
    if (this.running || this.stopped) return;
    this.running = true;

    const owner = randomUUID();
    let heartbeat: ReturnType<typeof setTimeout> | undefined;
    let ownsLease = true;
    const renew = () => {
      heartbeat = setTimeout(async () => {
        try {
          ownsLease = await this.repository.renewSocialSyncLease(owner);
          if (ownsLease && this.running && !this.stopped) renew();
        } catch (error) {
          ownsLease = false;
          this.logger.error('Unable to renew the social sync lease', error);
        }
      }, HEARTBEAT_MS);
      heartbeat.unref?.();
    };

    try {
      if (!await this.repository.acquireSocialSyncLease(owner)) return;
      renew();

      let afterId: string | undefined;
      while (ownsLease && !this.stopped) {
        const accounts = await this.repository.findConnectedAccountsForSync(afterId, CONCURRENCY);
        if (!ownsLease || this.stopped || !accounts.length) break;
        await Promise.all(accounts.map(async ({ id, customData }) => {
          if (customData && typeof customData === 'object' && 'isDemo' in customData && customData.isDemo) return;
          try {
            await this.social.syncAccountDetails(id);
          } catch (error) {
            this.logger.error('Unable to sync social account ' + id, error);
          }
        }));
        if (accounts.length < CONCURRENCY) break;
        afterId = accounts[accounts.length - 1].id;
      }
    } finally {
      clearTimeout(heartbeat);
      this.running = false;
    }
  }
}
