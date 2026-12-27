import React from 'react';
import { AlertCircle, CheckCircle2, Pencil } from 'lucide-react-native';
import { Pressable } from 'react-native';
import { useTheme } from '@/theme';
import { Badge, Button, Card, IconButton, InfoRow, Input, Notice, Row, SectionTitle, Text, Toggle, platformName } from '@/ui';
import { formatCurrency } from '@/utils/currency';
import { formatDate } from '@/utils/dates';
import { normalizeWebsite, plural } from '@/utils/text';
import { paymentModel } from '../campaigns/campaign';
import { ImageField } from '../shared/ImageField';
import { TagInput } from '../shared/TagInput';
import { PRODUCT_TYPES, digits, textOf, type StepProps } from './BasicSteps';
import { STEPS, blank, type Form } from './form';
import { stepProblem } from './validate';

export function PlacesStep({ form, set, onBusy }: StepProps) {
  const guidelines = form.contentGuidelines ?? {};
  const setGuide = (patch: Form) => set({ contentGuidelines: { ...guidelines, ...patch } });
  const fee = Number(form.budgetMinPerInfluencer || form.budgetMaxPerInfluencer) || 0;
  const suggested = fee ? Math.floor((Number(form.budgetTotalAmount) || 0) / fee) : 0;
  return (
    <>
      <Input label="Creators to hire" required keyboardType="number-pad" value={textOf(form.targetParticipants)} onChangeText={(value) => set({ targetParticipants: digits(value, 5) })} placeholder="e.g. 5" />
      {suggested > 0 && Number(form.targetParticipants) !== suggested ? <Button size="sm" variant="soft" title={`Use ${suggested}, what your budget covers`} onPress={() => set({ targetParticipants: String(suggested) })} /> : null}
      <Input label="Maximum creators" keyboardType="number-pad" value={textOf(form.maxParticipants)} onChangeText={(value) => set({ maxParticipants: digits(value, 5) })} hint="Hiring stops at this number. Leave empty for no extra places." placeholder="e.g. 7" />
      <Toggle label="Close applications when full" description="No new pitches once all places are taken" value={!!form.autoCloseWhenFilled} onChange={(autoCloseWhenFilled) => set({ autoCloseWhenFilled })} />
      <TagInput label="Reference links" hint="Posts or boards that show the style you want" keyboardType="url" values={guidelines.referenceUrls} clean={normalizeWebsite} problem="Enter a full web address." placeholder="pinterest.com/…" onChange={(referenceUrls) => setGuide({ referenceUrls })} />
      <TagInput label="Brand asset links" hint="Logos, fonts and product photos" keyboardType="url" values={guidelines.assetUrls} clean={normalizeWebsite} problem="Enter a full web address." placeholder="drive.google.com/…" onChange={(assetUrls) => setGuide({ assetUrls })} />
      <ImageField label="Moodboard image" value={guidelines.moodboardUrl} onChange={(moodboardUrl) => setGuide({ moodboardUrl })} onBusy={onBusy} />
    </>
  );
}

export function ReviewStep({ form, takenTitles, onEdit }: { form: Form; takenTitles: string[]; onEdit: (step: number) => void }) {
  const { tones } = useTheme();
  const money = (value: unknown) => (blank(value) ? 'Not set' : formatCurrency(Number(value), 'INR'));
  const sections: [string, string][][] = [
    [['Name', form.title], ['Industry', form.industry], ['Goals', form.objective.join(', ')], ['Applications close', formatDate(form.applicationDeadline)], ['Runs', form.startDate || form.endDate ? `${formatDate(form.startDate)} – ${formatDate(form.endDate)}` : '']],
    [['Type', PRODUCT_TYPES.find((type) => type.value === form.productType)?.label ?? ''], ['Name', form.productName], ['Free product', form.hasFreeProduct ? money(form.freeProductValue) : 'No']],
    [['Platforms', form.platforms.map(platformName).join(', ')], ['Followers', blank(form.requirements.social.minFollowers) ? 'Any' : `${Number(form.requirements.social.minFollowers).toLocaleString('en-IN')}+`], ['Location', form.requirements.influencer?.countries?.join(', ') || 'Anywhere']],
    form.deliverables.map((item: Form): [string, string] => [item.type || 'No type chosen', `${item.quantity || 0} × · ${plural(Number(item.revisionLimit ?? 2), 'revision')}`]),
    [['Payment', paymentModel(form.budgetPaymentModel)], ...(form.budgetPaymentModel === 'BARTER' ? [['Product value', money(form.freeProductValue)] as [string, string]] : [['Per creator', blank(form.budgetMinPerInfluencer || form.budgetMaxPerInfluencer) ? 'Open to proposals' : money(form.budgetMinPerInfluencer || form.budgetMaxPerInfluencer)] as [string, string], ['Total', money(form.budgetTotalAmount)] as [string, string]])],
    [['Creators to hire', textOf(form.targetParticipants)], ['Maximum', textOf(form.maxParticipants) || textOf(form.targetParticipants)]],
  ];
  const ready = sections.every((_, step) => !stepProblem(step, form, takenTitles));
  return (
    <>
      {ready ? <Notice tone="emerald" icon={CheckCircle2} title="Everything is ready">Check the details below before you continue.</Notice> : <Notice tone="amber" title="Some steps need attention">Fix the marked steps before publishing. You can still save a draft.</Notice>}
      {sections.map((rows, step) => {
        const problem = stepProblem(step, form, takenTitles);
        return (
          <Card key={STEPS[step]}>
            <SectionTitle title={STEPS[step]} right={<IconButton icon={Pencil} label={`Edit ${STEPS[step]}`} onPress={() => onEdit(step)} />} />
            {problem ? <Pressable accessibilityRole="button" onPress={() => onEdit(step)}><Row gap={6}><AlertCircle size={15} color={tones.rose.text} /><Text size={12.5} weight="semibold" color="danger" style={{ flex: 1 }}>{problem}</Text></Row></Pressable> : null}
            {rows.map(([label, value], index) => <InfoRow key={`${label}-${index}`} label={label} value={value || 'Not set'} />)}
            {step === 0 && form.description ? <Text size={13} color="secondary" lines={5}>{form.description}</Text> : null}
            {step === 2 && form.requirements.strictEligibility ? <Badge tone="amber" size="sm" style={{ alignSelf: 'flex-start' }}>Only matching creators can apply</Badge> : null}
          </Card>
        );
      })}
    </>
  );
}
