import type { RawWordPart } from '../types/curriculum';

/**
 * Huruf pemutus (Right-Only Connectors):
 * Menyambung dari huruf sebelumnya di kanan, tetapi TIDAK menyambung ke huruf setelahnya di kiri.
 */
export const RIGHT_ONLY_LETTERS = new Set([
  'ا',
  'أ',
  'إ',
  'آ',
  'د',
  'ذ',
  'ر',
  'ز',
  'و',
  'ؤ',
  'ء',
  'ة',
]);

export type LetterPosition = 'isolated' | 'initial' | 'medial' | 'final';

export interface ConnectedSegment {
  index: number;
  baseLetter: string;
  harakat: string;
  madLetter?: 'ا' | 'و' | 'ي';
  isolatedForm: string;
  connectedSpan: string;
  tileDisplay: string;
  position: LetterPosition;
  connectsRight: boolean;
  connectsLeft: boolean;
  isBreaker: boolean;
  latin: string;
  beats: 1 | 2;
}

export function isBreakerLetter(char: string): boolean {
  return RIGHT_ONLY_LETTERS.has(char);
}

/**
 * Mengurai daftar unit suku kata/ketukan Arab menjadi segmen tersambung
 * menggunakan Zero-Width Joiner (\u200D) untuk pewarnaan per huruf tanpa merusak kaligrafi sambung,
 * serta Tatweel (ـ) untuk kepingan interaktif Tap-to-Peek dan Ritme.
 */
export function buildConnectedSegments(parts: RawWordPart[]): ConnectedSegment[] {
  return parts.map((part, index) => {
    const lastGlyph = part.madLetter ?? part.letter;
    const prevLastGlyph =
      index > 0 ? (parts[index - 1].madLetter ?? parts[index - 1].letter) : null;

    const connectsRight = index > 0 && prevLastGlyph !== null && !RIGHT_ONLY_LETTERS.has(prevLastGlyph);
    const connectsLeft = index < parts.length - 1 && !RIGHT_ONLY_LETTERS.has(lastGlyph);

    let position: LetterPosition = 'isolated';
    if (!connectsRight && connectsLeft) {
      position = 'initial';
    } else if (connectsRight && connectsLeft) {
      position = 'medial';
    } else if (connectsRight && !connectsLeft) {
      position = 'final';
    }

    // Khusus ligatur Lam + Alif (لَ + ا => لَا), tampilkan menyatu bersih
    const rawUnit = `${part.letter}${part.harakat}${part.madLetter ?? ''}`;
    const connectedSpan = `${connectsRight ? '\u200D' : ''}${rawUnit}${connectsLeft ? '\u200D' : ''}`;
    const tileDisplay = `${connectsRight ? 'ـ' : ''}${rawUnit}${connectsLeft ? 'ـ' : ''}`;

    return {
      index,
      baseLetter: part.letter,
      harakat: part.harakat,
      madLetter: part.madLetter,
      isolatedForm: rawUnit,
      connectedSpan,
      tileDisplay,
      position,
      connectsRight,
      connectsLeft,
      isBreaker: RIGHT_ONLY_LETTERS.has(lastGlyph),
      latin: part.latin,
      beats: part.beats,
    };
  });
}

export function getBeatPattern(parts: RawWordPart[]): Array<1 | 2> {
  return parts.map((p) => p.beats);
}

export function getTotalBeats(parts: RawWordPart[]): number {
  return parts.reduce((sum, p) => sum + p.beats, 0);
}
