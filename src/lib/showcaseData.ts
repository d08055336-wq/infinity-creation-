import type { ShowcaseIdea } from '../types/studio';

export const HERO_ARTWORK_URL = '/src/assets/images/hero_editorial_atelier_1796479961840.jpg';

export const SHOWCASE_IDEAS: ShowcaseIdea[] = [
  {
    id: 'idea-photo-editorial',
    indexLabel: '01',
    outputType: 'photo',
    categoryLabel: 'Editorial Still',
    title: 'Sculpted Crimson in Concrete Light',
    description: 'High-contrast architectural fashion still with sharp natural shadow geometry.',
    prompt:
      'Avant-garde editorial fashion photograph of a structured crimson wool coat billowing inside a sunlit brutalist concrete atrium, dramatic diagonal window shadows, crisp medium-format grain, 35mm Leica look.',
    imageUrl: '/src/assets/images/showcase_photo_editorial_1796479963075.jpg',
    aspectClass: 'aspect-[4/3]',
  },
  {
    id: 'idea-video-cinema',
    indexLabel: '02',
    outputType: 'video',
    categoryLabel: 'Motion Film',
    title: 'Twilight Streetcar in Rain',
    description: 'Slow tracking cinema shot across wet cobblestones and amber reflections.',
    prompt:
      'Slow anamorphic tracking shot following a vintage evening tram gliding down rain-slicked cobblestone streets at dusk, warm amber streetlamp reflections shimmering on wet stone, gentle mist drifting across the frame.',
    imageUrl: '/src/assets/images/showcase_video_cinema_1796479964744.jpg',
    aspectClass: 'aspect-[16/9]',
  },
  {
    id: 'idea-audio-score',
    indexLabel: '03',
    outputType: 'audio',
    audioSubtype: 'music',
    categoryLabel: 'Original Score',
    title: 'Analog Tape Nocturne',
    description: 'Warm felt piano, bowed cello, and subtle tape hiss built for late-night scenes.',
    prompt:
      'An intimate 30-second cinematic chamber piece with warm felt piano, resonant solo cello, soft analog tape texture, slow 76 BPM pulse, bittersweet nostalgic atmosphere.',
    imageUrl: '/src/assets/images/showcase_audio_vinyl_1796479964933.jpg',
    aspectClass: 'aspect-[4/3]',
  },
  {
    id: 'idea-audio-dialogue',
    indexLabel: '04',
    outputType: 'audio',
    audioSubtype: 'voiceover',
    categoryLabel: 'Studio Dialogue',
    title: 'Two-Voice Exhibition Monograph',
    description: 'Natural dual-speaker studio narration ready to pair with any photo or film reel.',
    prompt:
      'Alex: Notice how the light cuts straight across the concrete before the tram even turns the corner.\nSam: |yeah| It feels less like a street scene and more like a stage set built for a single five-second glance.',
    aspectClass: 'aspect-[4/3]',
    voiceMode: 'dialogue',
    voiceStyle: 'Warm, articulate documentary curator conversation',
  },
];
