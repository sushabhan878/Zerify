import type { CampaignOfferItem } from '@/services/offer.service';
import { pitchState } from '../manage/applicant';
import { counterOf, inTab, isExpired, offerStatus } from './offer';

jest.mock('@/lib/config', () => ({ API_URL: 'http://api.test' }));

const offer = (extra = {}) => ({ id: 'o', applicationId: 'a', status: 'PENDING', compensationCurrency: 'INR', ...extra }) as unknown as CampaignOfferItem;
const countered = (by: string) => offer({ termsSnapshot: { isCounterOffer: true, counterBy: by, counterRate: '14000', originalRate: '10000' } });
const pitch = (status: string) => ({ id: 'a', status, offers: [] }) as never;

it('knows whose terms are on the table', () => {
  expect(counterOf(offer())).toBeNull();
  expect(counterOf(countered('INFLUENCER'))).toMatchObject({ by: 'INFLUENCER', amount: 14000, original: 10000, currency: 'INR' });
  expect(offerStatus(countered('INFLUENCER')).label).toBe('Counter sent');
  expect(offerStatus(countered('BRAND')).label).toBe('Brand countered');
});

it('shows a passed deadline as expired', () => {
  expect(isExpired(offer({ responseDeadline: '2020-01-01T00:00:00Z' }))).toBe(true);
  expect(isExpired(offer())).toBe(false);
  expect(offerStatus(offer({ responseDeadline: '2020-01-01T00:00:00Z' })).label).toBe('Expired');
});

it('groups offers into tabs', () => {
  expect(inTab(offer(), 'PENDING')).toBe(true);
  expect(inTab(offer({ status: 'DECLINED' }), 'CLOSED')).toBe(true);
  expect(inTab(offer({ status: 'ACCEPTED' }), 'CLOSED')).toBe(false);
});

it('offers the brand only decisions that are possible', () => {
  expect(pitchState(pitch('APPLIED'))).toMatchObject({ tab: 'NEW', canDecide: true, canShortlist: true });
  expect(pitchState(pitch('SHORTLISTED'))).toMatchObject({ tab: 'SHORTLISTED', canDecide: true, canShortlist: false });
  expect(pitchState(pitch('OFFER_SENT'), [offer()])).toMatchObject({ tab: 'OFFERS', canDecide: false });
  expect(pitchState(pitch('OFFER_SENT'), [countered('INFLUENCER')])).toMatchObject({ tab: 'NEW', countered: true, canDecide: true });
  expect(pitchState(pitch('REJECTED'))).toMatchObject({ tab: 'CLOSED', canDecide: false });
});
