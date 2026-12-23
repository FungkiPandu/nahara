import { describe, expect, it } from 'vitest';
import {
  buildPhoneticPromptContext,
  evaluateWithGeminiCoach,
} from '../geminiRecitationCoach';
import { blobToBase64, encodeMonoWav } from '../wavEncoder';

describe('wavEncoder & geminiRecitationCoach', () => {
  it('menghasilkan header RIFF/WAVE PCM 16-bit mono 16kHz yang valid', async () => {
    const sine = new Float32Array(44100 * 0.5);
    for (let i = 0; i < sine.length; i++) {
      sine[i] = Math.sin((2 * Math.PI * 440 * i) / 44100) * 0.5;
    }

    const blob = encodeMonoWav(sine, 44100, 16000);
    expect(blob.type).toBe('audio/wav');
    // 0.5s @ 16000Hz * 2 bytes + 44 header = 16044 bytes
    expect(blob.size).toBe(16044);

    const b64 = await blobToBase64(blob);
    expect(b64.startsWith('UklGR')).toBe(true); // "RIFF" in Base64
  });

  it('menyusun prompt fonetik anti-auto-correct lengkap dengan rincian ketukan', () => {
    const prompt = buildPhoneticPromptContext('كُتِبَ', 'ku-ti-ba', [
      { letter: 'ك', harakat: 'ُ', latin: 'ku', beats: 1 },
      { letter: 'ت', harakat: 'ِ', latin: 'ti', beats: 1 },
      { letter: 'ب', harakat: 'َ', latin: 'ba', beats: 1 },
    ]);

    expect(prompt).toContain('ANTI-AUTO-CORRECT');
    expect(prompt).toContain('كُتِبَ');
    expect(prompt).toContain('ku');
  });

  it('kembali mulus dengan status skipped_offline tanpa melempar error ketika jaringan tidak tersedia', async () => {
    const blob = encodeMonoWav(new Float32Array(1600), 16000, 16000);
    const res = await evaluateWithGeminiCoach({
      targetArabic: 'كَتَبَ',
      targetLatin: 'ka-ta-ba',
      parts: [{ letter: 'ك', harakat: 'َ', latin: 'ka', beats: 1 }],
      wavBlob: blob,
    });

    expect(res.status).toBe('skipped_offline');
  });
});
