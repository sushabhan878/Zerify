import React from 'react';
import { ImagePlus, Trash2 } from 'lucide-react-native';
import { useMutation } from '@tanstack/react-query';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { ActivityIndicator, Pressable, View } from 'react-native';
import { messageOf } from '@/services/api';
import { UploadService } from '@/services/upload.service';
import { radius, space, useTheme } from '@/theme';
import { Field, IconButton, Text, useToast } from '@/ui';
import { mediaUrl } from '@/utils/media';

const MAX_BYTES = 10 * 1024 * 1024;

/** Picks and uploads one image. The box keeps its size while it is empty, uploading or filled. */
export function ImageField({ label, hint, value, onChange, height = 150, square, onBusy }: { label: string; hint?: string; value?: string | null; onChange: (url: string) => void; height?: number; square?: boolean; onBusy?: (busy: boolean) => void }) {
  const { colors } = useTheme();
  const toast = useToast();
  const upload = useMutation({
    mutationFn: async () => {
      const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.85, allowsEditing: !!square, aspect: square ? [1, 1] : undefined });
      const asset = picked.assets?.[0];
      if (picked.canceled || !asset) return null;
      if (asset.fileSize && asset.fileSize > MAX_BYTES) throw new Error('Choose an image smaller than 10 MB.');
      onBusy?.(true);
      return UploadService.image({ uri: asset.uri, name: asset.fileName || 'photo.jpg', type: asset.mimeType || 'image/jpeg', file: asset.file });
    },
    onSuccess: (url) => { if (url) onChange(url); },
    onError: (error) => toast.error(messageOf(error)),
    onSettled: () => onBusy?.(false),
  });
  const uri = mediaUrl(value);
  return (
    <Field label={label} hint={hint}>
      <View style={{ width: square ? height : '100%', height }}>
        <Pressable accessibilityRole="button" accessibilityLabel={value ? `Change ${label.toLowerCase()}` : `Add ${label.toLowerCase()}`} accessibilityState={{ busy: upload.isPending }} disabled={upload.isPending} onPress={() => upload.mutate()} style={{ flex: 1, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', gap: 6, borderRadius: radius.lg, borderWidth: 1.5, borderStyle: uri ? 'solid' : 'dashed', borderColor: colors.borderStrong, backgroundColor: colors.subtle }}>
          {uri && !upload.isPending ? <Image source={{ uri }} contentFit="cover" transition={150} style={{ position: 'absolute', inset: 0 }} />
            : upload.isPending ? <><ActivityIndicator color={colors.accent} /><Text size={12.5} color="muted">Uploading…</Text></>
              : <><ImagePlus size={24} color={colors.accent} /><Text size={12.5} weight="semibold" color="muted" align="center">{square ? 'Add' : 'Choose an image'}</Text></>}
        </Pressable>
        {uri && !upload.isPending ? <View style={{ position: 'absolute', top: space.sm, right: space.sm, borderRadius: radius.full, backgroundColor: colors.card }}><IconButton icon={Trash2} size={34} iconSize={16} tone="rose" label={`Remove ${label.toLowerCase()}`} onPress={() => onChange('')} /></View> : null}
      </View>
    </Field>
  );
}
