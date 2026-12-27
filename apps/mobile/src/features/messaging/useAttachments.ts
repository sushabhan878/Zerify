import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { messageOf } from '@/services/api';
import { MessagingService, type MessageItem } from '@/services/messaging.service';
import type { LocalFile } from '@/services/upload.service';
import { useToast } from '@/ui';
import { fileSize } from '@/utils/text';

async function pick(kind: 'media' | 'file', types: string[]): Promise<(LocalFile & { size?: number }) | null> {
  if (kind === 'media') {
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images', 'videos'], quality: 0.85 });
    const asset = result.assets?.[0];
    return result.canceled || !asset ? null : { uri: asset.uri, name: asset.fileName || (asset.type === 'video' ? 'video.mp4' : 'photo.jpg'), type: asset.mimeType || (asset.type === 'video' ? 'video/mp4' : 'image/jpeg'), size: asset.fileSize, file: asset.file };
  }
  const result = await DocumentPicker.getDocumentAsync({ type: types.length ? types : '*/*', copyToCacheDirectory: true });
  const asset = result.assets?.[0];
  return result.canceled || !asset ? null : { uri: asset.uri, name: asset.name, type: asset.mimeType || 'application/octet-stream', size: asset.size, file: asset.file };
}

/** Picks, checks and uploads one file at a time. Limits come from the server. */
export function useAttachments(conversationId: string, onSent: (message: MessageItem) => void) {
  const toast = useToast();
  const { data: config } = useQuery({ queryKey: ['attachment-config'], queryFn: MessagingService.getAttachmentConfig, staleTime: Infinity });
  const [upload, setUpload] = useState<{ name: string; percent: number } | null>(null);
  const abort = useRef<AbortController | null>(null);
  useEffect(() => () => abort.current?.abort(), []);

  const attach = async (kind: 'media' | 'file') => {
    try {
      const file = await pick(kind, config?.allowedMimeTypes ?? []);
      if (!file) return;
      const size = file.size ?? (await (await fetch(file.uri)).blob()).size;
      if (config && size > config.maxFileSize) throw new Error(`Choose a file smaller than ${fileSize(config.maxFileSize)}.`);
      if (config && !config.allowedMimeTypes.includes(file.type)) throw new Error('This type of file cannot be sent.');
      const controller = new AbortController();
      abort.current = controller;
      setUpload({ name: file.name, percent: 0 });
      onSent(await MessagingService.sendAttachment(conversationId, { ...file, size }, (percent) => setUpload({ name: file.name, percent }), controller.signal));
    } catch (error) {
      if (!(error instanceof Error && error.message === 'CANCELLED')) toast.error(messageOf(error));
    } finally {
      abort.current = null;
      setUpload(null);
    }
  };
  return { attach, upload, cancel: () => abort.current?.abort() };
}
