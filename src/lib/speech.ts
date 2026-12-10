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

    const voices = window.speechSynthesis.getVoices();
    if (Array.isArray(voices) && voices.length > 0) {
      const prefix = chosenLang.split("-")[0].toLowerCase();
      const matchedVoice =
        voices.find((v) => v.lang.toLowerCase() === chosenLang.toLowerCase()) ||
        voices.find((v) => v.lang.toLowerCase().startsWith(prefix));
      if (matchedVoice) {
        utterance.voice = matchedVoice;
      }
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