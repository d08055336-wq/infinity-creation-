import { useEffect, useRef, useState } from 'react';
import {
  ArrowUpRight,
  AudioLines,
  Download,
  Film,
  Loader2,
  Maximize2,
  Pause,
  Play,
  Repeat2,
  Trash2,
} from 'lucide-react';
import { triggerCreationDownload } from '../lib/galleryDb';
import type { ActiveJob, CreationItem, GalleryFilter } from '../types/studio';

interface SessionGalleryProps {
  items: CreationItem[];
  filter: GalleryFilter;
  setFilter: (f: GalleryFilter) => void;
  activeJob: ActiveJob | null;
  onOpenLightbox: (id: string) => void;
  onUseAsInput: (item: CreationItem) => void;
  onContinueVideo: (item: CreationItem) => void;
  onDeleteItem: (id: string) => void;
  onClearAll: () => void;
}

function formatRelativeTime(timestamp: number): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return new Date(timestamp).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

function ActiveJobCard({ job }: { job: ActiveJob }) {
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    setElapsed(Math.max(0, Math.floor((Date.now() - job.startedAt) / 1000)));
    const id = window.setInterval(() => {
      setElapsed(Math.max(0, Math.floor((Date.now() - job.startedAt) / 1000)));
    }, 500);
    return () => window.clearInterval(id);
  }, [job.startedAt]);

  const typeLabel =
    job.outputType === 'photo'
      ? 'Photo'
      : job.outputType === 'video'
        ? 'Video'
        : job.audioSubtype === 'music'
          ? 'Music Track'
          : 'Voiceover';

  return (
    <div className="bg-white border border-[#E4E4E7] rounded-2xl p-6 flex flex-col justify-between min-h-[280px]">
      <div className="flex items-center justify-between text-xs text-[#52525B]">
        <span>In Progress · {typeLabel}</span>
        <span className="font-mono tabular-nums">{elapsed}s</span>
      </div>

      <div className="my-8 flex flex-col items-start gap-3">
        <Loader2 className="w-7 h-7 text-[#E11D48] animate-spin" />
        <p className="font-display text-xl font-bold text-[#111111] tracking-tight">{job.stageLabel}</p>
        <p className="text-sm text-[#52525B] leading-relaxed">
          {job.outputType === 'video'
            ? 'Cinema video rendering can take one to three minutes. You can keep browsing the gallery while it completes.'
            : 'Processing your inputs and rendering studio output.'}
        </p>
      </div>

      <div className="h-1 w-full bg-[#F4F4F5] rounded-full overflow-hidden">
        <div className="h-full w-1/2 bg-[#E11D48] rounded-full animate-pulse" />
      </div>
    </div>
  );
}

function AudioTile({
  item,
  onOpen,
  onUseAsInput,
  onDownload,
}: {
  item: CreationItem;
  onOpen: () => void;
  onUseAsInput: () => void;
  onDownload: () => void;
}) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0);

  const togglePlay = (e: React.MouseEvent) => {
    e.stopPropagation();
    const el = audioRef.current;
    if (!el) return;
    if (isPlaying) {
      el.pause();
    } else {
      el.play().catch(() => {});
    }
  };

  return (
    <article
      onClick={onOpen}
      className="group bg-white border border-[#E4E4E7] hover:border-[#111111] rounded-2xl p-6 flex flex-col justify-between transition-colors cursor-pointer min-h-[280px]"
    >
      <audio
        ref={audioRef}
        src={item.objectUrl}
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        onEnded={() => {
          setIsPlaying(false);
          setProgress(0);
        }}
        onTimeUpdate={(e) => {
          const el = e.currentTarget;
          if (el.duration && Number.isFinite(el.duration)) {
            setProgress((el.currentTime / el.duration) * 100);
          }
        }}
      />

      <div>
        <div className="flex items-center justify-between gap-3 text-xs text-[#52525B]">
          <span className="truncate">{item.metaSummary}</span>
          <span className="font-mono tabular-nums shrink-0">{formatRelativeTime(item.createdAt)}</span>
        </div>

        <h3 className="mt-3 font-display text-xl font-bold text-[#111111] tracking-tight leading-snug line-clamp-2">
          {item.title}
        </h3>

        {item.lyricsOrScript && (
          <p className="mt-2.5 text-sm text-[#52525B] line-clamp-3 leading-relaxed">
            {item.lyricsOrScript}
          </p>
        )}
      </div>

      <div className="mt-6 pt-5 border-t border-[#E4E4E7]">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={togglePlay}
            className="w-10 h-10 rounded-full bg-[#111111] hover:bg-[#E11D48] text-white flex items-center justify-center shrink-0 transition-colors cursor-pointer"
            aria-label={isPlaying ? `Pause ${item.title}` : `Play ${item.title}`}
          >
            {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
          </button>

          <div className="flex-1 min-w-0">
            <div className="h-1.5 w-full bg-[#F4F4F5] rounded-full overflow-hidden">
              <div
                className="h-full bg-[#E11D48] transition-all duration-150"
                style={{ width: `${progress}%` }}
              />
            </div>
            <p className="mt-1.5 text-xs text-[#52525B] truncate">
              {item.inputSummary || 'Audio studio output'}
            </p>
          </div>
        </div>

        <div className="mt-4 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onUseAsInput();
            }}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#52525B] hover:text-[#111111] cursor-pointer"
          >
            <Repeat2 className="w-3.5 h-3.5" />
            <span>Use as Input</span>
          </button>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onDownload();
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#111111] bg-[#F7F7F5] hover:bg-[#111111] hover:text-white rounded-lg transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download</span>
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}

export function SessionGallery({
  items,
  filter,
  setFilter,
  activeJob,
  onOpenLightbox,
  onUseAsInput,
  onContinueVideo,
  onDeleteItem,
  onClearAll,
}: SessionGalleryProps) {
  const [confirmClear, setConfirmClear] = useState(false);

  const filteredItems = items.filter((item) => (filter === 'all' ? true : item.type === filter));

  const counts = {
    all: items.length,
    photo: items.filter((i) => i.type === 'photo').length,
    video: items.filter((i) => i.type === 'video').length,
    audio: items.filter((i) => i.type === 'audio').length,
  };

  return (
    <section id="session-gallery" className="max-w-[1360px] mx-auto px-6 md:px-10 py-12 md:py-16 border-t border-[#E4E4E7]">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-5 mb-8">
        <div>
          <p className="text-xs font-medium text-[#52525B]">02. Session Gallery</p>
          <div className="mt-1 flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h2 className="font-display text-2xl md:text-3xl font-bold tracking-tight text-[#111111]">
              Your creations
            </h2>
            <span className="text-sm text-[#52525B] font-mono tabular-nums">
              {items.length} {items.length === 1 ? 'work' : 'works'} · Stored locally in browser
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Interactive Filter Tabs */}
          <div
            className="inline-flex items-center p-1 bg-white border border-[#E4E4E7] rounded-xl"
            role="tablist"
            aria-label="Filter gallery by media type"
          >
            {(
              [
                { id: 'all', label: 'All', count: counts.all },
                { id: 'photo', label: 'Photos', count: counts.photo },
                { id: 'video', label: 'Videos', count: counts.video },
                { id: 'audio', label: 'Audio', count: counts.audio },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={filter === tab.id}
                onClick={() => setFilter(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  filter === tab.id
                    ? 'bg-[#111111] text-white'
                    : 'text-[#52525B] hover:text-[#111111]'
                }`}
              >
                {tab.label}
                {tab.count > 0 ? <span className="ml-1.5 opacity-70 font-mono tabular-nums">{tab.count}</span> : null}
              </button>
            ))}
          </div>

          {items.length > 0 && (
            confirmClear ? (
              <div className="inline-flex items-center gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    onClearAll();
                    setConfirmClear(false);
                  }}
                  className="px-3 py-1.5 font-semibold text-white bg-[#E11D48] hover:bg-[#BE123C] rounded-lg cursor-pointer"
                >
                  Confirm Clear
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="px-2.5 py-1.5 text-[#52525B] hover:text-[#111111] cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#52525B] hover:text-[#E11D48] transition-colors whitespace-nowrap cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Clear Gallery</span>
              </button>
            )
          )}
        </div>
      </div>

      {/* Empty State */}
      {!activeJob && filteredItems.length === 0 ? (
        <div className="bg-white border border-[#E4E4E7] rounded-2xl px-6 py-16 text-center">
          <div className="max-w-md mx-auto">
            <AudioLines className="w-8 h-8 text-[#A1A1AA] mx-auto mb-4" />
            <h3 className="font-display text-xl font-bold text-[#111111]">
              {items.length === 0 ? 'Your gallery wall is open' : `No ${filter} works yet`}
            </h3>
            <p className="mt-2 text-sm text-[#52525B] leading-relaxed">
              {items.length === 0
                ? 'Upload a photo, drop a video clip, or record your voice in the Creation Desk above. Every finished work appears here ready for fullscreen viewing, remixing, and one-click download.'
                : 'Switch the filter back to All or create a new piece above.'}
            </p>
            {items.length > 0 && filter !== 'all' && (
              <button
                type="button"
                onClick={() => setFilter('all')}
                className="mt-5 px-4 py-2 text-xs font-semibold text-white bg-[#111111] hover:bg-[#27272A] rounded-lg cursor-pointer"
              >
                Show All Works
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {activeJob && <ActiveJobCard job={activeJob} />}

          {filteredItems.map((item, idx) => {
            const isFeatured = filter === 'all' && !activeJob && idx === 0 && filteredItems.length >= 2 && item.type !== 'audio';

            if (item.type === 'audio') {
              return (
                <AudioTile
                  key={item.id}
                  item={item}
                  onOpen={() => onOpenLightbox(item.id)}
                  onUseAsInput={() => onUseAsInput(item)}
                  onDownload={() => triggerCreationDownload(item)}
                />
              );
            }

            return (
              <article
                key={item.id}
                onClick={() => onOpenLightbox(item.id)}
                className={`group bg-white border border-[#E4E4E7] hover:border-[#111111] rounded-2xl overflow-hidden flex flex-col transition-colors cursor-pointer ${
                  isFeatured ? 'md:col-span-2' : ''
                }`}
              >
                <div
                  className={`relative bg-[#111111] overflow-hidden ${
                    isFeatured ? 'aspect-[16/9]' : 'aspect-[4/3]'
                  }`}
                >
                  {item.type === 'photo' ? (
                    <img
                      src={item.objectUrl}
                      alt={item.title}
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                    />
                  ) : (
                    <video
                      src={item.objectUrl}
                      muted
                      loop
                      playsInline
                      onMouseEnter={(e) => e.currentTarget.play().catch(() => {})}
                      onMouseLeave={(e) => {
                        e.currentTarget.pause();
                        e.currentTarget.currentTime = 0;
                      }}
                      className="w-full h-full object-cover"
                    />
                  )}

                  <div className="absolute top-3 right-3 flex items-center gap-1.5 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenLightbox(item.id);
                      }}
                      className="w-9 h-9 rounded-full bg-black/75 text-white hover:bg-[#E11D48] flex items-center justify-center transition-colors cursor-pointer"
                      aria-label={`Open ${item.title} fullscreen`}
                    >
                      <Maximize2 className="w-4 h-4" />
                    </button>
                  </div>

                  {item.type === 'video' && (
                    <div className="absolute bottom-3 left-3 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-black/70 text-white text-[11px] font-medium pointer-events-none">
                      <Film className="w-3 h-3" />
                      <span>Hover to preview</span>
                    </div>
                  )}
                </div>

                <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                  <div>
                    <div className="flex items-center justify-between gap-2 text-xs text-[#52525B]">
                      <span className="truncate">
                        {item.type === 'photo' ? 'Photo' : 'Video'} · {item.metaSummary}
                      </span>
                      <span className="font-mono tabular-nums shrink-0">{formatRelativeTime(item.createdAt)}</span>
                    </div>
                    <h3 className="mt-2 font-display text-lg font-bold text-[#111111] tracking-tight line-clamp-1">
                      {item.title}
                    </h3>
                    {item.inputSummary && (
                      <p className="mt-1 text-xs text-[#52525B] truncate">From {item.inputSummary}</p>
                    )}
                  </div>

                  <div className="pt-3 border-t border-[#E4E4E7] flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onUseAsInput(item);
                        }}
                        className="inline-flex items-center gap-1 text-xs font-medium text-[#52525B] hover:text-[#111111] cursor-pointer"
                      >
                        <Repeat2 className="w-3.5 h-3.5" />
                        <span>Use as Input</span>
                      </button>

                      {item.type === 'video' && item.interactionId && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onContinueVideo(item);
                          }}
                          className="inline-flex items-center gap-1 text-xs font-medium text-[#52525B] hover:text-[#E11D48] cursor-pointer"
                        >
                          <ArrowUpRight className="w-3.5 h-3.5" />
                          <span>Extend / Edit</span>
                        </button>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          triggerCreationDownload(item);
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#111111] bg-[#F7F7F5] hover:bg-[#111111] hover:text-white rounded-lg transition-colors cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Download</span>
                      </button>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteItem(item.id);
                        }}
                        className="p-1.5 text-[#71717A] hover:text-[#E11D48] rounded-lg transition-colors cursor-pointer"
                        aria-label={`Delete ${item.title}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
