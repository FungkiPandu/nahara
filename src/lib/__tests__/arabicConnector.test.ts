import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { HIJAIYAH_LETTERS, normalizeToBaseHijaiyah } from '../../data/hijaiyah';
import { LESSONS_MVP1 } from '../../data/lessonsMvp1';
import { buildConnectedSegments, getTotalBeats } from '../arabicConnector';

describe('arabicConnector & validasi kurikulum 12 unit', () => {
  it('menyambung penuh kata كَتَبَ menjadi initial, medial, dan final dengan ZWJ', () => {
    const segs = buildConnectedSegments([
      { letter: 'ك', harakat: 'َ', latin: 'ka', beats: 1 },
      { letter: 'ت', harakat: 'َ', latin: 'ta', beats: 1 },
      { letter: 'ب', harakat: 'َ', latin: 'ba', beats: 1 },
    ]);

    expect(segs.map((s) => s.position)).toEqual(['initial', 'medial', 'final']);
    expect(segs[0].connectedSpan).toBe('كَ\u200D');
    expect(segs[1].connectedSpan).toBe('\u200Dتَ\u200D');
    expect(segs[2].connectedSpan).toBe('\u200Dبَ');
    expect(segs.map((s) => s.tileDisplay)).toEqual(['كَـ', 'ـتَـ', 'ـبَ']);
  });

  it('memutus sambungan kiri setelah huruf pemutus pada دَرَسَ dan ذَهَبَ', () => {
    const darasa = buildConnectedSegments([
      { letter: 'د', harakat: 'َ', latin: 'da', beats: 1 },
      { letter: 'ر', harakat: 'َ', latin: 'ra', beats: 1 },
      { letter: 'س', harakat: 'َ', latin: 'sa', beats: 1 },
    ]);
    expect(darasa.map((s) => s.position)).toEqual(['isolated', 'isolated', 'isolated']);

    const dzahaba = buildConnectedSegments([
      { letter: 'ذ', harakat: 'َ', latin: 'dza', beats: 1 },
      { letter: 'ه', harakat: 'َ', latin: 'ha', beats: 1 },
      { letter: 'ب', harakat: 'َ', latin: 'ba', beats: 1 },
    ]);
    expect(dzahaba.map((s) => s.position)).toEqual(['isolated', 'initial', 'final']);
    expect(dzahaba[1].tileDisplay).toBe('هَـ');
    expect(dzahaba[2].tileDisplay).toBe('ـبَ');
  });

  it('menangani unit 2 ketukan Mad Asli pada نُوحِيهَا (2-2-2 = 6 ketuk)', () => {
    const nuhiha = buildConnectedSegments([
      { letter: 'ن', harakat: 'ُ', madLetter: 'و', latin: 'nuu', beats: 2 },
      { letter: 'ح', harakat: 'ِ', madLetter: 'ي', latin: 'hii', beats: 2 },
      { letter: 'ه', harakat: 'َ', madLetter: 'ا', latin: 'haa', beats: 2 },
    ]);

    // نُو berakhir dengan و (pemutus), sehingga حِي mulai dari initial lalu menyambung ke هَا
    expect(nuhiha[0].connectsLeft).toBe(false);
    expect(nuhiha[1].connectsRight).toBe(false);
    expect(nuhiha[1].connectsLeft).toBe(true);
    expect(nuhiha[2].connectsRight).toBe(true);
    expect(getTotalBeats(LESSONS_MVP1[11].bossVoiceWord.parts)).toBe(6);
  });

  it('menjamin 0% bocoran huruf asing pada seluruh 12 unit kurikulum', () => {
    const learnedLetters = new Set<string>();

    for (const unit of LESSONS_MVP1) {
      unit.newLetters.forEach((l) => learnedLetters.add(normalizeToBaseHijaiyah(l)));

      for (const word of unit.words) {
        for (const part of word.parts) {
          const base = normalizeToBaseHijaiyah(part.letter);
          expect(
            learnedLetters.has(base),
            `Unit ${unit.unitNumber} kata ${word.arabic} memuat huruf asing "${base}" yang belum diajarkan!`
          ).toBe(true);
        }
      }
    }

    expect(learnedLetters.size).toBe(28);
  });

  it('memastikan seluruh file audio MP3 pada 28 huruf dan 12 unit benar-benar ada di public/audio', () => {
    const publicDir = join(process.cwd(), 'public');
    const pathsToVerify = new Set<string>();

    HIJAIYAH_LETTERS.forEach((h) => pathsToVerify.add(h.audioSrc));
    LESSONS_MVP1.forEach((u) => {
      u.words.forEach((w) => {
        pathsToVerify.add(w.audioSrc);
        if (w.contrastWith) pathsToVerify.add(w.contrastWith.audioSrc);
      });
      pathsToVerify.add(u.bossVoiceWord.audioSrc);
      u.bossChallenges.forEach((c) => {
        pathsToVerify.add(c.promptAudioSrc);
        c.options.forEach((o) => pathsToVerify.add(o.audioSrc));
      });
      u.unlockedQuranWords.forEach((q) => pathsToVerify.add(q.audioSrc));
    });

    for (const rel of pathsToVerify) {
      const fullPath = join(publicDir, rel.replace(/^\//, ''));
      expect(existsSync(fullPath), `File audio hilang: ${fullPath}`).toBe(true);
    }
  });
});
