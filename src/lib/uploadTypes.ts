import type { AssetRecord } from '../types/aipos';

/** File types a project accepts, by extension. Used by the server check and the file picker. */
export const UPLOAD_TYPES: Readonly<Record<string, AssetRecord['type']>> = {
  mp4: 'video',
  mov: 'video',
  webm: 'video',
  mkv: 'video',
  wav: 'audio',
  mp3: 'audio',
  m4a: 'audio',
  flac: 'audio',
  png: 'image',
  jpg: 'image',
  jpeg: 'image',
  webp: 'image',
  srt: 'subtitle',
  vtt: 'subtitle',
  ass: 'subtitle',
  fdx: 'script',
  fountain: 'script',
  pdf: 'document',
  docx: 'document',
  txt: 'document',
  md: 'document',
};
