import { ShieldCheck } from 'lucide-react';

/** Card details are entered in Cashfree's own window and never reach Zerify. */
export default function CardPaymentTab() {
  return (
    <div className="flex items-start gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 text-left">
      <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
      <div>
        <p className="text-xs font-bold text-slate-800">Pay by credit or debit card</p>
        <p className="mt-0.5 text-[11px] font-medium text-slate-600">
          Cashfree&apos;s secure window opens next, where you enter your card details. Zerify never sees them.
        </p>
      </div>
    </div>
  );
}
