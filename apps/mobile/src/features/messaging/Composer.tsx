import React, { useEffect, useRef, useState } from 'react';
import { FileText, ImagePlus, Paperclip, SendHorizontal, X } from 'lucide-react-native';
import { Platform, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useMessaging } from '@/contexts/MessagingContext';
import type { MessageItem } from '@/services/messaging.service';
import { fonts, radius, space, useTheme } from '@/theme';
import { Button, CONTENT_MAX_WIDTH, IconButton, ProgressBar, Row, Sheet, Text, useKeyboardOpen } from '@/ui';
import { MAX_MESSAGE } from './messages';
import { useAttachments } from './useAttachments';

const TYPING_EVERY = 1000;
const TYPING_STOP = 2500;

export function Composer({ conversationId, onSend, onSent }: { conversationId: string; onSend: (text: string) => void; onSent: (message: MessageItem) => void }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const keyboardOpen = useKeyboardOpen();
  const { emit } = useMessaging();
  const { attach, upload, cancel } = useAttachments(conversationId, onSent);
  const [text, setText] = useState('');
  const [menu, setMenu] = useState(false);
  const typing = useRef<{ sent: number; timer?: ReturnType<typeof setTimeout> }>({ sent: 0 });
  const stop = () => { clearTimeout(typing.current.timer); if (typing.current.sent) emit('typing:stop', { conversationId }); typing.current.sent = 0; };
  useEffect(() => { const state = typing.current; return () => clearTimeout(state.timer); }, []);

  const change = (value: string) => {
    setText(value);
    if (!value.trim()) return stop();
    const now = Date.now();
    if (now - typing.current.sent > TYPING_EVERY) { emit('typing:start', { conversationId }); typing.current.sent = now; }
    clearTimeout(typing.current.timer);
    typing.current.timer = setTimeout(stop, TYPING_STOP);
  };
  const send = () => { if (!text.trim()) return; stop(); onSend(text); setText(''); };
  // The sheet has to be gone before the phone can show its own picker.
  const choose = (kind: 'media' | 'file') => { setMenu(false); setTimeout(() => void attach(kind), 350); };

  return (
    <View style={{ backgroundColor: colors.card, borderTopWidth: 1, borderTopColor: colors.border, paddingBottom: keyboardOpen ? 0 : insets.bottom }}>
      <View style={{ width: '100%', maxWidth: CONTENT_MAX_WIDTH, alignSelf: 'center', paddingHorizontal: space.md, paddingVertical: space.sm, gap: space.sm }}>
        {upload ? (
          <Row gap={space.md}>
            <View style={{ flex: 1, minWidth: 0, gap: 5 }}><Text size={12.5} weight="semibold" lines={1}>{`Sending ${upload.name}`}</Text><ProgressBar value={upload.percent} /></View>
            <IconButton icon={X} size={36} label="Cancel upload" onPress={cancel} />
          </Row>
        ) : null}
        <Row gap={space.sm} align="flex-end">
          <IconButton icon={Paperclip} size={44} label="Attach a file" disabled={!!upload} onPress={() => setMenu(true)} />
          <TextInput
            accessibilityLabel="Message"
            multiline
            rows={1}
            maxLength={MAX_MESSAGE}
            maxFontSizeMultiplier={1.2}
            value={text}
            onChangeText={change}
            onKeyPress={(event) => { const key = event.nativeEvent as { key: string; shiftKey?: boolean }; if (Platform.OS === 'web' && key.key === 'Enter' && !key.shiftKey) { event.preventDefault(); send(); } }}
            placeholder="Write a message"
            placeholderTextColor={colors.placeholder}
            style={{ flex: 1, minWidth: 0, minHeight: 44, maxHeight: 120, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.subtle, color: colors.text, fontFamily: fonts.medium, fontSize: 15, lineHeight: 20, paddingHorizontal: 14, paddingTop: 11, paddingBottom: 11, textAlignVertical: 'center' }}
          />
          <IconButton icon={SendHorizontal} size={44} active label="Send message" disabled={!text.trim()} onPress={send} />
        </Row>
      </View>
      <Sheet open={menu} onClose={() => setMenu(false)} title="Send a file" subtitle="Up to 25 MB">
        <Button size="lg" variant="outline" icon={ImagePlus} title="Photo or video" onPress={() => choose('media')} />
        <Button size="lg" variant="outline" icon={FileText} title="Document" onPress={() => choose('file')} />
      </Sheet>
    </View>
  );
}
