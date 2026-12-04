'use client';

import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'framer-motion';
import { X, Check, ShieldCheck, DollarSign, Calendar, Video, FileText, MessageSquare } from 'lucide-react';
import { CampaignOfferItem } from '@/services/offer.service';
import { useCurrency } from '@/context/CurrencyContext';
import { formatCurrency, convertCurrency } from '@/utils/currency';

interface OfferDetailModalProps {
  offer: CampaignOfferItem | null;
  onClose: () => void;
  onAccept: (offerId: string) => void;
  onDecline: (offerId: string) => void;
  onCancelCounter?: (offerId: string) => void;
  onCounterOffer?: (offer: CampaignOfferItem) => void;
  onMessageBrand?: (offer: CampaignOfferItem) => void;
}

export default function OfferDetailModal({
  offer,
  onClose,
  onAccept,
  onDecline,
  onCancelCounter,
  onCounterOffer,
  onMessageBrand,
}: OfferDetailModalProps) {
  const { currency: userCurrency, format: formatUserCurrency, rates } = useCurrency();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!offer || !mounted) return null;

  const app = offer.application || {};
  const campaign = app.campaign || {};
  const brand = campaign.brandProfile || {};
  const terms = (offer.termsSnapshot as Record<string, any>) || {};
  const deliverables = Array.isArray(terms.deliverables) ? terms.deliverables : [];
  const isCounter = Boolean(terms.isCounterOffer);
  const counterBy = terms.counterBy || (isCounter ? 'INFLUENCER' : null);
  const isInfluencerCounter = isCounter && counterBy === 'INFLUENCER';
  const isBrandCounter = isCounter && counterBy === 'BRAND';

  const isBrandRejectedCounter =
    isCounter &&
    (terms.counterStatus === 'REJECTED' ||
      offer.status === 'DECLINED' ||
      offer.application?.status === 'REJECTED');

  const rawCompensation =
    isInfluencerCounter && terms.counterRate
      ? Number(terms.counterRate)
      : isBrandCounter && terms.counterRate
      ? Number(terms.counterRate)
      : Number(offer.compensationAmount || 0);

  const sourceCurrency =
    (isInfluencerCounter && terms.counterCurrency) ||
    (isBrandCounter && terms.counterCurrency) ||
    offer.compensationCurrency ||
    campaign.budgetCurrency ||
    'USD';

  const convertedCompensation = convertCurrency(rawCompensation, sourceCurrency, userCurrency, rates);
  const isCrossCurrency = sourceCurrency.toUpperCase() !== userCurrency.toUpperCase();
  const payoutStr = formatUserCurrency(convertedCompensation);
  const originalPayoutStr = isCrossCurrency && rawCompensation > 0
    ? formatCurrency(rawCompensation, sourceCurrency)
    : undefined;

  const modalContent = (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.95 }}
        className="w-full max-w-xl bg-slate-900 light:bg-white border border-white/10 light:border-slate-200/90 rounded-3xl shadow-2xl light:shadow-xl overflow-hidden flex flex-col max-h-[90vh]"
      >
        <div className="p-6 border-b border-white/10 light:border-slate-200 flex items-center justify-between bg-slate-950/40 light:bg-slate-50/70">
          <div>
            <span className="text-[10px] font-black text-purple-400 light:text-purple-600 uppercase tracking-wider">
              {isBrandRejectedCounter
                ? 'Counter Offer Rejected'
                : isInfluencerCounter
                ? 'Your Proposed Counter Terms'
                : isBrandCounter
                ? 'Brand Counter Offer'
                : 'Offer Contract Scope'}
            </span>
            <h3 className="text-base font-black text-white light:text-slate-900">{terms.campaignTitle || campaign.title}</h3>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 light:text-slate-500 hover:text-white light:hover:text-slate-900 hover:bg-slate-800 light:hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-5 flex-1 text-xs">
          {/* Rejection Notice Banner */}
          {isBrandRejectedCounter && (
            <div className="p-3.5 rounded-2xl bg-rose-950/40 light:bg-rose-50 border border-rose-500/30 light:border-rose-200 flex items-center gap-2.5 text-xs text-rose-300 light:text-rose-700 font-medium">
              <X className="w-4 h-4 text-rose-400 light:text-rose-600 shrink-0" />
              <span>The brand has reviewed and rejected your counter offer proposal.</span>
            </div>
          )}

          {/* Compensation Card */}
          <div className="p-4 rounded-2xl bg-emerald-950/20 light:bg-emerald-50 border border-emerald-500/30 light:border-emerald-200 flex items-center justify-between">
            <div>
              <span className="text-[10px] text-emerald-400 light:text-emerald-700 font-bold uppercase block">
                {isInfluencerCounter ? 'Your Counter Rate' : 'Agreed Compensation'}
              </span>
              <span className="text-xl font-black text-white light:text-slate-900">
                {payoutStr}
              </span>
            </div>
            <div className="text-right">
              <span className="text-[10px] text-slate-400 light:text-slate-500 font-bold block">Agreed compensation</span>
              <span className="text-xs font-bold text-emerald-400 light:text-emerald-600">100% Guaranteed</span>
            </div>
          </div>

          {/* Deliverables Required */}
          <div className="space-y-2">
            <h4 className="font-bold text-slate-300 light:text-slate-700 uppercase tracking-wider text-[11px]">
              Deliverables Required
            </h4>
            <div className="space-y-2">
              {deliverables.length === 0 && <p className="text-slate-400">No deliverables are listed on this offer.</p>}
              {deliverables.map((d: any, idx: number) => (
                <div key={idx} className="p-3 rounded-xl bg-slate-950/60 light:bg-slate-50 border border-white/5 light:border-slate-200 space-y-1">
                  <div className="flex justify-between items-center">
                    <span className="font-bold text-white light:text-slate-900 flex items-center gap-1.5">
                      <Video className="w-3.5 h-3.5 text-purple-400 light:text-purple-600" />
                      {d.quantity}x {d.type}
                    </span>
                    <span className="text-[10px] text-slate-400 light:text-slate-500">{d.revisionLimit ?? 2} revisions included</span>
                  </div>
                  {d.requiredCta && (
                    <p className="text-[10px] text-slate-400 light:text-slate-600">
                      <strong>CTA:</strong> {d.requiredCta}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Counter proposal notes */}
          {isInfluencerCounter && terms.counterNotes && (
            <div className="space-y-1">
              <h4 className="font-bold text-amber-400 light:text-amber-700 uppercase tracking-wider text-[11px]">
                Your Counter Note
              </h4>
              <p className="p-3 rounded-xl bg-amber-950/30 light:bg-amber-50 border border-amber-500/20 light:border-amber-200 text-amber-200 light:text-amber-800 italic">
                {terms.counterNotes}
              </p>
            </div>
          )}

          {isBrandCounter && terms.counterNotes && (
            <div className="space-y-1">
              <h4 className="font-bold text-purple-400 light:text-purple-700 uppercase tracking-wider text-[11px]">
                Brand Counter Note
              </h4>
              <p className="p-3 rounded-xl bg-purple-950/30 light:bg-purple-50 border border-purple-500/20 light:border-purple-200 text-purple-200 light:text-purple-700 italic">
                {terms.counterNotes}
              </p>
            </div>
          )}

          {/* Notes */}
          {offer.customNotes && (
            <div className="space-y-1">
              <h4 className="font-bold text-slate-300 light:text-slate-700 uppercase tracking-wider text-[11px]">
                Brand Notes
              </h4>
              <p className="p-3 rounded-xl bg-slate-950/60 light:bg-slate-50 border border-white/5 light:border-slate-200 text-slate-300 light:text-slate-600 italic">
                {offer.customNotes}
              </p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-white/10 light:border-slate-200 bg-slate-950/40 light:bg-slate-50/70 flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            {offer.status === 'PENDING' && campaign.status !== 'DELETED' && (
              <>
                {isInfluencerCounter ? (
                  <>
                    <button
                      onClick={() => {
                        if (onCancelCounter) onCancelCounter(offer.id);
                        else onDecline(offer.id);
                        onClose();
                      }}
                      className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-rose-950/50 hover:text-rose-400 text-xs font-bold text-slate-400 transition-colors"
                    >
                      Cancel Counter
                    </button>
                    {onCounterOffer && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onCounterOffer(offer);
                        }}
                        className="px-3.5 py-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-xs font-bold text-amber-300 hover:text-white transition-colors flex items-center gap-1.5"
                      >
                        <span>Edit Counter</span>
                      </button>
                    )}
                  </>
                ) : (
                  <>
                    <button
                      onClick={() => {
                        onDecline(offer.id);
                        onClose();
                      }}
                      className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-rose-950/50 hover:text-rose-400 text-xs font-bold text-slate-400 transition-colors"
                    >
                      Decline Offer
                    </button>
                    {onCounterOffer && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onCounterOffer(offer);
                        }}
                        className="px-3.5 py-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-xs font-bold text-amber-300 hover:text-white transition-colors flex items-center gap-1.5"
                      >
                        <span>Counter Offer</span>
                      </button>
                    )}
                  </>
                )}
              </>
            )}
            {onMessageBrand && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onMessageBrand(offer);
                }}
                className="px-3.5 py-2 rounded-xl bg-purple-600/20 hover:bg-purple-600/30 border border-purple-500/30 text-xs font-bold text-purple-300 hover:text-white transition-colors flex items-center gap-1.5"
              >
                <MessageSquare className="w-3.5 h-3.5 text-purple-400" />
                <span>Message Brand</span>
              </button>
            )}
          </div>
          {offer.status === 'PENDING' && campaign.status !== 'DELETED' && !isInfluencerCounter && (
            <button
              onClick={() => {
                onAccept(offer.id);
                onClose();
              }}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:scale-105 text-xs font-black text-white shadow-md transition-all flex items-center gap-1.5"
            >
              <Check className="w-4 h-4" />
              <span>Accept Contract</span>
            </button>
          )}
        </div>
      </motion.div>
    </div>
  );

  return createPortal(modalContent, document.body);
}

