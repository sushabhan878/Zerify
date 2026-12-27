import React from 'react';
import { ClipboardList, FileText, Package, Users } from 'lucide-react-native';
import { useCurrency } from '@/contexts/CurrencyContext';
import type { CampaignItem } from '@/services/campaign.service';
import { Card, InfoRow, LinkRow, SectionTitle, Text } from '@/ui';
import { compactNumber, humanize } from '@/utils/text';
import { DeliverableList } from './DeliverableList';
import { objectives } from './campaign';

const list = (value: unknown) => (Array.isArray(value) ? value.filter(Boolean).join(', ') : typeof value === 'string' ? value : '');
const Rows = ({ rows }: { rows: [string, string | undefined][] }) => <>{rows.filter(([, value]) => value).map(([label, value]) => <InfoRow key={label} label={label} value={value} />)}</>;

export function ProductCard({ campaign }: { campaign: CampaignItem }) {
  const { money } = useCurrency();
  const product = campaign.product;
  if (!product?.productName) return null;
  return (
    <Card>
      <SectionTitle icon={Package} title="Product or service" />
      <Text size={15} weight="bold">{product.productName}</Text>
      <LinkRow url={product.landingPageUrl || campaign.landingPageUrl} />
      <Rows rows={[
        ['Type', product.productType ? humanize(product.productType) : undefined],
        ['Free product', product.hasFreeProduct ? (product.freeProductValue ? `Worth ${money(product.freeProductValue, campaign.budgetCurrency)}` : 'Included') : undefined],
        ['Shipping', product.shippingDetails],
      ]} />
      {product.productInstructions ? <Text size={13} color="secondary">{product.productInstructions}</Text> : null}
    </Card>
  );
}

export function GuidelinesCard({ campaign }: { campaign: CampaignItem }) {
  const guide = campaign.contentGuidelines || {};
  const links = [...(guide.referenceUrls ?? []), ...(guide.assetUrls ?? [])] as string[];
  return (
    <Card>
      <SectionTitle icon={FileText} title="Brief and guidelines" />
      <Text size={13.5} color="secondary" style={{ lineHeight: 21 }}>{campaign.description || 'The brand has not added a description.'}</Text>
      {guide.description ? <Text size={13.5} color="secondary" style={{ lineHeight: 21 }}>{guide.description}</Text> : null}
      <Rows rows={[
        ['Objective', objectives(campaign.objective).join(', ')],
        ['Hashtags', list(guide.requiredHashtags)],
        ['Mentions', list(guide.requiredMentions)],
        ['Call to action', list(guide.requiredCtas)],
        ['Do', list(guide.dos)],
        ['Avoid', list(guide.donts)],
      ]} />
      {links.map((url, index) => <LinkRow key={url + index} url={url} label={`Reference ${index + 1}`} />)}
    </Card>
  );
}

export function DeliverablesCard({ campaign }: { campaign: CampaignItem }) {
  return (
    <Card gap={4}>
      <SectionTitle icon={ClipboardList} title="Deliverables" subtitle="What you will create" />
      <DeliverableList items={campaign.deliverables} />
    </Card>
  );
}

export function RequirementsCard({ campaign }: { campaign: CampaignItem }) {
  const need = campaign.requirement;
  if (!need) return null;
  const rows: [string, string | undefined][] = [
    ['Followers', need.minFollowers ? `${compactNumber(need.minFollowers)}+` : undefined],
    ['Engagement', need.minEngagementRate ? `${need.minEngagementRate}%+` : undefined],
    ['Countries', list(need.targetCountries)],
    ['Languages', list(need.targetLanguages)],
    ['Audience age', list(need.targetAgeGroup)],
    ['Audience gender', list(need.targetGenders)],
    ['Verified accounts', need.verifiedOnly ? 'Required' : undefined],
  ];
  if (!rows.some(([, value]) => value)) return null;
  return <Card><SectionTitle icon={Users} title="Who the brand is looking for" /><Rows rows={rows} /></Card>;
}
