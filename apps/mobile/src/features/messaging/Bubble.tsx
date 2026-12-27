import React from 'react';
import { AlertCircle, Check, CheckCheck, Clock3 } from 'lucide-react-native';
import { Pressable, View } from 'react-native';
import type { MessageItem } from '@/services/messaging.service';
import { radius, space, useTheme } from '@/theme';
import { Row, Text } from '@/ui';
import { formatTime } from '@/utils/dates';
import { tidySystemText } from '@/utils/text';
import { Attachment } from './Attachment';
import type { ChatRow } from './messages';

const FAINT = 'rgba(255,255,255,0.78)';

export const DayLabel = ({ label }: { label: string }) => {
  const { colors } = useTheme();
  return <View style={{ alignSelf: 'center', marginVertical: space.md, paddingHorizontal: 12, paddingVertical: 4, borderRadius: radius.full, backgroundColor: colors.muted }}><Text size={11.5} weight="semibold" color="muted">{label}</Text></View>;
};

function Ticks({ message, read }: { message: MessageItem; read: boolean }) {
  const [Icon, label] = message.deliveryState === 'SENDING' ? [Clock3, 'Sending'] : message.deliveryState === 'FAILED' ? [AlertCircle, 'Not sent'] : read ? [CheckCheck, 'Read'] : [Check, 'Sent'];
  return <View accessibilityLabel={label}><Icon size={13} color={read ? '#FFFFFF' : FAINT} /></View>;
}

export const Bubble = React.memo(function Bubble({ row, onRetry }: { row: Extract<ChatRow, { kind: 'message' }>; onRetry: (message: MessageItem) => void }) {
  const { colors, tones } = useTheme();
  const { message, own, endsGroup, read } = row;
  if (message.type === 'SYSTEM') {
    return (
      <View style={{ alignSelf: 'center', maxWidth: '88%', marginVertical: 6, paddingHorizontal: 14, paddingVertical: 9, borderRadius: radius.md, borderWidth: 1, borderColor: tones.purple.border, backgroundColor: tones.purple.bg }}>
        <Text size={12.5} color="secondary" align="center">{tidySystemText(message.content)}</Text>
        <Text size={10.5} color="muted" align="center">{formatTime(message.createdAt)}</Text>
      </View>
    );
  }
  const failed = message.deliveryState === 'FAILED';
  return (
    <View style={{ alignSelf: own ? 'flex-end' : 'flex-start', maxWidth: '82%', marginBottom: endsGroup ? 10 : 3 }}>
      <View style={{ paddingHorizontal: 13, paddingVertical: 9, gap: 6, borderRadius: radius.lg, borderBottomRightRadius: own && endsGroup ? 4 : radius.lg, borderBottomLeftRadius: !own && endsGroup ? 4 : radius.lg, borderWidth: own ? 0 : 1, borderColor: colors.border, backgroundColor: own ? '#8126D9' : colors.card }}>
        {message.attachments.map((attachment) => <Attachment key={attachment.id} attachment={attachment} own={own} />)}
        {message.content ? <Text size={14.5} color={own ? 'white' : 'primary'} selectable>{message.content}</Text> : null}
        <Row gap={4} style={{ alignSelf: 'flex-end' }}><Text size={10.5} color={own ? FAINT : 'muted'}>{formatTime(message.createdAt)}</Text>{own ? <Ticks message={message} read={read} /> : null}</Row>
      </View>
      {failed ? <Pressable accessibilityRole="button" accessibilityLabel="Try to send this message again" hitSlop={8} onPress={() => onRetry(message)} style={{ alignSelf: 'flex-end', paddingVertical: 5 }}><Text size={12} weight="bold" color="danger">Not sent. Tap to try again.</Text></Pressable> : null}
    </View>
  );
});
