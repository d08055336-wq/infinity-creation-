import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import fs from 'fs';
import os from 'os';
import path from 'path';

const SHARED_HEADERS = {
  'User-Agent': 'aistudio-build',
};

function getApiKey(): string {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key || key === 'MY_GEMINI_API_KEY') {
    const err = new Error(
      'Gemini API key is not configured. Please select or add an API key in Settings > Secrets.'
    ) as Error & { status?: number };
    err.status = 403;
    throw err;
  }
  return key;
}

let cachedAi: GoogleGenAI | null = null;
let cachedAudioAi: GoogleGenAI | null = null;
let cachedKey = '';

function getClients(): { ai: GoogleGenAI; audioAi: GoogleGenAI } {
  const apiKey = getApiKey();
  if (!cachedAi || !cachedAudioAi || cachedKey !== apiKey) {
    cachedKey = apiKey;
    cachedAi = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: SHARED_HEADERS },
    });
    // Audio transcription and Gemini 3.8 TTS require v1beta on SDK >= 3.0.0.
    cachedAudioAi = new GoogleGenAI({
      apiKey,
      apiVersion: 'v1beta',
      httpOptions: { headers: SHARED_HEADERS },
    });
  }
  return { ai: cachedAi, audioAi: cachedAudioAi };
}

export interface UploadedMediaFile {
  buffer: Buffer;
  mimeType: string;
  originalName: string;
}

export interface ApiErrorInfo {
  status: number;
  message: string;
}

export function formatGeminiError(error: unknown): ApiErrorInfo {
  const rawMessage =
    error instanceof Error ? error.message : typeof error === 'string' ? error : 'Unknown generation error.';
  const statusFromErr =
    typeof error === 'object' && error !== null && 'status' in error && typeof (error as { status?: unknown }).status === 'number'
      ? (error as { status: number }).status
      : undefined;

  const lower = rawMessage.toLowerCase();

  if (
    statusFromErr === 403 ||
    lower.includes('permission_denied') ||
    lower.includes('api_key_invalid') ||
    lower.includes('api key not valid') ||
    lower.includes('api key is not configured')
  ) {
    return {
      status: 403,
      message:
        'Your Gemini API key could not access this model. Please check or select a valid API key in Settings > Secrets.',
    };
  }

  if (
    statusFromErr === 429 ||
    lower.includes('resource_exhausted') ||
    lower.includes('quota') ||
    lower.includes('billing') ||
    lower.includes('paid')
  ) {
    return {
      status: 429,
      message:
        'This model requires a billing-enabled Gemini API key or higher quota. You can select one in Settings > Secrets, or try Voiceover & Dialogue which works on the standard tier.',
    };
  }

  if (lower.includes('safety') || lower.includes('blocked') || lower.includes('prohibited')) {
    return {
      status: 400,
      message:
        'The request could not be completed under standard Gemini safety guidelines. Please adjust the prompt or reference media and try again.',
    };
  }

  return {
    status: statusFromErr && statusFromErr >= 400 && statusFromErr < 600 ? statusFromErr : 500,
    message: rawMessage.length > 360 ? `${rawMessage.slice(0, 360)}...` : rawMessage,
  };
}

function normalizeAudioMime(mimeType: string): string {
  const base = (mimeType || 'audio/webm').split(';')[0].trim().toLowerCase();
  if (base === 'audio/m4a' || base === 'audio/x-m4a') return 'audio/mp4';
  if (base === 'audio/wave' || base === 'audio/x-wav') return 'audio/wav';
  if (base === 'video/webm') return 'audio/webm';
  return base || 'audio/webm';
}

function deriveTitle(prompt: string, fallback: string): string {
  const clean = prompt.replace(/\s+/g, ' ').trim();
  if (!clean) return fallback;
  const words = clean.split(' ').slice(0, 6).join(' ');
  const trimmed = words.replace(/[.,;:!?]+$/, '');
  return trimmed.length > 48 ? `${trimmed.slice(0, 45)}...` : trimmed;
}

export async function transcribeVoiceFile(voice: UploadedMediaFile): Promise<string> {
  const { audioAi } = getClients();
  const base64Audio = voice.buffer.toString('base64');
  const mimeType = normalizeAudioMime(voice.mimeType);

  const interaction = await audioAi.interactions.create({
    model: 'gemini-3.5-transcribe',
    input: [
      {
        type: 'audio',
        data: base64Audio,
        mime_type: mimeType,
      },
      {
        type: 'text',
        text: 'Transcribe this audio verbatim. Return only the spoken words with natural punctuation.',
      },
    ],
  });

  return (interaction.output_text ?? '').trim();
}

async function uploadVideoToFilesApi(video: UploadedMediaFile): Promise<{ uri: string; name: string }> {
  const { ai } = getClients();
  const ext = video.mimeType.includes('webm')
    ? '.webm'
    : video.mimeType.includes('quicktime') || video.originalName.endsWith('.mov')
      ? '.mov'
      : '.mp4';
  const tempPath = path.join(os.tmpdir(), `atelier-${Date.now()}-${Math.random().toString(36).slice(2)}${ext}`);

  fs.writeFileSync(tempPath, video.buffer);
  try {
    let uploaded = await ai.files.upload({
      file: tempPath,
      config: { mimeType: video.mimeType || 'video/mp4' },
    });

    const maxWaitMs = 90000;
    const start = Date.now();
    while (uploaded.state === 'PROCESSING') {
      if (Date.now() - start > maxWaitMs) {
        throw new Error('Video upload processing timed out. Try a shorter clip under 20 seconds.');
      }
      await new Promise((resolve) => setTimeout(resolve, 3500));
      uploaded = await ai.files.get({ name: uploaded.name || '' });
    }

    if (uploaded.state === 'FAILED' || !uploaded.uri) {
      throw new Error('Uploaded video could not be processed. Please try a standard MP4 or WebM clip.');
    }

    return { uri: uploaded.uri, name: uploaded.name || '' };
  } finally {
    try {
      fs.unlinkSync(tempPath);
    } catch {
      // ignore temp cleanup errors
    }
  }
}

async function describeMediaForBridge(options: {
  target: 'photo' | 'music' | 'voiceover_single' | 'voiceover_dialogue';
  userDirection: string;
  photos: UploadedMediaFile[];
  videoUri?: string;
  videoMimeType?: string;
}): Promise<string> {
  const { ai } = getClients();
  const parts: Array<Record<string, unknown>> = [];

  if (options.videoUri) {
    parts.push({
      fileData: {
        fileUri: options.videoUri,
        mimeType: options.videoMimeType || 'video/mp4',
      },
    });
  }

  for (const photo of options.photos.slice(0, 4)) {
    parts.push({
      inlineData: {
        data: photo.buffer.toString('base64'),
        mimeType: photo.mimeType || 'image/jpeg',
      },
    });
  }

  let instruction = '';
  if (options.target === 'photo') {
    instruction = `Analyze the attached visual media and craft a vivid, concrete single-paragraph photographic prompt capturing its subject, composition, lighting, and atmosphere, incorporating this user direction: "${options.userDirection || 'Create a high-craft editorial still photograph inspired by this scene'}". Output only the final prompt.`;
  } else if (options.target === 'music') {
    instruction = `Analyze the attached visual media and craft a rich music generation prompt specifying genre, instrumentation, tempo, emotional arc, and sonic texture to score this scene, incorporating this user direction: "${options.userDirection || 'Score this visual scene with an evocative original soundtrack'}". Output only the final music prompt.`;
  } else if (options.target === 'voiceover_dialogue') {
    instruction = `Write a lively, natural 4-line two-speaker dialogue (using "Alex:" and "Sam:") responding to the attached media and direction: "${options.userDirection || 'Discuss what makes this visual scene compelling'}". Keep it concise (under 75 words total) so it sounds great spoken aloud. Return only the script lines.`;
  } else {
    instruction = `Write a concise, expressive spoken voiceover narration (35 to 60 words) inspired by the attached media and direction: "${options.userDirection || 'Narrate the atmosphere and story of this visual scene'}". Return only the spoken narration text with no stage directions or headings.`;
  }

  parts.push({ text: instruction });

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: { parts: parts as never },
    config: {
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
    },
  });

  return (response.text ?? '').trim();
}

export interface CreatePhotoInput {
  prompt: string;
  aspectRatio: string;
  quality: 'fast' | 'ultra';
  imageSize: '1K' | '2K' | '4K';
  photos: UploadedMediaFile[];
  video?: UploadedMediaFile;
  voice?: UploadedMediaFile;
}

export async function createPhoto(input: CreatePhotoInput) {
  const { ai } = getClients();

  let voiceTranscript = '';
  if (input.voice) {
    voiceTranscript = await transcribeVoiceFile(input.voice);
  }

  let combinedPrompt = [input.prompt.trim(), voiceTranscript].filter(Boolean).join('. ');
  let uploadedVideoFile: { uri: string; name: string } | null = null;

  try {
    if (input.video) {
      uploadedVideoFile = await uploadVideoToFilesApi(input.video);
      combinedPrompt = await describeMediaForBridge({
        target: 'photo',
        userDirection: combinedPrompt,
        photos: input.photos,
        videoUri: uploadedVideoFile.uri,
        videoMimeType: input.video.mimeType,
      });
    }

    if (!combinedPrompt && input.photos.length > 0) {
      combinedPrompt = 'Reimagine this photograph as a crisp, high-craft editorial still with refined natural lighting and gallery-grade detail.';
    }

    if (!combinedPrompt) {
      const err = new Error('Please enter a description, speak a voice direction, or attach a photo/video.') as Error & {
        status?: number;
      };
      err.status = 400;
      throw err;
    }

    const model = input.quality === 'ultra' ? 'gemini-nano-banana-2.1' : 'gemini-3.1-flash-lite-image';
    const validAspectRatios = ['1:1', '3:4', '4:3', '9:16', '16:9'];
    const aspectRatio = validAspectRatios.includes(input.aspectRatio) ? input.aspectRatio : '4:3';

    const parts: Array<Record<string, unknown>> = input.photos.slice(0, 6).map((photo) => ({
      inlineData: {
        data: photo.buffer.toString('base64'),
        mimeType: photo.mimeType || 'image/jpeg',
      },
    }));
    parts.push({ text: combinedPrompt });

    const imageConfig: Record<string, string> = { aspectRatio };
    if (model === 'gemini-nano-banana-2.1') {
      imageConfig.imageSize = ['1K', '2K', '4K'].includes(input.imageSize) ? input.imageSize : '2K';
    }

    const response = await ai.models.generateContent({
      model,
      contents: { parts: parts as never },
      config: { imageConfig },
    });

    const responseParts = response.candidates?.[0]?.content?.parts ?? [];
    let imageData = '';
    let mimeType = 'image/png';
    let captionText = '';

    for (const part of responseParts) {
      if (part.inlineData?.data && !imageData) {
        imageData = part.inlineData.data;
        mimeType = part.inlineData.mimeType || 'image/png';
      } else if (part.text) {
        captionText += part.text;
      }
    }

    if (!imageData) {
      throw new Error(
        captionText.trim() || 'The model did not return an image for this prompt. Try describing the visual scene more clearly.'
      );
    }

    const metaParts = [aspectRatio, model === 'gemini-nano-banana-2.1' ? imageConfig.imageSize : 'Fast'];

    return {
      dataUrl: `data:${mimeType};base64,${imageData}`,
      mimeType,
      title: deriveTitle(input.prompt || voiceTranscript || combinedPrompt, 'Untitled Photo'),
      promptUsed: combinedPrompt,
      voiceTranscript,
      modelUsed: model,
      metaSummary: metaParts.join(' · '),
    };
  } finally {
    if (uploadedVideoFile?.name) {
      ai.files.delete({ name: uploadedVideoFile.name }).catch(() => {});
    }
  }
}

export interface CreateVideoInput {
  prompt: string;
  action: 'create' | 'edit' | 'extend';
  aspectRatio: '16:9' | '9:16';
  duration: string;
  resolution: '720p' | '1080p';
  previousInteractionId?: string;
  photos: UploadedMediaFile[];
  video?: UploadedMediaFile;
  voice?: UploadedMediaFile;
}

export async function createVideo(input: CreateVideoInput) {
  const { ai } = getClients();

  let voiceTranscript = '';
  if (input.voice) {
    voiceTranscript = await transcribeVoiceFile(input.voice);
  }

  let combinedPrompt = [input.prompt.trim(), voiceTranscript].filter(Boolean).join('. ');
  if (!combinedPrompt) {
    if (input.action === 'extend') {
      combinedPrompt = 'Continue the scene seamlessly with natural motion and steady camera work.';
    } else if (input.video) {
      combinedPrompt = 'Refine the lighting and cinematic atmosphere of this video while keeping the subject natural.';
    } else if (input.photos.length > 0) {
      combinedPrompt = 'Bring this image to life with subtle, natural cinematic movement and atmospheric depth.';
    } else {
      const err = new Error('Please describe your video, record a voice prompt, or attach a photo/video.') as Error & {
        status?: number;
      };
      err.status = 400;
      throw err;
    }
  }

  const aspectRatio = input.aspectRatio === '9:16' ? '9:16' : '16:9';
  const resolution = input.resolution === '1080p' ? '1080p' : '720p';
  const parsedSec = parseInt(input.duration, 10);
  const clampedSec = Number.isFinite(parsedSec)
    ? Math.max(3, Math.min(input.action === 'extend' || input.photos.length === 2 ? 10 : 15, parsedSec))
    : 10;
  const duration = `${clampedSec}s`;

  let uploadedVideoFile: { uri: string; name: string } | null = null;

  try {
    const contentParts: Array<Record<string, unknown>> = [];

    if (input.video && !input.previousInteractionId) {
      uploadedVideoFile = await uploadVideoToFilesApi(input.video);
      contentParts.push({
        type: 'video',
        uri: uploadedVideoFile.uri,
      });
    }

    for (const photo of input.photos.slice(0, 6)) {
      contentParts.push({
        type: 'image',
        mime_type: photo.mimeType || 'image/jpeg',
        data: photo.buffer.toString('base64'),
      });
    }

    const finalText =
      input.action === 'extend' && !combinedPrompt.toLowerCase().includes('extend') && !combinedPrompt.toLowerCase().includes('continue')
        ? `Continue the scene seamlessly: ${combinedPrompt}`
        : combinedPrompt;

    contentParts.push({
      type: 'text',
      text: finalText,
    });

    const requestBody: Record<string, unknown> = {
      model: 'gemini-omni-1.2-flash',
      input: contentParts.length === 1 && !input.previousInteractionId ? finalText : contentParts,
      background: false,
      store: true,
      stream: false,
      response_format: {
        type: 'video',
        aspect_ratio: aspectRatio,
        duration,
        resolution,
      },
    };

    if (input.previousInteractionId) {
      requestBody.previous_interaction_id = input.previousInteractionId;
    }

    const interaction = await ai.interactions.create(requestBody as never, { timeout: 300000 });
    const videoPart = interaction.output_video as { data?: string; uri?: string; mime_type?: string } | null | undefined;

    let videoBase64 = videoPart?.data || '';
    const mimeType = videoPart?.mime_type || 'video/mp4';

    if (!videoBase64 && videoPart?.uri) {
      const apiKey = getApiKey();
      const separator = videoPart.uri.includes('?') ? '&' : '?';
      const downloadUrl = `${videoPart.uri}${separator}key=${encodeURIComponent(apiKey)}`;
      const res = await fetch(downloadUrl);
      if (!res.ok) {
        throw new Error(`Failed to fetch generated video asset (${res.status}).`);
      }
      const arr = await res.arrayBuffer();
      videoBase64 = Buffer.from(arr).toString('base64');
    }

    if (!videoBase64) {
      throw new Error('Video generation completed without video output. Please try refining your prompt.');
    }

    return {
      dataUrl: `data:${mimeType};base64,${videoBase64}`,
      mimeType,
      interactionId: interaction.id,
      title: deriveTitle(input.prompt || voiceTranscript || combinedPrompt, 'Untitled Film'),
      promptUsed: finalText,
      voiceTranscript,
      modelUsed: 'gemini-omni-1.2-flash',
      metaSummary: `${aspectRatio} · ${duration} · ${resolution}`,
    };
  } finally {
    if (uploadedVideoFile?.name) {
      ai.files.delete({ name: uploadedVideoFile.name }).catch(() => {});
    }
  }
}

export interface CreateAudioInput {
  subtype: 'music' | 'voiceover';
  prompt: string;
  musicLength: 'clip' | 'full';
  voiceMode: 'single' | 'dialogue';
  voiceName: string;
  speakerTwoVoice: string;
  voiceStyle: string;
  photos: UploadedMediaFile[];
  video?: UploadedMediaFile;
  voice?: UploadedMediaFile;
}

const VALID_VOICES = ['Kore', 'Puck', 'Charon', 'Fenrir', 'Zephyr'];

function parseDialogueLines(rawScript: string): Array<{ speaker: 'Alex' | 'Sam'; text: string }> {
  const lines = rawScript
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  if (lines.length === 0) return [];

  const speakerMap = new Map<string, 'Alex' | 'Sam'>();
  const parsed: Array<{ speaker: 'Alex' | 'Sam'; text: string }> = [];

  for (let i = 0; i < lines.length; i++) {
    const match = lines[i].match(/^([A-Za-z0-9 _-]{1,24}):\s*(.+)$/);
    if (match) {
      const label = match[1].trim().toLowerCase();
      if (!speakerMap.has(label)) {
        speakerMap.set(label, speakerMap.size % 2 === 0 ? 'Alex' : 'Sam');
      }
      const mapped = speakerMap.get(label) || 'Alex';
      parsed.push({ speaker: mapped, text: `${mapped}: ${match[2].trim()}` });
    } else {
      const fallbackSpeaker: 'Alex' | 'Sam' = i % 2 === 0 ? 'Alex' : 'Sam';
      parsed.push({ speaker: fallbackSpeaker, text: `${fallbackSpeaker}: ${lines[i]}` });
    }
  }

  return parsed;
}

export async function createAudio(input: CreateAudioInput) {
  const { ai, audioAi } = getClients();

  let voiceTranscript = '';
  if (input.voice) {
    voiceTranscript = await transcribeVoiceFile(input.voice);
  }

  const combinedInputText = [input.prompt.trim(), voiceTranscript].filter(Boolean).join('\n');
  let uploadedVideoFile: { uri: string; name: string } | null = null;

  try {
    if (input.video) {
      uploadedVideoFile = await uploadVideoToFilesApi(input.video);
    }

    if (input.subtype === 'music') {
      const model = input.musicLength === 'full' ? 'lyria-3-pro-preview' : 'lyria-3-clip-preview';
      let musicPrompt = combinedInputText;

      if (uploadedVideoFile) {
        musicPrompt = await describeMediaForBridge({
          target: 'music',
          userDirection: combinedInputText,
          photos: input.photos,
          videoUri: uploadedVideoFile.uri,
          videoMimeType: input.video?.mimeType,
        });
      } else if (!musicPrompt && input.photos.length > 0) {
        musicPrompt =
          input.musicLength === 'full'
            ? 'Compose a rich, full-length atmospheric original track inspired by the mood and lighting of this image.'
            : 'Compose an evocative 30-second original soundtrack inspired by the mood and lighting of this image.';
      }

      if (!musicPrompt) {
        const err = new Error('Please describe the music you want, speak an idea, or attach a photo/video.') as Error & {
          status?: number;
        };
        err.status = 400;
        throw err;
      }

      const contents =
        input.photos.length > 0
          ? {
              parts: [
                { text: musicPrompt },
                {
                  inlineData: {
                    data: input.photos[0].buffer.toString('base64'),
                    mimeType: input.photos[0].mimeType || 'image/jpeg',
                  },
                },
              ],
            }
          : musicPrompt;

      const stream = await ai.models.generateContentStream({
        model,
        contents,
      });

      const audioChunks: Buffer[] = [];
      let lyrics = '';
      let mimeType = 'audio/mpeg';

      for await (const chunk of stream) {
        const parts = chunk.candidates?.[0]?.content?.parts;
        if (!parts) continue;
        for (const part of parts) {
          if (part.inlineData?.data) {
            if (audioChunks.length === 0 && part.inlineData.mimeType) {
              mimeType = part.inlineData.mimeType;
            }
            audioChunks.push(Buffer.from(part.inlineData.data, 'base64'));
          }
          if (part.text) {
            lyrics += part.text;
          }
        }
      }

      if (audioChunks.length === 0) {
        throw new Error('Music generation completed without audio data. Please try a different musical description.');
      }

      const audioBase64 = Buffer.concat(audioChunks).toString('base64');

      return {
        dataUrl: `data:${mimeType};base64,${audioBase64}`,
        mimeType,
        lyricsOrScript: lyrics.trim(),
        title: deriveTitle(input.prompt || voiceTranscript || musicPrompt, 'Untitled Score'),
        promptUsed: musicPrompt,
        voiceTranscript,
        modelUsed: model,
        metaSummary: input.musicLength === 'full' ? 'Music · Full Track' : 'Music · 30s Clip',
      };
    }

    // Voiceover & Dialogue via Gemini 3.8 TTS (v1beta audioAi)
    const primaryVoice = VALID_VOICES.includes(input.voiceName) ? input.voiceName : 'Kore';
    const secondaryVoice = VALID_VOICES.includes(input.speakerTwoVoice) ? input.speakerTwoVoice : 'Puck';
    const styleDirection = input.voiceStyle.trim();

    let scriptText = combinedInputText;

    // If visual media is attached and user didn't supply a direct script (or only gave a short instruction),
    // generate an expressive narration/dialogue from the photo or video via gemini-4-hydrogen.
    if (uploadedVideoFile || (input.photos.length > 0 && !scriptText)) {
      scriptText = await describeMediaForBridge({
        target: input.voiceMode === 'dialogue' ? 'voiceover_dialogue' : 'voiceover_single',
        userDirection: combinedInputText,
        photos: input.photos,
        videoUri: uploadedVideoFile?.uri,
        videoMimeType: input.video?.mimeType,
      });
    } else if (input.photos.length > 0 && scriptText.split(/\s+/).length <= 10 && !scriptText.includes(':')) {
      scriptText = await describeMediaForBridge({
        target: input.voiceMode === 'dialogue' ? 'voiceover_dialogue' : 'voiceover_single',
        userDirection: scriptText,
        photos: input.photos,
      });
    }

    if (!scriptText) {
      const err = new Error('Please write a script, speak into the microphone, or attach a photo/video to narrate.') as Error & {
        status?: number;
      };
      err.status = 400;
      throw err;
    }

    if (input.voiceMode === 'dialogue') {
      const dialogueLines = parseDialogueLines(scriptText);
      const inputBlocks = dialogueLines.map((line) => ({
        type: 'text',
        text: line.text,
        annotations: [
          {
            type: 'speech_metadata',
            speaker: line.speaker,
            style:
              styleDirection ||
              (line.speaker === 'Alex' ? 'Warm, expressive editorial host' : 'Thoughtful, articulate collaborator'),
          },
        ],
      }));

      const interaction = await audioAi.interactions.create({
        model: 'gemini-3.8-flash-tts',
        input: inputBlocks as never,
        response_format: { type: 'audio' } as never,
        generation_config: {
          speech_config: {
            speakers: [
              { speaker: 'Alex', voice: primaryVoice },
              { speaker: 'Sam', voice: secondaryVoice },
            ],
          },
        } as never,
      });

      const audio = interaction.output_audio as { data?: string; mime_type?: string } | null | undefined;
      if (!audio?.data) {
        throw new Error('Dialogue synthesis returned no audio output. Please try again.');
      }

      return {
        dataUrl: `data:audio/wav;base64,${audio.data}`,
        mimeType: 'audio/wav',
        lyricsOrScript: scriptText,
        title: deriveTitle(input.prompt || voiceTranscript || scriptText, 'Studio Dialogue'),
        promptUsed: scriptText,
        voiceTranscript,
        modelUsed: 'gemini-3.8-flash-tts',
        metaSummary: `Dialogue · ${primaryVoice} & ${secondaryVoice}`,
      };
    }

    // Single-speaker Voiceover
    const useVoiceDesignModel = Boolean(styleDirection && styleDirection.length > 28);
    const ttsModel = useVoiceDesignModel ? 'gemini-3.8-flash-tts' : 'gemini-3.8-flash-lite-tts';

    const interaction = await audioAi.interactions.create({
      model: ttsModel,
      input: [
        {
          type: 'text',
          text: scriptText,
          ...(styleDirection
            ? {
                annotations: [
                  {
                    type: 'speech_metadata',
                    style: styleDirection,
                  },
                ],
              }
            : {}),
        },
      ] as never,
      response_format: { type: 'audio' } as never,
      generation_config: {
        speech_config: [
          {
            language: 'en-US',
            voice: primaryVoice,
          },
        ],
      } as never,
    });

    const audio = interaction.output_audio as { data?: string; mime_type?: string } | null | undefined;
    if (!audio?.data) {
      throw new Error('Voiceover synthesis returned no audio output. Please try again.');
    }

    return {
      dataUrl: `data:audio/wav;base64,${audio.data}`,
      mimeType: 'audio/wav',
      lyricsOrScript: scriptText,
      title: deriveTitle(input.prompt || voiceTranscript || scriptText, 'Studio Voiceover'),
      promptUsed: scriptText,
      voiceTranscript,
      modelUsed: ttsModel,
      metaSummary: `Voiceover · ${primaryVoice}`,
    };
  } finally {
    if (uploadedVideoFile?.name) {
      ai.files.delete({ name: uploadedVideoFile.name }).catch(() => {});
    }
  }
}
