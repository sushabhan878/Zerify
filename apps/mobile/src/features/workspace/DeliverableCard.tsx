import React from 'react';
import { CalendarClock } from 'lucide-react-native';
import type { ParticipantDeliverableItem } from '@/services/deliverable.service';
import { isComplete, isOverdue } from '@/services/deliverable-workflow';
import { useTheme } from '@/theme';
import { Badge, Card, LinkRow, Notice, PlatformIcon, Row, Stack, Text } from '@/ui';
import { formatDate } from '@/utils/dates';
import { deliverableStatus } from './collaboration';
import { SubmissionHistory } from './SubmissionHistory';

const NOTES: Record<string, { creator: string; brand: string }> = {
  SUBMITTED: { creator: 'Your submission is with the brand. You will be told when they respond.', brand: 'New submission waiting for your review.' },
  READY_TO_PUBLISH: { creator: 'Approved. Post your content, then submit the live link.', brand: 'Approved. Waiting for the creator to post it.' },
  PUBLISHED: { creator: 'Live link received. Waiting for the brand to verify it.', brand: 'The post is live. Open it and verify that it meets the brief.' },
};

/** One deliverable with its requirements and history. `children` are the buttons for whoever is looking. */
export function DeliverableCard({ deliverable: item, view, children }: { deliverable: ParticipantDeliverableItem; view: 'creator' | 'brand'; children?: React.ReactNode }) {
  const { colors } = useTheme();
  const rules = item.requirements;
  const tags = [...(rules?.mandatoryHashtags ?? []), ...(rules?.mandatoryMentions ?? []), rules?.requiredCta].filter(Boolean) as string[];
  const complete = isComplete(item);
  const late = isOverdue(item);
  const note = complete ? null : NOTES[item.status === 'APPROVED' ? 'READY_TO_PUBLISH' : item.status]?.[view];
  return (
    <Card pill={complete ? { label: 'Complete', tone: 'emerald' } : deliverableStatus(item.status)}>
      <Row gap={10} align="flex-start">
        <PlatformIcon platform={item.platform} size={20} />
        <Stack gap={2} style={{ flex: 1, minWidth: 0 }}>
          <Text size={15} weight="extrabold">{item.title || item.type}</Text>
          <Text size={12} color="muted">{`${item.type} · Quantity ${item.quantity}${item.version ? ` · Version ${item.version}` : ''}`}</Text>
        </Stack>
      </Row>
      <Row gap={6} align="flex-start">
        <CalendarClock size={14} color={late ? colors.danger : colors.textMuted} style={{ marginTop: 2 }} />
        <Text size={12.5} color={late ? 'danger' : 'muted'} weight={late ? 'bold' : 'regular'} style={{ flex: 1 }}>{`${late ? 'Overdue · ' : ''}${item.dueDate ? `Submit by ${formatDate(item.dueDate)}` : 'No submission date set'}${rules?.publicationDeadline ? ` · Publish by ${formatDate(rules.publicationDeadline)}` : ''}`}</Text>
      </Row>
      {item.description || rules?.instructions ? <Text size={13} color="secondary">{[item.description, rules?.instructions].filter(Boolean).join(' ')}</Text> : null}
      {tags.length ? <Row wrap gap={6}>{tags.map((tag) => <Badge key={tag} size="sm" tone="purple">{tag}</Badge>)}</Row> : null}
      {item.reviewComments ? <Notice tone="amber" title={view === 'creator' ? 'Brand feedback' : 'Your feedback'}>{item.reviewComments}</Notice> : null}
      {note ? <Notice tone={item.status === 'SUBMITTED' ? 'amber' : 'blue'}>{note}</Notice> : null}
      {item.publishedUrl ? <LinkRow url={item.publishedUrl} label="View published post" /> : null}
      {/* The brand opens the content first and then decides; the creator acts first. */}
      {view === 'creator' ? children : null}
      <SubmissionHistory deliverable={item} />
      {view === 'brand' ? children : null}
    </Card>
  );
}
