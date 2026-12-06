import { useState } from 'react';
import { ArrowUpRight, AudioLines, Image as ImageIcon } from 'lucide-react';
import { SHOWCASE_IDEAS } from '../lib/showcaseData';
import type { ShowcaseIdea } from '../types/studio';

interface ShowcaseStripProps {
  onLoadIdea: (idea: ShowcaseIdea) => void;
}

export function ShowcaseStrip({ onLoadIdea }: ShowcaseStripProps) {
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  return (
    <section
      id="showcase-ideas"
      className="max-w-[1360px] mx-auto px-6 md:px-10 py-12 md:py-16 border-t border-[#E4E4E7]"
    >
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
        <div>
          <p className="text-xs font-medium text-[#52525B]">03. Curated Showcase</p>
          <h2 className="mt-1 font-display text-2xl md:text-3xl font-bold tracking-tight text-[#111111]">
            Start from an editorial study
          </h2>
        </div>
        <p className="text-sm text-[#52525B] max-w-md">
          Click any study below to pre-fill the Creation Desk, then customize it with your own photos,
          video clip, or voice note.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {SHOWCASE_IDEAS.map((idea) => {
          const hasImage = Boolean(idea.imageUrl && !failedImages[idea.id]);
          return (
            <article
              key={idea.id}
              className="group bg-white border border-[#E4E4E7] hover:border-[#111111] rounded-2xl overflow-hidden flex flex-col justify-between transition-colors"
            >
              <div>
                {idea.imageUrl ? (
                  <div className="aspect-[4/3] bg-[#18181B] overflow-hidden relative">
                    {hasImage ? (
                      <img
                        src={idea.imageUrl}
                        alt={idea.title}
                        referrerPolicy="no-referrer"
                        onError={() => setFailedImages((prev) => ({ ...prev, [idea.id]: true }))}
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center p-6 text-white/70 bg-gradient-to-br from-[#18181B] to-[#27272A]">
                        <ImageIcon className="w-7 h-7 mb-2 opacity-60" />
                        <span className="text-xs font-medium">{idea.categoryLabel}</span>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="aspect-[4/3] bg-[#111111] p-6 flex flex-col justify-between text-white">
                    <div className="flex items-center justify-between text-xs text-white/60">
                      <span className="font-mono">{idea.indexLabel}</span>
                      <AudioLines className="w-4 h-4 text-[#E11D48]" />
                    </div>
                    <div>
                      <p className="font-display text-lg font-bold leading-snug">
                        “Notice how the light cuts straight across the concrete...”
                      </p>
                      <p className="mt-2 text-xs text-white/60">Alex & Sam · Dual-Speaker WAV</p>
                    </div>
                  </div>
                )}

                <div className="p-5">
                  <p className="text-xs text-[#52525B]">
                    {idea.indexLabel} <span aria-hidden="true">/</span> {idea.categoryLabel}
                  </p>
                  <h3 className="mt-2 font-display text-lg font-bold text-[#111111] tracking-tight leading-snug">
                    {idea.title}
                  </h3>
                  <p className="mt-2 text-sm text-[#52525B] leading-relaxed">{idea.description}</p>
                </div>
              </div>

              <div className="px-5 pb-5 pt-2">
                <button
                  type="button"
                  onClick={() => onLoadIdea(idea)}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#111111] group-hover:text-[#E11D48] transition-colors cursor-pointer"
                >
                  <span>Load Idea</span>
                  <ArrowUpRight className="w-4 h-4" />
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
