import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { FinancialAccountType, LedgerDirection, PrismaClient, UserRole } from '@prisma/client';
import { randomUUID } from 'crypto';
import { ConversationParticipantGuard } from '../../src/modules/messaging/guards/conversation-participant.guard';
import { MessagingRepository } from '../../src/modules/messaging/messaging.repository';
import { LedgerService, PostTransactionInput } from '../../src/modules/payment/ledger.service';
import { PaymentRepository } from '../../src/modules/payment/payment.repository';

const databaseUrl = process.env.ZERIFY_INTEGRATION_DATABASE_URL;
if (!databaseUrl || new URL(databaseUrl).pathname !== '/zerify_ci' ||
    new URL(databaseUrl).searchParams.get('schema') !== 'integration') {
  throw new Error('Set ZERIFY_INTEGRATION_DATABASE_URL to a disposable zerify_ci database with schema=integration');
}

const prisma = new PrismaClient({ datasources: { db: { url: databaseUrl } } });

afterAll(async () => prisma.$disconnect());

describe('PostgreSQL integration', () => {
  it('commits one balanced ledger transaction under concurrent replay', async () => {
    const ledger = new LedgerService(new PaymentRepository(prisma as never));
    const reference = randomUUID();
    const account = { ownerType: 'BRAND', ownerId: reference, accountType: FinancialAccountType.BRAND_FUNDS };
    const input: PostTransactionInput = {
      referenceType: 'INTEGRATION',
      referenceId: reference,
      idempotencyKey: reference,
      legs: [
        { ...account, direction: LedgerDirection.DEBIT, amountMinor: 250n },
        { ...account, accountType: FinancialAccountType.PAYMENT_CLEARING, direction: LedgerDirection.CREDIT, amountMinor: 250n },
      ],
    };

    const outcomes = await Promise.all([ledger.postTransaction(input), ledger.postTransaction(input)]);
    const rows = await prisma.ledgerTransaction.findMany({
      where: { idempotencyKey: reference },
      include: { entries: true },
    });
    expect(outcomes.filter((result) => result.created)).toHaveLength(1);
    expect(rows).toHaveLength(1);
    expect(new Set(outcomes.map((result) => result.transactionId))).toEqual(new Set([rows[0].id]));
    expect(rows[0].entries.map(({ direction, amountMinor }) => [direction, amountMinor])).toEqual(
      expect.arrayContaining([[LedgerDirection.DEBIT, 250n], [LedgerDirection.CREDIT, 250n]]),
    );
  });

  it('authorizes a conversation participant and denies another authenticated user', async () => {
    const [member, outsider] = await Promise.all(['member', 'outsider'].map((name) => prisma.user.create({
      data: { name, email: name + '-' + randomUUID() + '@example.test', role: UserRole.BRAND },
    })));
    const conversation = await prisma.conversation.create({
      data: {
        createdById: member.id,
        participants: { create: { userId: member.id, userType: UserRole.BRAND } },
      },
    });
    const guard = new ConversationParticipantGuard(new MessagingRepository(prisma as never));
    const context = (id: string) => ({
      switchToHttp: () => ({
        getRequest: () => ({ user: { id }, params: { conversationId: conversation.id } }),
      }),
    } as ExecutionContext);

    await expect(guard.canActivate(context(member.id))).resolves.toBe(true);
    await expect(guard.canActivate(context(outsider.id))).rejects.toBeInstanceOf(ForbiddenException);
  });
});
