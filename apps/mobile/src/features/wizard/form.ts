import { CampaignService, type CampaignItem } from '@/services/campaign.service';

/** Values as the person typed them; `payloadOf` turns them into what the API accepts. */
export type Form = Record<string, any>;
export const MAX_FILE_MB = 100;
export const STEPS = ['Basics', 'Product', 'Creators', 'Deliverables', 'Budget', 'Places', 'Review'];

const IMAGES = ['image/jpeg', 'image/png', 'image/webp'];
const VIDEOS = ['video/mp4', 'video/quicktime'];
export const FILE_TYPES = [{ value: 'both', label: 'Images and video', types: [...IMAGES, ...VIDEOS] }, { value: 'images', label: 'Images only', types: IMAGES }, { value: 'videos', label: 'Video only', types: VIDEOS }];
export const newDeliverable = (): Form => ({ type: '', quantity: 1, revisionLimit: 2, requiredCta: '', mandatoryHashtags: [], instructions: '', requiresPreApproval: true, requiresPublication: true, allowLateSubmission: true, maxFileSizeMb: MAX_FILE_MB, allowedMimeTypes: FILE_TYPES[0].types });
export const NEW_CAMPAIGN: Form = {
  title: '', industry: '', objective: [], description: '', coverImageUrl: '', productType: '', productName: '', landingPageUrl: '', hasFreeProduct: false, freeProductValue: '', shippingDetails: '', productInstructions: '',
  platforms: [], requirements: { strictEligibility: false, social: { minFollowers: '', minEngagementRate: '', verifiedOnly: false }, influencer: { countries: [] } },
  deliverables: [newDeliverable()], budgetPaymentModel: 'FIXED', budgetCurrency: 'INR', budgetTotalAmount: '', budgetMinPerInfluencer: '', budgetMaxPerInfluencer: '', performanceMetric: '', performanceRate: '', barterItems: '', shippingCovered: false,
  targetParticipants: '', maxParticipants: '', autoCloseWhenFilled: false, contentGuidelines: {}, applicationDeadline: '', startDate: '', endDate: '',
};

const SCALARS = ['title', 'objective', 'description', 'industry', 'coverImageUrl', 'platforms', 'budgetPaymentModel', 'budgetCurrency', 'budgetTotalAmount', 'budgetMinPerInfluencer', 'budgetMaxPerInfluencer', 'performanceMetric', 'performanceRate', 'barterItems', 'shippingCovered', 'targetParticipants', 'maxParticipants', 'autoCloseWhenFilled', 'contentGuidelines'];
const PRODUCT = ['productName', 'productType', 'hasFreeProduct', 'freeProductValue', 'shippingDetails', 'productInstructions', 'landingPageUrl'];
const DELIVERABLE = ['platform', 'type', 'title', 'description', 'quantity', 'dueDate', 'requiredCta', 'mandatoryHashtags', 'mandatoryMentions', 'instructions', 'revisionLimit', 'requiresPreApproval', 'requiresPublication', 'allowLateSubmission', 'publicationDeadline', 'maxFileSizeMb', 'allowedMimeTypes'];
const DATES = ['applicationDeadline', 'startDate', 'endDate'];
const NUMBERS = ['budgetTotalAmount', 'budgetMinPerInfluencer', 'budgetMaxPerInfluencer', 'targetParticipants', 'maxParticipants', 'freeProductValue', 'performanceRate'];
const TEXTS = ['industry', 'productType', 'productName', 'landingPageUrl', 'coverImageUrl', 'performanceMetric', 'barterItems', 'shippingDetails', 'productInstructions', 'budgetPaymentModel', ...DATES];
export const blank = (value: unknown) => value === undefined || value === null || (typeof value === 'string' && !value.trim());

/** A saved campaign as form values. Database identities never enter the form. */
export function formOf(campaign: CampaignItem): Form {
  const source = campaign as unknown as Form;
  const form: Form = { ...NEW_CAMPAIGN };
  SCALARS.forEach((key) => { if (source[key] != null) form[key] = source[key]; });
  if (!Array.isArray(form.objective)) form.objective = form.objective ? [form.objective] : [];
  PRODUCT.forEach((key) => { if (source.product?.[key] != null) form[key] = source.product[key]; });
  DATES.forEach((key) => { form[key] = source[key]?.slice(0, 10) || ''; });
  const rules = source.requirement;
  form.requirements = {
    strictEligibility: rules?.strictEligibility ?? false,
    social: { minFollowers: rules?.minFollowers ?? '', minEngagementRate: rules?.minEngagementRate ?? '', verifiedOnly: rules?.verifiedOnly ?? false },
    influencer: { countries: rules?.targetCountries ?? [], genders: rules?.targetGenders ?? [], languages: rules?.targetLanguages ?? [] },
    audience: { countries: rules?.audienceCountries ?? [], targetAgeGroup: rules?.targetAgeGroup ?? [] },
  };
  form.deliverables = (source.deliverables ?? []).map((item: Form) => Object.fromEntries(DELIVERABLE.filter((key) => item[key] != null).map((key) => [key, ['dueDate', 'publicationDeadline'].includes(key) ? String(item[key]).slice(0, 10) : item[key]])));
  return form;
}

/** Blank answers are left out, and numbers are sent as numbers. */
export function payloadOf(form: Form, editing = false): Form {
  const payload: Form = { ...form, title: form.title.trim() };
  NUMBERS.forEach((key) => { if (blank(payload[key])) delete payload[key]; else payload[key] = Number(payload[key]); });
  // Without its own limit, hiring stops at the number of creators wanted. The server refuses to publish without one.
  if (payload.maxParticipants === undefined && payload.targetParticipants) payload.maxParticipants = payload.targetParticipants;
  TEXTS.forEach((key) => { if (blank(payload[key])) delete payload[key]; });
  if (!payload.objective?.length) delete payload.objective;
  payload.deliverables = form.deliverables.filter((item: Form) => item.type).map((item: Form) => {
    const next: Form = { ...item, quantity: Number(item.quantity) || 1, revisionLimit: Number(item.revisionLimit) || 0, maxFileSizeMb: Math.min(MAX_FILE_MB, Number(item.maxFileSizeMb) || MAX_FILE_MB) };
    ['dueDate', 'publicationDeadline'].forEach((key) => { if (blank(next[key])) { if (editing) next[key] = null; else delete next[key]; } });
    return next;
  });
  const { social, influencer, ...rules } = form.requirements;
  const limits: Form = { verifiedOnly: !!social.verifiedOnly };
  ['minFollowers', 'minEngagementRate'].forEach((key) => { if (!blank(social[key])) limits[key] = Number(social[key]); });
  payload.requirements = { ...rules, social: limits, ...(influencer?.countries?.length ? { influencer } : {}) };
  return payload;
}

/** Only what changed since `baseline`. A cleared answer is sent as null, so the server clears it too. */
export function changesOf(form: Form, baseline: Form): Form {
  const payload = payloadOf(form, true);
  const changes: Form = {};
  Object.keys(form).forEach((key) => { if (JSON.stringify(form[key]) !== JSON.stringify(baseline[key])) changes[key] = payload[key] === undefined ? null : payload[key]; });
  if ('targetParticipants' in changes && blank(form.maxParticipants)) changes.maxParticipants = payload.maxParticipants ?? null;
  if (changes.requirements) {
    const { social } = form.requirements;
    const orNull = (value: unknown) => (blank(value) ? null : Number(value));
    changes.requirements = { ...form.requirements, social: { ...social, minFollowers: orNull(social.minFollowers), minEngagementRate: orNull(social.minEngagementRate) } };
  }
  return changes;
}

/** Creates the draft once. Saving again, or publishing after a failure, updates that same draft. */
export function createSaver(api: Pick<typeof CampaignService, 'createCampaign' | 'updateCampaign'>, existing?: { campaign: CampaignItem; form: Form }) {
  let saved = existing;
  return {
    get title() { return saved?.form.title.trim().toLowerCase(); },
    async save(form: Form): Promise<CampaignItem> {
      if (!saved) saved = { campaign: await api.createCampaign(payloadOf(form)), form };
      else {
        const changes = changesOf(form, saved.form);
        if (Object.keys(changes).length) saved = { campaign: await api.updateCampaign(saved.campaign.id, changes), form };
      }
      return saved.campaign;
    },
  };
}
