'use client';

import { Loader2, Star } from 'lucide-react';
import type { CreatorProfileReviews } from '@/services/review.service';

interface Props {
  data?: CreatorProfileReviews;
  isLoading: boolean;
  hasError: boolean;
  onRetry: () => void;
}

export default function ProfileReviews({ data, isLoading, hasError, onRetry }: Props) {
  return (
    <section id="creator-reviews" className="space-y-4 pt-4">
      <header className="flex flex-wrap items-center gap-3">
        <h2 className="text-2xl font-extrabold text-white light:text-slate-900">Brand reviews</h2>
        {Boolean(data?.totalReviews) && (
          <span className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500/10 px-3 py-1 text-sm font-semibold text-amber-400 light:text-amber-700">
            <Star className="h-4 w-4 fill-current" />
            {data?.averageRating.toFixed(1)} ({data?.totalReviews})
          </span>
        )}
      </header>
      {isLoading ? (
        <Loader2 className="h-5 w-5 animate-spin" aria-label="Loading brand reviews" />
      ) : hasError ? (
        <div role="alert" className="flex flex-wrap gap-2 text-sm text-slate-300 light:text-slate-700">
          <p>Brand reviews could not be loaded.</p>
          <button type="button" className="font-semibold underline" onClick={onRetry}>Retry</button>
        </div>
      ) : !data?.reviews.length ? (
        <p className="text-sm text-slate-400 light:text-slate-600">This creator has no published brand reviews yet.</p>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">
          {data.reviews.map((review) => (
            <li key={review.id} className="space-y-3 rounded-2xl border border-white/10 bg-slate-900/70 p-4 light:border-slate-200 light:bg-white">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-white light:text-slate-900">{review.brandName || 'Brand collaborator'}</span>
                <span className="inline-flex items-center gap-1 text-sm text-amber-400 light:text-amber-700">
                  <Star className="h-3.5 w-3.5 fill-current" />
                  {review.overallRating.toFixed(1)}
                </span>
              </div>
              {review.comment && <p className="whitespace-pre-wrap break-words text-sm text-slate-300 light:text-slate-700">{review.comment}</p>}
              {review.submittedAt && (
                <time dateTime={review.submittedAt} className="text-xs text-slate-400 light:text-slate-600">
                  {new Date(review.submittedAt).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}
                </time>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
