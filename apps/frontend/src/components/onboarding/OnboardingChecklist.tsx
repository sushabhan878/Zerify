'use client';

import Link from 'next/link';
import { CheckCircle2, Circle, Loader2 } from 'lucide-react';
import { useApiQuery } from '@/hooks/useApiQuery';

type Progress =
  | { role: 'BRAND'; profileReady: boolean; firstCampaignPublished: boolean }
  | { role: 'INFLUENCER'; profileReady: boolean; socialConnected: boolean; firstApplicationSubmitted: boolean }
  | { role: 'ADMIN' };

function stepsFor(progress: Progress) {
  if (progress.role === 'BRAND') {
    return [
      { label: 'Add your company details', done: progress.profileReady, href: '/dashboard/settings' },
      { label: 'Publish your first campaign', done: progress.firstCampaignPublished, href: '/dashboard/my-campaigns' },
    ];
  }
  if (progress.role === 'INFLUENCER') {
    return [
      { label: 'Set your creator handle and niches', done: progress.profileReady, href: '/dashboard/settings#creator' },
      { label: 'Connect a social account', done: progress.socialConnected, href: '/dashboard/settings#social' },
      { label: 'Apply to your first campaign', done: progress.firstApplicationSubmitted, href: '/dashboard/campaign-discovery' },
    ];
  }
  return [];
}

const linkClass = 'rounded-md text-sm font-semibold text-purple-300 underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-purple-400 light:text-purple-700';

export default function OnboardingChecklist({ compact = false }: { compact?: boolean }) {
  const query = useApiQuery<Progress>('/auth/onboarding/progress');
  const steps = query.data ? stepsFor(query.data) : [];
  const completed = steps.filter((step) => step.done).length;

  if (compact) {
    if (completed === steps.length) return null;
    return (
      <aside className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-purple-500/20 bg-purple-500/10 px-4 py-3">
        <p className="text-sm font-medium">Workspace setup · {completed} of {steps.length} complete</p>
        <Link className={linkClass} href="/dashboard/onboarding">Resume setup</Link>
      </aside>
    );
  }

  return (
    <section className="mx-auto max-w-2xl space-y-5 rounded-3xl border border-white/10 bg-slate-900/70 p-6 light:border-slate-200 light:bg-white sm:p-8">
      <header className="space-y-2">
        <h1 className="text-2xl font-bold">Set up your workspace</h1>
        {steps.length > 0 && <p className="text-sm text-slate-400 light:text-slate-600">{completed} of {steps.length} steps complete</p>}
      </header>
      {query.isPending && <Loader2 className="h-5 w-5 animate-spin" aria-label="Loading setup progress" />}
      {query.isError && (
        <div role="alert" className="space-y-2">
          <p>Setup progress could not be loaded.</p>
          <button type="button" className={linkClass} onClick={() => void query.refetch()} disabled={query.isFetching}>Retry</button>
        </div>
      )}
      <ul className="divide-y divide-white/10 light:divide-slate-200">
        {steps.map((step) => (
          <li key={step.href} className="flex flex-wrap items-center justify-between gap-3 py-3">
            <span className="flex items-center gap-2.5">
              {step.done
                ? <CheckCircle2 className="h-5 w-5 text-emerald-400 light:text-emerald-700" aria-label="Complete" />
                : <Circle className="h-5 w-5 text-slate-500" aria-label="Incomplete" />}
              {step.label}
            </span>
            <Link className={linkClass} href={step.href} aria-label={`${step.done ? 'View' : 'Continue'}: ${step.label}`}>
              {step.done ? 'View' : 'Continue'}
            </Link>
          </li>
        ))}
      </ul>
      <Link className={linkClass} href="/dashboard">Go to dashboard</Link>
    </section>
  );
}
