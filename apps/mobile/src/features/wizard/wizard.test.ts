import { NEW_CAMPAIGN, changesOf, createSaver, payloadOf, type Form } from './form';
import { firstProblem, stepProblem } from './validate';

jest.mock('@/lib/config', () => ({ API_URL: 'http://api.test' }));

const ready: Form = {
  ...NEW_CAMPAIGN, title: ' Launch ', industry: 'Beauty', objective: ['BRAND_AWARENESS'], description: 'Brief', productType: 'PHYSICAL', productName: 'Serum', platforms: ['INSTAGRAM'],
  deliverables: [{ ...NEW_CAMPAIGN.deliverables[0], type: 'Instagram Reel' }], budgetPaymentModel: 'FIXED', budgetTotalAmount: '40000', budgetMinPerInfluencer: '8000', targetParticipants: '3',
};

describe('validation', () => {
  it('accepts a complete campaign and names the first unfinished step', () => {
    expect(firstProblem(ready)).toBe(-1);
    expect(firstProblem(NEW_CAMPAIGN)).toBe(0);
    expect(firstProblem({ ...ready, platforms: [] })).toBe(2);
  });

  it('explains each problem', () => {
    expect(stepProblem(0, ready, ['launch'])).toMatch(/already have a campaign/);
    expect(stepProblem(0, { ...ready, applicationDeadline: '2027-01-10', startDate: '2027-01-10' })).toMatch(/after the application deadline/);
    expect(stepProblem(4, { ...ready, budgetTotalAmount: '7999' })).toMatch(/cover at least one creator/);
    expect(stepProblem(5, { ...ready, maxParticipants: '2' })).toMatch(/maximum cannot be lower/);
  });
});

describe('payload', () => {
  it('sends numbers as numbers and leaves blanks out', () => {
    const payload = payloadOf(ready);
    expect(payload).toMatchObject({ title: 'Launch', budgetTotalAmount: 40000, budgetMinPerInfluencer: 8000, targetParticipants: 3 });
    expect(payload).not.toHaveProperty('endDate');
    expect(payload).not.toHaveProperty('budgetMaxPerInfluencer');
  });

  it('uses the number wanted as the limit when none was given, so the campaign can be published', () => {
    expect(payloadOf(ready).maxParticipants).toBe(3);
    expect(payloadOf({ ...ready, maxParticipants: '5' }).maxParticipants).toBe(5);
    expect(changesOf({ ...ready, targetParticipants: '4' }, ready)).toEqual({ targetParticipants: 4, maxParticipants: 4 });
  });

  it('sends only changes, and null for a cleared answer', () => {
    expect(changesOf(ready, ready)).toEqual({});
    expect(changesOf({ ...ready, productName: '' }, ready)).toEqual({ productName: null });
  });
});

it('creates one draft, then updates it', async () => {
  const api = { createCampaign: jest.fn(async () => ({ id: 'c1' })), updateCampaign: jest.fn(async () => ({ id: 'c1' })) };
  const saver = createSaver(api as never);
  await saver.save(ready);
  await saver.save(ready);
  await saver.save({ ...ready, title: 'Second' });
  expect(api.createCampaign).toHaveBeenCalledTimes(1);
  expect(api.updateCampaign).toHaveBeenCalledTimes(1);
  expect(api.updateCampaign).toHaveBeenCalledWith('c1', { title: 'Second' });
});
