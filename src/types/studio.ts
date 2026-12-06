export type OutputType = 'photo' | 'video' | 'audio';
export type AudioSubtype = 'music' | 'voiceover';
export type GalleryFilter = 'all' | 'photo' | 'video' | 'audio';

export interface AttachedPhoto {
  id: string;
  file: File;
  previewUrl: string;
  name: string;
}

export interface AttachedVideo {
  id: string;
  file: File;
  previewUrl: string;
  name: string;
}

export interface AttachedVoice {
  id: string;
  file: File;
  previewUrl: string;
  name: string;
  durationSec?: number;
  transcript?: string;
}

export interface ReplyToVideoRef {
  interactionId: string;
  title: string;
  previewUrl: string;
}

export interface StudioSettings {
  photoAspectRatio: '1:1' | '4:3' | '3:4' | '16:9' | '9:16';
  photoQuality: 'fast' | 'ultra';
  photoImageSize: '1K' | '2K' | '4K';
  videoAction: 'create' | 'edit' | 'extend';
  videoAspectRatio: '16:9' | '9:16';
  videoDuration: '5s' | '10s' | '15s';
  videoResolution: '720p' | '1080p';
  musicLength: 'clip' | 'full';
  voiceMode: 'single' | 'dialogue';
  voiceName: 'Kore' | 'Puck' | 'Charon' | 'Fenrir' | 'Zephyr';
  speakerTwoVoice: 'Kore' | 'Puck' | 'Charon' | 'Fenrir' | 'Zephyr';
  voiceStyle: string;
}

export interface StoredCreationRecord {
  id: string;
  createdAt: number;
  type: OutputType;
  subtype?: AudioSubtype;
  title: string;
  promptUsed: string;
  voiceTranscript?: string;
  lyricsOrScript?: string;
  blob: Blob;
  mimeType: string;
  metaSummary: string;
  inputSummary: string;
  modelUsed: string;
  interactionId?: string;
}

export interface CreationItem extends StoredCreationRecord {
  objectUrl: string;
}

export interface ActiveJob {
  id: string;
  outputType: OutputType;
  audioSubtype?: AudioSubtype;
  stageLabel: string;
  startedAt: number;
}

export interface ShowcaseIdea {
  id: string;
  indexLabel: string;
  outputType: OutputType;
  audioSubtype?: AudioSubtype;
  categoryLabel: string;
  title: string;
  description: string;
  prompt: string;
  imageUrl?: string;
  aspectClass: string;
  voiceStyle?: string;
  voiceMode?: 'single' | 'dialogue';
}
