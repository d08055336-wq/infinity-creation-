import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  AudioLines,
  Clapperboard,
  FileAudio,
  Film,
  ImagePlus,
  Loader2,
  Mic,
  Music,
  RotateCcw,
  Square,
  Upload,
  Video,
  Wand2,
  X,
} from 'lucide-react';
import { useVoiceRecorder } from '../hooks/useVoiceRecorder';
import type {
  AttachedPhoto,
  AttachedVideo,
  AttachedVoice,
  AudioSubtype,
  OutputType,
  ReplyToVideoRef,
  StudioSettings,
} from '../types/studio';

interface CreationDeskProps {
  outputType: OutputType;
  setOutputType: (type: OutputType) => void;
  audioSubtype: AudioSubtype;
  setAudioSubtype: (sub: AudioSubtype) => void;
  prompt: string;
  setPrompt: (text: string) => void;
  attachedPhotos: AttachedPhoto[];
  onAddPhotos: (files: File[]) => void;
  onRemovePhoto: (id: string) => void;
  attachedVideo: AttachedVideo | null;
  onSetVideo: (file: File | null) => void;
  attachedVoice: AttachedVoice | null;
  onSetVoice: (file: File | null, durationSec?: number) => void;
  onUpdateVoiceTranscript: (transcript: string) => void;
  replyToVideo: ReplyToVideoRef | null;
  onClearReplyToVideo: () => void;
  settings: StudioSettings;
  onUpdateSettings: (partial: Partial<StudioSettings>) => void;
  isGenerating: boolean;
  generationStage: string;
  errorMessage: string | null;
  onClearError: () => void;
  onSubmit: () => void;
  onResetDraft: () => void;
  promptTextareaRef: React.RefObject<HTMLTextAreaElement | null>;
}

const VOICE_OPTIONS: Array<StudioSettings['voiceName']> = ['Kore', 'Puck', 'Charon', 'Fenrir', 'Zephyr'];

function formatTimer(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function CreationDesk({
  outputType,
  setOutputType,
  audioSubtype,
  setAudioSubtype,
  prompt,
  setPrompt,
  attachedPhotos,
  onAddPhotos,
  onRemovePhoto,
  attachedVideo,
  onSetVideo,
  attachedVoice,
  onSetVoice,
  onUpdateVoiceTranscript,
  replyToVideo,
  onClearReplyToVideo,
  settings,
  onUpdateSettings,
  isGenerating,
  generationStage,
  errorMessage,
  onClearError,
  onSubmit,
  onResetDraft,
  promptTextareaRef,
}: CreationDeskProps) {
  const photoInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);
  const voiceInputRef = useRef<HTMLInputElement>(null);

  const [isDragging, setIsDragging] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [recorderError, setRecorderError] = useState<string | null>(null);

  const { isRecording, elapsedSec, levels, startRecording, stopRecording, cancelRecording } = useVoiceRecorder({
    onRecordingComplete: (file, durationSec) => {
      setRecorderError(null);
      onSetVoice(file, durationSec);
    },
    onError: (msg) => {
      setRecorderError(msg);
    },
  });

  const handleMixedFiles = (fileList: FileList | File[]) => {
    const files = Array.from(fileList);
    const images: File[] = [];
    let firstVideo: File | null = null;
    let firstAudio: File | null = null;

    for (const file of files) {
      if (file.type.startsWith('image/')) {
        images.push(file);
      } else if (file.type.startsWith('video/') && !firstVideo) {
        firstVideo = file;
      } else if (file.type.startsWith('audio/') && !firstAudio) {
        firstAudio = file;
      }
    }

    if (images.length > 0) onAddPhotos(images);
    if (firstVideo) onSetVideo(firstVideo);
    if (firstAudio) onSetVoice(firstAudio);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleMixedFiles(e.dataTransfer.files);
    }
  };

  const handleTranscribeVoice = async () => {
    if (!attachedVoice || isTranscribing) return;
    setIsTranscribing(true);
    setRecorderError(null);
    try {
      const form = new FormData();
      form.append('voice', attachedVoice.file);
      const res = await fetch('/api/transcribe', {
        method: 'POST',
        body: form,
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not transcribe voice clip.');
      }
      const text = String(data.transcript || '').trim();
      if (text) {
        onUpdateVoiceTranscript(text);
        if (!prompt.trim()) {
          setPrompt(text);
        }
      }
    } catch (err) {
      setRecorderError(err instanceof Error ? err.message : 'Transcription failed.');
    } finally {
      setIsTranscribing(false);
    }
  };

  const getPromptPlaceholder = (): string => {
    if (outputType === 'photo') {
      return attachedPhotos.length > 0 || attachedVideo
        ? 'Describe how to transform, combine, or restyle your attached media (optional if you recorded a voice direction)...'
        : 'Describe the photograph you want to create, or simply drop a photo/video or record your voice...';
    }
    if (outputType === 'video') {
      if (replyToVideo) {
        return 'Describe how to edit or continue this film (e.g., "Pull the camera back slowly as rain begins to fall")...';
      }
      return attachedPhotos.length > 0 || attachedVideo
        ? 'Describe the camera motion, action, or edit you want to apply to your uploaded media...'
        : 'Describe your scene in motion, or upload photos/video and speak your direction...';
    }
    if (audioSubtype === 'music') {
      return 'Describe the instruments, mood, genre, or tempo—or attach a photo or video to score it automatically...';
    }
    if (settings.voiceMode === 'dialogue') {
      return 'Write a two-speaker script (e.g. "Alex: Welcome in." / "Sam: Glad to be here.") or attach a photo/video to auto-script a conversation...';
    }
    return 'Write what the voice should say, speak into the microphone, or attach a photo/video to generate a voiceover script...';
  };

  const inputSummaryParts: string[] = [];
  if (attachedPhotos.length > 0) {
    inputSummaryParts.push(`${attachedPhotos.length} ${attachedPhotos.length === 1 ? 'photo' : 'photos'}`);
  }
  if (attachedVideo) inputSummaryParts.push('1 video');
  if (replyToVideo) inputSummaryParts.push('continuing film');
  if (attachedVoice) inputSummaryParts.push('voice clip');
  if (prompt.trim()) inputSummaryParts.push('text prompt');

  const hasAnyInput = inputSummaryParts.length > 0;

  const submitLabel =
    outputType === 'photo'
      ? 'Create Photo'
      : outputType === 'video'
        ? replyToVideo || settings.videoAction === 'extend'
          ? 'Extend Video'
          : settings.videoAction === 'edit'
            ? 'Edit Video'
            : 'Create Video'
        : audioSubtype === 'music'
          ? 'Create Music'
          : settings.voiceMode === 'dialogue'
            ? 'Create Dialogue'
            : 'Create Voiceover';

  return (
    <section id="studio-desk" className="max-w-[1360px] mx-auto px-6 md:px-10 pt-12 md:pt-16 pb-10">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
        <div>
          <p className="text-xs font-medium text-[#52525B]">01. Creation Desk</p>
          <h2 className="mt-1 font-display text-2xl md:text-3xl font-bold tracking-tight text-[#111111]">
            Drop your media, speak, or write
          </h2>
        </div>

        {/* Output Type Segmented Control */}
        <div
          className="inline-flex items-center p-1 bg-white border border-[#E4E4E7] rounded-xl self-start md:self-auto"
          role="tablist"
          aria-label="Choose what to create"
        >
          {(
            [
              { id: 'photo', label: 'Photo', icon: ImagePlus },
              { id: 'video', label: 'Video', icon: Clapperboard },
              { id: 'audio', label: 'Audio', icon: AudioLines },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = outputType === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setOutputType(tab.id)}
                className={`inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E11D48] ${
                  active ? 'bg-[#111111] text-white' : 'text-[#52525B] hover:text-[#111111]'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Single-Elevation Studio Card */}
      <div className="bg-white border border-[#E4E4E7] rounded-2xl p-6 md:p-8">
        {/* Audio Sub-Mode Switch */}
        {outputType === 'audio' && (
          <div className="flex flex-wrap items-center justify-between gap-4 pb-6 mb-6 border-b border-[#E4E4E7]">
            <div className="inline-flex items-center p-1 bg-[#F7F7F5] rounded-lg">
              <button
                type="button"
                onClick={() => setAudioSubtype('music')}
                className={`inline-flex items-center gap-2 px-3.5 py-1.5 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  audioSubtype === 'music' ? 'bg-white text-[#111111] shadow-xs' : 'text-[#52525B] hover:text-[#111111]'
                }`}
              >
                <Music className="w-4 h-4" />
                <span>Music Track</span>
              </button>
              <button
                type="button"
                onClick={() => setAudioSubtype('voiceover')}
                className={`inline-flex items-center gap-2 px-3.5 py-1.5 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  audioSubtype === 'voiceover'
                    ? 'bg-white text-[#111111] shadow-xs'
                    : 'text-[#52525B] hover:text-[#111111]'
                }`}
              >
                <Mic className="w-4 h-4" />
                <span>Voiceover & Dialogue</span>
              </button>
            </div>

            <p className="text-xs text-[#52525B]">
              {audioSubtype === 'music'
                ? 'Compose from text, voice direction, or uploaded photo & video mood'
                : 'Generate studio WAV narration or two-speaker dialogue from text, voice, photo, or video'}
            </p>
          </div>
        )}

        {/* Continuing a previously generated video banner */}
        {outputType === 'video' && replyToVideo && (
          <div className="mb-6 flex items-center justify-between gap-4 p-4 rounded-xl bg-[#F7F7F5] border border-[#E4E4E7]">
            <div className="flex items-center gap-3 min-w-0">
              <video
                src={replyToVideo.previewUrl}
                muted
                className="w-16 h-10 rounded-lg object-cover bg-black shrink-0"
              />
              <div className="min-w-0">
                <p className="text-xs font-medium text-[#52525B]">Multi-turn video session</p>
                <p className="text-sm font-semibold text-[#111111] truncate">{replyToVideo.title}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClearReplyToVideo}
              className="p-2 text-[#52525B] hover:text-[#111111] rounded-lg hover:bg-white transition-colors cursor-pointer"
              aria-label="Detach previous video session"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Multimodal Drop & Capture Tray */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          className={`rounded-xl border border-dashed transition-colors p-5 md:p-6 ${
            isDragging
              ? 'border-[#E11D48] bg-[#FFF1F2]'
              : 'border-[#D4D4D8] bg-[#F7F7F5]/65 hover:border-[#A1A1AA]'
          }`}
        >
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              <p className="text-sm font-semibold text-[#111111]">
                Attach photos, a video clip, or your voice
              </p>
              <p className="mt-0.5 text-xs text-[#52525B]">
                Drag and drop files anywhere here, or record your voice live—mix any inputs together.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <input
                ref={photoInputRef}
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={(e) => {
                  if (e.target.files?.length) onAddPhotos(Array.from(e.target.files));
                  e.target.value = '';
                }}
              />
              <input
                ref={videoInputRef}
                type="file"
                accept="video/*"
                className="hidden"
                onChange={(e) => {
                  if (e.target.files?.[0]) onSetVideo(e.target.files[0]);
                  e.target.value = '';
                }}
              />
              <input
                ref={voiceInputRef}
                type="file"
                accept="audio/*"
                className="hidden"
                onChange={(e) => {
                  if (e.target.files?.[0]) onSetVoice(e.target.files[0]);
                  e.target.value = '';
                }}
              />

              <button
                type="button"
                onClick={() => photoInputRef.current?.click()}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-[#111111] bg-white border border-[#E4E4E7] hover:border-[#111111] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ImagePlus className="w-3.5 h-3.5" />
                <span>Add Photos{attachedPhotos.length > 0 ? ` (${attachedPhotos.length}/6)` : ''}</span>
              </button>

              <button
                type="button"
                onClick={() => videoInputRef.current?.click()}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-[#111111] bg-white border border-[#E4E4E7] hover:border-[#111111] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Video className="w-3.5 h-3.5" />
                <span>{attachedVideo ? 'Replace Video' : 'Add Video'}</span>
              </button>

              <button
                type="button"
                onClick={() => voiceInputRef.current?.click()}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-[#111111] bg-white border border-[#E4E4E7] hover:border-[#111111] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Upload Voice</span>
              </button>

              {!isRecording ? (
                <button
                  type="button"
                  onClick={startRecording}
                  className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-white bg-[#111111] hover:bg-[#E11D48] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Mic className="w-3.5 h-3.5" />
                  <span>Record Voice</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={stopRecording}
                  className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-white bg-[#E11D48] hover:bg-[#BE123C] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Square className="w-3 h-3 fill-current" />
                  <span>Stop ({formatTimer(elapsedSec)})</span>
                </button>
              )}
            </div>
          </div>

          {/* Live Voice Recording Meter */}
          {isRecording && (
            <div className="mt-4 p-4 rounded-xl bg-white border border-[#FECDD3] flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="flex items-end gap-1 h-6" aria-hidden="true">
                  {levels.map((lvl, idx) => (
                    <span
                      key={idx}
                      className="w-1 rounded-full bg-[#E11D48] transition-transform duration-75"
                      style={{
                        height: '24px',
                        transform: `scaleY(${lvl})`,
                        transformOrigin: 'bottom',
                      }}
                    />
                  ))}
                </div>
                <div>
                  <p className="text-sm font-semibold text-[#111111]">Listening to your voice</p>
                  <p className="text-xs font-mono tabular-nums text-[#52525B]">
                    Recording · {formatTimer(elapsedSec)}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={cancelRecording}
                  className="px-3 py-1.5 text-xs font-medium text-[#52525B] hover:text-[#111111] rounded-lg cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={stopRecording}
                  className="px-4 py-1.5 text-xs font-semibold text-white bg-[#E11D48] hover:bg-[#BE123C] rounded-lg cursor-pointer"
                >
                  Attach Recording
                </button>
              </div>
            </div>
          )}

          {recorderError && (
            <div className="mt-4 flex items-center justify-between gap-3 p-3 rounded-lg bg-[#FFF1F2] text-[#9F1239] text-xs">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{recorderError}</span>
              </div>
              <button
                type="button"
                onClick={() => setRecorderError(null)}
                className="p-1 hover:opacity-75 cursor-pointer"
                aria-label="Dismiss voice notice"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Attached Previews */}
          {(attachedPhotos.length > 0 || attachedVideo || attachedVoice) && (
            <div className="mt-5 pt-5 border-t border-[#E4E4E7] flex flex-col gap-4">
              {attachedPhotos.length > 0 && (
                <div className="flex flex-wrap gap-3">
                  {attachedPhotos.map((photo, idx) => (
                    <div
                      key={photo.id}
                      className="relative group w-24 h-24 rounded-xl overflow-hidden bg-white border border-[#E4E4E7]"
                    >
                      <img
                        src={photo.previewUrl}
                        alt={`Reference photo ${idx + 1}: ${photo.name}`}
                        className="w-full h-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => onRemovePhoto(photo.id)}
                        className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-black/75 text-white flex items-center justify-center opacity-90 hover:bg-[#E11D48] transition-colors cursor-pointer"
                        aria-label={`Remove ${photo.name}`}
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {attachedVideo && (
                  <div className="flex items-center justify-between gap-3 p-3 rounded-xl bg-white border border-[#E4E4E7]">
                    <div className="flex items-center gap-3 min-w-0">
                      <video
                        src={attachedVideo.previewUrl}
                        muted
                        className="w-16 h-12 rounded-lg object-cover bg-black shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="text-xs text-[#52525B] flex items-center gap-1.5">
                          <Film className="w-3.5 h-3.5" />
                          <span>Reference Video</span>
                        </p>
                        <p className="text-sm font-medium text-[#111111] truncate">{attachedVideo.name}</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onSetVideo(null)}
                      className="p-2 text-[#52525B] hover:text-[#E11D48] rounded-lg cursor-pointer"
                      aria-label="Remove video"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                )}

                {attachedVoice && (
                  <div className="flex flex-col gap-2.5 p-3 rounded-xl bg-white border border-[#E4E4E7]">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <FileAudio className="w-4 h-4 text-[#E11D48] shrink-0" />
                        <span className="text-sm font-medium text-[#111111] truncate">
                          {attachedVoice.name}
                        </span>
                        {attachedVoice.durationSec ? (
                          <span className="text-xs font-mono tabular-nums text-[#52525B] shrink-0">
                            · {formatTimer(attachedVoice.durationSec)}
                          </span>
                        ) : null}
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={handleTranscribeVoice}
                          disabled={isTranscribing}
                          className="px-2.5 py-1 text-xs font-medium text-[#111111] bg-[#F7F7F5] hover:bg-[#E4E4E7] rounded-md transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50"
                        >
                          {isTranscribing ? 'Transcribing...' : 'Transcribe'}
                        </button>
                        <button
                          type="button"
                          onClick={() => onSetVoice(null)}
                          className="p-1.5 text-[#52525B] hover:text-[#E11D48] rounded-lg cursor-pointer"
                          aria-label="Remove voice clip"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                    <audio src={attachedVoice.previewUrl} controls className="w-full h-9" />
                    {attachedVoice.transcript && (
                      <p className="text-xs text-[#52525B] line-clamp-2">
                        Spoken: “{attachedVoice.transcript}”
                      </p>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Prompt Textarea */}
        <div className="mt-6">
          <label htmlFor="studio-prompt" className="sr-only">
            Creative direction or script
          </label>
          <textarea
            id="studio-prompt"
            ref={promptTextareaRef}
            rows={3}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder={getPromptPlaceholder()}
            className="w-full resize-y min-h-[96px] rounded-xl bg-[#F7F7F5] border border-[#E4E4E7] focus:border-[#111111] focus:bg-white focus:outline-none px-4 py-3.5 text-[15px] text-[#111111] placeholder:text-[#71717A] leading-relaxed transition-colors"
          />
        </div>

        {/* Plain-English Mode Controls */}
        <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-4">
          {outputType === 'photo' && (
            <>
              <div className="flex items-center gap-2">
                <span className="text-xs font-medium text-[#52525B] whitespace-nowrap">Frame</span>
                <div className="inline-flex items-center p-1 bg-[#F7F7F5] rounded-lg">
                  {(['1:1', '4:3', '3:4', '16:9', '9:16'] as const).map((ratio) => (
                    <button
                      key={ratio}
                      type="button"
                      onClick={() => onUpdateSettings({ photoAspectRatio: ratio })}
                      className={`px-2.5 py-1 text-xs font-medium font-mono tabular-nums rounded-md transition-colors cursor-pointer ${
                        settings.photoAspectRatio === ratio
                          ? 'bg-white text-[#111111] shadow-xs'
                          : 'text-[#52525B] hover:text-[#111111]'
                      }`}
                    >
                      {ratio}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs font-medium text-[#52525B] whitespace-nowrap">Detail</span>
                <div className="inline-flex items-center p-1 bg-[#F7F7F5] rounded-lg">
                  {(
                    [
                      { id: 'fast', label: 'Fast' },
                      { id: 'ultra', label: 'Ultra' },
                    ] as const
                  ).map((q) => (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => onUpdateSettings({ photoQuality: q.id })}
                      className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                        settings.photoQuality === q.id
                          ? 'bg-white text-[#111111] shadow-xs'
                          : 'text-[#52525B] hover:text-[#111111]'
                      }`}
                    >
                      {q.label}
                    </button>
                  ))}
                </div>
              </div>

              {settings.photoQuality === 'ultra' && (
                <div className="flex items-center gap-2">
                  <span className="text-xs font-medium text-[#52525B] whitespace-nowrap">Size</span>
                  <div className="inline-flex items-center p-1 bg-[#F7F7F5] rounded-lg">
                    {(['1K', '2K', '4K'] as const).map((sz) => (
                      <button
                        key={sz}
                        type="button"
                        onClick={() => onUpdateSettings({ photoImageSize: sz })}
                        className={`px-2.5 py-1 text-xs font-medium font-mono rounded-md transition-colors cursor-pointer ${
                          settings.photoImageSize === sz
                            ? 'bg-white text-[#111111] shadow-xs'
                            : 'text-[#52525B] hover:text-[#111111]'
                        }`}
                      >
                        {sz}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}

          {outputType === 'video' && (
            <>
              <div className="flex items-center gap-2">
                <span className="text-xs font-medium text-[#52525B] whitespace-nowrap">Action</span>
                <div className="inline-flex items-center p-1 bg-[#F7F7F5] rounded-lg">
                  {(
                    [
                      { id: 'create', label: 'Create / Animate' },
                      { id: 'edit', label: 'Edit Video' },
                      { id: 'extend', label: 'Extend Clip' },
                    ] as const
                  ).map((act) => (
                    <button
                      key={act.id}
                      type="button"
                      onClick={() => onUpdateSettings({ videoAction: act.id })}
                      className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                        settings.videoAction === act.id
                          ? 'bg-white text-[#111111] shadow-xs'
                          : 'text-[#52525B] hover:text-[#111111]'
                      }`}
                    >
                      {act.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs font-medium text-[#52525B] whitespace-nowrap">Frame</span>
                <div className="inline-flex items-center p-1 bg-[#F7F7F5] rounded-lg">
                  {(['16:9', '9:16'] as const).map((ratio) => (
                    <button
                      key={ratio}
                      type="button"
                      onClick={() => onUpdateSettings({ videoAspectRatio: ratio })}
                      className={`px-2.5 py-1 text-xs font-medium font-mono tabular-nums rounded-md transition-colors cursor-pointer ${
                        settings.videoAspectRatio === ratio
                          ? 'bg-white text-[#111111] shadow-xs'
                          : 'text-[#52525B] hover:text-[#111111]'
                      }`}
                    >
                      {ratio}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs font-medium text-[#52525B] whitespace-nowrap">Length</span>
                <div className="inline-flex items-center p-1 bg-[#F7F7F5] rounded-lg">
                  {(['5s', '10s', '15s'] as const).map((dur) => (
                    <button
                      key={dur}
                      type="button"
                      onClick={() => onUpdateSettings({ videoDuration: dur })}
                      className={`px-2.5 py-1 text-xs font-medium font-mono tabular-nums rounded-md transition-colors cursor-pointer ${
                        settings.videoDuration === dur
                          ? 'bg-white text-[#111111] shadow-xs'
                          : 'text-[#52525B] hover:text-[#111111]'
                      }`}
                    >
                      {dur}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs font-medium text-[#52525B] whitespace-nowrap">Quality</span>
                <div className="inline-flex items-center p-1 bg-[#F7F7F5] rounded-lg">
                  {(['720p', '1080p'] as const).map((res) => (
                    <button
                      key={res}
                      type="button"
                      onClick={() => onUpdateSettings({ videoResolution: res })}
                      className={`px-2.5 py-1 text-xs font-medium font-mono rounded-md transition-colors cursor-pointer ${
                        settings.videoResolution === res
                          ? 'bg-white text-[#111111] shadow-xs'
                          : 'text-[#52525B] hover:text-[#111111]'
                      }`}
                    >
                      {res}
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}

          {outputType === 'audio' && audioSubtype === 'music' && (
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-[#52525B] whitespace-nowrap">Track Length</span>
              <div className="inline-flex items-center p-1 bg-[#F7F7F5] rounded-lg">
                {(
                  [
                    { id: 'clip', label: '30s Clip' },
                    { id: 'full', label: 'Full Track' },
                  ] as const
                ).map((len) => (
                  <button
                    key={len.id}
                    type="button"
                    onClick={() => onUpdateSettings({ musicLength: len.id })}
                    className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      settings.musicLength === len.id
                        ? 'bg-white text-[#111111] shadow-xs'
                        : 'text-[#52525B] hover:text-[#111111]'
                    }`}
                  >
                    {len.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {outputType === 'audio' && audioSubtype === 'voiceover' && (
            <>
              <div className="flex items-center gap-2">
                <span className="text-xs font-medium text-[#52525B] whitespace-nowrap">Cast</span>
                <div className="inline-flex items-center p-1 bg-[#F7F7F5] rounded-lg">
                  {(
                    [
                      { id: 'single', label: 'Single Voice' },
                      { id: 'dialogue', label: 'Two Speakers' },
                    ] as const
                  ).map((mode) => (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => onUpdateSettings({ voiceMode: mode.id })}
                      className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                        settings.voiceMode === mode.id
                          ? 'bg-white text-[#111111] shadow-xs'
                          : 'text-[#52525B] hover:text-[#111111]'
                      }`}
                    >
                      {mode.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-2">
                <label htmlFor="voice-one" className="text-xs font-medium text-[#52525B] whitespace-nowrap">
                  {settings.voiceMode === 'dialogue' ? 'Alex' : 'Voice'}
                </label>
                <select
                  id="voice-one"
                  value={settings.voiceName}
                  onChange={(e) =>
                    onUpdateSettings({ voiceName: e.target.value as StudioSettings['voiceName'] })
                  }
                  className="px-3 py-1.5 text-xs font-medium text-[#111111] bg-[#F7F7F5] border border-[#E4E4E7] rounded-lg focus:outline-none focus:border-[#111111]"
                >
                  {VOICE_OPTIONS.map((v) => (
                    <option key={v} value={v}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>

              {settings.voiceMode === 'dialogue' && (
                <div className="flex items-center gap-2">
                  <label htmlFor="voice-two" className="text-xs font-medium text-[#52525B] whitespace-nowrap">
                    Sam
                  </label>
                  <select
                    id="voice-two"
                    value={settings.speakerTwoVoice}
                    onChange={(e) =>
                      onUpdateSettings({ speakerTwoVoice: e.target.value as StudioSettings['speakerTwoVoice'] })
                    }
                    className="px-3 py-1.5 text-xs font-medium text-[#111111] bg-[#F7F7F5] border border-[#E4E4E7] rounded-lg focus:outline-none focus:border-[#111111]"
                  >
                    {VOICE_OPTIONS.map((v) => (
                      <option key={v} value={v}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="flex-1 min-w-[200px] flex items-center gap-2">
                <label htmlFor="voice-style" className="text-xs font-medium text-[#52525B] whitespace-nowrap">
                  Delivery
                </label>
                <input
                  id="voice-style"
                  type="text"
                  value={settings.voiceStyle}
                  onChange={(e) => onUpdateSettings({ voiceStyle: e.target.value })}
                  placeholder="e.g. Warm documentary narrator"
                  className="w-full px-3 py-1.5 text-xs text-[#111111] bg-[#F7F7F5] border border-[#E4E4E7] rounded-lg focus:bg-white focus:border-[#111111] focus:outline-none"
                />
              </div>
            </>
          )}
        </div>

        {/* Error Alert */}
        {errorMessage && (
          <div
            role="alert"
            className="mt-6 flex items-start justify-between gap-4 p-4 rounded-xl bg-[#FFF1F2] border border-[#FECDD3] text-[#9F1239]"
          >
            <div className="flex items-start gap-3">
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-semibold">Generation could not be completed</p>
                <p className="mt-1 text-sm leading-relaxed">{errorMessage}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClearError}
              className="p-1.5 rounded-lg hover:bg-white/70 transition-colors cursor-pointer"
              aria-label="Dismiss error"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Footer Action Bar */}
        <div className="mt-6 pt-6 border-t border-[#E4E4E7] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4 text-xs text-[#52525B]">
            <span>
              {hasAnyInput
                ? `Inputs: ${inputSummaryParts.join(' · ')}`
                : 'Attach any photo, video, voice note, or type an idea to begin'}
            </span>
            {hasAnyInput && !isGenerating && (
              <button
                type="button"
                onClick={onResetDraft}
                className="inline-flex items-center gap-1 text-[#52525B] hover:text-[#111111] underline underline-offset-4 cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reset</span>
              </button>
            )}
          </div>

          <button
            type="button"
            disabled={isGenerating || !hasAnyInput}
            onClick={onSubmit}
            className="inline-flex items-center justify-center gap-2.5 px-6 py-3 text-sm font-semibold text-white bg-[#E11D48] hover:bg-[#BE123C] disabled:bg-[#D4D4D8] disabled:text-[#71717A] rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E11D48]"
          >
            {isGenerating ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>{generationStage || 'Creating...'}</span>
              </>
            ) : (
              <>
                <Wand2 className="w-4 h-4" />
                <span>{submitLabel}</span>
              </>
            )}
          </button>
        </div>
      </div>
    </section>
  );
}
