import React, { useState } from 'react';
import { ArrowRight, Building2, Globe, Plus, Tag, X } from 'lucide-react-native';
import type { Role } from '@/services/auth.service';
import { space } from '@/theme';
import { Button, Chip, Field, Input, Notice, Row, SliderField, Stack } from '@/ui';
import { formatCurrency } from '@/utils/currency';
import { normalizeWebsite } from '@/utils/text';

export interface ProfileDetails { companyName: string; website: string; niches: string[]; amount: number }

export const PRESET_CATEGORIES = ['Fashion & Beauty', 'Tech & Gadgets', 'Fitness & Wellness', 'Travel & Adventure', 'Food & Culinary', 'Lifestyle & Vlogging', 'Business & Finance', 'Gaming & Esports', 'Music & Audio', 'Education & EdTech', 'Parenting & Family', 'Art & Design', 'Crypto & Web3', 'Automotive & Cars', 'Comedy & Entertainment', 'Home & Interior Design', 'Photography & Videography', 'Books & Literature', 'Sports & Outdoors', 'Healthcare & Medicine'];
const LIMITS = { BRAND: { max: 2_500_000, step: 25_000, start: 500_000 }, INFLUENCER: { max: 500_000, step: 5_000, start: 20_000 } };

export function ProfileStep({ role, busy, error, onSubmit }: { role: Role; busy: boolean; error: string; onSubmit: (details: ProfileDetails) => void }) {
  const isBrand = role === 'BRAND';
  const limit = LIMITS[role];
  const [companyName, setCompanyName] = useState('');
  const [website, setWebsite] = useState('');
  const [niches, setNiches] = useState<string[]>([]);
  const [custom, setCustom] = useState('');
  const [amount, setAmount] = useState(limit.start);
  const [problem, setProblem] = useState('');

  const toggle = (niche: string) => setNiches((list) => (list.includes(niche) ? list.filter((item) => item !== niche) : [...list, niche]));
  const addCustom = () => {
    const tag = custom.trim();
    if (tag && !niches.some((item) => item.toLowerCase() === tag.toLowerCase())) setNiches([...niches, tag]);
    setCustom('');
  };
  const submit = () => {
    const site = website.trim() ? normalizeWebsite(website) : '';
    if (isBrand && !companyName.trim()) return setProblem('Please enter your company or brand name.');
    if (site === null) return setProblem('Please enter a valid website, for example https://acmebrand.com.');
    if (!isBrand && niches.length === 0) return setProblem('Choose at least one niche so brands can find you.');
    setProblem('');
    onSubmit({ companyName: companyName.trim(), website: site, niches, amount });
  };
  const money = formatCurrency(amount, 'INR');

  return (
    <Stack gap={space.xl}>
      {problem || error ? <Notice tone="rose">{problem || error}</Notice> : null}
      {isBrand ? (
        <>
          <Input label="Company or Brand Name" required icon={Building2} value={companyName} onChangeText={setCompanyName} placeholder="e.g. Acme Corp" />
          <Input label="Website URL (optional)" icon={Globe} value={website} onChangeText={setWebsite} placeholder="https://acmebrand.com" keyboardType="url" autoCapitalize="none" autoCorrect={false} />
        </>
      ) : (
        <Field label={`Your niches${niches.length ? ` (${niches.length})` : ''}`} required>
          <Row wrap>
            {niches.filter((niche) => !PRESET_CATEGORIES.includes(niche)).map((niche) => <Chip key={niche} label={niche} selected icon={X} onPress={() => toggle(niche)} />)}
            {PRESET_CATEGORIES.map((niche) => <Chip key={niche} label={niche} selected={niches.includes(niche)} onPress={() => toggle(niche)} />)}
          </Row>
          <Row style={{ marginTop: space.sm }}>
            <Input containerStyle={{ flex: 1, minWidth: 0 }} icon={Tag} value={custom} onChangeText={setCustom} placeholder="Add your own" returnKeyType="done" onSubmitEditing={addCustom} />
            <Button variant="outline" title="Add" icon={Plus} disabled={!custom.trim()} onPress={addCustom} style={{ height: 48 }} />
          </Row>
        </Field>
      )}
      <SliderField
        label={isBrand ? 'Monthly budget' : 'Rate per reel'}
        value={amount}
        onChange={setAmount}
        min={0}
        max={limit.max}
        step={limit.step}
        display={`${money}${isBrand && amount >= limit.max ? '+' : ''}`}
        minLabel="₹0"
        maxLabel={`${formatCurrency(limit.max, 'INR')}+`}
        hint={!isBrand && amount === 0 ? 'Product gifting only' : isBrand ? 'Per month, across all creators' : 'Your starting price for one reel or video'}
      />
      <Button size="lg" title={isBrand ? 'Complete Brand Setup' : 'Complete Creator Setup'} iconRight={ArrowRight} loading={busy} onPress={submit} />
    </Stack>
  );
}
