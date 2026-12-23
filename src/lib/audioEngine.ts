export type PlaybackSpeed = 1 | 0.75;

let currentAudio: HTMLAudioElement | null = null;
let currentBufferSource: AudioBufferSourceNode | null = null;
let sharedAudioCtx: AudioContext | null = null;
const blobUrlCache = new Map<string, string>();

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
    sharedAudioCtx = new Ctx();
  }
  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

export function stopActiveAudio(): void {
  if (currentAudio) {
    currentAudio.pause();
    currentAudio.currentTime = 0;
    currentAudio = null;
  }
  if (currentBufferSource) {
    try {
      currentBufferSource.stop();
      currentBufferSource.disconnect();
    } catch {
      // ignore if already stopped
    }
    currentBufferSource = null;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
        window.speechSynthesis.cancel();
      }
    } catch {
      // ignore
    }
  }
}

async function playViaHtmlAudio(src: string, speed: PlaybackSpeed): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    const audio = new Audio(src);
    currentAudio = audio;
    audio.playbackRate = speed;
    if ('preservesPitch' in audio) {
      (audio as HTMLAudioElement & { preservesPitch: boolean }).preservesPitch = true;
    }
    audio.onended = () => {
      if (currentAudio === audio) currentAudio = null;
      resolve();
    };
    audio.onerror = () => {
      if (currentAudio === audio) currentAudio = null;
      reject(new Error('audio_load_failed'));
    };
    const p = audio.play();
    if (p) {
      p.catch((err) => {
        if (currentAudio === audio) currentAudio = null;
        reject(err);
      });
    }
  });
}

async function playViaFetchFallback(audioSrc: string, speed: PlaybackSpeed): Promise<void> {
  if (typeof fetch !== 'function') {
    throw new Error('fetch_unavailable');
  }
  const res = await fetch(audioSrc);
  if (!res.ok) {
    throw new Error(`audio_http_${res.status}`);
  }
  const arrayBuffer = await res.arrayBuffer();

  // Cache sebagai Blob URL agar pemutaran berikutnya tidak terkena HTTP Range bug di Safari SW
  if (typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function' && !blobUrlCache.has(audioSrc)) {
    const mime = res.headers?.get?.('content-type') || 'audio/mpeg';
    blobUrlCache.set(audioSrc, URL.createObjectURL(new Blob([arrayBuffer], { type: mime })));
  }

  // Utamakan Web Audio API karena AudioContext sudah di-unlock sinkron saat klik pengguna
  const ctx = getAudioContext();
  if (ctx && typeof ctx.decodeAudioData === 'function') {
    const decoded = await ctx.decodeAudioData(arrayBuffer.slice(0));
    await new Promise<void>((resolve) => {
      const source = ctx.createBufferSource();
      source.buffer = decoded;
      source.playbackRate.value = speed;
      source.connect(ctx.destination);
      currentBufferSource = source;
      source.onended = () => {
        if (currentBufferSource === source) currentBufferSource = null;
        resolve();
      };
      source.start(0);
    });
    return;
  }

  const cachedBlob = blobUrlCache.get(audioSrc);
  if (cachedBlob && typeof Audio !== 'undefined') {
    await playViaHtmlAudio(cachedBlob, speed);
    return;
  }

  throw new Error('audio_decode_unavailable');
}

/**
 * Memutar file MP3 contoh bacaan (rekaman Qari atau audio huruf lokal yang di-precache Workbox)
 * dengan dukungan kecepatan 1.0x dan 0.75x (preservesPitch = true), fallback fetch/WebAudio untuk
 * kompatibilitas Service Worker Safari, serta fallback akhir TTS ar-SA.
 */
export async function playArabicAudio(
  audioSrc: string | undefined,
  fallbackArabicText: string,
  speed: PlaybackSpeed = 1
): Promise<void> {
  stopActiveAudio();
  // Unlock AudioContext secara sinkron dalam stack interaksi pengguna untuk jaga-jaga fallback Web Audio
  getAudioContext();

  if (audioSrc && typeof Audio !== 'undefined') {
    const preferredSrc = blobUrlCache.get(audioSrc) ?? audioSrc;
    try {
      await playViaHtmlAudio(preferredSrc, speed);
      return;
    } catch {
      // Jika pemutaran langsung gagal (mis. HTTP Range + Workbox SW di Safari),
      // coba fetch normal -> Web Audio / Blob URL sebelum menyerah ke SpeechSynthesis.
      try {
        await playViaFetchFallback(audioSrc, speed);
        return;
      } catch {
        // Lanjut ke fallback SpeechSynthesis jika file benar-benar tidak tersedia
      }
    }
  }

  speakSyllableFallback(fallbackArabicText, speed);
}

/**
 * Memutar bunyi satu suku kata pendek saat pengguna menekan kepingan Tap-to-Peek.
 */
export function speakSyllableFallback(arabicText: string, speed: PlaybackSpeed = 1): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(arabicText);
    utter.lang = 'ar-SA';
    utter.rate = speed === 0.75 ? 0.65 : 0.85;
    window.speechSynthesis.speak(utter);
  } catch {
    // ignore
  }
}

export async function playBlobUrl(blob: Blob): Promise<void> {
  stopActiveAudio();
  if (typeof Audio === 'undefined') return;
  const url = URL.createObjectURL(blob);
  try {
    await new Promise<void>((resolve) => {
      const audio = new Audio(url);
      currentAudio = audio;
      audio.onended = () => resolve();
      audio.onerror = () => resolve();
      audio.play().catch(() => resolve());
    });
  } finally {
    URL.revokeObjectURL(url);
  }
}

/**
 * Menghasilkan bunyi detak ketukan lembut (soft woodblock) tanpa butuh file tambahan:
 * - beats = 1: ketukan pendek tegas
 * - beats = 2: ayunan lembut lebih hangat penanda Mad 2 harakat
 */
export function playMetronomeTick(beats: 1 | 2 = 1): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = beats === 2 ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(beats === 2 ? 520 : 680, now);
    osc.frequency.exponentialRampToValueAtTime(beats === 2 ? 380 : 420, now + (beats === 2 ? 0.14 : 0.065));

    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (beats === 2 ? 0.16 : 0.07));

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + (beats === 2 ? 0.17 : 0.08));
  } catch {
    // ignore audio context errors
  }
}
