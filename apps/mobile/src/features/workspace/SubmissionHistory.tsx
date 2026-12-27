import React, { useState } from 'react';
import { ChevronDown, ChevronUp, Paperclip } from 'lucide-react-native';
import { useMutation } from '@tanstack/react-query';
import { Pressable } from 'react-native';
import { openLink } from '@/lib/links';
import { messageOf } from '@/services/api';
import { DeliverableService, type ParticipantDeliverableItem } from '@/services/deliverable.service';
import { space, useTheme } from '@/theme';
import { Badge, Button, LinkRow, Row, Stack, Text, useToast } from '@/ui';
import { formatDate } from '@/utils/dates';
import { humanize, plural } from '@/utils/text';
import { deliverableStatus } from './collaboration';

/** Every version sent so far, with its links, notes and the brand's feedback. */
export function SubmissionHistory({ deliverable }: { deliverable: ParticipantDeliverableItem }) {
  const { colors } = useTheme();
  const toast = useToast();
  const [open, setOpen] = useState(deliverable.status === 'SUBMITTED');
  const revisions = deliverable.revisions ?? [];
  const events = deliverable.events ?? [];
  const file = useMutation({
    mutationFn: (assetId: string) => DeliverableService.getAssetUrl(deliverable.id, assetId),
    onSuccess: async ({ url }) => { if (!(await openLink(url))) toast.error('Could not open this file'); },
    onError: (error) => toast.error(messageOf(error, 'Could not open this file')),
  });
  if (!revisions.length && !events.length) return null;
  const Icon = open ? ChevronUp : ChevronDown;
  return (
    <Stack gap={space.sm} style={{ borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 6 }}>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => setOpen((value) => !value)} style={{ minHeight: 40, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Text size={13} weight="bold" color="secondary">{`Submission history · ${plural(revisions.length, 'version')}`}</Text>
        <Icon size={17} color={colors.textMuted} />
      </Pressable>
      {open ? (
        <>
          {revisions.map((item) => {
            const links = [...new Set([...(item.files ?? []), item.publishedUrl].filter((url): url is string => /^https:\/\//i.test(url || '')))];
            return (
              <Stack key={item.id} gap={6} style={{ padding: space.md, borderRadius: 12, backgroundColor: colors.muted }}>
                <Row justify="space-between"><Text size={13} weight="bold">{`Version ${item.version} · ${item.isFinal ? 'Final' : 'Draft'}`}</Text><Badge size="sm" tone={deliverableStatus(item.status).tone}>{deliverableStatus(item.status).label}</Badge></Row>
                <Text size={11.5} color="muted">{formatDate(item.createdAt)}</Text>
                {links.map((url, index) => <LinkRow key={url} url={url} label={links.length > 1 ? `Open content ${index + 1}` : 'Open content'} />)}
                {item.assetIds?.map((id, index) => <Button key={id} size="sm" variant="outline" icon={Paperclip} title={`Open file ${index + 1}`} loading={file.isPending && file.variables === id} onPress={() => file.mutate(id)} />)}
                {item.caption ? <Text size={12.5} color="secondary">{`Caption: ${item.caption}`}</Text> : null}
                {item.notes ? <Text size={12.5} color="secondary">{`Note: ${item.notes}`}</Text> : null}
                {item.reviewComments ? <Text size={12.5} weight="semibold" color="accent">{`Feedback: ${item.reviewComments}`}</Text> : null}
              </Stack>
            );
          })}
          {events.map((event) => <Text key={event.id} size={11.5} color="muted">{`${formatDate(event.createdAt)} · ${humanize(event.eventType)} · ${humanize(event.actorRole)}`}</Text>)}
        </>
      ) : null}
    </Stack>
  );
}
