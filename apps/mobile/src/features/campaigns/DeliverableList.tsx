import React from 'react';
import type { CampaignDeliverable } from '@/services/campaign.service';
import { space, useTheme } from '@/theme';
import { Badge, PlatformIcon, Row, Stack, Text } from '@/ui';
import { formatShortDate } from '@/utils/dates';

/** What the creator has to make, shown the same way in briefs, offers and dashboards. */
export function DeliverableList({ items }: { items?: CampaignDeliverable[] }) {
  const { colors } = useTheme();
  if (!items?.length) return <Text size={13} color="muted">No deliverables have been listed.</Text>;
  return (
    <Stack gap={0}>
      {items.map((item, index) => {
        const tags = [...(item.mandatoryHashtags ?? []), ...(item.mandatoryMentions ?? [])];
        return (
          <Stack key={item.id || index} gap={6} style={{ paddingVertical: space.md, borderTopWidth: index ? 1 : 0, borderTopColor: colors.border }}>
            <Row gap={8} align="flex-start">
              <PlatformIcon platform={item.platform} size={18} />
              <Text size={13.5} weight="bold" style={{ flex: 1, minWidth: 0 }}>{`${item.quantity || 1} × ${item.title || item.type}`}</Text>
              {item.dueDate ? <Badge size="sm" tone="slate">{`Due ${formatShortDate(item.dueDate)}`}</Badge> : null}
            </Row>
            {item.description || item.instructions ? <Text size={12.5} color="muted">{[item.description, item.instructions].filter(Boolean).join(' ')}</Text> : null}
            {item.requiredCta ? <Text size={12.5} color="secondary">{`Call to action: “${item.requiredCta}”`}</Text> : null}
            {tags.length ? <Text size={12} weight="semibold" color="accent">{tags.join('  ')}</Text> : null}
            {item.revisionLimit ? <Text size={11.5} color="muted">{`Up to ${item.revisionLimit} revisions`}</Text> : null}
          </Stack>
        );
      })}
    </Stack>
  );
}
