import React, { useState } from 'react';
import { ChevronDown, ChevronUp, Plus, Trash2 } from 'lucide-react-native';
import { Button, Card, DateField, Field, IconButton, Input, SectionTitle, Segmented, Select, SliderField, Toggle } from '@/ui';
import { toDateKey } from '@/utils/dates';
import { TagInput, cleanHashtag } from '../shared/TagInput';
import { digits, nextDay, textOf, type StepProps } from './BasicSteps';
import { FILE_TYPES, MAX_FILE_MB, newDeliverable, type Form } from './form';

const TYPES: Record<string, string | undefined> = {
  'Instagram Reel': 'INSTAGRAM', 'Instagram Feed Post': 'INSTAGRAM', 'Instagram Carousel': 'INSTAGRAM', 'Instagram Story': 'INSTAGRAM', 'YouTube Dedicated Video': 'YOUTUBE', 'YouTube Sponsored Segment': 'YOUTUBE', 'YouTube Short': 'YOUTUBE',
  'TikTok Video': 'TIKTOK', 'LinkedIn Article / Post': 'LINKEDIN', 'X (Twitter) Thread': 'TWITTER', 'UGC Raw Video Asset': undefined,
};
const fileType = (types?: string[]) => (!types?.length ? 'both' : types.every((type) => type.startsWith('image/')) ? 'images' : types.every((type) => type.startsWith('video/')) ? 'videos' : 'both');

function DeliverableForm({ item, number, startDate, onChange, onRemove }: { item: Form; number: number; startDate?: string; onChange: (patch: Form) => void; onRemove?: () => void }) {
  const [more, setMore] = useState(false);
  const today = toDateKey(new Date());
  const types = item.type && !(item.type in TYPES) ? [...Object.keys(TYPES), item.type as string] : Object.keys(TYPES);
  // Raw footage is handed over, not posted, so it starts without the live-post rule.
  const pickType = (type: string) => onChange({ type, ...(TYPES[type] ? { platform: TYPES[type] } : { platform: undefined }), ...(type === 'UGC Raw Video Asset' ? { requiresPublication: false } : {}) });
  return (
    <Card>
      <SectionTitle title={`Deliverable ${number}`} right={onRemove ? <IconButton icon={Trash2} tone="rose" label={`Remove deliverable ${number}`} onPress={onRemove} /> : undefined} />
      <Select label="Content type" required options={types} value={item.type} placeholder="Choose a type" onChange={pickType} />
      <Input label="How many" required keyboardType="number-pad" value={textOf(item.quantity)} onChangeText={(value) => onChange({ quantity: digits(value, 3) })} />
      <SliderField label="Revisions included" min={0} max={Math.max(4, Number(item.revisionLimit) || 0)} step={1} value={Number(item.revisionLimit ?? 2)} onChange={(revisionLimit) => onChange({ revisionLimit })} display={String(item.revisionLimit ?? 2)} minLabel="None" maxLabel="4" />
      <Input label="Instructions" multiline maxLength={3000} value={item.instructions ?? ''} onChangeText={(instructions) => onChange({ instructions })} placeholder="Length, tone, scenes, dos and don’ts" />
      <Input label="Call to action" maxLength={200} value={item.requiredCta ?? ''} onChangeText={(requiredCta) => onChange({ requiredCta })} placeholder="e.g. Use code GLOW20" />
      <TagInput label="Hashtags" values={item.mandatoryHashtags} clean={cleanHashtag} placeholder="#brand, #ad" onChange={(mandatoryHashtags) => onChange({ mandatoryHashtags })} />
      <Button size="sm" variant="soft" title={more ? 'Hide dates and rules' : 'Dates and rules'} iconRight={more ? ChevronUp : ChevronDown} onPress={() => setMore(!more)} />
      {more ? (
        <>
          <DateField label="Draft due" value={item.dueDate} min={startDate ? nextDay(startDate) : today} onChange={(dueDate) => onChange({ dueDate, ...(dueDate && (!item.publicationDeadline || item.publicationDeadline <= dueDate) ? { publicationDeadline: nextDay(dueDate) } : {}) })} />
          <DateField label="Post due" value={item.publicationDeadline} min={nextDay(item.dueDate || startDate || today)} onChange={(publicationDeadline) => onChange({ publicationDeadline })} />
          <Toggle label="Approve before posting" description="You review the draft first" value={item.requiresPreApproval ?? true} onChange={(requiresPreApproval) => onChange({ requiresPreApproval })} />
          <Toggle label="Needs a live post" description="The creator sends the public link" value={item.requiresPublication ?? true} onChange={(requiresPublication) => onChange({ requiresPublication })} />
          <Toggle label="Accept late work" description="Shown as overdue" value={item.allowLateSubmission ?? true} onChange={(allowLateSubmission) => onChange({ allowLateSubmission })} />
          <Field label="Accepted files"><Segmented items={FILE_TYPES.map(({ value }) => ({ value, label: value === 'both' ? 'Both' : value === 'images' ? 'Images' : 'Video' }))} value={fileType(item.allowedMimeTypes)} onChange={(value) => onChange({ allowedMimeTypes: FILE_TYPES.find((type) => type.value === value)?.types })} /></Field>
          <SliderField label="Largest file" min={10} max={MAX_FILE_MB} step={10} value={Math.min(MAX_FILE_MB, Number(item.maxFileSizeMb) || MAX_FILE_MB)} onChange={(maxFileSizeMb) => onChange({ maxFileSizeMb })} display={`${Math.min(MAX_FILE_MB, Number(item.maxFileSizeMb) || MAX_FILE_MB)} MB`} minLabel="10 MB" maxLabel={`${MAX_FILE_MB} MB`} />
        </>
      ) : null}
    </Card>
  );
}

export function DeliverableStep({ form, set }: StepProps) {
  const items: Form[] = form.deliverables;
  const [keys, setKeys] = useState(() => items.map((_, index) => index));
  return (
    <>
      {items.map((item, index) => (
        <DeliverableForm
          key={keys[index]}
          item={item}
          number={index + 1}
          startDate={form.startDate}
          onChange={(patch) => set({ deliverables: items.map((other, position) => (position === index ? { ...other, ...patch } : other)) })}
          onRemove={items.length > 1 ? () => { setKeys(keys.filter((_, position) => position !== index)); set({ deliverables: items.filter((_, position) => position !== index) }); } : undefined}
        />
      ))}
      <Button variant="outline" icon={Plus} title="Add another deliverable" onPress={() => { setKeys([...keys, Math.max(-1, ...keys) + 1]); set({ deliverables: [...items, newDeliverable()] }); }} />
    </>
  );
}
