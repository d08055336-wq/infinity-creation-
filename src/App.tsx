import { useCallback, useEffect, useRef, useState } from 'react';
import { CreationDesk } from './components/CreationDesk';
import { EditorialHero } from './components/EditorialHero';
import { MediaLightbox } from './components/MediaLightbox';
import { SessionGallery } from './components/SessionGallery';
import { ShowcaseStrip } from './components/ShowcaseStrip';
import { TopBar } from './components/TopBar';
import {
  clearAllCreations,
  dataUrlToBlob,
  deleteCreationRecord,
  getExtensionForMime,
  loadAllCreations,
  saveCreationRecord,
} from './lib/galleryDb';
import type {
  ActiveJob,
  AttachedPhoto,
  AttachedVideo,
  AttachedVoice,
  AudioSubtype,
  CreationItem,
  GalleryFilter,
  OutputType,
  ReplyToVideoRef,
  ShowcaseIdea,
  StoredCreationRecord,
  StudioSettings,
} from './types/studio';

const DEFAULT_SETTINGS: StudioSettings = {
  photoAspectRatio: '4:3',
  photoQuality: 'fast',
  photoImageSize: '2K',
  videoAction: 'create',
  videoAspectRatio: '16:9',
  videoDuration: '10s',
  videoResolution: '720p',
  musicLength: 'clip',
  voiceMode: 'single',
  voiceName: 'Kore',
  speakerTwoVoice: 'Puck',
  voiceStyle: '',
};

function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export default function App() {
  const [outputType, setOutputType] = useState<OutputType>('photo');
  const [audioSubtype, setAudioSubtype] = useState<AudioSubtype>('music');
  const [prompt, setPrompt] = useState('');
  const [attachedPhotos, setAttachedPhotos] = useState<AttachedPhoto[]>([]);
  const [attachedVideo, setAttachedVideo] = useState<AttachedVideo | null>(null);
  const [attachedVoice, setAttachedVoice] = useState<AttachedVoice | null>(null);
  const [replyToVideo, setReplyToVideo] = useState<ReplyToVideoRef | null>(null);
  const [settings, setSettings] = useState<StudioSettings>(DEFAULT_SETTINGS);

  const [gallery, setGallery] = useState<CreationItem[]>([]);
  const [galleryFilter, setGalleryFilter] = useState<GalleryFilter>('all');
  const [lightboxItemId, setLightboxItemId] = useState<string | null>(null);
  const [activeJob, setActiveJob] = useState<ActiveJob | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const promptTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 3200);
  }, []);

  // Load persisted session gallery from IndexedDB on mount
  useEffect(() => {
    let active = true;
    loadAllCreations().then((loaded) => {
      if (active) {
        setGallery(loaded);
      } else {
        loaded.forEach((item) => URL.revokeObjectURL(item.objectUrl));
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const scrollToDesk = useCallback((focusPrompt = false) => {
    const el = document.getElementById('studio-desk');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    if (focusPrompt) {
      window.setTimeout(() => {
        promptTextareaRef.current?.focus();
      }, 300);
    }
  }, []);

  const handleAddPhotos = useCallback((files: File[]) => {
    setAttachedPhotos((prev) => {
      const remaining = Math.max(0, 6 - prev.length);
      if (remaining === 0) return prev;
      const toAdd = files.slice(0, remaining).map((file) => ({
        id: makeId('photo'),
        file,
        previewUrl: URL.createObjectURL(file),
        name: file.name,
      }));
      return [...prev, ...toAdd];
    });
  }, []);

  const handleRemovePhoto = useCallback((id: string) => {
    setAttachedPhotos((prev) => {
      const found = prev.find((p) => p.id === id);
      if (found) URL.revokeObjectURL(found.previewUrl);
      return prev.filter((p) => p.id !== id);
    });
  }, []);

  const handleSetVideo = useCallback((file: File | null) => {
    setAttachedVideo((prev) => {
      if (prev) URL.revokeObjectURL(prev.previewUrl);
      if (!file) return null;
      return {
        id: makeId('video'),
        file,
        previewUrl: URL.createObjectURL(file),
        name: file.name,
      };
    });
    if (file) {
      setReplyToVideo(null);
    }
  }, []);

  const handleSetVoice = useCallback((file: File | null, durationSec?: number) => {
    setAttachedVoice((prev) => {
      if (prev) URL.revokeObjectURL(prev.previewUrl);
      if (!file) return null;
      return {
        id: makeId('voice'),
        file,
        previewUrl: URL.createObjectURL(file),
        name: file.name,
        durationSec,
      };
    });
  }, []);

  const handleUpdateVoiceTranscript = useCallback((transcript: string) => {
    setAttachedVoice((prev) => (prev ? { ...prev, transcript } : prev));
  }, []);

  const handleResetDraft = useCallback(() => {
    setPrompt('');
    setAttachedPhotos((prev) => {
      prev.forEach((p) => URL.revokeObjectURL(p.previewUrl));
      return [];
    });
    setAttachedVideo((prev) => {
      if (prev) URL.revokeObjectURL(prev.previewUrl);
      return null;
    });
    setAttachedVoice((prev) => {
      if (prev) URL.revokeObjectURL(prev.previewUrl);
      return null;
    });
    setReplyToVideo(null);
    setErrorMessage(null);
  }, []);

  const handleNewCreation = useCallback(() => {
    handleResetDraft();
    scrollToDesk(true);
  }, [handleResetDraft, scrollToDesk]);

  const handleUpdateSettings = useCallback((partial: Partial<StudioSettings>) => {
    setSettings((prev) => ({ ...prev, ...partial }));
  }, []);

  const handleLoadIdea = useCallback(
    (idea: ShowcaseIdea) => {
      setOutputType(idea.outputType);
      if (idea.audioSubtype) {
        setAudioSubtype(idea.audioSubtype);
      }
      setPrompt(idea.prompt);
      if (idea.voiceMode) {
        setSettings((prev) => ({
          ...prev,
          voiceMode: idea.voiceMode || prev.voiceMode,
          voiceStyle: idea.voiceStyle ?? prev.voiceStyle,
        }));
      }
      setErrorMessage(null);
      scrollToDesk(true);
      showToast(`Loaded "${idea.title}" into Creation Desk`);
    },
    [scrollToDesk, showToast]
  );

  const handleUseAsInput = useCallback(
    (item: CreationItem) => {
      const ext = getExtensionForMime(item.mimeType, item.type);
      const file = new File([item.blob], `${item.title.slice(0, 28)}.${ext}`, {
        type: item.mimeType,
      });

      if (item.type === 'photo') {
        handleAddPhotos([file]);
        setOutputType('video');
        showToast('Photo attached — ready to animate into video or remix');
      } else if (item.type === 'video') {
        handleSetVideo(file);
        setOutputType('audio');
        setAudioSubtype('music');
        showToast('Video attached — ready to score, narrate, or edit');
      } else {
        handleSetVoice(file);
        showToast('Audio attached as voice reference');
      }
      scrollToDesk(true);
    },
    [handleAddPhotos, handleSetVideo, handleSetVoice, scrollToDesk, showToast]
  );

  const handleContinueVideo = useCallback(
    (item: CreationItem) => {
      if (!item.interactionId) return;
      setOutputType('video');
      handleSetVideo(null);
      setReplyToVideo({
        interactionId: item.interactionId,
        title: item.title,
        previewUrl: item.objectUrl,
      });
      setSettings((prev) => ({ ...prev, videoAction: 'extend' }));
      setPrompt('');
      scrollToDesk(true);
      showToast('Ready to extend or edit this film');
    },
    [handleSetVideo, scrollToDesk, showToast]
  );

  const handleDeleteItem = useCallback(
    async (id: string) => {
      setGallery((prev) => {
        const target = prev.find((i) => i.id === id);
        if (target) URL.revokeObjectURL(target.objectUrl);
        return prev.filter((i) => i.id !== id);
      });
      if (lightboxItemId === id) setLightboxItemId(null);
      await deleteCreationRecord(id).catch(() => {});
      showToast('Removed from session gallery');
    },
    [lightboxItemId, showToast]
  );

  const handleClearAll = useCallback(async () => {
    setGallery((prev) => {
      prev.forEach((item) => URL.revokeObjectURL(item.objectUrl));
      return [];
    });
    setLightboxItemId(null);
    await clearAllCreations().catch(() => {});
    showToast('Session gallery cleared');
  }, [showToast]);

  const handleSubmit = async () => {
    if (activeJob) return;
    setErrorMessage(null);

    const inputParts: string[] = [];
    if (attachedPhotos.length > 0) {
      inputParts.push(`${attachedPhotos.length} ${attachedPhotos.length === 1 ? 'photo' : 'photos'}`);
    }
    if (attachedVideo) inputParts.push('video');
    if (replyToVideo) inputParts.push('previous film');
    if (attachedVoice) inputParts.push('voice');
    if (prompt.trim()) inputParts.push('prompt');
    const inputSummary = inputParts.join(' · ');

    const initialStage = attachedVoice
      ? 'Transcribing voice & preparing...'
      : attachedVideo
        ? 'Processing video clip...'
        : outputType === 'photo'
          ? 'Rendering photograph...'
          : outputType === 'video'
            ? 'Rendering cinema frames...'
            : audioSubtype === 'music'
              ? 'Composing original score...'
              : 'Synthesizing studio voice...';

    const jobId = makeId('job');
    setActiveJob({
      id: jobId,
      outputType,
      audioSubtype: outputType === 'audio' ? audioSubtype : undefined,
      stageLabel: initialStage,
      startedAt: Date.now(),
    });

    try {
      const formData = new FormData();
      formData.append('prompt', prompt.trim());

      for (const photo of attachedPhotos) {
        formData.append('photos', photo.file);
      }
      if (attachedVideo) {
        formData.append('video', attachedVideo.file);
      }
      if (attachedVoice) {
        formData.append('voice', attachedVoice.file);
      }

      let endpoint = '/api/create/photo';
      if (outputType === 'photo') {
        endpoint = '/api/create/photo';
        formData.append('aspectRatio', settings.photoAspectRatio);
        formData.append('quality', settings.photoQuality);
        formData.append('imageSize', settings.photoImageSize);
      } else if (outputType === 'video') {
        endpoint = '/api/create/video';
        formData.append('action', settings.videoAction);
        formData.append('aspectRatio', settings.videoAspectRatio);
        formData.append('duration', settings.videoDuration);
        formData.append('resolution', settings.videoResolution);
        if (replyToVideo?.interactionId) {
          formData.append('previousInteractionId', replyToVideo.interactionId);
        }
      } else {
        endpoint = '/api/create/audio';
        formData.append('subtype', audioSubtype);
        formData.append('musicLength', settings.musicLength);
        formData.append('voiceMode', settings.voiceMode);
        formData.append('voiceName', settings.voiceName);
        formData.append('speakerTwoVoice', settings.speakerTwoVoice);
        formData.append('voiceStyle', settings.voiceStyle.trim());
      }

      const response = await fetch(endpoint, {
        method: 'POST',
        body: formData,
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.error || `Request failed with status ${response.status}.`);
      }

      const blob = dataUrlToBlob(data.dataUrl, data.mimeType);
      const record: StoredCreationRecord = {
        id: makeId(outputType),
        createdAt: Date.now(),
        type: outputType,
        subtype: outputType === 'audio' ? audioSubtype : undefined,
        title: String(data.title || 'Untitled Creation'),
        promptUsed: String(data.promptUsed || prompt.trim()),
        voiceTranscript: data.voiceTranscript ? String(data.voiceTranscript) : undefined,
        lyricsOrScript: data.lyricsOrScript ? String(data.lyricsOrScript) : undefined,
        blob,
        mimeType: String(data.mimeType || blob.type),
        metaSummary: String(data.metaSummary || ''),
        inputSummary,
        modelUsed: String(data.modelUsed || ''),
        interactionId: data.interactionId ? String(data.interactionId) : undefined,
      };

      await saveCreationRecord(record);
      const hydrated: CreationItem = {
        ...record,
        objectUrl: URL.createObjectURL(blob),
      };

      setGallery((prev) => [hydrated, ...prev]);
      setGalleryFilter((prev) => (prev === 'all' || prev === outputType ? prev : 'all'));
      if (data.voiceTranscript && attachedVoice) {
        handleUpdateVoiceTranscript(String(data.voiceTranscript));
      }
      showToast(`Created "${record.title}"`);

      const galleryEl = document.getElementById('session-gallery');
      if (galleryEl) {
        galleryEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Something went wrong while creating your media.'
      );
    } finally {
      setActiveJob(null);
    }
  };

  const lightboxItem = lightboxItemId ? gallery.find((g) => g.id === lightboxItemId) || null : null;

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F7F5] text-[#111111]">
      <TopBar onNewCreation={handleNewCreation} />

      <main className="flex-1">
        <EditorialHero onStartCreating={() => scrollToDesk(true)} />

        <CreationDesk
          outputType={outputType}
          setOutputType={setOutputType}
          audioSubtype={audioSubtype}
          setAudioSubtype={setAudioSubtype}
          prompt={prompt}
          setPrompt={setPrompt}
          attachedPhotos={attachedPhotos}
          onAddPhotos={handleAddPhotos}
          onRemovePhoto={handleRemovePhoto}
          attachedVideo={attachedVideo}
          onSetVideo={handleSetVideo}
          attachedVoice={attachedVoice}
          onSetVoice={handleSetVoice}
          onUpdateVoiceTranscript={handleUpdateVoiceTranscript}
          replyToVideo={replyToVideo}
          onClearReplyToVideo={() => setReplyToVideo(null)}
          settings={settings}
          onUpdateSettings={handleUpdateSettings}
          isGenerating={Boolean(activeJob)}
          generationStage={activeJob?.stageLabel || ''}
          errorMessage={errorMessage}
          onClearError={() => setErrorMessage(null)}
          onSubmit={handleSubmit}
          onResetDraft={handleResetDraft}
          promptTextareaRef={promptTextareaRef}
        />

        <SessionGallery
          items={gallery}
          filter={galleryFilter}
          setFilter={setGalleryFilter}
          activeJob={activeJob}
          onOpenLightbox={setLightboxItemId}
          onUseAsInput={handleUseAsInput}
          onContinueVideo={handleContinueVideo}
          onDeleteItem={handleDeleteItem}
          onClearAll={handleClearAll}
        />

        <ShowcaseStrip onLoadIdea={handleLoadIdea} />
      </main>

      <footer className="border-t border-[#E4E4E7] bg-white">
        <div className="max-w-[1360px] mx-auto px-6 md:px-10 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#52525B]">
          <p className="font-display font-semibold text-sm text-[#111111]">Atelier Libre</p>
          <div className="flex flex-wrap items-center gap-6">
            <a href="#studio-desk" className="hover:text-[#111111] transition-colors">
              Creation Desk
            </a>
            <a href="#session-gallery" className="hover:text-[#111111] transition-colors">
              Session Gallery
            </a>
            <a href="#showcase-ideas" className="hover:text-[#111111] transition-colors">
              Editorial Showcase
            </a>
          </div>
        </div>
      </footer>

      <MediaLightbox
        item={lightboxItem}
        onClose={() => setLightboxItemId(null)}
        onUseAsInput={handleUseAsInput}
        onContinueVideo={handleContinueVideo}
        onDelete={handleDeleteItem}
      />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-6 right-6 z-40 px-4 py-3 rounded-xl bg-[#111111] text-white text-sm font-medium shadow-lg"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
