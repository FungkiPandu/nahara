import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useVoiceRecorder } from '../useVoiceRecorder';
import type { PracticeWord } from '../../types/curriculum';

const SAMPLE_WORD: PracticeWord = {
  id: 'u1-w1',
  arabic: 'بَتَ',
  latinFull: 'ba-ta',
  audioSrc: '/audio/drills/bata.mp3',
  parts: [
    { letter: 'ب', harakat: 'َ', latin: 'ba', beats: 1 },
    { letter: 'ت', harakat: 'َ', latin: 'ta', beats: 1 },
  ],
};

describe('useVoiceRecorder', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('meminta izin mikrofon dengan fallback { audio: true } dan me-resume AudioContext', async () => {
    const resumeSpy = vi.fn().mockResolvedValue(undefined);
    const trackStopSpy = vi.fn();

    class FakeAudioContext {
      sampleRate = 48000;
      state: AudioContextState = 'suspended';
      destination = {};
      resume = resumeSpy;
      close = vi.fn().mockResolvedValue(undefined);
      createMediaStreamSource = vi.fn(() => ({ connect: vi.fn() }));
      createScriptProcessor = vi.fn(() => ({
        connect: vi.fn(),
        disconnect: vi.fn(),
        onaudioprocess: null,
      }));
      createGain = vi.fn(() => ({
        gain: { value: 1 },
        connect: vi.fn(),
        disconnect: vi.fn(),
      }));
    }

    const getUserMedia = vi
      .fn()
      .mockRejectedValueOnce(Object.assign(new Error('bad constraint'), { name: 'OverconstrainedError' }))
      .mockResolvedValueOnce({ getTracks: () => [{ stop: trackStopSpy }] });

    vi.stubGlobal('AudioContext', FakeAudioContext);
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: { getUserMedia },
    });

    const { result, unmount } = renderHook(() => useVoiceRecorder(SAMPLE_WORD, 'unit-1'));

    await act(async () => {
      await result.current.startRecording();
    });

    expect(getUserMedia).toHaveBeenCalledTimes(2);
    expect(getUserMedia).toHaveBeenNthCalledWith(2, { audio: true });
    expect(resumeSpy).toHaveBeenCalled();
    expect(result.current.isRecording).toBe(true);
    expect(result.current.micPermission).toBe('granted');
    expect(result.current.micError).toBeNull();

    unmount();
    expect(trackStopSpy).toHaveBeenCalled();
  });

  it('menampilkan pesan jelas saat izin mikrofon ditolak (NotAllowedError)', async () => {
    const getUserMedia = vi
      .fn()
      .mockRejectedValue(Object.assign(new Error('denied'), { name: 'NotAllowedError' }));

    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: { getUserMedia },
    });

    const { result } = renderHook(() => useVoiceRecorder(SAMPLE_WORD, 'unit-1'));

    await act(async () => {
      await result.current.startRecording();
    });

    expect(result.current.isRecording).toBe(false);
    expect(result.current.micPermission).toBe('denied');
    expect(result.current.micError).toContain('Izin mikrofon ditolak');
  });
});
