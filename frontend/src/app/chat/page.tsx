"use client";

import React, { Suspense, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Globe,
  Loader2,
  MessageSquarePlus,
  Mic,
  MicOff,
  Minus,
  Plus,
  Send,
  ShieldAlert,
  ShieldCheck,
  ShoppingBag,
  Trash2,
  Volume2,
  VolumeX,
  Wrench,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { ErrorBanner, RequireAuth } from "@/components/StateViews";
import { useApp } from "@/lib/auth-context";
import { api, ApiError } from "@/lib/api";
import { dishPhoto } from "@/lib/dish-images";
import { encodeWavFromFloat32 } from "@/lib/audio";
import type {
  ConversationSummary,
  PendingConfirmationSummary,
  ToolTraceItem,
} from "@/types/api";
import { cn, formatAllergenLabel, formatDietLabel, formatInr, formatTime } from "@/lib/utils";

interface LocalChatMsg {
  id: string;
  role: "user" | "assistant";
  content: string;
  tool_trace?: ToolTraceItem[] | null;
  pending_confirmation?: PendingConfirmationSummary | null;
  created_at: string;
}

type GenieLang = "auto" | "en" | "hi" | "kn" | "te" | "ta" | "ml";

const VALID_LANGS: GenieLang[] = ["auto", "en", "hi", "kn", "te", "ta", "ml"];

const LANG_OPTIONS: Array<{ code: GenieLang; label: string; speechLocale: string }> = [
  { code: "auto", label: "Auto", speechLocale: "en-IN" },
  { code: "en", label: "EN", speechLocale: "en-IN" },
  { code: "kn", label: "ಕನ್ನಡ", speechLocale: "kn-IN" },
  { code: "hi", label: "हिंदी", speechLocale: "hi-IN" },
  { code: "te", label: "తెలుగు", speechLocale: "te-IN" },
  { code: "ta", label: "தமிழ்", speechLocale: "ta-IN" },
  { code: "ml", label: "മലയാളം", speechLocale: "ml-IN" },
];

const STARTER_PROMPTS_BY_LANG: Record<GenieLang, string[]> = {
  auto: [
    "Find open restaurants in my city",
    "Check the menu for R001 and suggest safe dishes under ₹350",
    "Show what is in my cart right now",
    "Prepare my order and estimate delivery time",
  ],
  en: [
    "Find open restaurants in my city",
    "Check the menu for R001 and suggest safe dishes under ₹350",
    "Show what is in my cart right now",
    "Prepare my order and estimate delivery time",
  ],
  hi: [
    "मेरे शहर में खुले रेस्तरां खोजें",
    "R001 का मेनू देखें और ₹350 के अंदर सुरक्षित व्यंजन सुझाएं",
    "अभी मेरी कार्ट में क्या है?",
    "मेरा ऑर्डर तैयार करें और डिलीवरी समय बताएं",
  ],
  kn: [
    "ನನ್ನ ನಗರದಲ್ಲಿ ತೆರೆದಿರುವ ರೆಸ್ಟೋರೆಂಟ್‌ಗಳನ್ನು ಹುಡುಕಿ",
    "R001 ಮೆನು ನೋಡಿ ₹350 ಒಳಗೆ ಸುರಕ್ಷಿತ ಆಹಾರ ಸೂಚಿಸಿ",
    "ಈಗ ನನ್ನ ಕಾರ್ಟ್‌ನಲ್ಲಿ ಏನಿದೆ?",
    "ನನ್ನ ಆರ್ಡರ್ ಸಿದ್ಧಪಡಿಸಿ ಮತ್ತು ಡೆಲಿವರಿ ಸಮಯ ತಿಳಿಸಿ",
  ],
  te: [
    "నా నగరంలో తెరిచి ఉన్న రెస్ಟోరెంట్లు చూపించు",
    "R001 మెనూ చూసి ₹350 లోపు సురక్షితమైన వంటకాలు సూచించు",
    "ఇప్పుడు నా కార్ట్‌లో ఏముంది?",
    "నా ఆర్డర్ సిద్ధం చేసి డెలివరీ సమయం చెప్పు",
  ],
  ta: [
    "என் நகரத்தில் திறந்திருக்கும் உணவகங்களைத் தேடு",
    "R001 மெனுவைப் பார்த்து ₹350க்குள் பாதுகாப்பான உணவுகளைப் பரிந்துரை செய்",
    "இப்போது என் கார்ட்டில் என்ன இருக்கிறது?",
    "என் ஆர்டரைத் தயார் செய்து டெலிவரி நேரத்தைச் சொல்",
  ],
  ml: [
    "എന്റെ നഗരത്തിൽ തുറന്നിരിക്കുന്ന റെസ്റ്റോറന്റുകൾ കണ്ടെത്തൂ",
    "R001 മെനു നോക്കി ₹350-ൽ താഴെയുള്ള സുരക്ഷിത വിഭവങ്ങൾ നിർദ്ദേശിക്കൂ",
    "ഇപ്പോൾ എന്റെ കാർട്ടിൽ എന്താണുള്ളത്?",
    "എന്റെ ഓർഡർ തയ്യാറാക്കി ഡെലിവറി സമയം പറയൂ",
  ],
};

function ToolTraceAccordion({ trace }: { trace: ToolTraceItem[] }) {
  const [open, setOpen] = useState(false);
  if (!trace || trace.length === 0) return null;

  return (
    <div className="mt-2.5 overflow-hidden rounded-2xl border border-lavender-border bg-ivory/90">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-[11px] font-semibold text-purple-royal hover:bg-lavender/50"
      >
        <span className="inline-flex items-center gap-1.5">
          <Wrench className="h-3.5 w-3.5" />
          Live MCP Tools Executed ({trace.length})
        </span>
        {open ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
      </button>

      <div className="flex flex-wrap gap-1.5 px-3 pb-2.5">
        {trace.map((item, idx) => (
          <span
            key={`${item.tool_name}-${idx}`}
            className={cn(
              "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold",
              item.blocked_by_guardrail
                ? "bg-amber-100 text-amber-800 ring-1 ring-amber-300"
                : item.is_error
                ? "bg-rose-100 text-rose-800 ring-1 ring-rose-300"
                : "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
            )}
          >
            {item.blocked_by_guardrail ? (
              <ShieldAlert className="h-3 w-3" />
            ) : item.is_error ? (
              <AlertTriangle className="h-3 w-3" />
            ) : (
              <CheckCircle2 className="h-3 w-3" />
            )}
            {item.tool_name}
            {item.latency_ms > 0 ? ` · ${item.latency_ms}ms` : ""}
          </span>
        ))}
      </div>

      {open && (
        <div className="space-y-1.5 border-t border-lavender-border bg-white px-3 py-2.5 text-[11px]">
          {trace.map((item, idx) => (
            <div key={`detail-${idx}`} className="rounded-xl bg-ivory p-2">
              <div className="flex items-center justify-between font-mono text-[10px] font-bold text-ink">
                <span>{item.tool_name}</span>
                <span>
                  {item.blocked_by_guardrail
                    ? `GUARDRAIL: ${item.error_code}`
                    : item.is_error
                    ? `ERROR: ${item.error_code}`
                    : `${item.latency_ms} ms`}
                </span>
              </div>
              <pre className="mt-1 overflow-x-auto whitespace-pre-wrap font-mono text-[10px] text-ink-muted">
                {JSON.stringify(item.arguments, null, 2)}
              </pre>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function renderFormattedReply(text: string) {
  // Link official restaurant IDs (R001..R120) cleanly without dangerouslySetInnerHTML.
  const parts = text.split(/(R\d{3})/g);
  return parts.map((part, idx) =>
    /^R\d{3}$/.test(part) ? (
      <Link
        key={idx}
        href={`/restaurants/${part}`}
        className="rounded bg-lavender px-1.5 py-0.5 font-mono text-xs font-bold text-purple-royal hover:underline"
      >
        {part}
      </Link>
    ) : (
      <React.Fragment key={idx}>{part}</React.Fragment>
    )
  );
}

type ConciergePhase = "off" | "listening" | "hearing" | "transcribing" | "thinking" | "speaking";

function detectSpeechLocale(text: string, fallback: GenieLang): string {
  if (/[\u0C00-\u0C7F]/.test(text)) return "te-IN";
  if (/[\u0B80-\u0BFF]/.test(text)) return "ta-IN";
  if (/[\u0D00-\u0D7F]/.test(text)) return "ml-IN";
  if (/[\u0C80-\u0CFF]/.test(text)) return "kn-IN";
  if (/[\u0900-\u097F]/.test(text)) return "hi-IN";
  return LANG_OPTIONS.find((o) => o.code === fallback)?.speechLocale || "en-IN";
}

function ChatContent() {
  const router = useRouter();
  const params = useSearchParams();
  const { user, token, cart, refreshCart, setCartState } = useApp();

  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [messages, setMessages] = useState<LocalChatMsg[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastFailedMessage, setLastFailedMessage] = useState<string | null>(null);

  // Explicit order confirmation state (including > ₹2,000 second confirmation + COD)
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirmationSummary | null>(null);
  const [firstConfirmDone, setFirstConfirmDone] = useState(false);
  const [placingOrder, setPlacingOrder] = useState(false);
  const [confirmPayment, setConfirmPayment] = useState<"cod" | "upi">("cod");

  // Multilingual + Universal Voice Ordering (16kHz PCM WAV -> Backend Gemini Transcribe)
  const [language, setLanguage] = useState<GenieLang>("auto");
  const [activeModel, setActiveModel] = useState<string>("Live Gemini AI");
  const [listening, setListening] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [voiceReplies, setVoiceReplies] = useState(false);
  const [voiceSupported, setVoiceSupported] = useState(true);
  const [conciergeActive, setConciergeActive] = useState(false);
  const [conciergePhase, setConciergePhase] = useState<ConciergePhase>("off");
  const [micLevel, setMicLevel] = useState(0);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const sourceNodeRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const processorNodeRef = useRef<ScriptProcessorNode | null>(null);
  const pcmChunksRef = useRef<Float32Array[]>([]);
  const sampleRateRef = useRef<number>(48000);
  const mediaStreamRef = useRef<MediaStream | null>(null);

  // Refs for continuous hands-free Smart Concierge loop (zero stale closures)
  const conciergeActiveRef = useRef(false);
  const speechDetectedRef = useRef(false);
  const lastSpeechAtRef = useRef(0);
  const captureStartedAtRef = useRef(0);
  const isFinalizingTurnRef = useRef(false);
  const startContinuousListenRef = useRef<() => Promise<void>>(async () => {});
  const sendMessageRef = useRef<(text: string) => Promise<void>>(async () => {});
  const speakFallbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const stopAudioPipeline = useCallback(() => {
    processorNodeRef.current?.disconnect();
    processorNodeRef.current = null;
    sourceNodeRef.current?.disconnect();
    sourceNodeRef.current = null;
    mediaStreamRef.current?.getTracks().forEach((t) => t.stop());
    mediaStreamRef.current = null;
    if (audioCtxRef.current && audioCtxRef.current.state !== "closed") {
      void audioCtxRef.current.close();
    }
    audioCtxRef.current = null;
    setMicLevel(0);
  }, []);

  const stopConcierge = useCallback(() => {
    conciergeActiveRef.current = false;
    isFinalizingTurnRef.current = false;
    speechDetectedRef.current = false;
    if (speakFallbackTimerRef.current) {
      clearTimeout(speakFallbackTimerRef.current);
      speakFallbackTimerRef.current = null;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    stopAudioPipeline();
    setListening(false);
    setConciergeActive(false);
    setVoiceReplies(false);
    setConciergePhase("off");
  }, [stopAudioPipeline]);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const saved = window.localStorage.getItem("twiggy_genie_lang") as GenieLang | null;
      if (saved && VALID_LANGS.includes(saved)) setLanguage(saved);
      const hasAudioCtx =
        typeof window.AudioContext === "function" ||
        typeof (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext ===
          "function";
      setVoiceSupported(
        typeof navigator !== "undefined" &&
          typeof navigator.mediaDevices?.getUserMedia === "function" &&
          hasAudioCtx
      );
    }
    return () => {
      conciergeActiveRef.current = false;
      if (speakFallbackTimerRef.current) clearTimeout(speakFallbackTimerRef.current);
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
      stopAudioPipeline();
    };
  }, [stopAudioPipeline]);

  const changeLanguage = (next: GenieLang) => {
    setLanguage(next);
    if (typeof window !== "undefined") {
      window.localStorage.setItem("twiggy_genie_lang", next);
    }
  };

  const speakReply = useCallback(
    (text: string, langCode: GenieLang, onDone?: () => void) => {
      const shouldSpeak = voiceReplies || conciergeActiveRef.current;
      if (!shouldSpeak || typeof window === "undefined" || !("speechSynthesis" in window)) {
        onDone?.();
        return;
      }
      try {
        window.speechSynthesis.cancel();
        if (speakFallbackTimerRef.current) {
          clearTimeout(speakFallbackTimerRef.current);
          speakFallbackTimerRef.current = null;
        }
        const plain = text
          .replace(/\[D\d{4}\]/gi, "")
          .replace(/[*_`#]/g, "")
          .replace(/\s+/g, " ")
          .trim()
          .slice(0, 420);
        if (!plain) {
          onDone?.();
          return;
        }
        const utter = new SpeechSynthesisUtterance(plain);
        utter.lang = detectSpeechLocale(plain, langCode);
        utter.rate = 1.02;
        let finished = false;
        const finish = () => {
          if (finished) return;
          finished = true;
          if (speakFallbackTimerRef.current) {
            clearTimeout(speakFallbackTimerRef.current);
            speakFallbackTimerRef.current = null;
          }
          onDone?.();
        };
        utter.onend = finish;
        utter.onerror = finish;
        // Safety fallback in case a browser drops speechSynthesis onend events.
        const maxWaitMs = Math.min(28_000, Math.max(5_000, plain.length * 85));
        speakFallbackTimerRef.current = setTimeout(finish, maxWaitMs);
        window.speechSynthesis.speak(utter);
      } catch {
        onDone?.();
      }
    },
    [voiceReplies]
  );

  const finalizeHandsFreeUtterance = useCallback(async () => {
    if (!token || !conciergeActiveRef.current || isFinalizingTurnRef.current) return;
    isFinalizingTurnRef.current = true;
    const chunks = pcmChunksRef.current;
    pcmChunksRef.current = [];
    const sr = sampleRateRef.current;
    stopAudioPipeline();
    setListening(false);

    const wavBlob = encodeWavFromFloat32(chunks, sr, 16000);
    if (wavBlob.size < 3200) {
      isFinalizingTurnRef.current = false;
      if (conciergeActiveRef.current) void startContinuousListenRef.current();
      return;
    }

    setConciergePhase("transcribing");
    setTranscribing(true);
    setError(null);
    try {
      const res = await api.transcribeVoice(token, wavBlob, language);
      const transcript = (res.transcript || "").trim();
      if (!conciergeActiveRef.current) return;
      if (!transcript) {
        // Nothing clear heard — silently keep listening!
        isFinalizingTurnRef.current = false;
        void startContinuousListenRef.current();
        return;
      }
      setTranscribing(false);
      setConciergePhase("thinking");
      isFinalizingTurnRef.current = false;
      await sendMessageRef.current(transcript);
    } catch (err) {
      setTranscribing(false);
      isFinalizingTurnRef.current = false;
      setError(
        err instanceof ApiError ? err.message : "Voice transcription failed. Tap Concierge to retry."
      );
      stopConcierge();
    } finally {
      setTranscribing(false);
    }
  }, [token, language, stopAudioPipeline, stopConcierge]);

  const startContinuousListen = useCallback(async () => {
    if (!token || !conciergeActiveRef.current) return;
    const AudioCtxCtor =
      typeof window !== "undefined"
        ? window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
        : undefined;
    if (
      typeof navigator === "undefined" ||
      typeof navigator.mediaDevices?.getUserMedia !== "function" ||
      !AudioCtxCtor
    ) {
      setVoiceSupported(false);
      setError("Audio recording is not supported in this browser.");
      stopConcierge();
      return;
    }

    stopAudioPipeline();
    speechDetectedRef.current = false;
    lastSpeechAtRef.current = 0;
    captureStartedAtRef.current = Date.now();
    pcmChunksRef.current = [];
    setConciergePhase("listening");

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!conciergeActiveRef.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      const ctx = new AudioCtxCtor();
      if (ctx.state === "suspended") await ctx.resume();
      const source = ctx.createMediaStreamSource(stream);
      const processor = ctx.createScriptProcessor(4096, 1, 1);
      sampleRateRef.current = ctx.sampleRate || 48000;

      const SPEECH_THRESHOLD = 0.022;
      const SILENCE_MS_AFTER_SPEECH = 1400;
      const MAX_UTTERANCE_MS = 18_000;

      processor.onaudioprocess = (event) => {
        if (!conciergeActiveRef.current || isFinalizingTurnRef.current) return;
        const channel = event.inputBuffer.getChannelData(0);
        // Keep ~400ms pre-buffer before speech starts so first syllable isn't clipped.
        pcmChunksRef.current.push(new Float32Array(channel));
        if (!speechDetectedRef.current && pcmChunksRef.current.length > 8) {
          pcmChunksRef.current.shift();
        }

        let sumSq = 0;
        for (let i = 0; i < channel.length; i++) {
          sumSq += channel[i] * channel[i];
        }
        const rms = Math.sqrt(sumSq / channel.length);
        setMicLevel(Math.min(100, Math.round(rms * 420)));

        const now = Date.now();
        if (rms > SPEECH_THRESHOLD) {
          if (!speechDetectedRef.current) {
            speechDetectedRef.current = true;
            setConciergePhase("hearing");
          }
          lastSpeechAtRef.current = now;
        } else if (
          speechDetectedRef.current &&
          now - lastSpeechAtRef.current >= SILENCE_MS_AFTER_SPEECH
        ) {
          void finalizeHandsFreeUtterance();
          return;
        }

        if (speechDetectedRef.current && now - captureStartedAtRef.current >= MAX_UTTERANCE_MS) {
          void finalizeHandsFreeUtterance();
        }
      };

      source.connect(processor);
      processor.connect(ctx.destination);
      mediaStreamRef.current = stream;
      audioCtxRef.current = ctx;
      sourceNodeRef.current = source;
      processorNodeRef.current = processor;
      setListening(true);
    } catch {
      setError(
        "Microphone access denied or unavailable. Please allow microphone permission and try again."
      );
      stopConcierge();
    }
  }, [token, stopAudioPipeline, stopConcierge, finalizeHandsFreeUtterance]);

  useEffect(() => {
    startContinuousListenRef.current = startContinuousListen;
  }, [startContinuousListen]);

  const toggleConcierge = async () => {
    if (!token) return;
    if (conciergeActiveRef.current) {
      stopConcierge();
      return;
    }
    setError(null);
    conciergeActiveRef.current = true;
    setConciergeActive(true);
    setVoiceReplies(true);
    await startContinuousListen();
  };

  const toggleVoiceInput = async () => {
    if (!token || transcribing) return;
    if (conciergeActiveRef.current) {
      stopConcierge();
      return;
    }

    // STOP manual recording -> encode clean 16kHz mono PCM WAV -> transcribe via backend Gemini
    if (listening) {
      setListening(false);
      stopAudioPipeline();

      const chunks = pcmChunksRef.current;
      pcmChunksRef.current = [];
      const wavBlob = encodeWavFromFloat32(chunks, sampleRateRef.current, 16000);
      if (wavBlob.size < 1600) {
        setError("Recording was too short. Please speak clearly for a moment, then tap Stop.");
        return;
      }

      setTranscribing(true);
      setError(null);
      try {
        const res = await api.transcribeVoice(token, wavBlob, language);
        if (res.transcript) {
          setInput((prev) => (prev ? `${prev} ${res.transcript}` : res.transcript));
        } else {
          setError("Could not hear speech clearly. Please speak closer to your mic and try again.");
        }
      } catch (err) {
        setError(
          err instanceof ApiError
            ? err.message
            : "Voice transcription failed. Please try again."
        );
      } finally {
        setTranscribing(false);
      }
      return;
    }

    const AudioCtxCtor =
      typeof window !== "undefined"
        ? window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
        : undefined;
    if (
      typeof navigator === "undefined" ||
      typeof navigator.mediaDevices?.getUserMedia !== "function" ||
      !AudioCtxCtor
    ) {
      setVoiceSupported(false);
      setError("Audio recording is not supported in this browser.");
      return;
    }

    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const ctx = new AudioCtxCtor();
      if (ctx.state === "suspended") {
        await ctx.resume();
      }
      const source = ctx.createMediaStreamSource(stream);
      const processor = ctx.createScriptProcessor(4096, 1, 1);
      pcmChunksRef.current = [];
      sampleRateRef.current = ctx.sampleRate || 48000;

      processor.onaudioprocess = (event) => {
        const channel = event.inputBuffer.getChannelData(0);
        pcmChunksRef.current.push(new Float32Array(channel));
      };

      source.connect(processor);
      processor.connect(ctx.destination);

      mediaStreamRef.current = stream;
      audioCtxRef.current = ctx;
      sourceNodeRef.current = source;
      processorNodeRef.current = processor;
      setListening(true);
    } catch {
      setListening(false);
      setError(
        "Microphone access denied or unavailable. Please allow microphone permission and try again."
      );
    }
  };

  const initialQueryHandled = useRef(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const scrollToBottom = () => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, sending, pendingConfirm]);

  const loadConversations = useCallback(async () => {
    if (!token) return;
    try {
      const list = await api.listConversations(token);
      setConversations(list);
    } catch {
      // Keep UI usable even if conversation list briefly fails.
    }
  }, [token]);

  useEffect(() => {
    void loadConversations();
  }, [loadConversations]);

  const selectConversation = async (convId: string) => {
    if (!token) return;
    setActiveConvId(convId);
    setPendingConfirm(null);
    setFirstConfirmDone(false);
    setLoadingHistory(true);
    setError(null);
    try {
      const records = await api.getConversationMessages(token, convId);
      setMessages(
        records
          .filter((r) => r.role === "user" || r.role === "assistant")
          .map((r) => ({
            id: r.id,
            role: r.role as "user" | "assistant",
            content: r.content,
            tool_trace: r.tool_trace,
            created_at: r.created_at,
          }))
      );
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not load conversation.");
    } finally {
      setLoadingHistory(false);
    }
  };

  const handleDeleteConversation = async (convId: string) => {
    if (!token) return;
    try {
      await api.deleteConversation(token, convId);
      setConversations((prev) => prev.filter((c) => c.id !== convId));
      if (activeConvId === convId) {
        setActiveConvId(null);
        setMessages([]);
        setPendingConfirm(null);
      }
    } catch {
      setError("Failed to delete conversation.");
    }
  };

  const sendMessage = useCallback(
    async (text: string) => {
      if (!token) return;
      const trimmed = text.trim();
      if (!trimmed || sending) return;

      setError(null);
      setLastFailedMessage(null);
      setInput("");
      const tempUserMsg: LocalChatMsg = {
        id: `temp-${Date.now()}`,
        role: "user",
        content: trimmed,
        created_at: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, tempUserMsg]);
      setSending(true);

      try {
        const res = await api.sendChatMessage(token, {
          message: trimmed,
          conversation_id: activeConvId,
          language,
        });
        setActiveConvId(res.conversation_id);
        if (res.model) setActiveModel(res.model);
        setMessages((prev) => [
          ...prev,
          {
            id: `asst-${Date.now()}`,
            role: "assistant",
            content: res.reply,
            tool_trace: res.tool_trace,
            pending_confirmation: res.pending_confirmation,
            created_at: new Date().toISOString(),
          },
        ]);
        if (conciergeActiveRef.current) {
          setConciergePhase("speaking");
        }
        speakReply(res.reply, language, () => {
          if (conciergeActiveRef.current) {
            void startContinuousListenRef.current();
          }
        });
        if (res.pending_confirmation) {
          setPendingConfirm(res.pending_confirmation);
          setFirstConfirmDone(false);
        }
        await Promise.all([loadConversations(), refreshCart()]);
      } catch (err) {
        if (conciergeActiveRef.current) {
          stopConcierge();
        }
        if (err instanceof ApiError && err.status === 401) {
          setError("Your session expired. Please sign in again to continue chatting with Genie.");
        } else {
          setLastFailedMessage(trimmed);
          setError(
            err instanceof ApiError
              ? err.message
              : "Twiggy Genie could not reach Gemini or the MCP server."
          );
        }
      } finally {
        setSending(false);
      }
    },
    [token, sending, activeConvId, language, speakReply, loadConversations, refreshCart, stopConcierge]
  );

  useEffect(() => {
    sendMessageRef.current = sendMessage;
  }, [sendMessage]);

  // Auto-submit query passed from Landing Page (?q=...)
  useEffect(() => {
    const q = params.get("q");
    if (q && token && !initialQueryHandled.current) {
      initialQueryHandled.current = true;
      void sendMessage(q);
    }
  }, [params, token, sendMessage]);

  const handleConfirmOrder = async (isSecondConfirm: boolean) => {
    if (!token || !pendingConfirm || placingOrder) return;
    if (pendingConfirm.requires_second_confirmation && !isSecondConfirm) {
      setFirstConfirmDone(true);
      return;
    }

    setPlacingOrder(true);
    setError(null);
    try {
      const order = await api.confirmOrder(token, {
        confirmation_token: pendingConfirm.confirmation_token,
        explicit_user_confirmation: true,
        high_value_second_confirmation: isSecondConfirm,
        payment_method: confirmPayment,
      });
      setPendingConfirm(null);
      setFirstConfirmDone(false);
      await refreshCart();
      router.push(`/orders/${order.id}/success`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Order confirmation failed.");
    } finally {
      setPlacingOrder(false);
    }
  };

  const handleCartQty = async (itemId: string, nextQty: number) => {
    if (!token) return;
    try {
      const updated =
        nextQty <= 0
          ? await api.removeCartItem(token, itemId)
          : await api.updateCartItem(token, itemId, nextQty);
      setCartState(updated);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Cart update failed.");
    }
  };

  return (
    <div className="mx-auto grid h-[calc(100vh-5rem)] max-w-7xl grid-cols-1 gap-4 px-3 py-3 sm:px-6 lg:grid-cols-12">
      {/* Left Conversation History Rail */}
      <aside className="hidden flex-col rounded-3xl border border-lavender-border bg-white p-3 lg:col-span-3 lg:flex">
        <button
          type="button"
          onClick={() => {
            setActiveConvId(null);
            setMessages([]);
            setPendingConfirm(null);
            setFirstConfirmDone(false);
            setError(null);
          }}
          className="btn-primary flex w-full items-center justify-center gap-2 rounded-2xl py-2.5 text-xs font-bold"
        >
          <MessageSquarePlus className="h-4 w-4" />
          New Genie Chat
        </button>

        <div className="mt-4 flex-1 space-y-1.5 overflow-y-auto pr-1">
          <p className="px-2 text-[10px] font-bold uppercase tracking-wider text-ink-muted">
            Conversations
          </p>
          {conversations.length === 0 ? (
            <p className="px-2 py-4 text-xs text-ink-muted">
              Your persistent AI conversations will appear here.
            </p>
          ) : (
            conversations.map((conv) => (
              <div
                key={conv.id}
                className={cn(
                  "group flex items-center justify-between gap-1 rounded-2xl px-3 py-2 text-xs transition",
                  activeConvId === conv.id
                    ? "bg-lavender font-bold text-purple-royal"
                    : "text-ink-muted hover:bg-lavender/50 hover:text-ink"
                )}
              >
                <button
                  type="button"
                  onClick={() => selectConversation(conv.id)}
                  className="flex-1 truncate text-left"
                >
                  {conv.title}
                </button>
                <button
                  type="button"
                  aria-label="Delete conversation"
                  onClick={() => handleDeleteConversation(conv.id)}
                  className="opacity-0 transition group-hover:opacity-100 hover:text-rose-600"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))
          )}
        </div>

        {user && (
          <div className="mt-3 rounded-2xl bg-lavender/60 p-3 text-[11px] text-ink">
            <p className="inline-flex items-center gap-1 font-bold text-purple-royal">
              <ShieldCheck className="h-3.5 w-3.5" />
              Active Safety Guardrails
            </p>
            <p className="mt-1 text-ink-muted">
              {formatDietLabel(user.diet)} · {user.city || "Any city"}
              {user.allergens.length > 0 && (
                <>
                  <br />
                  Blocking: {user.allergens.map(formatAllergenLabel).join(", ")}
                </>
              )}
            </p>
          </div>
        )}
      </aside>

      {/* Center Live Genie AI Chat */}
      <section className="card-elevated flex min-h-0 flex-col overflow-hidden rounded-3xl lg:col-span-6">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle bg-surface px-4 py-3 sm:px-5">
          <div className="flex items-center gap-3">
            <img
              src="/images/genie-girl-hero.jpg"
              alt="Twiggy Genie"
              className="h-11 w-11 rounded-full object-cover object-top ring-2 ring-purple-royal/30"
            />
            <div>
              <h1 className="text-sm font-bold text-ink">Twiggy Genie AI</h1>
              <p className="inline-flex items-center gap-1.5 text-[11px] font-medium text-emerald-700">
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                {activeModel} · Live MCP Tools
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {/* Multilingual Auto-Detect Selector (Auto / EN / ಕನ್ನಡ / हिंदी / తెలుగు / தமிழ் / മലയാളം) */}
            <label className="inline-flex items-center gap-1 rounded-xl border border-border-subtle bg-ivory px-2 py-1 text-[11px] font-bold text-ink">
              <Globe className="h-3.5 w-3.5 shrink-0 text-purple-royal" />
              <span className="sr-only">Response language</span>
              <select
                value={language}
                onChange={(e) => changeLanguage(e.target.value as GenieLang)}
                aria-label="Response language"
                className="bg-transparent text-[11px] font-bold text-ink focus:outline-none"
              >
                {LANG_OPTIONS.map((opt) => (
                  <option key={opt.code} value={opt.code} className="bg-surface text-ink">
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>

            {/* Smart Concierge — True Hands-Free Continuous Voice Conversation */}
            <button
              type="button"
              disabled={!voiceSupported}
              onClick={() => void toggleConcierge()}
              title={
                conciergeActive
                  ? "Stop hands-free Smart Concierge"
                  : "Start hands-free Smart Concierge (zero taps: speak → Genie replies aloud → auto-listens)"
              }
              aria-label={conciergeActive ? "Stop Smart Concierge" : "Start Smart Concierge"}
              className={cn(
                "inline-flex h-8 items-center gap-1.5 rounded-xl border px-2.5 text-[11px] font-bold transition disabled:opacity-40",
                conciergeActive
                  ? "animate-pulse border-emerald-500 bg-emerald-600 text-white shadow-md shadow-emerald-600/25"
                  : "border-purple-royal/40 bg-surface-tint text-purple-royal hover:bg-lavender"
              )}
            >
              {conciergeActive ? (
                <Volume2 className="h-3.5 w-3.5" />
              ) : (
                <Mic className="h-3.5 w-3.5" />
              )}
              <span className="hidden sm:inline">
                {conciergeActive ? "Concierge On" : "Concierge"}
              </span>
            </button>

            <Link
              href="/cart"
              className="inline-flex items-center gap-1 rounded-xl bg-lavender px-2.5 py-1.5 text-xs font-bold text-purple-royal lg:hidden"
            >
              <ShoppingBag className="h-3.5 w-3.5" />
              {cart?.item_count ?? 0}
            </Link>
          </div>
        </div>

        {/* Message Stream */}
        <div className="flex-1 space-y-4 overflow-y-auto px-4 py-5 sm:px-5">
          {loadingHistory ? (
            <div className="flex justify-center py-12 text-xs text-ink-muted">
              <Loader2 className="mr-2 h-4 w-4 animate-spin text-purple-royal" />
              Loading conversation history...
            </div>
          ) : messages.length === 0 ? (
            <div className="mx-auto max-w-md py-6 text-center">
              <img
                src="/images/genie-girl-hero.jpg"
                alt="Twiggy Genie welcoming you"
                className="mx-auto mb-3 h-28 w-28 rounded-full object-cover object-top shadow-lg ring-4 ring-surface-tint"
              />
              <h2 className="font-display text-2xl font-bold text-ink">
                What are you craving today?
              </h2>
              <p className="mt-1 text-xs text-ink-muted">
                Every message invokes real Gemini tool calling against our remote MCP server
                and Supabase catalog.
              </p>
              <div className="mt-5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {STARTER_PROMPTS_BY_LANG[language].map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => sendMessage(p)}
                    className="rounded-2xl border border-border-subtle bg-ivory px-3 py-2.5 text-left text-xs font-semibold text-ink transition hover:border-purple-royal hover:bg-surface-tint"
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={cn(
                  "flex",
                  msg.role === "user" ? "justify-end" : "justify-start"
                )}
              >
                <div
                  className={cn(
                    "max-w-[88%] rounded-3xl px-4 py-3 text-sm leading-relaxed",
                    msg.role === "user"
                      ? "bg-purple-royal text-white shadow-sm"
                      : "border border-lavender-border bg-white text-ink shadow-sm"
                  )}
                >
                  <div className="whitespace-pre-wrap break-words">
                    {msg.role === "assistant"
                      ? renderFormattedReply(msg.content)
                      : msg.content}
                  </div>
                  {msg.role === "assistant" && msg.tool_trace && msg.tool_trace.length > 0 && (
                    <ToolTraceAccordion trace={msg.tool_trace} />
                  )}
                  <p
                    className={cn(
                      "mt-1.5 text-[10px]",
                      msg.role === "user" ? "text-white/70 text-right" : "text-ink-muted"
                    )}
                  >
                    {formatTime(msg.created_at)}
                  </p>
                </div>
              </div>
            ))
          )}

          {sending && (
            <div className="flex items-center justify-start gap-2.5">
              <img
                src="/images/genie-girl-thinking.jpg"
                alt="Genie thinking"
                className="h-10 w-10 shrink-0 rounded-full object-cover object-top ring-2 ring-purple-royal/30"
              />
              <div className="flex items-center gap-2.5 rounded-3xl border border-border-subtle bg-surface px-4 py-3 text-xs font-semibold text-purple-royal shadow-sm">
                <Loader2 className="h-4 w-4 animate-spin" />
                Genie is thinking and invoking live MCP tools...
              </div>
            </div>
          )}

          {/* Explicit Order Confirmation Card (+ ₹2,000 Second Confirmation) */}
          {pendingConfirm && (
            <div className="rounded-3xl border-2 border-purple-royal/40 bg-lavender/60 p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-purple-royal">
                    Confirmation Required
                  </p>
                  <h3 className="text-base font-bold text-ink">
                    {pendingConfirm.restaurant_name} ({pendingConfirm.item_count} items)
                  </h3>
                </div>
                <span className="text-lg font-extrabold text-ink">
                  {formatInr(pendingConfirm.total_inr)}
                </span>
              </div>
              <div className="mt-2 flex flex-wrap gap-3 text-xs text-ink-muted">
                <span>Subtotal {formatInr(pendingConfirm.subtotal_inr)}</span>
                <span>Delivery {formatInr(pendingConfirm.delivery_fee_inr)}</span>
                <span>ETA ~{pendingConfirm.eta_minutes} min</span>
              </div>

              {pendingConfirm.requires_second_confirmation && firstConfirmDone && (
                <div className="mt-3 rounded-2xl border border-amber-300 bg-amber-50 p-3 text-xs font-semibold text-amber-900">
                  High-value order check: total exceeds{" "}
                  {formatInr(pendingConfirm.high_value_threshold_inr)}. Please confirm a{" "}
                  <strong>second time</strong> to place this order.
                </div>
              )}

              <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs">
                <span className="font-semibold text-ink-muted">Payment:</span>
                {(
                  [
                    { id: "cod", label: "Cash on Delivery" },
                    { id: "upi", label: "UPI" },
                  ] as const
                ).map((pm) => (
                  <button
                    key={pm.id}
                    type="button"
                    onClick={() => setConfirmPayment(pm.id)}
                    className={cn(
                      "rounded-full border px-3 py-1 text-[11px] font-bold transition",
                      confirmPayment === pm.id
                        ? "border-purple-royal bg-purple-royal text-white"
                        : "border-lavender-border bg-white text-ink-muted hover:text-ink"
                    )}
                  >
                    {pm.label}
                  </button>
                ))}
              </div>

              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={placingOrder}
                  onClick={() => handleConfirmOrder(firstConfirmDone)}
                  className="btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold"
                >
                  {placingOrder && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  {pendingConfirm.requires_second_confirmation
                    ? firstConfirmDone
                      ? `Confirm Again & Place (${formatInr(pendingConfirm.total_inr)})`
                      : "Step 1: Confirm Order Details"
                    : `Confirm & Place Order (${formatInr(pendingConfirm.total_inr)})`}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPendingConfirm(null);
                    setFirstConfirmDone(false);
                  }}
                  className="rounded-xl border border-lavender-border bg-white px-4 py-2 text-xs font-semibold text-ink-muted"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          {error && (
            <ErrorBanner
              message={error}
              onRetry={lastFailedMessage ? () => sendMessage(lastFailedMessage) : undefined}
            />
          )}
          <div ref={bottomRef} />
        </div>

        {/* Live Hands-Free Smart Concierge Status Bar */}
        {conciergeActive && (
          <div className="flex items-center justify-between gap-3 border-t border-emerald-200 bg-emerald-50/90 px-4 py-2.5 text-xs dark:border-emerald-900/50 dark:bg-emerald-950/50">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="relative flex h-3 w-3 shrink-0">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex h-3 w-3 rounded-full bg-emerald-600" />
              </span>
              <span className="truncate font-bold text-emerald-900 dark:text-emerald-200">
                {conciergePhase === "listening" && "Listening… just speak naturally (no Send tap needed)"}
                {conciergePhase === "hearing" && "Hearing you… pause when finished"}
                {conciergePhase === "transcribing" && "Transcribing your voice…"}
                {conciergePhase === "thinking" && "Genie is checking menus & prices…"}
                {conciergePhase === "speaking" && "Genie is speaking aloud…"}
              </span>
            </div>
            <div className="flex shrink-0 items-center gap-2.5">
              {(conciergePhase === "listening" || conciergePhase === "hearing") && (
                <div className="hidden h-2 w-16 overflow-hidden rounded-full bg-emerald-200 sm:block">
                  <div
                    className="h-full rounded-full bg-emerald-600 transition-all duration-75"
                    style={{ width: `${Math.max(8, micLevel)}%` }}
                  />
                </div>
              )}
              <button
                type="button"
                onClick={stopConcierge}
                className="rounded-xl bg-rose-600 px-3 py-1 text-[11px] font-bold text-white hover:bg-rose-700"
              >
                Stop
              </button>
            </div>
          </div>
        )}

        {/* Input Composer with Voice Ordering Button */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendMessage(input);
          }}
          className="flex items-center gap-2 border-t border-border-subtle bg-surface p-3"
        >
          <button
            type="button"
            disabled={sending || transcribing || !voiceSupported}
            onClick={() => void toggleVoiceInput()}
            title={
              !voiceSupported
                ? "Audio recording not supported in this browser"
                : transcribing
                ? "Transcribing via Gemini..."
                : listening
                ? "Stop recording & transcribe"
                : `Speak in ${LANG_OPTIONS.find((o) => o.code === language)?.label} (via Gemini)`
            }
            aria-label={listening ? "Stop voice recording" : "Start voice recording"}
            className={cn(
              "flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border transition",
              listening
                ? "animate-pulse border-rose-500 bg-rose-500 text-white shadow-lg shadow-rose-500/30"
                : "border-border-subtle bg-ivory text-purple-royal hover:bg-surface-tint disabled:opacity-40"
            )}
          >
            {transcribing ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : listening ? (
              <MicOff className="h-4 w-4" />
            ) : (
              <Mic className="h-4 w-4" />
            )}
          </button>
          <input
            type="text"
            value={input}
            disabled={sending || transcribing}
            onChange={(e) => setInput(e.target.value)}
            placeholder={
              transcribing
                ? "Transcribing your voice via Gemini..."
                : listening
                ? "Recording... tap mic again when done!"
                : language === "hi"
                ? "कुछ भी पूछें या बोलें... (जैसे: ₹300 के अंदर तीखा वेज)"
                : language === "kn"
                ? "ಏನಾದರೂ ಕೇಳಿ ಅಥವಾ ಮಾತನಾಡಿ... (ಉದಾ: ₹300 ಒಳಗೆ ಖಾರ ಸಸ್ಯಾಹಾರಿ)"
                : language === "te"
                ? "ఏదైనా అడగండి లేదా మాట్లాడండి... (ఉదా: ₹300 లోపు శాఖాహారం)"
                : language === "ta"
                ? "எதையும் கேளுங்கள் அல்லது பேசுங்கள்... (எ.கா: ₹350க்குள் சைவம்)"
                : language === "ml"
                ? "എന്തും ചോദിക്കൂ അല്ലെങ്കിൽ സംസാരിക്കൂ... (ഉദാ: ₹350-ൽ താഴെ)"
                : "Ask or speak in ANY language (EN, ಕನ್ನಡ, తెలుగు, தமிழ், हिंदी, മലയാളം)..."
            }
            className="w-full rounded-2xl border border-border-subtle bg-ivory px-4 py-3 text-sm focus:border-purple-royal focus:outline-none disabled:opacity-60"
          />
          <button
            type="submit"
            disabled={sending || !input.trim()}
            aria-label="Send message"
            className="btn-primary flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl"
          >
            <Send className="h-4 w-4" />
          </button>
        </form>
      </section>

      {/* Right Live Cart Panel */}
      <aside className="hidden flex-col rounded-3xl border border-lavender-border bg-white p-4 lg:col-span-3 lg:flex">
        <div className="flex items-center justify-between border-b border-lavender-border pb-3">
          <h2 className="flex items-center gap-2 text-sm font-bold text-ink">
            <ShoppingBag className="h-4 w-4 text-purple-royal" />
            Your Cart
          </h2>
          <span className="rounded-full bg-lavender px-2.5 py-0.5 text-[11px] font-bold text-purple-royal">
            {cart?.item_count ?? 0} items
          </span>
        </div>

        <div className="mt-3 flex-1 space-y-2.5 overflow-y-auto">
          {!cart || cart.items.length === 0 ? (
            <div className="py-10 text-center text-xs text-ink-muted">
              Your cart is empty. Ask Genie to add safe dishes or browse restaurants.
            </div>
          ) : (
            cart.items.map((item) => (
              <div
                key={item.id}
                className="rounded-2xl border border-lavender-border/80 bg-ivory p-3"
              >
                <div className="flex items-start gap-2.5">
                  <img
                    src={dishPhoto(item.dish_name)}
                    alt={item.dish_name}
                    loading="lazy"
                    className="h-11 w-11 shrink-0 rounded-xl object-cover ring-1 ring-border-subtle"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <p className="truncate text-xs font-bold text-ink">{item.dish_name}</p>
                      <p className="shrink-0 text-xs font-extrabold text-ink">
                        {formatInr(item.line_total_inr)}
                      </p>
                    </div>
                  </div>
                </div>
                <div className="mt-2 flex items-center justify-between">
                  <span className="text-[11px] text-ink-muted">
                    {formatInr(item.unit_price_inr)} each
                  </span>
                  <div className="flex items-center gap-1.5 rounded-xl bg-white px-1 py-0.5 ring-1 ring-lavender-border">
                    <button
                      type="button"
                      onClick={() => handleCartQty(item.id, item.quantity - 1)}
                      className="p-1 text-purple-royal hover:bg-lavender rounded-lg"
                    >
                      <Minus className="h-3 w-3" />
                    </button>
                    <span className="w-5 text-center text-xs font-bold">{item.quantity}</span>
                    <button
                      type="button"
                      onClick={() => handleCartQty(item.id, item.quantity + 1)}
                      className="p-1 text-purple-royal hover:bg-lavender rounded-lg"
                    >
                      <Plus className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {cart && cart.items.length > 0 && (
          <div className="mt-4 space-y-2 border-t border-lavender-border pt-3 text-xs">
            <div className="flex justify-between text-ink-muted">
              <span>Subtotal</span>
              <span>{formatInr(cart.subtotal_inr)}</span>
            </div>
            <div className="flex justify-between text-ink-muted">
              <span>Delivery</span>
              <span>{formatInr(cart.delivery_fee_inr)}</span>
            </div>
            <div className="flex justify-between text-sm font-extrabold text-ink">
              <span>Total</span>
              <span>{formatInr(cart.total_inr)}</span>
            </div>
            <Link
              href="/checkout"
              className="btn-primary mt-2 flex w-full items-center justify-center gap-1.5 rounded-2xl py-2.5 text-xs font-bold"
            >
              Checkout
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        )}
      </aside>
    </div>
  );
}

export default function ChatPage() {
  return (
    <AppShell fullWidth>
      <RequireAuth>
        <Suspense fallback={<div className="p-8 text-center text-sm text-ink-muted">Loading Genie Chat...</div>}>
          <ChatContent />
        </Suspense>
      </RequireAuth>
    </AppShell>
  );
}
