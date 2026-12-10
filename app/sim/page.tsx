"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Phone,
  Mic,
  Square,
  RotateCcw,
  Send,
  Volume2,
  ShieldCheck,
  AlertTriangle,
} from "lucide-react";
import { extensionForAudioMime, pickSupportedAudioMime } from "@/lib/audio-recorder";

interface SimDriver {
  id: string;
  phone: string;
  name: string | null;
  vehicle_reg: string | null;
  vehicle_status: string;
  language: string;
  no_show_count: number;
  assisted_by: string | null;
}

interface SimMessage {
  id: string;
  direction: "in" | "out";
  phone: string;
  body: string;
  provider_msg_id: string | null;
  created_at: string;
}

interface LogItem {
  time: string;
  text: string;
}

function nowTime() {
  return new Date().toLocaleTimeString("en-IN", {
    hour12: false,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

function formatMessageWithPlates(body: string) {
  const parts = body.split(/(M-?\d+|L-?\d+)/gi);
  return parts.map((part, idx) => {
    if (/^(M-?\d+|L-?\d+)$/i.test(part)) {
      const normalized = part.toUpperCase().replace(/^([ML])(\d+)$/, "$1-$2");
      return (
        <span key={idx} className="plate plate-enter" style={{ fontSize: 12, padding: "0 4px" }}>
          {normalized}
        </span>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

export default function SimulatorPage() {
  const [drivers, setDrivers] = useState<SimDriver[]>([]);
  const [phone, setPhone] = useState("9000000001");
  const [customPhone, setCustomPhone] = useState("9000000099");
  const [isNewMode, setIsNewMode] = useState(false);
  const [language, setLanguage] = useState<"or" | "en">("or");
  const [assistedBy, setAssistedBy] = useState("");

  const [messages, setMessages] = useState<SimMessage[]>([]);
  const [hasConsent, setHasConsent] = useState(false);
  const [ivrPrompt, setIvrPrompt] = useState<string>(
    "Press Missed call to begin."
  );
  const [logs, setLogs] = useState<LogItem[]>([]);

  const [smsText, setSmsText] = useState("");
  const [lastSmsPayload, setLastSmsPayload] = useState<{
    text: string;
    msgId: string;
  } | null>(null);

  const [busy, setBusy] = useState(false);
  const [recording, setRecording] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(20);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const lcdRef = useRef<HTMLDivElement | null>(null);

  const activePhone = isNewMode ? customPhone.replace(/\D/g, "") : phone;

  const appendLogs = useCallback((lines: string[]) => {
    const t = nowTime();
    setLogs((prev) => [
      ...prev,
      ...lines.map((text) => ({ time: t, text })),
    ]);
  }, []);

  const loadDrivers = useCallback(async () => {
    try {
      const res = await fetch("/api/sim/drivers");
      if (!res.ok) return;
      const data = (await res.json()) as { drivers: SimDriver[] };
      setDrivers(data.drivers || []);
    } catch {
      // ignore transient errors
    }
  }, []);

  const fetchInbox = useCallback(async () => {
    if (!activePhone || activePhone.length < 8) return;
    try {
      const res = await fetch(
        `/api/sim/inbox?phone=${encodeURIComponent(activePhone)}`
      );
      if (!res.ok) return;
      const data = (await res.json()) as {
        messages: SimMessage[];
        hasConsent: boolean;
      };
      setMessages(data.messages || []);
      setHasConsent(Boolean(data.hasConsent));
    } catch {
      // ignore poll failure
    }
  }, [activePhone]);

  useEffect(() => {
    void loadDrivers();
  }, [loadDrivers]);

  useEffect(() => {
    void fetchInbox();
    const id = setInterval(() => {
      void fetchInbox();
    }, 2000);
    return () => clearInterval(id);
  }, [fetchInbox]);

  useEffect(() => {
    if (lcdRef.current) {
      lcdRef.current.scrollTop = lcdRef.current.scrollHeight;
    }
  }, [messages, ivrPrompt]);

  async function handleMissedCall() {
    setErrorMsg(null);
    setBusy(true);
    try {
      const res = await fetch("/api/driver/missed-call", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phone: activePhone,
          assistedBy: assistedBy.trim() || undefined,
          language,
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        consentPrompt?: string;
        consentPromptEn?: string;
        hasConsent?: boolean;
        log?: string[];
      };
      if (!res.ok) {
        setErrorMsg(data.error || "Missed call failed.");
        return;
      }
      setHasConsent(Boolean(data.hasConsent));
      setIvrPrompt(
        language === "or"
          ? data.consentPrompt || "Press 1 to agree."
          : data.consentPromptEn || "Press 1 to agree."
      );
      if (data.log) appendLogs(data.log);
      await Promise.all([fetchInbox(), loadDrivers()]);
    } catch {
      setErrorMsg("Network error sending missed call.");
    } finally {
      setBusy(false);
    }
  }

  async function handleKeypad(digit: string) {
    setErrorMsg(null);
    if (!["1", "9", "0"].includes(digit)) {
      setIvrPrompt(`Key ${digit} pressed. Use 1 to consent, 9 to stop, 0 for desk.`);
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/driver/consent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phone: activePhone,
          digit,
          language,
          channel: assistedBy.trim() ? "assisted" : "ivr",
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        consented?: boolean;
        withdrawn?: boolean;
        prompt?: string;
        log?: string[];
      };
      if (!res.ok) {
        setErrorMsg(data.error || "Keypad action failed.");
        return;
      }
      if (data.consented) {
        setHasConsent(true);
        setIvrPrompt(data.prompt || "Press Record and speak for up to 20 s.");
      } else if (data.withdrawn) {
        setHasConsent(false);
        setIvrPrompt("Data deleted. Press Missed call to start again.");
      } else if (data.prompt) {
        setIvrPrompt(data.prompt);
      }
      if (data.log) appendLogs(data.log);
      await Promise.all([fetchInbox(), loadDrivers()]);
    } catch {
      setErrorMsg("Network error sending keypad digit.");
    } finally {
      setBusy(false);
    }
  }

  async function submitVoiceBlob(
    blob: Blob,
    label: string,
    simulatedTranscript?: string
  ) {
    setErrorMsg(null);
    setBusy(true);
    appendLogs([`Uploading ${label}...`]);
    try {
      const form = new FormData();
      form.append("phone", activePhone);
      const ext = label.endsWith(".wav") ? "wav" : extensionForAudioMime(blob.type);
      form.append("audio", blob, label.endsWith(".wav") ? label : `note.${ext}`);
      if (simulatedTranscript !== undefined) {
        form.append("simulatedTranscript", simulatedTranscript);
      }

      const res = await fetch("/api/driver/voice", {
        method: "POST",
        body: form,
      });
      const data = (await res.json()) as {
        error?: string;
        log?: string[];
        fallbackSmsSent?: boolean;
      };
      if (!res.ok) {
        setErrorMsg(data.error || "Voice upload failed.");
        appendLogs([`Rejected: ${data.error || "Voice upload failed"}`]);
        return;
      }
      if (data.log) appendLogs(data.log);
      if (data.fallbackSmsSent) {
        setIvrPrompt("Route unclear. Check SMS and reply FROM-TO like CTC-BBSR.");
      } else {
        setIvrPrompt("Voice processed. Check SMS offer below.");
      }
      await fetchInbox();
    } catch {
      setErrorMsg("Network error uploading voice note.");
    } finally {
      setBusy(false);
    }
  }

  async function stopRecording() {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setRecording(false);
    if (
      mediaRecorderRef.current &&
      mediaRecorderRef.current.state !== "inactive"
    ) {
      mediaRecorderRef.current.stop();
    }
  }

  async function toggleRecording() {
    if (recording) {
      await stopRecording();
      return;
    }
    setErrorMsg(null);
    if (!hasConsent) {
      setErrorMsg("Press Missed call and then key 1 to consent before recording.");
      return;
    }
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setErrorMsg("Microphone unavailable in this browser. Use a sample clip.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const preferredMime = pickSupportedAudioMime();
      const recorder = new MediaRecorder(
        stream,
        preferredMime ? { mimeType: preferredMime } : undefined
      );
      chunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const actualMime = recorder.mimeType || preferredMime || "audio/webm";
        const ext = extensionForAudioMime(actualMime);
        const blob = new Blob(chunksRef.current, { type: actualMime });
        void submitVoiceBlob(blob, `mic-note.${ext}`);
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecording(true);
      setSecondsLeft(20);
      setIvrPrompt("Recording... speak origin and destination in Odia.");

      timerRef.current = setInterval(() => {
        setSecondsLeft((prev) => {
          if (prev <= 1) {
            void stopRecording();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    } catch {
      setErrorMsg("Microphone permission denied. Use a sample clip on the right.");
    }
  }

  async function playSampleClip(
    filename: string,
    label: string,
    simulatedTranscript?: string
  ) {
    setErrorMsg(null);
    try {
      const res = await fetch(`/samples/${filename}`);
      if (!res.ok) {
        setErrorMsg(`Sample clip ${filename} not found.`);
        return;
      }
      const blob = await res.blob();
      await submitVoiceBlob(blob, filename, simulatedTranscript);
      appendLogs([`Sample triggered: ${label}`]);
    } catch {
      setErrorMsg("Failed to load sample audio.");
    }
  }

  async function sendSms(textOverride?: string, reuseMsgId?: string) {
    const text = (textOverride ?? smsText).trim();
    if (!text) return;
    setErrorMsg(null);
    setBusy(true);
    const msgId = reuseMsgId ?? crypto.randomUUID();
    try {
      const res = await fetch("/api/sms/inbound", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          from: activePhone,
          text,
          msgId,
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        duplicate?: boolean;
        log?: string[];
      };
      if (!res.ok) {
        setErrorMsg(data.error || "SMS send failed.");
      }
      if (data.log) appendLogs(data.log);
      if (!reuseMsgId) {
        setLastSmsPayload({ text, msgId });
        setSmsText("");
      }
      await Promise.all([fetchInbox(), loadDrivers()]);
    } catch {
      setErrorMsg("Network error sending SMS.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="container">
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "baseline",
          flexWrap: "wrap",
          gap: 12,
          marginBottom: 16,
        }}
      >
        <div>
          <h1>Phone simulator</h1>
          <p className="hint">
            Basic keypad phone flow: missed call, keypad consent, 20 s Odia
            voice note, and SMS replies.
          </p>
        </div>
        <span className={`pill ${hasConsent ? "pill-go" : "pill-wait"}`}>
          <ShieldCheck size={14} aria-hidden="true" />
          {hasConsent ? "Consent active" : "Consent pending"}
        </span>
      </div>

      {errorMsg && (
        <div
          className="panel"
          role="alert"
          style={{
            padding: "10px 14px",
            marginBottom: 16,
            background: "var(--stop-bg)",
            color: "var(--stop)",
            borderColor: "var(--stop)",
            display: "flex",
            alignItems: "center",
            gap: 8,
          }}
        >
          <AlertTriangle size={16} aria-hidden="true" />
          <span>{errorMsg}</span>
        </div>
      )}

      <div className="sim-grid">
        {/* Left: Keypad Phone */}
        <section aria-label="Keypad phone">
          <div className="phone-shell">
            <div className="phone-speaker" />

            <div className="phone-lcd" ref={lcdRef}>
              <div className="phone-lcd-header">
                <span>KHALI GAADI</span>
                <span>{activePhone}</span>
              </div>

              <div className="phone-msg" lang={language === "or" ? "or" : "en"}>
                {recording
                  ? `REC 00:${String(20 - secondsLeft).padStart(2, "0")} / 00:20`
                  : ivrPrompt}
              </div>

              {messages.length > 0 && (
                <div style={{ fontSize: 11, opacity: 0.8 }}>
                  Messages ({messages.length})
                </div>
              )}

              {messages.map((m) => (
                <div
                  key={m.id}
                  className={`phone-msg${
                    m.direction === "in" ? " phone-msg-in" : ""
                  }`}
                  lang={/[\u0B00-\u0B7F]/.test(m.body) ? "or" : "en"}
                >
                  {m.direction === "in" ? "> " : ""}
                  {formatMessageWithPlates(m.body)}
                </div>
              ))}
            </div>

            <div className="phone-actions">
              <button
                type="button"
                className="phone-key phone-key-call"
                onClick={handleMissedCall}
                disabled={busy || recording}
              >
                <Phone size={15} aria-hidden="true" />
                Missed call
              </button>
              <button
                type="button"
                className={`phone-key ${
                  recording ? "phone-key-recording" : "phone-key-rec"
                }`}
                onClick={toggleRecording}
                disabled={busy}
              >
                {recording ? (
                  <>
                    <Square size={15} aria-hidden="true" />
                    Stop ({secondsLeft}s)
                  </>
                ) : (
                  <>
                    <Mic size={15} aria-hidden="true" />
                    Record
                  </>
                )}
              </button>
            </div>

            <div className="phone-keypad" aria-label="Phone keypad">
              {[
                { d: "1", sub: "Agree" },
                { d: "2", sub: "ABC" },
                { d: "3", sub: "DEF" },
                { d: "4", sub: "GHI" },
                { d: "5", sub: "JKL" },
                { d: "6", sub: "MNO" },
                { d: "7", sub: "PQRS" },
                { d: "8", sub: "TUV" },
                { d: "9", sub: "Stop" },
                { d: "*", sub: "" },
                { d: "0", sub: "Desk" },
                { d: "#", sub: "" },
              ].map((k) => (
                <button
                  key={k.d}
                  type="button"
                  className="phone-digit"
                  onClick={() => handleKeypad(k.d)}
                  disabled={busy || recording}
                >
                  {k.d}
                  {k.sub && <span className="phone-digit-sub">{k.sub}</span>}
                </button>
              ))}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void sendSms();
              }}
              style={{ display: "flex", flexDirection: "column", gap: 6 }}
            >
              <label
                htmlFor="sms-reply"
                style={{ fontSize: 12, color: "#c2cbd4" }}
              >
                Reply by SMS
              </label>
              <div style={{ display: "flex", gap: 6 }}>
                <input
                  id="sms-reply"
                  type="text"
                  className="input"
                  value={smsText}
                  onChange={(e) => setSmsText(e.target.value)}
                  placeholder="YES M123 or CTC-BBSR"
                  style={{
                    minHeight: 40,
                    background: "#161d24",
                    color: "#f3f5f7",
                    borderColor: "#424f5d",
                  }}
                />
                <button
                  type="submit"
                  className="phone-key phone-key-call"
                  style={{ minWidth: 44 }}
                  disabled={busy || !smsText.trim()}
                  aria-label="Send SMS"
                >
                  <Send size={15} aria-hidden="true" />
                </button>
              </div>
              {lastSmsPayload && (
                <button
                  type="button"
                  className="phone-key"
                  style={{ minHeight: 36, fontSize: 12 }}
                  onClick={() =>
                    void sendSms(lastSmsPayload.text, lastSmsPayload.msgId)
                  }
                  disabled={busy}
                >
                  <RotateCcw size={13} aria-hidden="true" />
                  Resend &ldquo;{lastSmsPayload.text}&rdquo; (same msgId)
                </button>
              )}
            </form>
          </div>
        </section>

        {/* Right: Controls & Behind-the-scenes log */}
        <section style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div
            className="panel"
            style={{ padding: 16, display: "flex", flexDirection: "column", gap: 14 }}
          >
            <h2>Demo controls</h2>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
                gap: 12,
              }}
            >
              <div className="field">
                <label htmlFor="driver-select">Driver (synthetic)</label>
                <select
                  id="driver-select"
                  className="select"
                  value={isNewMode ? "__new__" : phone}
                  onChange={(e) => {
                    if (e.target.value === "__new__") {
                      setIsNewMode(true);
                    } else {
                      setIsNewMode(false);
                      setPhone(e.target.value);
                    }
                    setIvrPrompt("Press Missed call to begin.");
                  }}
                >
                  {drivers.map((d) => (
                    <option key={d.id} value={d.phone}>
                      {d.name || d.phone} ({d.vehicle_reg || "no reg"},{" "}
                      {d.vehicle_status}
                      {d.no_show_count >= 3 ? ", 3+ no-shows" : ""})
                    </option>
                  ))}
                  <option value="__new__">New unregistered number</option>
                </select>
              </div>

              {isNewMode && (
                <div className="field">
                  <label htmlFor="custom-phone">New synthetic number</label>
                  <input
                    id="custom-phone"
                    className="input"
                    value={customPhone}
                    onChange={(e) => setCustomPhone(e.target.value)}
                    placeholder="9000000099"
                  />
                </div>
              )}

              <div className="field">
                <label htmlFor="lang-select">Driver prompt language</label>
                <select
                  id="lang-select"
                  className="select"
                  value={language}
                  onChange={(e) => setLanguage(e.target.value as "or" | "en")}
                >
                  <option value="or">Odia (ଓଡ଼ିଆ)</option>
                  <option value="en">English</option>
                </select>
              </div>

              <div className="field">
                <label htmlFor="assisted-by">
                  Assisted by (optional dhaba / union)
                </label>
                <input
                  id="assisted-by"
                  className="input"
                  value={assistedBy}
                  onChange={(e) => setAssistedBy(e.target.value)}
                  placeholder="e.g. Cuttack Dhaba Desk"
                />
              </div>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              <span style={{ fontSize: 14, fontWeight: 500 }}>
                Sample voice clips
              </span>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <button
                  type="button"
                  className="btn btn-sm"
                  disabled={busy || recording}
                  onClick={() =>
                    void playSampleClip(
                      "clear-ctc-bbsr.wav",
                      "Clear Odia clip (STT API)"
                    )
                  }
                >
                  <Volume2 size={15} aria-hidden="true" />
                  Clear clip (STT API)
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  disabled={busy || recording}
                  onClick={() =>
                    void playSampleClip("noisy-unclear.wav", "Noisy clip")
                  }
                >
                  <Volume2 size={15} aria-hidden="true" />
                  Noisy clip (triggers fallback)
                </button>
                <button
                  type="button"
                  className="btn btn-sm btn-primary"
                  disabled={busy || recording}
                  onClick={() =>
                    void playSampleClip(
                      "clear-ctc-bbsr.wav",
                      "Offline Odia demo: Mu Cuttack ru Bhubaneswar jibi",
                      "Mu Cuttack ru Bhubaneswar jibi"
                    )
                  }
                >
                  <Volume2 size={15} aria-hidden="true" />
                  Simulate clear Odia note (no-key mode)
                </button>
              </div>
              <span className="hint">
                &ldquo;Clear clip (STT API)&rdquo; sends real audio to Sarvam
                STT and falls back to FROM-TO SMS when API keys are absent.
                &ldquo;Simulate clear Odia note&rdquo; exercises Gemini or the
                deterministic fuzzy matcher directly.
              </span>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <span style={{ fontSize: 14, fontWeight: 500 }}>
                Quick SMS shortcuts
              </span>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                {["CTC-BBSR", "PURI-BBSR", "STATUS", "STOP"].map((cmd) => (
                  <button
                    key={cmd}
                    type="button"
                    className="btn btn-sm"
                    disabled={busy}
                    onClick={() => void sendSms(cmd)}
                  >
                    {cmd}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="panel" style={{ padding: 16 }}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: 10,
              }}
            >
              <h2>What happened</h2>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => setLogs([])}
              >
                Clear log
              </button>
            </div>
            {logs.length === 0 ? (
              <p className="hint">
                Backend transcription, route extraction, matching scores, and
                SMS steps appear here as you run the phone.
              </p>
            ) : (
              <div
                style={{
                  fontFamily:
                    "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace",
                  fontSize: 13,
                  display: "flex",
                  flexDirection: "column",
                  gap: 6,
                  maxHeight: 280,
                  overflowY: "auto",
                }}
              >
                {logs.map((item, i) => (
                  <div
                    key={i}
                    style={{
                      display: "grid",
                      gridTemplateColumns: "74px 1fr",
                      gap: 8,
                      borderBottom: "1px solid var(--rule)",
                      paddingBottom: 4,
                    }}
                  >
                    <span style={{ color: "var(--ink-2)" }}>{item.time}</span>
                    <span>{item.text}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
