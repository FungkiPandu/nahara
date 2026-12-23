import { describe, expect, it } from 'vitest';
import { evaluateSpeechEnvelope } from '../fluencyAnalyzer';

describe('fluencyAnalyzer (Offline Speech Envelope DSP)', () => {
  it('meluluskan bacaan satu tarikan mengalir pada kata 3 ketuk pendek [1, 1, 1]', () => {
    // 100 frames @ 25ms = 2.5s; suara aktif frame 10..48 (~975ms) dengan dip konsonan singkat 50ms
    const frames = new Array(100).fill(0.008);
    for (let i = 10; i <= 48; i++) frames[i] = 0.28;
    frames[22] = 0.01;
    frames[23] = 0.01;
    frames[35] = 0.01;

    const res = evaluateSpeechEnvelope(frames, [1, 1, 1], 25);
    expect(res.passed).toBe(true);
    expect(res.verdict).toBe('fluent');
    expect(res.maxInternalPauseMs).toBeLessThanOrEqual(100);
  });

  it('mendeteksi jeda terbata-bata (> 550ms) di tengah kata', () => {
    const frames = new Array(110).fill(0.008);
    for (let i = 6; i <= 18; i++) frames[i] = 0.3;
    // hening frame 19..46 => 28 frames * 25ms = 700ms jeda!
    for (let i = 47; i <= 62; i++) frames[i] = 0.3;

    const res = evaluateSpeechEnvelope(frames, [1, 1, 1], 25);
    expect(res.passed).toBe(false);
    expect(res.verdict).toBe('hesitant_pauses');
    expect(res.maxInternalPauseMs).toBeGreaterThan(550);
  });

  it('mendeteksi kebiasaan menyeret harakat pendek jadi panjang ("kaaa-taaa-baaa")', () => {
    const frames = new Array(120).fill(0.008);
    // Suara terus diseret dari frame 5..95 => 91 * 25ms = 2.275ms untuk kata [1,1,1] (maks 1.680ms)
    for (let i = 5; i <= 95; i++) frames[i] = 0.32;

    const res = evaluateSpeechEnvelope(frames, [1, 1, 1], 25);
    expect(res.passed).toBe(false);
    expect(res.verdict).toBe('overstretched_vowels');
  });

  it('mendeteksi bacaan Mad 2 ketukan yang terlalu terburu-buru pada نُوحِيهَا [2, 2, 2]', () => {
    const frames = new Array(90).fill(0.008);
    // Hanya 32 frame * 25ms = 800ms untuk 6 ketukan Mad (minimal 1.500ms)
    for (let i = 10; i <= 41; i++) frames[i] = 0.3;

    const res = evaluateSpeechEnvelope(frames, [2, 2, 2], 25);
    expect(res.passed).toBe(false);
    expect(res.verdict).toBe('rushed_mad');
  });

  it('mendeteksi rekaman hening atau terlalu pendek', () => {
    const silent = new Array(60).fill(0.005);
    const res = evaluateSpeechEnvelope(silent, [1, 1, 1], 25);
    expect(res.passed).toBe(false);
    expect(res.verdict).toBe('too_quiet_or_short');
  });
});
