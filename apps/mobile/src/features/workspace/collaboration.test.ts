import { dealOf } from '../manage/deal';
import { canReview, releasedFees, sortDeliverables, summarize } from './collaboration';

jest.mock('@/lib/config', () => ({ API_URL: 'http://api.test' }));

const work = (status: string, extra = {}) => ({ id: status, title: status, status, requirements: {}, ...extra });
const person = (extra = {}) => ({ id: 'p', status: 'PARTICIPANT_ACTIVE', campaign: { status: 'ACTIVE', endDate: '2030-02-01' }, deliverables: [work('VERIFIED'), work('SUBMITTED')], ...extra });

it('summarises progress, stage and the next deadline', () => {
  expect(summarize(person())).toMatchObject({ stage: 'REVIEW', done: 1, total: 2, percent: 50, deadline: '2030-02-01', overdue: false });
  expect(summarize(person({ deliverables: [work('IN_PROGRESS', { dueDate: '2020-01-01' })] }))).toMatchObject({ stage: 'PRODUCTION', overdue: true, deadline: '2020-01-01' });
  expect(summarize(person({ deliverables: [] })).percent).toBe(0);
});

it('counts approved work as finished only when nothing has to be published', () => {
  expect(summarize(person({ deliverables: [work('APPROVED', { requirements: { requiresPublication: false } })] })).done).toBe(1);
  expect(summarize(person({ deliverables: [work('APPROVED', { requirements: { requiresPublication: true } })] })).done).toBe(0);
});

it('tells the brand what needs attention', () => {
  expect(dealOf(person()).stage.label).toBe('Needs your review');
  expect(dealOf(person({ status: 'CONFIRMED' })).stage.label).toBe('Ready to start');
  expect(dealOf(person({ deliverables: [work('REVISION_REQUESTED')] })).stage.label).toBe('Changes requested');
  expect(dealOf(person({ status: 'PARTICIPANT_COMPLETED' })).tab).toBe('COMPLETED');
});

it('adds up only fees that were released', () => {
  const people = [{ allocationStatus: 'RELEASED', agreedAmount: 8500, agreedCurrency: 'INR' }, { allocationStatus: 'ALLOCATED', agreedAmount: 5000 }, { allocationStatus: 'PENDING', agreedAmount: 1 }];
  expect(releasedFees(people, (amount) => amount)).toBe(8500);
});

it('allows a review once the work or campaign has ended', () => {
  expect(canReview(person())).toBe(false);
  expect(canReview(person({ status: 'PARTICIPANT_COMPLETED' }))).toBe(true);
  expect(canReview(person({ status: 'PARTICIPANT_COMPLETED', campaign: { status: 'DELETED' } }))).toBe(false);
});

it('orders numbered titles naturally', () => {
  expect(sortDeliverables(['Reel 10', 'Reel 2', 'Reel 1'].map((title) => ({ title })) as never).map((item) => item.title)).toEqual(['Reel 1', 'Reel 2', 'Reel 10']);
});
