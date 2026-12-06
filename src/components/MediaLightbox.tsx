import { useEffect } from 'react';
import { ArrowUpRight, AudioLines, Download, Repeat2, Trash2, X } from 'lucide-react';
import { triggerCreationDownload } from '../lib/galleryDb';
import type { CreationItem } from '../types/studio';

interface MediaLightboxProps {
  item: CreationItem | null;
  onClose: () => void;
  onUseAsInput: (item: CreationItem) => void;
  onContinueVideo: (item: CreationItem) => void;
  onDelete: (id: string) => void;
}

export function MediaLightbox({
  item,
  onClose,
  onUseAsInput,
  onContinueVideo,
  onDelete,
}: MediaLightboxProps) {
  useEffect(() => {
    if (!item) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [item, onClose]);

  if (!item) return null;

  const formattedDate = new Date(item.createdAt).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={item.title}
      onClick={onClose}
      className="fixed inset-0 z-50 bg-[#080808]/95 backdrop-blur-sm flex flex-col"
    >
      {/* Top Lightbox Header */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex items-center justify-between gap-4 px-6 md:px-10 py-4 border-b border-white/10"
      >
        <div className="min-w-0">
          <h2 className="font-display text-lg md:text-xl font-bold text-white truncate tracking-tight">
            {item.title}
          </h2>
          <p className="text-xs text-white/60 mt-0.5 truncate font-mono tabular-nums">
            {item.type.toUpperCase()} · {item.metaSummary} · {formattedDate}
          </p>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-10 h-10 rounded-full bg-white/10 hover:bg-white text-white hover:text-[#080808] flex items-center justify-center transition-colors shrink-0 cursor-pointer"
          aria-label="Close fullscreen preview"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Main Content */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex-1 overflow-y-auto px-6 md:px-10 py-8 flex flex-col lg:flex-row items-center lg:items-stretch justify-center gap-8 max-w-[1440px] w-full mx-auto"
      >
        <div className="flex-1 w-full flex items-center justify-center min-h-[280px]">
          {item.type === 'photo' && (
            <img
              src={item.objectUrl}
              alt={item.title}
              className="max-h-[70vh] max-w-full rounded-xl object-contain"
            />
          )}

          {item.type === 'video' && (
            <video
              src={item.objectUrl}
              controls
              autoPlay
              playsInline
              className="max-h-[70vh] max-w-full rounded-xl bg-black"
            />
          )}

          {item.type === 'audio' && (
            <div className="w-full max-w-xl bg-white/[0.06] border border-white/15 rounded-2xl p-8 text-white">
              <div className="flex items-center gap-3 text-white/70 text-xs mb-6">
                <AudioLines className="w-5 h-5 text-[#E11D48]" />
                <span>{item.metaSummary}</span>
              </div>
              <audio src={item.objectUrl} controls autoPlay className="w-full" />
              {item.lyricsOrScript && (
                <div className="mt-6 pt-6 border-t border-white/10 max-h-[38vh] overflow-y-auto">
                  <p className="text-xs font-medium text-white/50 mb-2">
                    {item.subtype === 'music' ? 'Lyrics & Notes' : 'Spoken Script'}
                  </p>
                  <p className="text-sm text-white/90 whitespace-pre-wrap leading-relaxed">
                    {item.lyricsOrScript}
                  </p>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right Editorial Metadata & Actions Rail */}
        <aside className="w-full lg:w-[340px] shrink-0 bg-white/[0.04] border border-white/10 rounded-2xl p-6 flex flex-col justify-between gap-6 text-white">
          <div className="space-y-5">
            <div>
              <p className="text-xs text-white/50">Direction Used</p>
              <p className="mt-1.5 text-sm text-white/90 leading-relaxed whitespace-pre-wrap">
                {item.promptUsed}
              </p>
            </div>

            {item.voiceTranscript && (
              <div className="pt-4 border-t border-white/10">
                <p className="text-xs text-white/50">Voice Transcript</p>
                <p className="mt-1.5 text-sm text-white/85 leading-relaxed">
                  “{item.voiceTranscript}”
                </p>
              </div>
            )}

            {item.inputSummary && (
              <div className="pt-4 border-t border-white/10">
                <p className="text-xs text-white/50">Source Inputs</p>
                <p className="mt-1 text-sm text-white/85">{item.inputSummary}</p>
              </div>
            )}
          </div>

          <div className="pt-5 border-t border-white/10 flex flex-col gap-2.5">
            <button
              type="button"
              onClick={() => triggerCreationDownload(item)}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#E11D48] hover:bg-[#BE123C] rounded-xl transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Download File</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onUseAsInput(item);
                onClose();
              }}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-white/10 hover:bg-white/20 rounded-xl transition-colors cursor-pointer"
            >
              <Repeat2 className="w-4 h-4" />
              <span>Use as Input in Studio</span>
            </button>

            {item.type === 'video' && item.interactionId && (
              <button
                type="button"
                onClick={() => {
                  onContinueVideo(item);
                  onClose();
                }}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-white/10 hover:bg-white/20 rounded-xl transition-colors cursor-pointer"
              >
                <ArrowUpRight className="w-4 h-4" />
                <span>Extend or Edit Video</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                onDelete(item.id);
                onClose();
              }}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium text-white/60 hover:text-[#FB7185] transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Remove from Session</span>
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
}
