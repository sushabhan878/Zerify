import React, { useState } from 'react';
import { Download, FileText, ImageOff, X } from 'lucide-react-native';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { ActivityIndicator, Modal, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { openLink } from '@/lib/links';
import { MessagingService, type AttachmentItem } from '@/services/messaging.service';
import { radius, space, useTheme } from '@/theme';
import { Row, Skeleton, Stack, Text, useToast } from '@/ui';
import { fileSize } from '@/utils/text';

const SIDE = 220;

/** Download links are signed and short-lived, so one is requested when it is needed. */
function useDownload(attachment: AttachmentItem) {
  const toast = useToast();
  return useMutation({ mutationFn: () => MessagingService.getDownloadUrl(attachment.id), onSuccess: ({ url }) => openLink(url), onError: () => toast.error('This file cannot be downloaded right now.') });
}

function Photo({ attachment }: { attachment: AttachmentItem }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState(false);
  const link = useQuery({ queryKey: ['attachment', attachment.id], queryFn: () => MessagingService.getDownloadUrl(attachment.id), enabled: attachment.status === 'AVAILABLE', staleTime: 4 * 60_000 });
  const source = link.data ? { uri: link.data.url, cacheKey: attachment.id } : null;
  const broken = failed || link.isError;
  return (
    <>
      <Pressable accessibilityRole="imagebutton" accessibilityLabel={`Open picture ${attachment.fileName}`} disabled={!source || broken} onPress={() => setOpen(true)} style={{ width: SIDE, height: SIDE, borderRadius: radius.md, overflow: 'hidden', backgroundColor: colors.muted }}>
        {broken ? <Stack gap={6} style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}><ImageOff size={22} color={colors.placeholder} /><Text size={12} color="muted">Preview not available</Text></Stack> : source ? <Image source={source} style={{ width: SIDE, height: SIDE }} contentFit="cover" transition={120} onError={() => setFailed(true)} /> : <Skeleton width={SIDE} height={SIDE} />}
      </Pressable>
      <Modal visible={open} transparent animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={() => setOpen(false)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.94)' }}>
          {source ? <Image source={source} style={{ flex: 1 }} contentFit="contain" accessibilityLabel={attachment.fileName} /> : null}
          <Pressable accessibilityRole="button" accessibilityLabel="Close picture" onPress={() => setOpen(false)} style={{ position: 'absolute', top: insets.top + space.md, right: space.lg, width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.18)' }}><X size={20} color="#FFFFFF" /></Pressable>
        </View>
      </Modal>
    </>
  );
}

function File({ attachment, own }: { attachment: AttachmentItem; own: boolean }) {
  const { colors } = useTheme();
  const download = useDownload(attachment);
  const ready = attachment.status === 'AVAILABLE';
  const ink = own ? '#FFFFFF' : colors.accentText;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`Download ${attachment.fileName}`} disabled={!ready || download.isPending} onPress={() => download.mutate()} style={{ width: SIDE, minHeight: 48 }}>
      <Row gap={space.md}>
        <FileText size={24} color={ink} />
        <Stack gap={1} style={{ flex: 1, minWidth: 0 }}><Text size={13.5} weight="bold" color={own ? 'white' : 'primary'} lines={1}>{attachment.fileName}</Text><Text size={11.5} color={own ? 'rgba(255,255,255,0.82)' : 'muted'}>{ready ? fileSize(attachment.fileSize) : attachment.status === 'BLOCKED' || attachment.status === 'FAILED' ? 'Not available' : 'Being checked'}</Text></Stack>
        <View style={{ width: 20, alignItems: 'center' }}>{download.isPending ? <ActivityIndicator size="small" color={ink} /> : ready ? <Download size={17} color={ink} /> : null}</View>
      </Row>
    </Pressable>
  );
}

export const Attachment = ({ attachment, own }: { attachment: AttachmentItem; own: boolean }) => (attachment.mimeType.startsWith('image/') ? <Photo attachment={attachment} /> : <File attachment={attachment} own={own} />);
