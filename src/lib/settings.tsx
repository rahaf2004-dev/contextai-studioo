import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

export type AppLang = "ar" | "en";
export type AppTheme = "light" | "dark";

export interface TranslationDict {
  appName: string;
  appSubtitle: string;
  authSubtitle: string;
  loginTab: string;
  signupTab: string;
  emailLabel: string;
  passwordLabel: string;
  loginBtn: string;
  signupBtn: string;
  processing: string;
  checkingSession: string;
  signOut: string;
  analyzeTab: string;
  cardsTab: string;
  recentHistory: string;
  clearHistory: string;
  footerText: string;
  updating: string;
  darkMode: string;
  lightMode: string;
  switchLangLabel: string;
  searchPlaceholder: string;
  studyMode: string;
  allFilter: string;
  dueFilter: string;
  newFilter: string;
  learningFilter: string;
  masteredFilter: string;
  tagsLabel: string;
  clearTag: string;
  noCardsTitle: string;
  noCardsHint: string;
  startAnalyzeBtn: string;
  noMatchingCards: string;
  loadingCards: string;
  retry: string;
  dueToday: string;
  scheduled: string;
  inOneDay: string;
  inDays: (days: number) => string;
  todayHint: string;
  tomorrowHint: string;
  statusNew: string;
  statusLearning: string;
  statusMastered: string;
  reviewStatusLabel: string;
  edit: string;
  closeEdit: string;
  delete: string;
  saveEdit: string;
  cancel: string;
  answerAndExplanation: string;
  speakFront: string;
  speakBack: string;
  copyFront: string;
  copyBack: string;
  listen: string;
  stop: string;
  copy: string;
  copied: string;
  studySessionTitle: string;
  shuffle: string;
  frontLabel: string;
  backLabel: string;
  showAnswer: string;
  ratePrompt: string;
  shortcutsHint: string;
}

const TRANSLATIONS: Record<AppLang, TranslationDict> = {
  ar: {
    appName: "ContextAI Studio",
    appSubtitle: "افهم النصوص في سياقها واحفظ بطاقات مراجعة ذكية",
    authSubtitle:
      "ادخلي بحسابكِ لمزامنة بطاقاتكِ ومراجعاتكِ بين اللابتوب والتلفون",
    loginTab: "تسجيل الدخول",
    signupTab: "حساب جديد",
    emailLabel: "البريد الإلكتروني",
    passwordLabel: "كلمة المرور",
    loginBtn: "دخول إلى حسابي",
    signupBtn: "إنشاء الحساب",
    processing: "جارٍ المعالجة…",
    checkingSession: "جارٍ التحقق من الجلسة…",
    signOut: "خروج",
    analyzeTab: "تحليل نص",
    cardsTab: "بطاقاتي",
    recentHistory: "تحليلات الجلسة الأخيرة",
    clearHistory: "مسح السجل",
    footerText: "ContextAI Studio — منصة ذكية لفهم النصوص ومراجعة البطاقات",
    updating: "تحديث…",
    darkMode: "الوضع الداكن",
    lightMode: "الوضع الفاتح",
    switchLangLabel: "EN",
    searchPlaceholder: "ابحث في البطاقات أو الوسوم أو السياق…",
    studyMode: "وضع المراجعة",
    allFilter: "الكل",
    dueFilter: "مستحقة اليوم",
    newFilter: "جديدة",
    learningFilter: "قيد التعلم",
    masteredFilter: "متقنة",
    tagsLabel: "الوسوم:",
    clearTag: "إلغاء الوسم",
    noCardsTitle: "لا توجد بطاقات محفوظة بعد",
    noCardsHint: "حلّل نصاً ثم احفظ بطاقة مراجعة لتظهر هنا.",
    startAnalyzeBtn: "ابدأ بتحليل نص",
    noMatchingCards: "لا توجد بطاقات مطابقة للبحث أو الفلتر الحالي.",
    loadingCards: "جارٍ تحميل البطاقات…",
    retry: "أعد المحاولة",
    dueToday: "مستحقة اليوم",
    scheduled: "مجدولة",
    inOneDay: "بعد يوم",
    inDays: (days: number) => `بعد ${days} أيام`,
    todayHint: "اليوم",
    tomorrowHint: "غداً",
    statusNew: "جديدة",
    statusLearning: "قيد التعلم",
    statusMastered: "متقنة",
    reviewStatusLabel: "حالة المراجعة:",
    edit: "تعديل",
    closeEdit: "إغلاق التعديل",
    delete: "حذف",
    saveEdit: "احفظ التعديل",
    cancel: "إلغاء",
    answerAndExplanation: "الشرح والإجابة",
    speakFront: "نطق الوجه",
    speakBack: "نطق الظهر",
    copyFront: "نسخ الوجه",
    copyBack: "نسخ الظهر",
    listen: "استماع",
    stop: "إيقاف",
    copy: "نسخ",
    copied: "تم النسخ",
    studySessionTitle: "جلسة مراجعة البطاقات",
    shuffle: "خلط",
    frontLabel: "الوجه",
    backLabel: "الظهر والشرح",
    showAnswer: "إظهار الإجابة (Space)",
    ratePrompt: "قيّم إتقانك للانتقال للبطاقة التالية:",
    shortcutsHint: "اختصارات: 1 / 2 / 3",
  },
  en: {
    appName: "ContextAI Studio",
    appSubtitle: "Understand texts in context and save smart review flashcards",
    authSubtitle:
      "Sign in to sync your flashcards and reviews across laptop and phone",
    loginTab: "Sign In",
    signupTab: "Create Account",
    emailLabel: "Email Address",
    passwordLabel: "Password",
    loginBtn: "Sign In to My Account",
    signupBtn: "Create Account",
    processing: "Processing…",
    checkingSession: "Checking session…",
    signOut: "Sign Out",
    analyzeTab: "Analyze Text",
    cardsTab: "My Cards",
    recentHistory: "Recent Session Analyses",
    clearHistory: "Clear History",
    footerText: "ContextAI Studio — Smart context analysis and flashcard review",
    updating: "Updating…",
    darkMode: "Dark Mode",
    lightMode: "Light Mode",
    switchLangLabel: "عربي",
    searchPlaceholder: "Search cards, tags, or context…",
    studyMode: "Study Mode",
    allFilter: "All",
    dueFilter: "Due Today",
    newFilter: "New",
    learningFilter: "Learning",
    masteredFilter: "Mastered",
    tagsLabel: "Tags:",
    clearTag: "Clear tag",
    noCardsTitle: "No saved flashcards yet",
    noCardsHint: "Analyze a text and save a flashcard to see it here.",
    startAnalyzeBtn: "Start Analyzing Text",
    noMatchingCards: "No flashcards match the current search or filter.",
    loadingCards: "Loading flashcards…",
    retry: "Try Again",
    dueToday: "Due today",
    scheduled: "Scheduled",
    inOneDay: "In 1 day",
    inDays: (days: number) => `In ${days} days`,
    todayHint: "Today",
    tomorrowHint: "Tomorrow",
    statusNew: "New",
    statusLearning: "Learning",
    statusMastered: "Mastered",
    reviewStatusLabel: "Review status:",
    edit: "Edit",
    closeEdit: "Close Edit",
    delete: "Delete",
    saveEdit: "Save Changes",
    cancel: "Cancel",
    answerAndExplanation: "Answer & Explanation",
    speakFront: "Speak Front",
    speakBack: "Speak Back",
    copyFront: "Copy Front",
    copyBack: "Copy Back",
    listen: "Listen",
    stop: "Stop",
    copy: "Copy",
    copied: "Copied",
    studySessionTitle: "Flashcard Study Session",
    shuffle: "Shuffle",
    frontLabel: "Front",
    backLabel: "Back & Explanation",
    showAnswer: "Show Answer (Space)",
    ratePrompt: "Rate your mastery to move to the next card:",
    shortcutsHint: "Shortcuts: 1 / 2 / 3",
  },
};

interface SettingsContextValue {
  lang: AppLang;
  theme: AppTheme;
  dir: "rtl" | "ltr";
  t: TranslationDict;
  toggleLang: () => void;
  toggleTheme: () => void;
}

const SettingsContext = createContext<SettingsContextValue | null>(null);

const LANG_KEY = "contextai_lang";
const THEME_KEY = "contextai_theme";

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [lang, setLang] = useState<AppLang>(() => {
    const saved = localStorage.getItem(LANG_KEY);
    return saved === "en" ? "en" : "ar";
  });

  const [theme, setTheme] = useState<AppTheme>(() => {
    const saved = localStorage.getItem(THEME_KEY);
    return saved === "dark" ? "dark" : "light";
  });

  const dir: "rtl" | "ltr" = lang === "ar" ? "rtl" : "ltr";

  useEffect(() => {
    localStorage.setItem(LANG_KEY, lang);
    document.documentElement.lang = lang;
    document.documentElement.dir = dir;
  }, [lang, dir]);

  useEffect(() => {
    localStorage.setItem(THEME_KEY, theme);
    document.documentElement.classList.toggle("dark", theme === "dark");
  }, [theme]);

  const toggleLang = () => setLang((prev) => (prev === "ar" ? "en" : "ar"));
  const toggleTheme = () =>
    setTheme((prev) => (prev === "light" ? "dark" : "light"));

  return (
    <SettingsContext.Provider
      value={{
        lang,
        theme,
        dir,
        t: TRANSLATIONS[lang],
        toggleLang,
        toggleTheme,
      }}
    >
      {children}
    </SettingsContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useSettings(): SettingsContextValue {
  const ctx = useContext(SettingsContext);
  if (!ctx) {
    throw new Error("useSettings must be used inside SettingsProvider");
  }
  return ctx;
}