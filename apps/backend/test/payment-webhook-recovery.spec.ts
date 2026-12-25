import { WebhookProcessingStatus } from '@prisma/client';
import { PaymentRepository } from '../src/modules/payment/payment.repository';
import { WebhookService } from '../src/modules/payment/webhook.service';

describe('payment webhook recovery', () => {
  it('claims a recovered event once across concurrent retry runs', async () => {
    const event = {
      id: 'event-1',
      eventType: 'REFUND_STATUS',
      payload: { data: { refund_id: 'provider-refund', refund_status: 'SUCCESS' } },
      processingStatus: WebhookProcessingStatus.PROCESSING,
      attempts: 1,
    };
    const repository = {
      deadLetterExhaustedWebhookEvents: jest.fn(),
      findStalledWebhookEvents: jest.fn().mockResolvedValue([event]),
      claimWebhookEvent: jest.fn().mockResolvedValueOnce(true).mockResolvedValueOnce(false),
      findRefundByProviderRefundId: jest.fn().mockResolvedValue({ id: 'refund-1' }),
      finishWebhookAttempt: jest.fn(),
    };
    const payment = { applyRefundStatus: jest.fn() };
    const service = new WebhookService(
      repository as never, {} as never, payment as never, {} as never,
      {} as never, {} as never, {} as never, {} as never,
    );

    await Promise.all([service.retryStalledEvents(), service.retryStalledEvents()]);

    expect(repository.claimWebhookEvent).toHaveBeenNthCalledWith(1, event.id, 1, 5);
    expect(payment.applyRefundStatus).toHaveBeenCalledTimes(1);
    expect(repository.finishWebhookAttempt).toHaveBeenCalledWith(event.id, 2, expect.objectContaining({
      processingStatus: WebhookProcessingStatus.PROCESSED,
    }));
  });

  it('requires a verified signature and an eligible claim, and fences completion by attempt', async () => {
    const updateMany = jest.fn().mockResolvedValue({ count: 1 });
    const repository = new PaymentRepository({ webhookEvent: { updateMany } } as never);

    expect(await repository.claimWebhookEvent('event-1', 2, 5)).toBe(true);
    expect(updateMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({
        id: 'event-1',
        signatureValid: true,
        attempts: { equals: 2, lt: 5 },
        OR: expect.arrayContaining([
          {
            processingStatus: WebhookProcessingStatus.PROCESSING,
            processedAt: { lte: expect.any(Date) },
          },
        ]),
      }),
    }));
    await repository.finishWebhookAttempt('event-1', 3, { processingStatus: WebhookProcessingStatus.PROCESSED });
    expect(updateMany).toHaveBeenLastCalledWith(expect.objectContaining({
      where: { id: 'event-1', attempts: 3, processingStatus: WebhookProcessingStatus.PROCESSING },
    }));
  });
});
