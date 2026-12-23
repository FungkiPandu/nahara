import { GoogleGenAI } from '@google/genai';
import { metric } from '@vercel/functions';

const MAX_AUDIO_B64_CHARS = 320 * 1024; // ~240 KB WAV

export const PRONUNCIATION_JSON_SCHEMA = {
  type: 'object',
  properties: {
    overallAccurate: {
      type: 'boolean',
      description: 'True jika seluruh huruf dan harakat terdengar tepat sesuai target.',
    },
    heardArabic: {
      type: 'string',
      description: 'Transkrip Arab berharakat murni dari apa yang nyata diucapkan pengguna.',
    },
    heardLatin: {
      type: 'string',
      description: 'Transkrip Latin singkat dari ucapan pengguna (misal ka-ta-ba atau ku-ti-ba).',
    },
    lettersAccurate: {
      type: 'boolean',
      description: 'True jika konsonan huruf Hijaiyah sudah tepat.',
    },
    harakatAccurate: {
      type: 'boolean',
      description: 'True jika vokal Fathah/Kasrah/Dhammah dan panjang-pendek sudah tepat.',
    },
    syllableChecks: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          expectedArabic: { type: 'string' },
          heardArabic: { type: 'string' },
          status: {
            type: 'string',
            enum: ['correct', 'wrong_letter', 'wrong_harakat', 'unclear'],
          },
          noteId: { type: 'string' },
        },
        required: ['expectedArabic', 'heardArabic', 'status', 'noteId'],
      },
    },
    coachFeedbackId: {
      type: 'string',
      description: 'Umpan balik ramah pemula & lansia dalam Bahasa Indonesia (maksimal 2 kalimat).',
    },
  },
  required: [
    'overallAccurate',
    'heardArabic',
    'heardLatin',
    'lettersAccurate',
    'harakatAccurate',
    'syllableChecks',
    'coachFeedbackId',
  ],
};

/**
 * Mengevaluasi rekaman suara bacaan Al-Qur'an menggunakan Gemini Interactions API.
 * Mengembalikan objek { statusCode, body } yang dipakai bersama oleh Vercel Function & Vite Dev Server.
 */
export async function evaluateRecitationPayload(body) {
  const startedAt = performance.now();
  const modelName = process.env.GEMINI_MODEL || 'gemini-helium';
  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey) {
    metric('recitation.evaluated', 1, { outcome: 'skipped_no_key', model: modelName });
    return {
      statusCode: 200,
      body: { status: 'skipped_offline', reason: 'missing_server_api_key' },
    };
  }

  const { promptContext, audioBase64, mimeType = 'audio/wav' } = body || {};
  if (typeof promptContext !== 'string' || typeof audioBase64 !== 'string' || !audioBase64) {
    metric('recitation.evaluated', 1, { outcome: 'bad_request', model: modelName });
    return {
      statusCode: 400,
      body: { error: 'missing_audio_or_prompt' },
    };
  }

  if (audioBase64.length > MAX_AUDIO_B64_CHARS) {
    metric('recitation.evaluated', 1, { outcome: 'payload_too_large', model: modelName });
    return {
      statusCode: 413,
      body: { error: 'audio_payload_too_large' },
    };
  }

  try {
    const ai = new GoogleGenAI({ apiKey });
    const interaction = await ai.interactions.create({
      model: modelName,
      store: false,
      input: [
        { type: 'text', text: promptContext },
        { type: 'audio', data: audioBase64, mime_type: mimeType },
      ],
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: PRONUNCIATION_JSON_SCHEMA,
      },
    });

    const parsed = JSON.parse(interaction.output_text || '{}');
    metric('recitation.evaluated', 1, { outcome: 'success', model: modelName });
    return {
      statusCode: 200,
      body: { status: 'evaluated', report: parsed },
    };
  } catch (error) {
    console.error('[Nahara] Gemini recitation evaluation failed:', error);
    metric('recitation.evaluated', 1, { outcome: 'upstream_error', model: modelName });
    return {
      statusCode: 200,
      body: { status: 'skipped_offline', reason: 'upstream_ai_unavailable' },
    };
  } finally {
    metric('recitation.duration_ms', performance.now() - startedAt, { model: modelName });
  }
}
