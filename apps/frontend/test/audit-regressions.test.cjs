const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const Module = require('node:module');
const React = require('react');
const { act, create } = require('react-test-renderer');
const { renderToStaticMarkup } = require('react-dom/server');

const frontendSrc = path.resolve(__dirname, '../src');
const landingSrc = path.resolve(__dirname, '../../landing-page/src');
const backendSrc = path.resolve(__dirname, '../../backend/src');

function compileTsModule(filePath, mocks = {}) {
  const source = fs.readFileSync(filePath, 'utf8');
  const transpiled = ts.transpileModule(source, {
    fileName: filePath,
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      jsx: ts.JsxEmit.ReactJSX,
      esModuleInterop: true,
    },
  }).outputText;

  const mod = { exports: {} };
  const fileRequire = Module.createRequire(filePath);
  const customRequire = (request) => {
    if (request in mocks) return mocks[request];
    let resolvedBase = null;
    if (request.startsWith('@/')) {
      resolvedBase = path.join(frontendSrc, request.slice(2));
    } else if (request.startsWith('./') || request.startsWith('../')) {
      resolvedBase = path.resolve(path.dirname(filePath), request);
    }
    if (resolvedBase) {
      for (const candidate of [
        resolvedBase,
        resolvedBase + '.ts',
        resolvedBase + '.tsx',
        path.join(resolvedBase, 'index.ts'),
        path.join(resolvedBase, 'index.tsx'),
      ]) {
        if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
          return compileTsModule(candidate, mocks);
        }
      }
    }
    return fileRequire(request);
  };
  const fn = new Function('require', 'module', 'exports', transpiled);
  fn(customRequire, mod, mod.exports);
  return mod.exports;
}

test('validatePublishedUrl accepts Threads domain alongside other platforms (Bug 059/061)', () => {
  const mod = compileTsModule(path.join(frontendSrc, 'utils/validatePublishedUrl.ts'));
  const res = mod.validatePublishedUrl('https://www.threads.net/@creator/post/C123', 'THREADS');
  assert.equal(res.isValid, true);
  const resCom = mod.validatePublishedUrl('https://threads.com/@creator/post/C123', 'THREADS');
  assert.equal(resCom.isValid, true);
});

test('RedirectToDashboardCampaignCollab handles both [id] and [campaignId] params (Bug 061)', () => {
  let redirectedTo = null;
  const mod = compileTsModule(
    path.join(frontendSrc, 'app/campaigns/[campaignId]/[collaborationId]/page.tsx'),
    {
      'next/navigation': {
        useParams: () => ({ id: 'camp-from-id', collaborationId: 'collab-9' }),
        useRouter: () => ({ replace: (url) => { redirectedTo = url; } }),
      },
    },
  );
  act(() => {
    create(React.createElement(mod.default));
  });
  assert.equal(
    redirectedTo,
    '/dashboard/campaigns/camp-from-id?tab=participants&collabId=collab-9',
  );
});

test('profile-cache handles corrupted localStorage JSON without crashing (Bug 061)', () => {
  const prevStorage = global.localStorage;
  const prevWindow = global.window;
  global.window = {};
  global.localStorage = {
    getItem: () => '{corrupt-json',
    setItem: () => {},
    removeItem: () => {},
  };
  try {
    const mod = compileTsModule(path.join(frontendSrc, 'lib/profile-cache.ts'));
    assert.doesNotThrow(() => mod.readProfileCache('brand'));
  } finally {
    global.localStorage = prevStorage;
    global.window = prevWindow;
  }
});

test('social/callback page uses window.location.origin instead of wildcard * postMessage (Bug 061)', () => {
  const content = fs.readFileSync(
    path.join(frontendSrc, 'app/social/callback/page.tsx'),
    'utf8',
  );
  assert.equal(content.includes("postMessage(payload, '*')"), false);
  assert.equal(content.includes('window.location.origin'), true);
});

test('card details are entered in the Cashfree window, never in a Zerify form', () => {
  const checkout = path.join(frontendSrc, 'components/dashboard/payment-views/checkout');
  const source = fs
    .readdirSync(checkout)
    .map((file) => fs.readFileSync(path.join(checkout, file), 'utf8'))
    .join('\n');
  assert.equal(/cardCvv|cardExpiry|setCardNumber/.test(source), false);
  assert.equal(source.includes("redirectTarget: '_modal'"), true);
});

test('LinkPayoutCredentialsModal does not send hardcoded VERIFIED KYC status (Bug 049/061)', () => {
  const content = fs.readFileSync(
    path.join(frontendSrc, 'components/dashboard/payment-views/LinkPayoutCredentialsModal.tsx'),
    'utf8',
  );
  assert.equal(content.includes("kycStatus: 'VERIFIED'"), false);
  assert.equal(content.includes("beneficiaryStatus: 'ACTIVE'"), false);
});

test('MessagingContext does not send Number.MAX_SAFE_INTEGER as sync cursor (Bug 061)', () => {
  const content = fs.readFileSync(
    path.join(frontendSrc, 'context/MessagingContext.tsx'),
    'utf8',
  );
  assert.equal(content.includes('Number.MAX_SAFE_INTEGER'), false);
});

test('Landing Hero and EarlyAccessSection do not duplicate id="waitlist" (Bug 062)', () => {
  const hero = fs.readFileSync(path.join(landingSrc, 'components/landing/Hero.tsx'), 'utf8');
  const waitlist = fs.readFileSync(
    path.join(landingSrc, 'components/landing/EarlyAccessSection.tsx'),
    'utf8',
  );
  assert.equal(hero.includes('id="waitlist"'), false);
  assert.equal(waitlist.includes('id="waitlist"'), true);
});

test('Backend bootstrap main.ts does not configure an unrestricted wildcard CORS (Bug 046)', () => {
  const mainTs = fs.readFileSync(path.join(backendSrc, 'main.ts'), 'utf8');
  assert.equal(/app\.enableCors\(\s*\)/.test(mainTs), false);
});

test('campaign publishing can retry the same persisted draft and save intervening edits', async () => {
  const { createDraftSaver } = compileTsModule(
    path.join(frontendSrc, 'components/dashboard/brand-views/campaigns/campaign-form.ts'),
  );
  const calls = [];
  const saver = createDraftSaver({
    createCampaign: async (input) => {
      calls.push(['create', input]);
      return { id: 'saved-draft', ...input };
    },
    updateCampaign: async (id, input) => {
      calls.push(['update', id, input]);
      return { id, ...input };
    },
  });
  const initial = { title: 'Launch', description: 'Brief' };
  await saver.save(initial, initial);
  assert.equal((await saver.save(initial, initial)).id, 'saved-draft');
  const edited = { ...initial, description: 'Revised brief' };
  assert.equal((await saver.save(edited, edited)).id, 'saved-draft');
  assert.deepEqual(calls, [['create', initial], ['update', 'saved-draft', { description: 'Revised brief' }]]);
});

test('collaboration payment UI uses recorded payouts and does not infer them from completed work', () => {
  const { default: Card } = compileTsModule(
    path.join(frontendSrc, 'components/dashboard/campaign-execution/WorkspacePaymentEscrowCard.tsx'),
    { './ExecutionUi': { panel: '' } },
  );
  const props = {
    agreedAmount: 1000,
    agreedCurrency: 'INR',
    participantStatus: 'PARTICIPANT_COMPLETED',
    deliverables: [{ status: 'PUBLISHED', publishedUrl: 'https://www.instagram.com/reel/example/' }],
  };
  const empty = renderToStaticMarkup(React.createElement(Card, props));
  assert.match(empty, /No payouts have been recorded/);
  assert.doesNotMatch(empty, /Escrow Deposit Secured|Final escrow released|>Paid</);

  const populated = renderToStaticMarkup(React.createElement(Card, {
    ...props,
    payouts: [
      { id: 'pending', status: 'PROCESSING', amount: 400, currency: 'INR' },
      { id: 'paid', status: 'COMPLETED', amount: 50, currency: 'USD' },
    ],
  }));
  assert.match(populated, /₹400.*Processing/);
  assert.match(populated, /\$50.*Paid/);
});

test('workspace setup presents the creator path and omits completed setup reminders', () => {
  let progress = { role: 'INFLUENCER', profileReady: true, socialConnected: false, firstApplicationSubmitted: false };
  const { default: Checklist } = compileTsModule(
    path.join(frontendSrc, 'components/onboarding/OnboardingChecklist.tsx'),
    {
      'next/link': ({ children, ...props }) => React.createElement('a', props, children),
      '@/hooks/useApiQuery': { useApiQuery: () => ({ data: progress }) },
    },
  );
  const checklist = require('react-dom/server').renderToStaticMarkup(React.createElement(Checklist));
  assert.match(checklist, /1 of 3/);
  assert.match(checklist, /\/dashboard\/settings#social/);
  assert.doesNotMatch(checklist, /Publish your first campaign/);

  progress = { role: 'BRAND', profileReady: true, firstCampaignPublished: true };
  const reminder = require('react-dom/server').renderToStaticMarkup(React.createElement(Checklist, { compact: true }));
  assert.equal(reminder, '');
});

test('campaign discovery sends its budget and creative filters to the paginated query', () => {
  const { campaignDiscoveryQuery } = compileTsModule(
    path.join(frontendSrc, 'components/dashboard/influencer-views/campaign-discovery/campaign-discovery-query.ts'),
  );
  const query = campaignDiscoveryQuery(
    { category: 'All', budgetRange: '$500 - $1K', minMatchScore: 80, platform: 'Instagram', campaignType: 'Reel / Short' },
    { isVerifiedOnly: true, isEscrowOnly: false, payoutModel: 'Fixed Fee', creatorTier: 'Nano (1K-10K)' },
    '  running  ', 'matchScore', 'USD',
  );
  assert.equal(query.search, 'running');
  assert.deepEqual(query.deliverableTypes, ['reel', 'short']);
  assert.equal(query.minBudget, 500);
  assert.equal(query.maxBudget, 1000);
  assert.equal(query.minFollowers, 1000);
  assert.equal(query.sort, 'BEST_MATCH');
  assert.equal(query.verifiedBrandsOnly, true);
});

test('creator profile reviews display real results or an empty state', () => {
  const { default: Reviews } = compileTsModule(
    path.join(frontendSrc, 'components/dashboard/brand-views/find-influencers/profile/ProfileReviews.tsx'),
  );
  const render = require('react-dom/server').renderToStaticMarkup;
  const state = { isLoading: false, hasError: false };
  assert.match(render(React.createElement(Reviews, state)), /no published brand reviews/);
  const markup = render(React.createElement(Reviews, {
    ...state,
    data: {
      averageRating: 4.5,
      totalReviews: 1,
      reviews: [{ id: 'review', brandName: 'Studio', overallRating: 4.5, comment: 'Clear communication' }],
    },
  }));
  assert.match(markup, /4\.5 \(1\)/);
  assert.match(markup, /Clear communication/);
});
