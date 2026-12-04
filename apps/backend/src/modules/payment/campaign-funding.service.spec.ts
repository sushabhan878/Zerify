import { CampaignFundingService, unreservedCampaignFunds } from './campaign-funding.service';
import { FeeEngine } from './fee-engine.service';

describe('campaign funding at start', () => {
  const campaign = { id: 'campaign', budgetCurrency: 'INR' };
  const creator = { id: 'creator', agreedAmount: 100, agreedCurrency: 'INR', allocationStatus: 'PENDING' };
  let ledger: any;
  let tx: any;
  let funding: CampaignFundingService;

  beforeEach(() => {
    ledger = { getBalance: jest.fn().mockResolvedValue(50000n) };
    tx = {
      campaignFinance: {
        findUnique: jest.fn().mockResolvedValue({ isFunded: true, currency: 'INR', committedAmountMinor: 0n }),
        update: jest.fn(),
      },
      campaignParticipant: { updateMany: jest.fn() },
      ledgerTransaction: { findUnique: jest.fn().mockResolvedValue(null) },
      zerifyRefund: { aggregate: jest.fn().mockResolvedValue({ _sum: { amountMinor: null } }) },
    };
    funding = new CampaignFundingService({} as any, new FeeEngine(), ledger);
  });

  it('reserves the creator commitment and fee once under the campaign transaction', async () => {
    const breakdown = funding.breakdownForParticipant(creator, 'INR');
    expect(breakdown.influencerPayableMinor).toBe(10000n);
    expect(breakdown.baseAmountMinor).toBeGreaterThan(10000n);
    await funding.reserveForStart(tx, campaign, [creator]);
    expect(tx.campaignFinance.update).toHaveBeenCalledWith({
      where: { campaignId: campaign.id },
      data: { committedAmountMinor: { increment: breakdown.baseAmountMinor } },
    });
    expect(tx.campaignParticipant.updateMany).toHaveBeenCalledWith({
      where: { id: { in: [creator.id] } },
      data: { allocationStatus: 'ALLOCATED' },
    });
    await funding.reserveForStart(tx, campaign, [{ ...creator, allocationStatus: 'ALLOCATED' }]);
    expect(tx.campaignFinance.update).toHaveBeenCalledTimes(1);
  });

  it('requires a funded balance and excludes other reservations and pending refunds', async () => {
    tx.campaignFinance.findUnique.mockResolvedValue({ isFunded: true, currency: 'INR', committedAmountMinor: 36000n });
    tx.zerifyRefund.aggregate.mockResolvedValue({ _sum: { amountMinor: 6000n } });
    await expect(unreservedCampaignFunds(ledger, tx, campaign.id, 'INR', 36000n)).resolves.toBe(8000n);
    await expect(funding.reserveForStart(tx, campaign, [creator])).rejects.toThrow('before starting paid work');
    tx.campaignFinance.findUnique.mockResolvedValue(null);
    await expect(funding.reserveForStart(tx, campaign, [creator])).rejects.toThrow('before starting paid work');
    expect(tx.campaignParticipant.updateMany).not.toHaveBeenCalled();
  });

  it('allows non-cash collaborations without a payment', async () => {
    await expect(funding.reserveForStart(tx, campaign, [{ ...creator, agreedAmount: 0 }])).resolves.toBeUndefined();
    expect(tx.campaignFinance.findUnique).not.toHaveBeenCalled();
  });

  it('blocks fresh funding when a completed collaboration has an earlier payable transfer', async () => {
    tx.ledgerTransaction.findUnique.mockResolvedValue({ id: 'previous-transfer' });
    const participant = { ...creator, campaignId: campaign.id, influencerProfileId: 'creator-profile' };

    await expect(funding.assertLegacySettlementCanUseCampaignFunds(tx, participant))
      .rejects.toThrow('An earlier payable transfer exists');
    expect(tx.ledgerTransaction.findUnique).toHaveBeenCalledWith({
      where: { idempotencyKey: 'payable:campaign:creator-profile' },
      select: { id: true },
    });
    expect(ledger.getBalance).not.toHaveBeenCalled();
  });

  it('blocks fresh funding while legacy payables are still held at the campaign', async () => {
    const participant = { ...creator, campaignId: campaign.id, influencerProfileId: 'creator-profile' };
    await expect(funding.assertLegacySettlementCanUseCampaignFunds(tx, participant))
      .rejects.toThrow('earlier settlement balance');

    ledger.getBalance.mockResolvedValue(0n);
    await expect(funding.assertLegacySettlementCanUseCampaignFunds(tx, participant)).resolves.toBeUndefined();
  });
});
