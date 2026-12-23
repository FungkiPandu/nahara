import { mkdirSync, existsSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { execFileSync, spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { GoogleGenAI } from '@google/genai';

const ROOT = process.cwd();
const LETTERS_DIR = join(ROOT, 'public/audio/letters');
const DRILLS_DIR = join(ROOT, 'public/audio/drills');
const QURAN_DIR = join(ROOT, 'public/audio/quran');
const TMP_DIR = join(ROOT, '.tmp_audio_build');

[LETTERS_DIR, DRILLS_DIR, QURAN_DIR, TMP_DIR].forEach((d) => mkdirSync(d, { recursive: true }));

const REGEN_TTS = process.argv.includes('--regen-tts');

// Load GEMINI_API_KEY from env or local .env (never commit .env!)
function getGeminiApiKey() {
  if (process.env.GEMINI_API_KEY) return process.env.GEMINI_API_KEY.trim();
  const envPath = join(ROOT, '.env');
  if (existsSync(envPath)) {
    const content = readFileSync(envPath, 'utf8');
    const m = content.match(/^GEMINI_API_KEY=(.+)$/m);
    if (m?.[1]) return m[1].trim();
  }
  return '';
}

const GEMINI_API_KEY = getGeminiApiKey();
const aiClient = GEMINI_API_KEY
  ? new GoogleGenAI({ apiKey: GEMINI_API_KEY, httpOptions: { apiVersion: 'v1beta' } })
  : null;

const LETTERS = [
  { file: 'alif', text: 'أَلِفْ' },
  { file: 'ba', text: 'بَا' },
  { file: 'ta', text: 'تَا' },
  { file: 'tsa', text: 'ثَا' },
  { file: 'jim', text: 'جِيمْ' },
  { file: 'ha', text: 'حَا' },
  { file: 'kha', text: 'خَا' },
  { file: 'dal', text: 'دَالْ' },
  { file: 'dzal', text: 'ذَالْ' },
  { file: 'ra', text: 'رَا' },
  { file: 'zai', text: 'زَايْ' },
  { file: 'sin', text: 'سِينْ' },
  { file: 'syin', text: 'شِينْ' },
  { file: 'shad', text: 'صَادْ' },
  { file: 'dhad', text: 'ضَادْ' },
  { file: 'tha', text: 'طَا' },
  { file: 'zha', text: 'ظَا' },
  { file: 'ain', text: 'عَيْنْ' },
  { file: 'ghain', text: 'غَيْنْ' },
  { file: 'fa', text: 'فَا' },
  { file: 'qaf', text: 'قَافْ' },
  { file: 'kaf', text: 'كَافْ' },
  { file: 'lam', text: 'لَامْ' },
  { file: 'mim', text: 'مِيمْ' },
  { file: 'nun', text: 'نُونْ' },
  { file: 'waw', text: 'وَاوْ' },
  { file: 'ha_besar', text: 'هَا' },
  { file: 'ya', text: 'يَا' },
];

const DRILLS = [
  { file: 'bata', text: 'بَتَ' },
  { file: 'taba', text: 'تَبَ' },
  { file: 'batsa', text: 'بَثَ' },
  { file: 'tsabata', text: 'ثَبَتَ' },
  { file: 'tabatsa', text: 'تَبَثَ' },
  { file: 'batatsa', text: 'بَتَثَ' },
  { file: 'tsataba', text: 'ثَتَبَ' },
  { file: 'nabata', text: 'نَبَتَ' },
  { file: 'bayana', text: 'بَيَنَ' },
  { file: 'abata', text: 'أَبَتَ' },
  { file: 'hajaba', text: 'حَجَبَ' },
  { file: 'bahatsa', text: 'بَحَثَ' },
  { file: 'khabatsa', text: 'خَبَثَ' },
  { file: 'najaha', text: 'نَجَحَ' },
  { file: 'baraza', text: 'بَرَزَ' },
  { file: 'hadatsa', text: 'حَدَثَ' },
  { file: 'malaka', text: 'مَلَكَ' },
];

const QURAN_WORDS = [
  { file: 'akhadza', verseKey: '3:81', bareMatch: 'اخذ', fallbackText: 'أَخَذَ' },
  { file: 'kharaja', verseKey: '28:21', bareMatch: 'فخرج', fallbackText: 'خَرَجَ', preferSynth: true },
  { file: 'hasada', verseKey: '113:5', bareMatch: 'حسد', fallbackText: 'حَسَدَ' },
  { file: 'syaraha', verseKey: '39:22', bareMatch: 'شرح', fallbackText: 'شَرَحَ' },
  { file: 'shabara', verseKey: '42:43', bareMatch: 'صبر', fallbackText: 'صَبَرَ' },
  { file: 'dharaba', verseKey: '14:24', bareMatch: 'ضرب', fallbackText: 'ضَرَبَ' },
  { file: 'abasa', verseKey: '80:1', bareMatch: 'عبس', fallbackText: 'عَبَسَ' },
  { file: 'thabaa', verseKey: '16:108', bareMatch: 'طبع', fallbackText: 'طَبَعَ' },
  { file: 'syaraa', verseKey: '42:13', bareMatch: 'شرع', fallbackText: 'شَرَعَ' },
  { file: 'baatsa', verseKey: '62:2', bareMatch: 'بعث', fallbackText: 'بَعَثَ' },
  { file: 'nazhara', verseKey: '74:21', bareMatch: 'نظر', fallbackText: 'نَظَرَ' },
  { file: 'fataha', verseKey: '48:1', bareMatch: 'فتح', fallbackText: 'فَتَحَ', preferSynth: true },
  { file: 'wajada', verseKey: '3:37', bareMatch: 'وجد', fallbackText: 'وَجَدَ' },
  { file: 'waqaa', verseKey: '4:100', bareMatch: 'وقع', fallbackText: 'وَقَعَ' },
  { file: 'razaqa', verseKey: '2:254', bareMatch: 'رزق', fallbackText: 'رَزَقَ', preferSynth: true },
  { file: 'kataba', verseKey: '58:21', bareMatch: 'كتب', fallbackText: 'كَتَبَ' },
  { file: 'jaala', verseKey: '2:22', bareMatch: 'جعل', fallbackText: 'جَعَلَ' },
  { file: 'dzahaba', verseKey: '11:74', bareMatch: 'ذهب', fallbackText: 'ذَهَبَ' },
  { file: 'saala', verseKey: '70:1', bareMatch: 'سال', fallbackText: 'سَأَلَ' },
  { file: 'amila', verseKey: '41:46', bareMatch: 'عمل', fallbackText: 'عَمِلَ' },
  { file: 'alima', verseKey: '2:60', bareMatch: 'علم', fallbackText: 'عَلِمَ' },
  { file: 'syahida', verseKey: '3:18', bareMatch: 'شهد', fallbackText: 'شَهِدَ' },
  { file: 'samia', verseKey: '58:1', bareMatch: 'سمع', fallbackText: 'سَمِعَ' },
  { file: 'kutiba', verseKey: '2:183', bareMatch: 'كتب', fallbackText: 'كُتِبَ' },
  { file: 'khuliqa', verseKey: '21:37', bareMatch: 'خلق', fallbackText: 'خُلِقَ' },
  { file: 'dhuriba', verseKey: '22:73', bareMatch: 'ضرب', fallbackText: 'ضُرِبَ' },
  { file: 'quria', verseKey: '7:204', bareMatch: 'قرا', fallbackText: 'قُرِئَ' },
  { file: 'maliki', verseKey: '1:4', bareMatch: 'ملك', fallbackText: 'مَالِكِ' },
  { file: 'maliki_short', verseKey: '114:2', bareMatch: 'ملك', fallbackText: 'مَلِكِ' },
  { file: 'shiratha', verseKey: '1:7', bareMatch: 'صرط', fallbackText: 'صِرَاطَ' },
  { file: 'qala', verseKey: '2:30', bareMatch: 'قال', fallbackText: 'قَالَ' },
  { file: 'kana', verseKey: '4:11', bareMatch: 'كان', fallbackText: 'كَانَ' },
  { file: 'yaqulu', verseKey: '2:8', bareMatch: 'يقول', fallbackText: 'يَقُولُ' },
  { file: 'fiha', verseKey: '2:25', bareMatch: 'فيها', fallbackText: 'فِيهَا' },
  { file: 'sabili', verseKey: '16:125', bareMatch: 'سبيل', fallbackText: 'سَبِيلِ' },
  { file: 'nuhiha', verseKey: '11:49', bareMatch: 'نوحيها', fallbackText: 'نُوحِيهَا' },
];

function stripDiacritics(arabic) {
  return arabic
    .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/[ؤئ]/g, 'ا')
    .trim();
}

function assertAudibleMp3(mp3Path) {
  const res = spawnSync('ffmpeg', ['-i', mp3Path, '-af', 'volumedetect', '-f', 'null', '-'], {
    encoding: 'utf8',
  });
  const stderr = res.stderr || '';
  const m = stderr.match(/max_volume:\s*([-\d.]+)\s*dB/);
  const maxDb = m ? Number(m[1]) : -100;
  if (Number.isNaN(maxDb) || maxDb < -35) {
    throw new Error(`Audio output terlalu sunyi/kosong (${maxDb} dB): ${mp3Path}`);
  }
}

function encodeCrispMp3(inputAudioPath, outMp3Path) {
  execFileSync('ffmpeg', [
    '-y',
    '-loglevel',
    'error',
    '-i',
    inputAudioPath,
    '-af',
    'silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.04:stop_periods=-1:stop_threshold=-45dB:stop_silence=0.08',
    '-ac',
    '1',
    '-ar',
    '24000',
    '-b:a',
    '64k',
    outMp3Path,
  ]);
  assertAudibleMp3(outMp3Path);
}

async function synthesizeMp3(text, outMp3Path, kind = 'word') {
  if (existsSync(outMp3Path) && !REGEN_TTS) return 'cached';

  if (aiClient) {
    const style =
      kind === 'letter'
        ? 'calm Classical Arabic teacher, crystal-clear makhraj articulation, distinct interdental consonants'
        : 'calm Classical Arabic Quranic teacher, slow clear makhraj and distinct interdental consonants, pronounce every short vowel fully including the final fathah';

    const interaction = await aiClient.interactions.create({
      model: 'gemini-3.8-flash-tts',
      input: [
        {
          type: 'user_input',
          content: [
            {
              type: 'text',
              text,
              annotations: [{ type: 'speech_metadata', style }],
            },
          ],
        },
      ],
      response_format: {
        type: 'audio',
        mime_type: 'audio/wav',
      },
      generation_config: {
        speech_config: [{ voice: 'Charon' }],
      },
    });

    if (interaction.output_audio?.data) {
      const tmpWav = join(TMP_DIR, `g_${Date.now()}_${Math.random().toString(36).slice(2)}.wav`);
      writeFileSync(tmpWav, Buffer.from(interaction.output_audio.data, 'base64'));
      encodeCrispMp3(tmpWav, outMp3Path);
      rmSync(tmpWav, { force: true });
      return 'gemini_tts';
    }
  }

  // Fallback jika tidak ada GEMINI_API_KEY
  const tmpAiff = join(TMP_DIR, `tts_${Date.now()}_${Math.random().toString(36).slice(2)}.aiff`);
  execFileSync('say', ['-v', 'Majed', '-r', '145', '-o', tmpAiff, text]);
  encodeCrispMp3(tmpAiff, outMp3Path);
  rmSync(tmpAiff, { force: true });
  return 'macos_say_fallback';
}

async function fetchQuranWbwMp3(item, outMp3Path) {
  if (item.preferSynth) {
    return synthesizeMp3(item.fallbackText, outMp3Path, 'word');
  }
  if (existsSync(outMp3Path)) return 'cached';
  try {
    const apiUrl = `https://api.quran.com/api/v4/verses/by_key/${encodeURIComponent(
      item.verseKey
    )}?words=true&word_fields=text_uthmani,audio_url`;
    const res = await fetch(apiUrl);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    const words = data?.verse?.words ?? [];
    const targetBare = stripDiacritics(item.bareMatch);
    const matched = words.find(
      (w) =>
        w.char_type_name === 'word' &&
        w.audio_url &&
        (stripDiacritics(w.text_uthmani || '') === targetBare ||
          stripDiacritics(w.text_uthmani || '').includes(targetBare))
    );
    if (!matched?.audio_url) {
      throw new Error(`No WBW match in ${item.verseKey}`);
    }
    const audioUrl = matched.audio_url.startsWith('http')
      ? matched.audio_url
      : `https://audio.qurancdn.com/${matched.audio_url.replace(/^\//, '')}`;

    const rawTmp = join(TMP_DIR, `wbw_${item.file}.mp3`);
    execFileSync('curl', ['-fsSL', audioUrl, '-o', rawTmp]);
    encodeCrispMp3(rawTmp, outMp3Path);
    rmSync(rawTmp, { force: true });
    return 'qari_wbw';
  } catch (err) {
    return synthesizeMp3(item.fallbackText, outMp3Path, 'word');
  }
}

async function runPool(items, concurrency, fn) {
  let idx = 0;
  const workers = Array.from({ length: concurrency }, async () => {
    while (idx < items.length) {
      const current = items[idx++];
      await fn(current);
    }
  });
  await Promise.all(workers);
}

async function main() {
  console.log(
    `>> Engine TTS aktif: ${aiClient ? 'gemini-3.8-flash-tts (Charon, 64kbps)' : 'macOS say fallback'}`
  );

  console.log('>> Membangun audio 28 huruf Hijaiyah...');
  await runPool(LETTERS, 4, async (l) => {
    await synthesizeMp3(l.text, join(LETTERS_DIR, `${l.file}.mp3`), 'letter');
  });

  console.log('>> Membangun audio 17 kata latihan dasar...');
  await runPool(DRILLS, 4, async (d) => {
    await synthesizeMp3(d.text, join(DRILLS_DIR, `${d.file}.mp3`), 'word');
  });

  console.log('>> Memeriksa 36 audio kata kutipan Al-Qur\'an...');
  await runPool(QURAN_WORDS, 3, async (q) => {
    await fetchQuranWbwMp3(q, join(QURAN_DIR, `${q.file}.mp3`));
  });

  rmSync(TMP_DIR, { recursive: true, force: true });
  console.log('>> Selesai! Seluruh paket audio crisp siap offline.');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
