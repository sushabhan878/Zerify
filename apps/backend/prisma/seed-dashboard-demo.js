/**
 * Connected dashboard fixtures for the requested demo accounts.
 * Run from apps/backend with ZERIFY_DEMO_PASSWORD set:
 *   node prisma/seed-dashboard-demo.js --apply
 *   node prisma/seed-dashboard-demo.js --verify
 * Additive and repeatable: existing fixture records are never reset.
 * Social metrics, submission links and message histories are synthetic.
 * No mail, OAuth requests, payment-provider calls or payouts are triggered.
 */
require('dotenv').config({ path: require('path').join(__dirname, '../.env'), quiet: true });
const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcrypt');
const { createHash } = require('crypto');
const assert = require('node:assert/strict');
const db = new PrismaClient();
const namespace = 'zerify-dashboard-demo-v1';
const id = (key) => {
  const hex = createHash('sha256').update(`${namespace}:${key}`).digest('hex');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-a${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
};
const now = new Date();
const day = (offset) => new Date(now.getTime() + offset * 86400000);
const brandEmail = 'testuser@zerify.in';
const creators = [
  { key: 'test', email: 'testcreator@gmail.com', name: 'Aarav Sharma', handle: 'zerify_demo_aarav', city: 'Mumbai, India', niches: ['Lifestyle', 'Fashion'], followers: 48200, engagement: 5.8, rate: 12000 },
  { key: 'aisha', email: 'demo.aisha@example.com', name: 'Aisha Kapoor', handle: 'zerify_demo_aisha', city: 'Delhi, India', niches: ['Beauty', 'Skincare'], followers: 76500, engagement: 6.2, rate: 18000 },
  { key: 'kabir', email: 'demo.kabir@example.com', name: 'Kabir Mehta', handle: 'zerify_demo_kabir', city: 'Bengaluru, India', niches: ['Technology', 'Lifestyle'], followers: 112000, engagement: 4.9, rate: 22000 },
  { key: 'meera', email: 'demo.meera@example.com', name: 'Meera Iyer', handle: 'zerify_demo_meera', city: 'Chennai, India', niches: ['Fashion', 'Travel'], followers: 34800, engagement: 7.1, rate: 10000 },
  { key: 'rohan', email: 'demo.rohan@example.com', name: 'Rohan Verma', handle: 'zerify_demo_rohan', city: 'Pune, India', niches: ['Fitness', 'Wellness'], followers: 62000, engagement: 5.4, rate: 14000 },
  { key: 'ananya', email: 'demo.ananya@example.com', name: 'Ananya Sen', handle: 'zerify_demo_ananya', city: 'Kolkata, India', niches: ['Food', 'Lifestyle'], followers: 89500, engagement: 6.6, rate: 16000 },
];
const campaigns = [
  { key: 'festive', title: 'Festive Glow - Creator Launch', status: 'OPEN', product: 'Festive Glow Gift Set', industry: 'Beauty & Personal Care', objective: 'PRODUCT_LAUNCH', budget: 180000, start: -10, end: 21, publication: true },
  { key: 'ugc', title: 'Everyday Essentials - UGC Studio', status: 'ACTIVE', product: 'Everyday Essentials Kit', industry: 'Lifestyle', objective: 'UGC_CREATION', budget: 150000, start: -12, end: 18, publication: false },
  { key: 'wellness', title: 'Move More - Wellness Challenge', status: 'OPEN', product: 'Move More Wellness Pack', industry: 'Health & Fitness', objective: 'BRAND_AWARENESS', budget: 120000, start: -8, end: 25, publication: true },
  { key: 'recap', title: 'Autumn Stories - Completed Showcase', status: 'COMPLETED', product: 'Autumn Lifestyle Collection', industry: 'Fashion & Lifestyle', objective: 'SOCIAL_GROWTH', budget: 90000, start: -45, end: -16, publication: true },
  { key: 'holiday', title: 'Holiday Edit - Gifting Collaborations', status: 'OPEN', product: 'Holiday Creator Box', industry: 'Lifestyle', objective: 'SALES_CONVERSIONS', budget: 200000, start: 8, end: 40, publication: true },
  { key: 'draft', title: 'New Year Reset - Planning Draft', status: 'DRAFT', product: 'New Year Reset Kit', industry: 'Health & Fitness', objective: 'PRODUCT_LAUNCH', budget: 160000, start: 45, end: 75, publication: true },
];
// campaign, creator, outcome, initial offer, counter amount (where applicable)
const invitations = [
  ['festive', 'test', 'half', 12000], ['festive', 'aisha', 'complete', 18000],
  ['festive', 'kabir', 'declined', 18000], ['festive', 'meera', 'counter', 9000, 12000],
  ['festive', 'rohan', 'pending', 14000], ['festive', 'ananya', 'review', 16000],
  ['ugc', 'test', 'counter', 10000, 14000], ['ugc', 'kabir', 'revision', 22000],
  ['ugc', 'ananya', 'complete', 16000], ['wellness', 'test', 'declined', 12000],
  ['wellness', 'meera', 'pending', 10000], ['wellness', 'rohan', 'half', 14000],
  ['recap', 'test', 'complete', 12000], ['recap', 'aisha', 'complete', 18000],
  ['holiday', 'test', 'pending', 15000], ['holiday', 'meera', 'counter', 10000, 13000],
  ['holiday', 'rohan', 'declined', 12000],
];
const accepted = (outcome) => ['half', 'complete', 'review', 'revision'].includes(outcome);
const templateSpecs = (campaign) => [
  ['Reel', 'Product introduction reel'], ['Carousel', 'My everyday routine carousel'],
  ['Story', 'Behind the scenes story'], ['Story', 'Community Q&A story'],
].map(([type, title], index) => ({
  id: id(`template:${campaign.key}:${index}`), platform: 'INSTAGRAM', type,
  title, description: `Demo deliverable ${index + 1}: show ${campaign.product} in your own style.`,
  quantity: 1, dueDate: day(campaign.end - 4 + index),
  requiresPreApproval: true, requiresPublication: campaign.publication,
  mandatoryHashtags: ['#Ad', '#ZerifyDemo'], mandatoryMentions: ['@zerify_demo_brand'],
  requiredCta: 'Explore the collection', instructions: 'Synthetic demo brief. Use a clear disclosure and authentic storytelling.',
  revisionLimit: 2, publicationDeadline: day(campaign.end), allowLateSubmission: true,
  maxFileSizeMb: 100, allowedMimeTypes: ['video/mp4', 'image/jpeg', 'image/png'],
}));

async function seed(password) {
  const hash = await bcrypt.hash(password, 10);
  await db.$transaction(async (tx) => {
    // Refuse to take over an unrelated account if an email already exists.
    for (const [email, role] of [[brandEmail, 'BRAND'], ...creators.map((c) => [c.email, 'INFLUENCER'])]) {
      const existing = await tx.user.findUnique({ where: { email } });
      if (existing && (existing.role !== role || !existing.password || !(await bcrypt.compare(password, existing.password)))) {
        throw new Error(`Existing account ${email} does not match these demo credentials; no changes applied.`);
      }
    }
    const brand = await tx.user.upsert({ where: { email: brandEmail }, update: {}, create: {
      id: id('brand-user'), email: brandEmail, name: 'Zerify Demo Brand', role: 'BRAND', password: hash,
      isEmailVerified: true, emailVerifiedAt: day(-60),
      brandProfile: { create: {
        id: id('brand-profile'), companyName: 'Zerify Studio (Demo)', industry: 'Lifestyle', location: 'Mumbai, India',
        website: 'https://example.com/zerify-demo', description: 'Demo lifestyle brand for exploring creator campaigns and collaborations.',
        logoUrl: 'https://api.dicebear.com/9.x/initials/svg?seed=Zerify%20Studio', foundedYear: '2024',
        brandValues: ['Quality', 'Community', 'Transparency'], primaryGoals: ['Brand Awareness', 'Content Creation'],
        targetPlatforms: ['Instagram'], creatorTiers: ['Micro', 'Mid'], creatorLocations: ['India'], currency: 'INR',
        campaignBudget: '100000-250000', campaignFrequency: 'Monthly', completionPercentage: 100, isOnboardingCompleted: true,
        targetAudience: { ageRanges: ['18-24', '25-34'], gender: 'All', locations: ['India'], interests: ['Lifestyle', 'Wellness'] },
      } },
    }, include: { brandProfile: true } });
    assert(brand.brandProfile, 'Brand profile is required');
    const people = {};
    for (const c of creators) {
      const avatar = `https://api.dicebear.com/9.x/initials/svg?seed=${encodeURIComponent(c.name)}`;
      const user = await tx.user.upsert({ where: { email: c.email }, update: {}, create: {
        id: id(`user:${c.key}`), email: c.email, name: c.name, role: 'INFLUENCER', password: hash,
        isEmailVerified: true, emailVerifiedAt: day(-60),
        influencer: { create: {
          id: id(`profile:${c.key}`), handle: `@${c.handle}`, bio: `Demo ${c.niches.join(' & ')} creator. Sharing everyday stories and thoughtful brand collaborations.`,
          location: c.city, phoneCode: '+91', niches: c.niches, contentLanguages: ['English', 'Hindi'],
          collaborationTypes: ['Instagram Reel', 'Story', 'UGC'], minPricePerReel: c.rate, currency: 'INR',
          responseTime: 'Within 24 hours', avatarUrl: avatar, pricingRange: `INR ${c.rate} - ${c.rate + 8000}`,
          totalFollowers: c.followers, totalReach: c.followers * 3, avgEngagementRate: c.engagement,
          completionPercentage: 100, isOnboardingCompleted: true,
        } },
      }, include: { influencer: true } });
      assert(user.influencer, `Missing creator profile for ${c.email}`);
      const social = await tx.socialAccount.upsert({ where: { userId_platform_platformUserId: {
        userId: user.id, platform: 'INSTAGRAM', platformUserId: `${namespace}:${c.key}`,
      } }, update: {}, create: {
        id: id(`social:${c.key}`), userId: user.id, platform: 'INSTAGRAM', platformUserId: `${namespace}:${c.key}`,
        username: c.handle, handle: `@${c.handle}`, avatar, followerCount: c.followers, engagementRate: c.engagement,
        profileUrl: `https://www.instagram.com/${c.handle}/`, isVerified: false,
        accessToken: 'demo-placeholder-no-oauth-token', status: 'CONNECTED', tokenStatus: 'EXPIRED', refreshMethod: 'NONE',
        customData: { isDemo: true, skipSync: true, seedNamespace: namespace },
        metadata: { create: { username: c.handle, displayName: c.name, avatarUrl: avatar,
          bio: 'Synthetic demo creator account', country: 'India', followerCount: c.followers,
          followingCount: 450, mediaCount: 120, category: c.niches[0], isVerified: false,
          profileUrl: `https://www.instagram.com/${c.handle}/` } },
      } });
      people[c.key] = { ...c, userId: user.id, profileId: user.influencer.id, socialId: social.id, avatar };
    }
    console.log('Prepared brand and six creator profiles.');
    for (const c of campaigns) {
      const templates = templateSpecs(c);
      const campaign = await tx.campaign.upsert({ where: { slug: `zerify-demo-${c.key}` }, update: {}, create: {
        id: id(`campaign:${c.key}`), brandProfileId: brand.brandProfile.id, title: c.title, slug: `zerify-demo-${c.key}`,
        description: `Demo campaign: ${c.title}. Create relatable content featuring ${c.product}. All campaign activity and deliverable links in this fixture are synthetic.`,
        status: c.status, industry: c.industry, objective: [c.objective], platforms: ['INSTAGRAM'],
        coverImageUrl: `https://images.unsplash.com/photo-${c.key === 'wellness' ? '1517836357463-d25dfeac3438' : '1607082348824-0a96f2a4b9da'}?auto=format&fit=crop&w=1200&q=80`,
        budgetTotalAmount: c.budget, budgetCurrency: 'INR', budgetPaymentModel: 'NEGOTIABLE',
        budgetMinPerInfluencer: 8000, budgetMaxPerInfluencer: 25000, targetParticipants: c.key === 'recap' ? 2 : 6,
        maxParticipants: 8, autoCloseWhenFilled: false, startDate: day(c.start), endDate: day(c.end),
        publishedAt: c.status === 'DRAFT' ? null : day(c.start - 7),
        applicationDeadline: day(c.status === 'COMPLETED' ? -35 : c.start > 0 ? c.start - 1 : 7),
        completedAt: c.status === 'COMPLETED' ? day(-15) : null, createdAt: day(c.start - 10),
        contentGuidelines: { description: 'Natural light, authentic storytelling, and clear paid partnership disclosure.', requiredHashtags: ['#Ad', '#ZerifyDemo'], requiredMentions: ['@zerify_demo_brand'], requiredCtas: ['Explore the collection'] },
        product: { create: { productName: c.product, productType: 'PHYSICAL', landingPageUrl: 'https://example.com/zerify-demo', hasFreeProduct: true, freeProductValue: 2500, productInstructions: 'Demo product for campaign walkthroughs.' } },
        requirement: { create: { minFollowers: 10000, minEngagementRate: 2, targetCountries: ['India'], targetLanguages: ['English', 'Hindi'], targetAgeGroup: ['18-24', '25-34'], strictEligibility: false } },
        deliverables: { create: templates },
      } });
      assert.equal(campaign.brandProfileId, brand.brandProfile.id, `Slug collision: ${c.key}`);
      c.record = campaign;
      c.templates = await tx.campaignDeliverable.findMany({ where: { campaignId: campaign.id }, orderBy: { id: 'asc' } });
      // Keep fixture order stable even though UUIDs do not sort by template index.
      c.templates.sort((a, b) => templates.findIndex(t => t.id === a.id) - templates.findIndex(t => t.id === b.id));
    }
    console.log('Prepared six campaigns and their deliverable templates.');
    for (const [campaignKey, creatorKey, outcome, amount, counter] of invitations) {
      const c = campaigns.find((item) => item.key === campaignKey);
      const p = people[creatorKey];
      const key = `${campaignKey}:${creatorKey}`;
      const active = accepted(outcome);
      const sentAt = day(c.start > 0 ? -2 : c.start + 1);
      const respondedAt = new Date(sentAt.getTime() + 86400000);
      const workAt = new Date(respondedAt.getTime() + 3600000);
      const submittedAt = new Date(workAt.getTime() + 86400000);
      const reviewedAt = new Date(submittedAt.getTime() + 86400000);
      const publishedAt = new Date(reviewedAt.getTime() + 3600000);
      const verifiedAt = new Date(publishedAt.getTime() + 3600000);
      const application = await tx.campaignApplication.upsert({ where: { campaignId_socialAccountId: { campaignId: c.record.id, socialAccountId: p.socialId } }, update: {}, create: {
        id: id(`application:${key}`), campaignId: c.record.id, influencerProfileId: p.profileId, socialAccountId: p.socialId,
        status: active ? 'OFFER_ACCEPTED' : outcome === 'declined' ? 'OFFER_DECLINED' : outcome === 'counter' ? 'UNDER_REVIEW' : 'OFFER_SENT',
        proposedAmount: counter || amount, proposedCurrency: 'INR',
        applicationMessage: outcome === 'counter' ? `My rate is INR ${counter}, including concept, shooting and two revision rounds.` : 'Direct invitation from Zerify Studio (Demo).',
        reviewNotes: outcome === 'counter' ? 'COUNTER_OFFER' : 'DIRECT_INVITE', submittedAt: sentAt, createdAt: sentAt,
        reviewedBy: brand.id, reviewedAt: respondedAt,
        profileSnapshot: { displayName: p.name, username: p.handle, platform: 'INSTAGRAM', avatarUrl: p.avatar, followersCount: p.followers, engagementRate: p.engagement, categories: p.niches, location: { location: p.city } },
      } });
      const terms = { campaignTitle: c.title, platforms: ['INSTAGRAM'], deliverables: JSON.parse(JSON.stringify(c.templates)), budgetPaymentModel: 'FIXED', compensationAmount: amount, currency: 'INR', startDate: day(c.start).toISOString(), endDate: day(c.end).toISOString(),
        ...(counter ? { isCounterOffer: true, counterBy: 'INFLUENCER', counterRate: counter, counterCurrency: 'INR', originalRate: amount, counterNotes: `Proposing INR ${counter} to cover concept, production and revisions.`, counterAt: respondedAt.toISOString() } : {}) };
      const offer = await tx.campaignOffer.upsert({ where: { id: id(`offer:${key}`) }, update: {}, create: {
        id: id(`offer:${key}`), campaignId: c.record.id, applicationId: application.id, influencerProfileId: p.profileId,
        status: active ? 'ACCEPTED' : outcome === 'declined' ? 'DECLINED' : 'PENDING',
        compensationAmount: amount, compensationCurrency: 'INR', compensationPaymentModel: 'FIXED',
        startDate: day(c.start), endDate: day(c.end), responseDeadline: day(c.status === 'COMPLETED' ? -38 : 7),
        termsSnapshot: terms, customNotes: `Hi ${p.name.split(' ')[0]}, we'd love your take on ${c.product}. This is a demo invitation.`,
        sentBy: brand.id, sentAt, respondedAt: active || outcome === 'declined' ? respondedAt : null, createdAt: sentAt,
      } });
      if (active) {
        const participant = await tx.campaignParticipant.upsert({ where: { offerId: offer.id }, update: {}, create: {
          id: id(`participant:${key}`), campaignId: c.record.id, influencerProfileId: p.profileId,
          socialAccountId: p.socialId, applicationId: application.id, offerId: offer.id,
          status: outcome === 'complete' ? 'PARTICIPANT_COMPLETED' : 'PARTICIPANT_ACTIVE',
          agreedAmount: amount, agreedCurrency: 'INR', agreedPaymentModel: 'FIXED', allocationStatus: 'PENDING',
          joinedAt: respondedAt, startedAt: workAt, completedAt: outcome === 'complete' ? verifiedAt : null,
        } });
        for (let index = 0; index < c.templates.length; index++) {
          const t = c.templates[index];
          const done = outcome === 'complete' || (outcome !== 'review' && index < 2) || (outcome === 'review' && index === 0);
          const status = done ? (c.publication ? 'VERIFIED' : 'APPROVED') :
            index === 2 ? (outcome === 'revision' ? 'REVISION_REQUESTED' : 'SUBMITTED') :
              outcome === 'review' ? 'READY_TO_PUBLISH' : 'IN_PROGRESS';
          const hasSubmission = status !== 'IN_PROGRESS';
          const approved = done || status === 'READY_TO_PUBLISH';
          const revisionRequested = status === 'REVISION_REQUESTED';
          const requirements = { requiresPreApproval: t.requiresPreApproval, requiresPublication: t.requiresPublication,
            allowLateSubmission: t.allowLateSubmission, publicationDeadline: t.publicationDeadline.toISOString(),
            maxFileSizeMb: t.maxFileSizeMb, allowedMimeTypes: t.allowedMimeTypes,
            mandatoryHashtags: t.mandatoryHashtags, mandatoryMentions: t.mandatoryMentions,
            requiredCta: t.requiredCta, instructions: t.instructions };
          const url = `https://example.com/zerify-demo/deliverables/${key.replace(':', '-')}/${index + 1}`;
          const postUrl = t.type === 'Story' ? `https://www.instagram.com/stories/${p.handle}/${1000000 + index}/` : `https://www.instagram.com/${t.type === 'Reel' ? 'reel' : 'p'}/DEMO_${campaignKey}_${creatorKey}_${index}/`;
          const deliverableId = id(`deliverable:${key}:${index}`);
          await tx.participantDeliverable.upsert({ where: { id: deliverableId }, update: {}, create: {
            id: deliverableId, campaignId: c.record.id, participantId: participant.id,
            platform: t.platform, type: t.type, title: t.title, description: t.description, quantity: 1, dueDate: t.dueDate,
            status, requirements, version: hasSubmission ? 1 : 0, revisionCount: revisionRequested ? 1 : 0,
            contentUrls: hasSubmission ? [url] : [], submittedAt: hasSubmission ? submittedAt : null,
            submissionNotes: hasSubmission ? 'Demo submission link. Please review the story flow and product placement.' : null,
            reviewStatus: hasSubmission ? approved ? 'APPROVED' : revisionRequested ? 'REVISION_REQUESTED' : 'PENDING' : null,
            reviewedBy: approved || revisionRequested ? brand.id : null, reviewedAt: approved || revisionRequested ? reviewedAt : null,
            reviewComments: approved ? 'Approved. The concept and disclosure meet the demo brief.' : revisionRequested ? 'Please show the product clearly in the first three seconds and add the campaign hashtag.' : null,
            publishedUrl: done && c.publication ? postUrl : null, publishedAt: done && c.publication ? publishedAt : null,
            verifiedAt: done && c.publication ? verifiedAt : null, verifiedBy: done && c.publication ? brand.id : null,
            verificationStatus: done && c.publication ? 'VERIFIED_MANUALLY' : null,
            ...(hasSubmission ? { revisions: { create: {
              id: id(`revision:${key}:${index}`), version: 1, submittedBy: p.userId, submissionType: 'LINK',
              files: [url], isFinal: approved, status: approved ? 'APPROVED' : revisionRequested ? 'REVISION_REQUESTED' : 'SUBMITTED',
              notes: 'Synthetic demo submission; example.com is a placeholder.', caption: `My take on ${c.product}. #Ad #ZerifyDemo`,
              reviewedBy: approved || revisionRequested ? brand.id : null, reviewedAt: approved || revisionRequested ? reviewedAt : null,
              reviewComments: revisionRequested ? 'Show the product in the opening three seconds.' : approved ? 'Approved for the demo brief.' : null,
              createdAt: submittedAt,
            } } } : {}),
            events: { create: [
              { actorId: p.userId, actorRole: 'INFLUENCER', eventType: 'CAMPAIGN_STARTED', previousState: 'PENDING', newState: 'IN_PROGRESS', createdAt: workAt },
              ...(hasSubmission ? [{ actorId: p.userId, actorRole: 'INFLUENCER', eventType: 'DELIVERABLE_SUBMITTED', previousState: 'IN_PROGRESS', newState: 'SUBMITTED', createdAt: submittedAt }] : []),
              ...(approved || revisionRequested ? [{ actorId: brand.id, actorRole: 'BRAND', eventType: approved ? 'SUBMISSION_APPROVED' : 'SUBMISSION_REVISION_REQUESTED', previousState: 'SUBMITTED', newState: approved ? (c.publication ? 'READY_TO_PUBLISH' : 'APPROVED') : 'REVISION_REQUESTED', createdAt: reviewedAt }] : []),
              ...(done && c.publication ? [
                { actorId: p.userId, actorRole: 'INFLUENCER', eventType: 'PUBLICATION_SUBMITTED', previousState: 'READY_TO_PUBLISH', newState: 'PUBLISHED', metadata: { url: postUrl }, createdAt: publishedAt },
                { actorId: brand.id, actorRole: 'BRAND', eventType: 'PUBLICATION_VERIFIED_MANUALLY', previousState: 'PUBLISHED', newState: 'VERIFIED', metadata: { url: postUrl }, createdAt: verifiedAt },
              ] : []),
            ] },
          } });
        }
        if (outcome === 'complete') {
          const completedDeals = invitations.filter(([ck, pk, o]) => pk === creatorKey && o === 'complete');
          await tx.influencerBrandPartner.upsert({ where: { influencerProfileId_brandProfileId: { influencerProfileId: p.profileId, brandProfileId: brand.brandProfile.id } }, update: {}, create: {
            influencerProfileId: p.profileId, brandProfileId: brand.brandProfile.id,
            relationshipTag: completedDeals.length > 1 ? 'REPEAT_SPONSOR' : 'COMPLETED',
            totalDeals: completedDeals.length, totalPaid: 0, lastWorked: verifiedAt,
            contactPerson: 'Zerify Demo Brand', pastCampaignsList: completedDeals.map(([ck]) => campaigns.find(campaign => campaign.key === ck).title),
            notes: 'Demo collaborations only. No real payout has been made.',
          } });
        }
      }
      const messages = [{ senderId: null, type: 'SYSTEM', content: `Brand sent a demo collaboration invitation for "${c.title}" (INR ${amount}).`, systemEvent: 'COLLABORATION_OFFER_SENT', createdAt: sentAt }];
      if (active) {
        messages.push(
          { senderId: null, type: 'SYSTEM', content: `${p.name} accepted the offer. The collaboration is now active.`, systemEvent: 'COLLABORATION_OFFER_ACCEPTED', createdAt: respondedAt },
          { senderId: brand.id, type: 'TEXT', content: `Hi ${p.name.split(' ')[0]}! Excited to work together on ${c.title}. Please check the brief and the four deliverables.`, createdAt: workAt },
          { senderId: p.userId, type: 'TEXT', content: 'Thanks! I have reviewed the brief. I will start with the product introduction and share a natural, everyday concept.', createdAt: new Date(workAt.getTime() + 1800000) },
          { senderId: brand.id, type: 'TEXT', content: 'Sounds good. Please keep the opening hook clear and include #Ad and #ZerifyDemo.', createdAt: new Date(workAt.getTime() + 3600000) },
          { senderId: p.userId, type: 'TEXT', content: 'The first two deliverables are ready. I have added the demo submission links for your review.', createdAt: submittedAt },
          { senderId: brand.id, type: 'TEXT', content: outcome === 'revision' ? 'The first two are approved. Please revise the third deliverable to show the product in the opening three seconds.' : 'Reviewed and approved the first two. The storytelling looks great!', createdAt: reviewedAt },
          { senderId: p.userId, type: 'TEXT', content: outcome === 'complete' ? 'All four deliverables are complete. Thank you for the collaboration!' : outcome === 'revision' ? 'I will update the third deliverable with a clearer product shot and send the revised version tomorrow.' : 'Thanks for the feedback! I am working on the remaining deliverables and will share the next update shortly.', createdAt: verifiedAt },
        );
      } else if (outcome === 'counter') {
        messages.push({ senderId: null, type: 'SYSTEM', content: `${p.name} submitted a counter offer of INR ${counter}.`, systemEvent: 'COLLABORATION_COUNTER_OFFER', createdAt: respondedAt },
          { senderId: p.userId, type: 'TEXT', content: `Thank you for the invitation! Could we agree on INR ${counter}? That includes concept development, production and two revision rounds.`, createdAt: new Date(respondedAt.getTime() + 600000) });
      } else if (outcome === 'declined') {
        messages.push({ senderId: p.userId, type: 'TEXT', content: 'Thank you for thinking of me. I need to decline this invitation because of an existing campaign commitment. I would love to connect for a future launch.', createdAt: respondedAt });
      }
      const conversationId = id(`conversation:${key}`);
      const rows = messages.map((message, index) => ({ ...message, id: id(`message:${key}:${index}`), sequenceNumber: index + 1,
        clientMessageId: `${namespace}:${key}:${index}`, metadata: { isDemo: true, campaignId: c.record.id, applicationId: application.id, offerId: offer.id } }));
      const last = rows[rows.length - 1];
      const lastBrandMessage = [...rows].reverse().find(message => message.senderId === brand.id) || rows[0];
      const brandRead = active ? rows[rows.length - 2] : rows[0];
      await tx.conversation.upsert({ where: { applicationId: application.id }, update: {}, create: {
        id: conversationId, type: 'COLLABORATION', createdById: brand.id, campaignId: c.record.id, applicationId: application.id,
        messageSequence: rows.length, lastMessageId: last.id, lastMessageAt: last.createdAt, createdAt: sentAt,
        participants: { create: [
          { userId: brand.id, userType: 'BRAND', joinedAt: sentAt, lastReadMessageId: brandRead.id, lastReadAt: brandRead.createdAt,
            unreadCount: rows.filter(message => message.sequenceNumber > brandRead.sequenceNumber && message.senderId !== brand.id).length },
          { userId: p.userId, userType: 'INFLUENCER', joinedAt: sentAt, lastReadMessageId: active ? last.id : lastBrandMessage.id,
            lastReadAt: active ? last.createdAt : lastBrandMessage.createdAt, unreadCount: 0 },
        ] }, messages: { create: rows },
      } });
      console.log(`Prepared ${campaignKey} / ${creatorKey}: ${outcome}.`);
    }
    for (const key of ['test', 'aisha', 'meera', 'ananya']) {
      await tx.savedCreator.upsert({ where: { brandProfileId_influencerId: { brandProfileId: brand.brandProfile.id, influencerId: people[key].profileId } }, update: {},
        create: { brandProfileId: brand.brandProfile.id, influencerId: people[key].profileId } });
    }
    // Two additional campaign applicants make the campaign-specific shortlist useful too.
    const holiday = campaigns.find(c => c.key === 'holiday');
    for (const key of ['aisha', 'ananya']) {
      const p = people[key];
      await tx.campaignApplication.upsert({ where: { campaignId_socialAccountId: { campaignId: holiday.record.id, socialAccountId: p.socialId } }, update: {}, create: {
        id: id(`shortlist:${key}`), campaignId: holiday.record.id, influencerProfileId: p.profileId, socialAccountId: p.socialId,
        status: 'SHORTLISTED', applicationMessage: 'I would love to create a thoughtful holiday gifting story for this collection.',
        proposedAmount: p.rate, proposedCurrency: 'INR', contentIdea: 'A gift guide with everyday moments and an unboxing sequence.',
        reviewedBy: brand.id, reviewedAt: day(-1), reviewNotes: 'Strong creative fit. Shortlisted for the next invitation round.',
        profileSnapshot: { displayName: p.name, username: p.handle, platform: 'INSTAGRAM', avatarUrl: p.avatar, followersCount: p.followers, engagementRate: p.engagement, categories: p.niches },
      } });
    }
  }, { maxWait: 20000, timeout: 360000 });
}

async function verify(password) {
  const users = await db.user.findMany({ where: { email: { in: [brandEmail, ...creators.map(c => c.email)] } } });
  assert.equal(users.length, 7);
  for (const user of users) assert(await bcrypt.compare(password, user.password), `Password mismatch for ${user.email}`);
  const records = await db.campaign.findMany({ where: { slug: { in: campaigns.map(c => `zerify-demo-${c.key}`) } },
    include: { applications: { include: { offers: true } }, participants: { include: { deliverables: { include: { revisions: true, events: true } } } },
      conversations: { include: { messages: { orderBy: { sequenceNumber: 'asc' } }, participants: true } }, deliverables: true } });
  assert.equal(records.length, 6);
  const counts = { users: users.length, campaigns: records.length, invitations: 0, accepted: 0, declined: 0, counterOffers: 0, pending: 0,
    activeCollaborations: 0, completedCollaborations: 0, deliverables: 0, completedDeliverables: 0, conversations: 0, messages: 0 };
  const states = {};
  for (const campaign of records) {
    assert.equal(campaign.deliverables.length, 4);
    for (const application of campaign.applications) {
      for (const offer of application.offers) {
        counts.invitations++;
        counts[offer.status === 'ACCEPTED' ? 'accepted' : offer.status === 'DECLINED' ? 'declined' : offer.termsSnapshot?.isCounterOffer ? 'counterOffers' : 'pending']++;
        if (offer.status === 'ACCEPTED') assert.equal(application.status, 'OFFER_ACCEPTED');
        if (offer.status === 'DECLINED') assert.equal(application.status, 'OFFER_DECLINED');
        if (offer.termsSnapshot?.isCounterOffer) { assert.equal(application.status, 'UNDER_REVIEW'); assert.equal(offer.status, 'PENDING'); }
      }
    }
    for (const participant of campaign.participants) {
      assert.equal(participant.deliverables.length, 4);
      let complete = 0;
      for (const deliverable of participant.deliverables) {
        counts.deliverables++;
        states[deliverable.status] = (states[deliverable.status] || 0) + 1;
        assert(deliverable.events.length > 0);
        if (deliverable.version) assert.equal(deliverable.revisions[0].version, deliverable.version);
        if (deliverable.status === 'VERIFIED') { assert(deliverable.publishedUrl); assert(deliverable.verifiedBy); complete++; }
        if (deliverable.status === 'APPROVED' && !deliverable.requirements.requiresPublication) complete++;
      }
      counts.completedDeliverables += complete;
      if (participant.status === 'PARTICIPANT_COMPLETED') { counts.completedCollaborations++; assert.equal(complete, 4); }
      else { counts.activeCollaborations++; assert(complete < 4); }
    }
    for (const conversation of campaign.conversations) {
      counts.conversations++; counts.messages += conversation.messages.length;
      assert.equal(conversation.participants.length, 2);
      assert.equal(conversation.messageSequence, conversation.messages.length);
      assert.equal(conversation.lastMessageId, conversation.messages.at(-1).id);
      conversation.messages.forEach((m, index) => assert.equal(m.sequenceNumber, index + 1));
    }
  }
  assert.equal(counts.invitations, 17); assert.equal(counts.accepted, 8); assert.equal(counts.declined, 3);
  assert.equal(counts.counterOffers, 3); assert.equal(counts.pending, 3);
  assert.equal(counts.activeCollaborations, 4); assert.equal(counts.completedCollaborations, 4);
  assert.equal(counts.conversations, 17); assert.equal(counts.deliverables, 32);
  const brand = await db.brandProfile.findUnique({ where: { userId: users.find(u => u.email === brandEmail).id } });
  const saved = await db.savedCreator.count({ where: { brandProfileId: brand.id } });
  const shortlisted = await db.campaignApplication.count({ where: { campaignId: { in: records.map(c => c.id) }, status: 'SHORTLISTED' } });
  assert.equal(saved, 4); assert.equal(shortlisted, 2);
  console.log(JSON.stringify({ counts: { ...counts, savedCreators: saved, shortlistedApplications: shortlisted }, deliverableStates: states,
    credentialsVerified: users.map(u => ({ email: u.email, role: u.role })),
    campaigns: records.map(c => ({ title: c.title, status: c.status, participants: c.participants.length })) }, null, 2));
}

(async () => {
  const password = process.env.ZERIFY_DEMO_PASSWORD;
  if (!password || password.length < 8) throw new Error('Set ZERIFY_DEMO_PASSWORD (at least 8 characters).');
  if (process.argv.includes('--apply')) await seed(password);
  else if (!process.argv.includes('--verify')) throw new Error('Pass --apply to create fixtures, or --verify to inspect them.');
  await verify(password);
})().catch(error => { console.error(error.message); process.exitCode = 1; }).finally(() => db.$disconnect());
