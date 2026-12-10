const GERMAN_COMMON_WORDS = new Set([
  "der",
  "die",
  "das",
  "den",
  "dem",
  "des",
  "ein",
  "eine",
  "einen",
  "einem",
  "einer",
  "und",
  "ist",
  "sind",
  "ich",
  "du",
  "er",
  "sie",
  "es",
  "wir",
  "ihr",
  "mit",
  "für",
  "auf",
  "aus",
  "bei",
  "nach",
  "von",
  "zu",
  "nicht",
  "auch",
  "aber",
  "oder",
  "haben",
  "hat",
  "sein",
  "bin",
  "bist",
  "werden",
  "kann",
  "muss",
  "möchte",
  "gerne",
  "gut",
  "hallo",
  "danke",
  "bitte",
  "mutter",
  "vater",
  "bruder",
  "schwester",
  "helfe",
  "lerne",
  "spreche",
]);

export function detectSpeechLang(text: string): string {
  const sample = typeof text === "string" ? text.trim() : "";
  if (!sample) return "en-US";

  if (/[\u0600-\u06FF]/.test(sample)) {
    return "ar-SA";
  }

  if (/[äöüßÄÖÜ]/.test(sample)) {
    return "de-DE";
  }

  if (/[çğıİöşüÇĞİÖŞÜ]/.test(sample)) {
    return "tr-TR";
  }

  if (/[àâæçéèêëîïôœùûüÿÀÂÆÇÉÈÊËÎÏÔŒÙÛÜŸ]/.test(sample)) {
    return "fr-FR";
  }

  if (/[áéíóúñ¿¡ÁÉÍÓÚÑ]/.test(sample)) {
    return "es-ES";
  }

  const tokens = sample
    .toLowerCase()
    .replace(/[.,!?;:()"'«»„“”]/g, " ")
    .split(/\s+/)
    .filter(Boolean);

  const germanHits = tokens.filter((word) => GERMAN_COMMON_WORDS.has(word)).length;
  if (germanHits >= 2 || (tokens.length <= 3 && germanHits >= 1)) {
    return "de-DE";
  }

  return "en-US";
}

export function isSpeechSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    "speechSynthesis" in window &&
    typeof SpeechSynthesisUtterance !== "undefined"
  );
}

export function stopSpeaking(): void {
  if (!isSpeechSupported()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // تجاهل أي خطأ بسيط من المتصفح
  }
}

function pickVoiceForLang(lang: string): SpeechSynthesisVoice | null {
  if (!isSpeechSupported()) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!Array.isArray(voices) || voices.length === 0) return null;

  const exact = voices.find((v) => v.lang.toLowerCase() === lang.toLowerCase());
  if (exact) return exact;

  const prefix = lang.split("-")[0].toLowerCase();
  const byPrefix = voices.find((v) => v.lang.toLowerCase().startsWith(prefix));
  return byPrefix ?? null;
}

export function speakText(
  text: string,
  options?: {
    lang?: string;
    rate?: number;
    onStart?: () => void;
    onEnd?: () => void;
  }
): boolean {
  const clean = typeof text === "string" ? text.trim() : "";
  if (!clean || !isSpeechSupported()) return false;

  stopSpeaking();

  try {
    const utterance = new SpeechSynthesisUtterance(clean);
    const chosenLang = options?.lang || detectSpeechLang(clean);
    utterance.lang = chosenLang;
    utterance.rate = options?.rate ?? 0.95;

    const matchedVoice = pickVoiceForLang(chosenLang);
    if (matchedVoice) {
      utterance.voice = matchedVoice;
    }

    utterance.onstart = () => options?.onStart?.();
    utterance.onend = () => options?.onEnd?.();
    utterance.onerror = () => options?.onEnd?.();

    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    options?.onEnd?.();
    return false;
  }
}