import type { CompanyProfile } from '@/services/directory.service';

/** "100000-250000", "₹1,00,000 – ₹2,50,000" and "250000+" as shown amounts. Empty when the brand has not said. */
export function budgetText(company: Pick<CompanyProfile, 'campaignBudget' | 'currency'>, money: (amount: number, from?: string | null) => string): string {
  const raw = (company.campaignBudget || '').replace(/,/g, '');
  const currency = raw.includes('$') ? 'USD' : raw.includes('₹') ? 'INR' : company.currency || 'INR';
  const numbers = [...raw.matchAll(/(\d+(?:\.\d+)?)\s*([kKmM]?)/g)].map(([, digits, unit]) => Number(digits) * ({ k: 1e3, m: 1e6 }[unit.toLowerCase()] ?? 1)).filter((value) => value > 0);
  if (!numbers.length) return '';
  if (numbers.length > 1) return `${money(numbers[0], currency)} – ${money(numbers[1], currency)}`;
  if (/under|<|up to/i.test(raw)) return `Up to ${money(numbers[0], currency)}`;
  return `${money(numbers[0], currency)}${raw.includes('+') ? '+' : ''}`;
}
