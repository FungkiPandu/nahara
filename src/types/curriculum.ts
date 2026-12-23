export type ThemePalette = 'zamrud' | 'oasis' | 'zaitun';
export type ArabicFontScale = 'normal' | 'large' | 'elderly';
export type ColorSchemePreference = 'system' | 'light' | 'dark';

export interface HijaiyahLetter {
  id: string;
  letter: string;
  name: string;
  latinSound: string;
  isBreaker: boolean;
  forms: {
    isolated: string;
    initial: string;
    medial: string;
    final: string;
  };
  makhrajTip: string;
  confusableWith: string[];
  audioSrc: string;
  unitIntroduced: number;
}

export interface RawWordPart {
  letter: string;
  harakat: string;
  madLetter?: 'ا' | 'و' | 'ي';
  latin: string;
  beats: 1 | 2;
}

export interface QuranCitation {
  wordArabic: string;
  surahName: string;
  ayahNumber: number;
  snippetBefore: string;
  snippetHighlight: string;
  snippetAfter: string;
  translationHint: string;
  audioSrc: string;
}

export interface PracticeWord {
  id: string;
  arabic: string;
  latinFull: string;
  audioSrc: string;
  parts: RawWordPart[];
  tip?: string;
  quranCitation?: QuranCitation;
  contrastWith?: {
    arabic: string;
    latinFull: string;
    audioSrc: string;
    beatsLabel: string;
    note: string;
  };
  // Expansion hooks for Tahap 2 (Tajwid & Mad 4-6)
  tajwidRule?: string;
  madBeats?: number;
}

export interface MinimalPairOption {
  id: string;
  arabic: string;
  audioSrc: string;
  isCorrect: boolean;
  confusionTag: string;
}

export interface MinimalPairChallenge {
  id: string;
  type: 'audio_to_mushaf' | 'mushaf_to_audio';
  promptArabic: string;
  promptAudioSrc: string;
  instruction: string;
  options: MinimalPairOption[];
}

export interface SpecialFormNote {
  symbol: string;
  name: string;
  explanation: string;
}

export interface LessonUnit {
  id: string;
  unitNumber: number;
  moduleCode: '1A' | '1B' | '1C';
  moduleTitle: string;
  title: string;
  subtitle: string;
  actionRule: string;
  technicalNote?: string;
  newLetters: string[];
  specialForms?: SpecialFormNote[];
  words: PracticeWord[];
  bossChallenges: MinimalPairChallenge[];
  bossVoiceWord: PracticeWord;
  unlockedQuranWords: QuranCitation[];
}
