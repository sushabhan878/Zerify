import { Platform } from 'react-native';
import { apiRequest } from './api';

export interface LocalFile { uri: string; name: string; type: string; size?: number; file?: unknown }

/** Adds a picked file to a form. Phones send the address of the file; browsers need the file itself. */
export function appendFile(form: FormData, field: string, { uri, name, type, file }: LocalFile) {
  if (Platform.OS === 'web' && file) form.append(field, file as Blob, name);
  else form.append(field, { uri, name, type } as unknown as Blob);
  return form;
}

export const UploadService = {
  /** JPEG, PNG or WebP up to 10 MB. Resolves with the public address of the image. */
  async image(file: LocalFile): Promise<string> {
    const result = await apiRequest<{ url?: string; secure_url?: string }>('/file-upload/upload', { method: 'POST', body: appendFile(new FormData(), 'file', file) });
    const url = result?.url || result?.secure_url;
    if (!url) throw new Error('The image could not be saved. Please try again.');
    return url;
  },
};
