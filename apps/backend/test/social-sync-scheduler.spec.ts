import { SocialSyncScheduler } from '../src/modules/social/social-sync.scheduler';
import { SocialService } from '../src/modules/social/social.service';

describe('scheduled social sync', () => {
  it('keeps one timer and clears it on shutdown', () => {
    jest.useFakeTimers();
    try {
      const scheduler = new SocialSyncScheduler({} as never, {} as never);
      scheduler.onModuleInit();
      scheduler.onModuleInit();
      expect(jest.getTimerCount()).toBe(1);
      scheduler.onModuleDestroy();
      expect(jest.getTimerCount()).toBe(0);
    } finally {
      jest.useRealTimers();
    }
  });

  it('does not schedule or run syncs when switched off', async () => {
    const saved = process.env.SOCIAL_SYNC_ENABLED;
    process.env.SOCIAL_SYNC_ENABLED = 'false';
    const findById = jest.fn();
    const service = Object.assign(Object.create(SocialService.prototype), { socialRepository: { findById } }) as SocialService;
    await service.syncAccountDetails('a');
    expect(findById).not.toHaveBeenCalled();
    jest.useFakeTimers();
    try {
      const scheduler = new SocialSyncScheduler({} as never, {} as never);
      scheduler.onModuleInit();
      expect(jest.getTimerCount()).toBe(0);
      scheduler.onModuleDestroy();
    } finally {
      jest.useRealTimers();
      if (saved === undefined) delete process.env.SOCIAL_SYNC_ENABLED;
      else process.env.SOCIAL_SYNC_ENABLED = saved;
    }
  });

  it('skips runs when another replica holds the lease', async () => {
    const repository = {
      acquireSocialSyncLease: jest.fn().mockResolvedValue(false),
      findConnectedAccountsForSync: jest.fn(),
    };
    const scheduler = new SocialSyncScheduler(repository as never, {} as never);
    await scheduler.run();
    expect(repository.findConnectedAccountsForSync).not.toHaveBeenCalled();
  });

  it('awaits each batch, skips demo accounts, and ignores overlapping local starts', async () => {
    let finish!: () => void;
    const pending = new Promise<void>((resolve) => { finish = resolve; });
    const repository = {
      acquireSocialSyncLease: jest.fn().mockResolvedValue(true),
      findConnectedAccountsForSync: jest.fn()
        .mockResolvedValueOnce([
          { id: 'a' }, { id: 'b' }, { id: 'c', customData: { isDemo: true } }, { id: 'd' },
        ])
        .mockResolvedValueOnce([{ id: 'e' }]),
    };
    const social = { syncAccountDetails: jest.fn().mockReturnValue(pending) };
    const scheduler = new SocialSyncScheduler(repository as never, social as never);
    const run = scheduler.run();
    await scheduler.run();
    await Promise.resolve();
    expect(repository.acquireSocialSyncLease).toHaveBeenCalledTimes(1);
    expect(repository.findConnectedAccountsForSync).toHaveBeenCalledTimes(1);
    finish();
    await run;
    expect(repository.findConnectedAccountsForSync).toHaveBeenNthCalledWith(2, 'd', 4);
    expect(social.syncAccountDetails.mock.calls.flat()).toEqual(['a', 'b', 'd', 'e']);
  });
});
