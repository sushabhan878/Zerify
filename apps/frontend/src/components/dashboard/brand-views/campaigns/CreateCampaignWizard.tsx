'use client';

import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { X, ArrowRight, Sparkles } from 'lucide-react';
import CampaignWizardStepIndicator from './CampaignWizardStepIndicator';
import BasicInfoStep from './steps/BasicInfoStep';
import ProductServiceStep from './steps/ProductServiceStep';
import RequirementsStep from './steps/RequirementsStep';
import DeliverablesStep from './steps/DeliverablesStep';
import BudgetStep from './steps/BudgetStep';
import SlotsStep from './steps/SlotsStep';
import ReviewPublishStep from './steps/ReviewPublishStep';
import { CampaignItem, CampaignService } from '@/services/campaign.service';
import { useToast } from '@/components/ui/Toast';
import { useCurrency } from '@/context/CurrencyContext';
import { campaignToForm, campaignEditPayload, createDraftSaver } from './campaign-form';

const STEPS = [
  { id: 1, label: 'Basic Info', description: 'Brief & objectives' },
  { id: 2, label: 'Product / Service', description: 'Offering & assets' },
  { id: 3, label: 'Creator Profile', description: 'Requirements & fit' },
  { id: 4, label: 'Deliverables', description: 'Required assets' },
  { id: 5, label: 'Budget', description: 'Escrow & payouts' },
  { id: 6, label: 'Slots & Guidelines', description: 'Capacity limits' },
  { id: 7, label: 'Review', description: 'Publish campaign' },
];

interface CreateCampaignWizardProps {
  onClose: () => void;
  onSuccess: (campaign: any) => void;
  existingCampaigns?: CampaignItem[];
  initialCampaign?: CampaignItem;
}

export default function CreateCampaignWizard({
  onClose,
  onSuccess,
  existingCampaigns,
  initialCampaign,
}: CreateCampaignWizardProps) {
  const { currency: userCurrency } = useCurrency();
  const { toastError, toastSuccess } = useToast();
  const [mounted, setMounted] = useState(false);
  const [currentStep, setCurrentStep] = useState(1);
  const [isSavingDraft, setIsSavingDraft] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);
  const [draftSaver] = useState(() => createDraftSaver(CampaignService));
  const saving = useRef(false);
  const [existingCampaignNames, setExistingCampaignNames] = useState<string[]>(() => {
    if (existingCampaigns && existingCampaigns.length > 0) {
      return existingCampaigns.filter((c) => c.id !== initialCampaign?.id).map((c) => (c.title || '').trim().toLowerCase()).filter(Boolean);
    }
    return [];
  });

  useEffect(() => {
    if (!existingCampaigns || existingCampaigns.length === 0) {
      CampaignService.getBrandCampaigns()
        .then((camps) => {
          if (Array.isArray(camps)) {
            setExistingCampaignNames(camps.filter((c) => c.id !== initialCampaign?.id).map((c) => (c.title || '').trim().toLowerCase()).filter(Boolean));
          }
        })
        .catch(() => {});
    }
  }, [existingCampaigns, initialCampaign?.id]);

  useEffect(() => {
    setMounted(true);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  const [formData, setFormData] = useState<any>(() => ({
    title: '',
    objective: [],
    description: '',
    industry: '',
    productName: '',
    productType: '',
    hasFreeProduct: false,
    freeProductValue: '',
    shippingDetails: '',
    productInstructions: '',
    landingPageUrl: '',
    coverImageUrl: '',
    platforms: [],
    budgetPaymentModel: '',
    budgetCurrency: 'INR',
    budgetTotalAmount: '',
    budgetMinPerInfluencer: '',
    budgetMaxPerInfluencer: '',
    performanceMetric: '',
    performanceRate: '',
    barterItems: '',
    shippingCovered: false,
    targetParticipants: '',
    maxParticipants: '',
    autoCloseWhenFilled: false,
    requirements: {
      strictEligibility: false,
      social: {},
      influencer: {},
    },
    deliverables: [],
    contentGuidelines: {
      referenceUrls: [],
      assetUrls: [],
      moodboardUrl: '',
    },
    ...campaignToForm(initialCampaign),
  }));
  const [baseline] = useState(() => formData);

  const handleFieldChange = (field: string, val: any) => {
    setFormData((prev: any) => ({ ...prev, [field]: val }));
  };

  const validateStep = (stepNumber: number): { isValid: boolean; error: string | null } => {
    switch (stepNumber) {
      case 1: {
        const titleTrimmed = (formData.title || '').trim();
        if (!titleTrimmed) {
          return { isValid: false, error: 'Campaign Name is required (*).' };
        }
        if (
          existingCampaignNames.length > 0 &&
          titleTrimmed.toLowerCase() !== draftSaver.savedTitle &&
          existingCampaignNames.includes(titleTrimmed.toLowerCase())
        ) {
          return {
            isValid: false,
            error: `A campaign named "${titleTrimmed}" already exists. Please choose a unique name.`,
          };
        }
        if (!formData.industry || !formData.industry.trim()) {
          return { isValid: false, error: 'Industry / Vertical is required (*).' };
        }
        const hasObjective = Array.isArray(formData.objective)
          ? formData.objective.length > 0
          : Boolean(formData.objective && String(formData.objective).trim());
        if (!hasObjective) {
          return { isValid: false, error: 'Please select at least one Campaign Objective / Goal tag (*).' };
        }
        if (!formData.description || !formData.description.trim()) {
          return { isValid: false, error: 'Campaign Description & Brief is required (*).' };
        }
        return { isValid: true, error: null };
      }
      case 2: {
        if (!formData.productType || !formData.productType.trim()) {
          return { isValid: false, error: 'Product / Offering Type is required (*).' };
        }
        if (!formData.productName || !formData.productName.trim()) {
          return { isValid: false, error: 'Product / Service Name is required (*).' };
        }
        if (formData.hasFreeProduct && (!formData.freeProductValue || Number(formData.freeProductValue) <= 0)) {
          return { isValid: false, error: 'Estimated Retail Value is required when free product gifting is enabled (*).' };
        }
        return { isValid: true, error: null };
      }
      case 3: {
        if (!Array.isArray(formData.platforms) || formData.platforms.length === 0) {
          return { isValid: false, error: 'Please select at least one Target Social Platform (*).' };
        }
        return { isValid: true, error: null };
      }
      case 4: {
        if (!Array.isArray(formData.deliverables) || formData.deliverables.length === 0) {
          return { isValid: false, error: 'Please add at least one expected Deliverable (*).' };
        }
        const hasUntyped = formData.deliverables.some((d: any) => !d.type || !d.type.trim());
        if (hasUntyped) {
          return { isValid: false, error: 'Please select an Asset Type for all configured deliverables (*).' };
        }
        return { isValid: true, error: null };
      }
      case 5: {
        if (!formData.budgetPaymentModel) {
          return { isValid: false, error: 'Please select a Payment & Compensation Model (*).' };
        }
        const model = formData.budgetPaymentModel;
        if (model === 'FIXED') {
          if (formData.budgetMinPerInfluencer === undefined || formData.budgetMinPerInfluencer === '') {
            return { isValid: false, error: 'Fixed Fee Payout Per Creator is required (*).' };
          }
          if (formData.budgetTotalAmount === undefined || formData.budgetTotalAmount === '') {
            return { isValid: false, error: 'Total Campaign Budget Pool is required (*).' };
          }
          if (Number(formData.budgetTotalAmount) < Number(formData.budgetMinPerInfluencer)) {
            return { isValid: false, error: 'Total campaign budget pool must cover the per-creator fixed fee.' };
          }
        } else if (model === 'CUSTOM_PACKAGE') {
          return { isValid: false, error: 'Custom Package is coming soon. Please select another payment model to launch.' };
        } else if (model === 'NEGOTIABLE') {
          if (formData.budgetTotalAmount === undefined || formData.budgetTotalAmount === '') {
            return { isValid: false, error: 'Estimated Total Budget Pool is required (*).' };
          }
          if (formData.budgetMaxPerInfluencer && Number(formData.budgetTotalAmount) < Number(formData.budgetMaxPerInfluencer)) {
            return { isValid: false, error: 'Estimated total budget pool must cover the maximum payout cap per creator.' };
          }
        } else if (model === 'PERFORMANCE_BASED') {
          if (formData.budgetTotalAmount === undefined || formData.budgetTotalAmount === '') {
            return { isValid: false, error: 'Total Budget Pool is required (*).' };
          }
          if (formData.budgetMaxPerInfluencer && Number(formData.budgetTotalAmount) < Number(formData.budgetMaxPerInfluencer)) {
            return { isValid: false, error: 'Total budget pool must cover the max payout cap per creator.' };
          }
        } else if (model === 'BARTER') {
          if (formData.freeProductValue === undefined || formData.freeProductValue === '') {
            return { isValid: false, error: 'Estimated Retail Value of Gifting Package is required (*).' };
          }
        } else if (model === 'HYBRID') {
          if (formData.budgetMinPerInfluencer === undefined || formData.budgetMinPerInfluencer === '') {
            return { isValid: false, error: 'Guaranteed Cash Payout is required (*).' };
          }
          if (formData.freeProductValue === undefined || formData.freeProductValue === '') {
            return { isValid: false, error: 'Product Sample Value is required (*).' };
          }
          if (formData.budgetTotalAmount === undefined || formData.budgetTotalAmount === '') {
            return { isValid: false, error: 'Total Financial Budget is required (*).' };
          }
          if (Number(formData.budgetTotalAmount) < Number(formData.budgetMinPerInfluencer)) {
            return { isValid: false, error: 'Total financial budget must cover the guaranteed cash payout per creator.' };
          }
        }
        return { isValid: true, error: null };
      }
      case 6: {
        const target = Number(formData.targetParticipants || 0);
        if (!target || target < 1) {
          return { isValid: false, error: 'Target No. of Creators to Hire is required (minimum 1) (*).' };
        }
        if (
          formData.maxParticipants !== undefined &&
          formData.maxParticipants !== '' &&
          formData.maxParticipants !== null
        ) {
          const max = Number(formData.maxParticipants);
          if (max < target) {
            return {
              isValid: false,
              error: 'Maximum Creators Allowed must be at least Target No. of Creators to Hire.',
            };
          }
        }
        return { isValid: true, error: null };
      }
      default:
        return { isValid: true, error: null };
    }
  };

  const handleNextStep = () => {
    setCurrentStep((prev) => Math.min(STEPS.length, prev + 1));
  };

  const handleStepClick = (targetStep: number) => {
    setCurrentStep(targetStep);
  };

  const isStepCompleted = (stepId: number): boolean => {
    if (stepId >= 7) return false;
    return validateStep(stepId).isValid;
  };

  const sanitizeCampaignPayload = (data: any) => {
    const payload: any = { ...data };

    // Numerical cleanups
    if (payload.budgetTotalAmount !== undefined && payload.budgetTotalAmount !== '') {
      payload.budgetTotalAmount = Number(payload.budgetTotalAmount);
    } else {
      delete payload.budgetTotalAmount;
    }

    if (payload.budgetMinPerInfluencer !== undefined && payload.budgetMinPerInfluencer !== '') {
      payload.budgetMinPerInfluencer = Number(payload.budgetMinPerInfluencer);
    } else {
      delete payload.budgetMinPerInfluencer;
    }

    if (payload.budgetMaxPerInfluencer !== undefined && payload.budgetMaxPerInfluencer !== '') {
      payload.budgetMaxPerInfluencer = Number(payload.budgetMaxPerInfluencer);
    } else {
      delete payload.budgetMaxPerInfluencer;
    }

    if (payload.targetParticipants !== undefined && payload.targetParticipants !== '') {
      payload.targetParticipants = Number(payload.targetParticipants);
    } else {
      delete payload.targetParticipants;
    }

    if (payload.maxParticipants !== undefined && payload.maxParticipants !== '') {
      payload.maxParticipants = Number(payload.maxParticipants);
    } else {
      delete payload.maxParticipants;
    }

    if (payload.freeProductValue !== undefined && payload.freeProductValue !== '') {
      payload.freeProductValue = Number(payload.freeProductValue);
    } else {
      delete payload.freeProductValue;
    }

    if (payload.performanceRate !== undefined && payload.performanceRate !== '') {
      payload.performanceRate = Number(payload.performanceRate);
    } else {
      delete payload.performanceRate;
    }

    // Enums / string cleanups
    if (!payload.budgetPaymentModel) delete payload.budgetPaymentModel;
    if (Array.isArray(payload.objective)) {
      payload.objective = payload.objective.filter((o: any) => typeof o === 'string' && o.trim().length > 0);
      if (payload.objective.length === 0) delete payload.objective;
    } else if (typeof payload.objective === 'string' && payload.objective.trim().length > 0) {
      payload.objective = [payload.objective.trim()];
    } else {
      delete payload.objective;
    }
    delete payload.categories;
    if (!payload.industry) delete payload.industry;
    if (!payload.productType) delete payload.productType;
    if (!payload.productName) delete payload.productName;
    if (!payload.landingPageUrl) delete payload.landingPageUrl;
    if (!payload.coverImageUrl) delete payload.coverImageUrl;
    if (!payload.applicationDeadline) delete payload.applicationDeadline;
    if (!payload.startDate) delete payload.startDate;
    if (!payload.endDate) delete payload.endDate;

    // Deliverables cleanup
    if (Array.isArray(payload.deliverables)) {
      payload.deliverables = payload.deliverables
        .filter((d: any) => Boolean(d.type || d.requiredCta || (d.mandatoryHashtags && d.mandatoryHashtags.length > 0)))
        .map((d: any) => {
          const item: any = { ...d };
          if (item.quantity !== undefined && item.quantity !== '') item.quantity = Number(item.quantity);
          else delete item.quantity;
          if (item.revisionLimit !== undefined && item.revisionLimit !== '') item.revisionLimit = Number(item.revisionLimit);
          else delete item.revisionLimit;
          if (!item.type) item.type = 'Instagram Reel';
          for (const field of ['dueDate', 'publicationDeadline']) {
            if (item[field] === '') {
              if (initialCampaign) item[field] = null;
              else delete item[field];
            }
          }
          return item;
        });
    }

    // Requirements cleanup
    if (payload.requirements) {
      const req: any = { ...payload.requirements };
      if (req.social) {
        const soc = { ...req.social };
        if (soc.minFollowers === undefined || soc.minFollowers === '') delete soc.minFollowers;
        else soc.minFollowers = Number(soc.minFollowers);
        if (soc.minEngagementRate === undefined || soc.minEngagementRate === '') delete soc.minEngagementRate;
        else soc.minEngagementRate = Number(soc.minEngagementRate);
        if (Object.keys(soc).length === 0) delete req.social;
        else req.social = soc;
      }
      if (req.influencer) {
        const inf = { ...req.influencer };
        if (!inf.countries || inf.countries.length === 0) delete inf.countries;
        if (Object.keys(inf).length === 0) delete req.influencer;
        else req.influencer = inf;
      }
      payload.requirements = req;
    }

    return payload;
  };

  const handleSaveDraft = async () => {
    if (saving.current) return;
    saving.current = true;
    setIsSavingDraft(true);
    try {
      const sanitized = sanitizeCampaignPayload(formData);
      if (initialCampaign) {
        const updated = await CampaignService.updateCampaign(initialCampaign.id, campaignEditPayload(formData, sanitized, baseline));
        toastSuccess('Campaign updated. Change notices have been queued for applicants and collaborators.', 'Changes Saved');
        onSuccess(updated);
        return;
      }
      const created = await draftSaver.save(formData, sanitized);
      toastSuccess('Campaign draft saved successfully.', 'Draft Saved');
      onSuccess(created);
    } catch (err: any) {
      toastError(err.message || 'Failed to save draft', 'Draft Error');
    } finally {
      saving.current = false;
      setIsSavingDraft(false);
    }
  };

  const handlePublish = async () => {
    if (saving.current) return;
    for (let s = 1; s <= 6; s++) {
      const v = validateStep(s);
      if (!v.isValid) {
        toastError(
          v.error || `Please complete all required fields in Step ${s} (${STEPS[s - 1].label}).`,
          'Required Field Missing'
        );
        setCurrentStep(s);
        return;
      }
    }

    saving.current = true;
    setIsPublishing(true);
    try {
      const sanitized = sanitizeCampaignPayload(formData);
      if (initialCampaign) {
        const updated = await CampaignService.updateCampaign(initialCampaign.id, campaignEditPayload(formData, sanitized, baseline));
        toastSuccess('Campaign updated. Change notices have been queued for applicants and collaborators.', 'Changes Saved');
        onSuccess(updated);
        return;
      }
      const created = await draftSaver.save(formData, sanitized);
      const published = await CampaignService.publishCampaign(created.id);
      toastSuccess('Campaign published and live for creator pitches!', 'Campaign Published');
      onSuccess(published);
    } catch (err: any) {
      const saved = draftSaver.savedTitle ? ' Your draft is saved. You can retry publishing.' : '';
      toastError((err.message || 'Failed to publish campaign.') + saved, 'Publishing Error');
    } finally {
      saving.current = false;
      setIsPublishing(false);
    }
  };

  if (!mounted) return null;

  const modalContent = (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-6 bg-slate-950/85 light:bg-slate-900/35 backdrop-blur-md overflow-y-auto scrollbar-none [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.95 }}
        className="relative w-full max-w-4xl flex flex-col my-auto max-h-[96vh] space-y-3 sm:space-y-4"
      >
        {/* Step Indicator Header Card */}
        <div className="relative w-full px-4 sm:px-8 py-3.5 sm:py-4 rounded-3xl bg-slate-900/90 light:bg-white border border-white/10 light:border-slate-200/80 shadow-xl light:shadow-sm backdrop-blur-xl">
          <div className="flex items-center justify-between mb-2 pb-2 border-b border-white/5 light:border-slate-100 pr-8">
            <p className="text-xs font-black uppercase tracking-wider text-purple-400 light:text-purple-700">
              {initialCampaign ? (
                <>Edit Campaign · <span className="text-white light:text-slate-900 font-bold normal-case text-xs sm:text-sm">{initialCampaign.title}</span></>
              ) : (
                <>Create New Campaign · <span className="text-slate-400 light:text-slate-500 font-semibold normal-case text-xs">Step {currentStep} of {STEPS.length}</span></>
              )}
            </p>
          </div>

          {/* Close Button on Top Right of Header */}
          <button
            onClick={onClose}
            disabled={isPublishing || isSavingDraft}
            className="group absolute top-3.5 right-3.5 z-40 w-8 h-8 rounded-full bg-slate-800/80 light:bg-slate-100 hover:bg-slate-700 light:hover:bg-slate-200 border border-white/10 light:border-slate-200 flex items-center justify-center text-slate-400 light:text-slate-600 hover:text-white light:hover:text-slate-900 transition-all cursor-pointer"
            aria-label="Close"
          >
            <X className="w-4 h-4 transition-transform duration-200 group-hover:rotate-90 stroke-[2.2]" />
          </button>

          <CampaignWizardStepIndicator
            steps={initialCampaign ? STEPS.map((step) => step.id === 7 ? { ...step, description: 'Save changes' } : step) : STEPS}
            currentStep={currentStep}
            onStepClick={handleStepClick}
            isStepCompleted={isStepCompleted}
          />
        </div>

        {/* Main Card Container */}
        <div className="relative w-full flex-1">
          {/* Card Body Container */}
          <div className="relative w-full bg-slate-900 light:bg-white border border-white/10 light:border-slate-200 rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[76vh]">
            <div className="p-6 sm:p-8 overflow-y-auto flex-1 space-y-6 scrollbar-none [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
            <AnimatePresence mode="wait">
              <motion.div
                key={currentStep}
                initial={{ opacity: 0, x: 10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -10 }}
                transition={{ duration: 0.15 }}
              >
                {currentStep === 1 && (
                  <BasicInfoStep
                    formData={formData}
                    onChange={handleFieldChange}
                    existingCampaignNames={existingCampaignNames}
                  />
                )}
                {currentStep === 2 && (
                  <ProductServiceStep formData={formData} onChange={handleFieldChange} />
                )}
                {currentStep === 3 && (
                  <RequirementsStep formData={formData} onChange={handleFieldChange} />
                )}
                {currentStep === 4 && (
                  <DeliverablesStep formData={formData} onChange={handleFieldChange} />
                )}
                {currentStep === 5 && (
                  <BudgetStep formData={formData} onChange={handleFieldChange} />
                )}
                {currentStep === 6 && (
                  <SlotsStep formData={formData} onChange={handleFieldChange} />
                )}
                {currentStep === 7 && (
                  <ReviewPublishStep
                    isEditing={Boolean(initialCampaign)}
                    formData={formData}
                    onPublish={handlePublish}
                    onSaveDraft={handleSaveDraft}
                    isPublishing={isPublishing}
                    isSavingDraft={isSavingDraft}
                  />
                )}
              </motion.div>
            </AnimatePresence>

            {/* Next Step Button Revealed After Scrolling the Form (No Previous Button) */}
            {currentStep < STEPS.length && (
              <div className="flex justify-end pt-4 pb-2 border-t border-white/5 light:border-slate-200">
                <button
                  type="button"
                  onClick={handleNextStep}
                  className="px-6 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-xs font-bold text-white keep-white flex items-center gap-2 shadow-lg shadow-purple-900/30 transition-all cursor-pointer"
                >
                  <span className="keep-white text-white">Next Step</span>
                  <ArrowRight className="w-4 h-4 text-white keep-white" />
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </motion.div>
  </div>
);

  return createPortal(modalContent, document.body);
}

