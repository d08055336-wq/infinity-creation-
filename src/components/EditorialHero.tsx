import { useState } from 'react';
import { ArrowDownRight, Film } from 'lucide-react';
import { HERO_ARTWORK_URL } from '../lib/showcaseData';

interface EditorialHeroProps {
  onStartCreating: () => void;
}

export function EditorialHero({ onStartCreating }: EditorialHeroProps) {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <section id="top" className="border-b border-[#E4E4E7]">
      <div className="max-w-[1360px] mx-auto px-6 md:px-10 py-12 md:py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-between py-2">
            <div>
              <p className="text-xs font-medium text-[#52525B] tracking-wide mb-5">
                Photos <span aria-hidden="true">·</span> Videos <span aria-hidden="true">·</span> Music{' '}
                <span aria-hidden="true">·</span> Voiceovers
              </p>

              <h1
                className="font-display font-bold text-[#111111] tracking-[-0.03em] leading-[1.04] max-w-xl"
                style={{ fontSize: 'clamp(2.4rem, 4.4vw, 4rem)', textWrap: 'balance' }}
              >
                Create anything from a photo, a clip, or your voice.
              </h1>

              <p className="mt-6 text-base md:text-[17px] text-[#52525B] leading-[1.65] max-w-lg">
                Drop any combination of photos, videos, or spoken voice notes into one open studio desk.
                Generate editorial stills, cinema motion clips, original scores, and studio voiceovers with
                instant downloads.
              </p>
            </div>

            <div className="mt-10 flex flex-wrap items-center gap-6">
              <button
                type="button"
                onClick={onStartCreating}
                className="inline-flex items-center gap-2.5 px-6 py-3 text-sm font-semibold text-white bg-[#E11D48] hover:bg-[#BE123C] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E11D48]"
              >
                <span>Open Creation Desk</span>
                <ArrowDownRight className="w-4 h-4" />
              </button>

              <a
                href="#showcase-ideas"
                className="text-sm font-medium text-[#111111] hover:text-[#E11D48] underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
              >
                Explore curated ideas
              </a>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="relative h-full min-h-[300px] lg:min-h-[390px] rounded-2xl overflow-hidden bg-[#18181B] border border-[#E4E4E7]">
              {!imgFailed ? (
                <img
                  src={HERO_ARTWORK_URL}
                  alt="Editorial film camera, studio condenser microphone, and sculptural vessel in sunlit concrete atelier"
                  referrerPolicy="no-referrer"
                  onError={() => setImgFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center p-8 text-white/80 bg-gradient-to-br from-[#18181B] to-[#27272A]">
                  <Film className="w-10 h-10 mb-3 opacity-60" />
                  <span className="font-display text-lg font-semibold">Atelier Libre Studio</span>
                </div>
              )}
              <div className="absolute inset-x-0 bottom-0 p-5 md:p-6 bg-gradient-to-t from-black/80 via-black/40 to-transparent">
                <p className="text-xs text-white/80 font-medium">
                  Any input <span aria-hidden="true">/</span> Any output <span aria-hidden="true">/</span> Zero sign-in
                </p>
                <p className="mt-1 font-display text-base md:text-lg font-semibold text-white">
                  Photo to motion, voice to soundtrack, video to editorial still
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Subtle editorial marquee divider */}
      <div className="border-t border-[#E4E4E7] bg-white overflow-hidden py-3 select-none" aria-hidden="true">
        <div className="animate-atelier-marquee text-xs font-medium text-[#52525B] tracking-wide">
          {[0, 1].map((dup) => (
            <div key={dup} className="flex items-center gap-8 pr-8 whitespace-nowrap">
              <span>Photo to Cinema Video</span>
              <span>·</span>
              <span>Voice Note to Soundtrack</span>
              <span>·</span>
              <span>Video to Editorial Still</span>
              <span>·</span>
              <span>Dual-Speaker Studio Dialogue</span>
              <span>·</span>
              <span>Multi-Turn Film Extension</span>
              <span>·</span>
              <span>Instant One-Click Download</span>
              <span>·</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
