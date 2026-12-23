import type { RawWordPart } from '../types/curriculum';
import { blobToBase64 } from './wavEncoder';

export interface SyllableCheckItem {
  expectedArabic: string;
  heardArabic: string;
  status: 'correct' | 'wrong_letter' | 'wrong_harakat' | 'unclear';
  noteId: string;
}

export interface GeminiPronunciationReport {
  overallAccurate: boolean;
  heardArabic: string;
  heardLatin: string;
  lettersAccurate: boolean;
  harakatAccurate: boolean;
  syllableChecks: SyllableCheckItem[];
  coachFeedbackId: string;
}

export type CoachEvaluationOutcome =
  | { status: 'evaluated'; report: GeminiPronunciationReport }
  | { status: 'skipped_offline'; reason: string };

export interface RecitationEvalInput {
  targetArabic: string;
  targetLatin: string;
  parts: RawWordPart[];
  wavBlob: Blob;
}

export function buildPhoneticPromptContext(
  targetArabic: string,
  targetLatin: string,
  parts: RawWordPart[]
): string {
  const syllableSpec = parts
    .map(
      (p, idx) =>
        `Suku kata ke-${idx + 1}: "${p.letter}${p.harakat}${p.madLetter ?? ''}" (bunyi target: "${p.latin}", ${
          p.beats === 2 ? 'panjang 2 ketuk Mad' : 'pendek tegas 1 ketuk'
        })`
    )
    .join('; ');

  return [
    'Anda adalah guru tahsin Al-Qur\'an yang ramah dan jujur untuk pembelajar pemula & orang tua di Indonesia.',
    `Kata target yang sedang dilatih: "${targetArabic}" (${targetLatin}).`,
    `Rincian suku kata: ${syllableSpec}.`,
    'ATURAN WAJIB ANTI-AUTO-CORRECT:',
    '1. JANGAN menebak atau membetulkan otomatis berdasarkan hafalan teks ayat Al-Qur\'an!',
    '2. Dengarkan rekaman secara akustik apa adanya: periksa apakah vokal tiap suku kata benar-benar berbunyi a (Fathah), i (Kasrah), atau u (Dhammah) sesuai target.',
    '3. Periksa apakah konsonan hurufnya sudah sesuai atau tertukar dengan huruf lain (misal Sin vs Shad, Ta vs Tha, Kaf vs Qaf, Ha tipis vs Kha/Ha dalam, \'Ain vs Hamzah).',
    '4. Berikan coachFeedbackId maksimal 2 kalimat singkat dalam Bahasa Indonesia yang santun, menyemangati, dan langsung menunjuk cara memperbaiki posisi mulut/vokal jika ada yang meleset.',
  ].join('\n');
}

/**
 * Memanggil endpoint backend Zero-Setup (/api/evaluate-recitation) sehingga orang tua/lansia
 * tidak pernah perlu mengatur API Key sendiri. Jika sedang offline atau server belum dikonfigurasi,
 * fungsi kembali mulus dengan status `skipped_offline` tanpa pesan error teknis.
 */
export async function evaluateWithGeminiCoach(
  input: RecitationEvalInput
): Promise<CoachEvaluationOutcome> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return { status: 'skipped_offline', reason: 'device_offline' };
  }

  try {
    const audioBase64 = await blobToBase64(input.wavBlob);
    const promptContext = buildPhoneticPromptContext(
      input.targetArabic,
      input.targetLatin,
      input.parts
    );

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);

    const response = await fetch('/api/evaluate-recitation', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        targetArabic: input.targetArabic,
        targetLatin: input.targetLatin,
        promptContext,
        audioBase64,
        mimeType: 'audio/wav',
      }),
      signal: controller.signal,
    });

    clearTimeout(timer);

    if (!response.ok) {
      return { status: 'skipped_offline', reason: `server_status_${response.status}` };
    }

    const payload = (await response.json()) as {
      status?: string;
      report?: GeminiPronunciationReport;
      reason?: string;
    };

    if (payload.status === 'evaluated' && payload.report) {
      return { status: 'evaluated', report: payload.report };
    }

    return { status: 'skipped_offline', reason: payload.reason ?? 'unconfigured' };
  } catch {
    return { status: 'skipped_offline', reason: 'network_unavailable' };
  }
}
