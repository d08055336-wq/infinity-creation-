interface TopBarProps {
  onNewCreation: () => void;
}

export function TopBar({ onNewCreation }: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 bg-[#F7F7F5]/95 backdrop-blur-sm border-b border-[#E4E4E7]">
      <div className="max-w-[1360px] mx-auto px-6 md:px-10 h-16 flex items-center justify-between gap-8">
        <a
          href="#top"
          className="font-display text-xl font-bold tracking-tight text-[#111111] whitespace-nowrap shrink-0"
        >
          Atelier Libre
        </a>

        <nav className="hidden md:flex items-center gap-8 text-sm font-medium text-[#52525B]">
          <a
            href="#studio-desk"
            className="hover:text-[#111111] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Studio
          </a>
          <a
            href="#session-gallery"
            className="hover:text-[#111111] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Gallery
          </a>
          <a
            href="#showcase-ideas"
            className="hover:text-[#111111] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Showcase
          </a>
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onNewCreation}
            className="px-4 py-2 text-sm font-medium text-white bg-[#111111] hover:bg-[#27272A] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E11D48]"
          >
            New Creation
          </button>
        </div>
      </div>
    </header>
  );
}
