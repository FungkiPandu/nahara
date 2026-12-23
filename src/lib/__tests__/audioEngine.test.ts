import { afterEach, describe, expect, it, vi } from 'vitest';
import { playArabicAudio, stopActiveAudio } from '../audioEngine';

describe('audioEngine', () => {
  afterEach(() => {
    stopActiveAudio();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('memutar audio MP3 langsung dengan playbackRate yang sesuai', async () => {
    const instances: Array<{ src: string; playbackRate: number; paused: boolean }> = [];

    class FakeAudio {
      src: string;
      playbackRate = 1;
      preservesPitch = false;
      currentTime = 0;
      paused = false;
      onended: (() => void) | null = null;
      onerror: (() => void) | null = null;

      constructor(src: string) {
        this.src = src;
        instances.push(this);
      }
      play() {
        queueMicrotask(() => this.onended?.());
        return Promise.resolve();
      }
      pause() {
        this.paused = true;
      }
    }

    vi.stubGlobal('Audio', FakeAudio);
    await playArabicAudio('/audio/drills/bata.mp3', 'بَتَ', 0.75);

    expect(instances).toHaveLength(1);
    expect(instances[0].src).toBe('/audio/drills/bata.mp3');
    expect(instances[0].playbackRate).toBe(0.75);
  });

  it('melakukan fallback ke fetch + Blob URL saat pemutaran langsung gagal (Safari SW Range)', async () => {
    const playedSrcs: string[] = [];

    class FlakyAudio {
      src: string;
      playbackRate = 1;
      currentTime = 0;
      onended: (() => void) | null = null;
      onerror: (() => void) | null = null;

      constructor(src: string) {
        this.src = src;
      }
      play() {
        playedSrcs.push(this.src);
        if (this.src.startsWith('blob:')) {
          queueMicrotask(() => this.onended?.());
          return Promise.resolve();
        }
        queueMicrotask(() => this.onerror?.());
        return Promise.reject(new Error('range_blocked'));
      }
      pause() {}
    }

    vi.stubGlobal('Audio', FlakyAudio);
    vi.stubGlobal('AudioContext', undefined);
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        headers: new Headers({ 'content-type': 'audio/mpeg' }),
        arrayBuffer: async () => new Uint8Array([1, 2, 3, 4]).buffer,
      })
    );
    const originalCreateObjectURL = URL.createObjectURL;
    Object.defineProperty(URL, 'createObjectURL', {
      configurable: true,
      writable: true,
      value: vi.fn().mockReturnValue('blob:nahara-taba-mock'),
    });

    try {
      await playArabicAudio('/audio/drills/taba.mp3', 'تَبَ', 1);
      expect(playedSrcs).toEqual(['/audio/drills/taba.mp3', 'blob:nahara-taba-mock']);
    } finally {
      Object.defineProperty(URL, 'createObjectURL', {
        configurable: true,
        writable: true,
        value: originalCreateObjectURL,
      });
    }
  });
});
