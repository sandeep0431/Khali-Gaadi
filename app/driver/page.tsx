"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  Check,
  Mic,
  RefreshCw,
  Send,
  ShieldCheck,
  Square,
  Trash2,
  X,
} from "lucide-react";
import { extensionForAudioMime, pickSupportedAudioMime } from "@/lib/audio-recorder";

interface DriverOption {
  id: string;
  phone: string;
  name: string | null;
  vehicle_reg: string | null;
  vehicle_status: string;
  no_show_count: number;
}

interface InboxMessage {
  id: string;
  direction: "in" | "out";
  body: string;
  created_at: string;
}

function extractLatestOfferId(messages: InboxMessage[]): number | null {
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    const m = messages[i];
    if (m.direction !== "out") continue;
    const hit = m.body.match(/(?:Load|ଲୋଡ୍)\s+M(\d+)/i);
    if (hit) return Number(hit[1]);
  }
  return null;
}

function formatWithPlates(body: string) {
  const parts = body.split(/(M-?\d+|L-?\d+)/gi);
  return parts.map((part, idx) => {
    if (/^(M-?\d+|L-?\d+)$/i.test(part)) {
      const normalized = part.toUpperCase().replace(/^([ML])(\d+)$/, "$1-$2");
      return (
        <span key={idx} className="plate plate-enter" style={{ fontSize: 13 }}>
          {normalized}
        </span>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

export default function SmartphoneDriverPage() {
  const [drivers, setDrivers] = useState<DriverOption[]>([]);
  const [phone, setPhone] = useState("9000000001");
  const [useCustomPhone, setUseCustomPhone] = useState(false);
  const [customPhone, setCustomPhone] = useState("9000000099");
  const [language, setLanguage] = useState<"or" | "en">("or");
  const [assistedBy, setAssistedBy] = useState("");

  const [hasConsent, setHasConsent] = useState(false);
  const [messages, setMessages] = useState<InboxMessage[]>([]);
  const [stepsLog, setStepsLog] = useState<string[]>([]);
  const [routeInput, setRouteInput] = useState("");

  const [busy, setBusy] = useState(false);
  const [recording, setRecording] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(20);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const activePhone = useCustomPhone ? customPhone.replace(/\D/g, "") : phone;

  const loadDrivers = useCallback(async () => {
    try {
      const res = await fetch("/api/sim/drivers");
      if (!res.ok) return;
      const data = (await res.json()) as { drivers: DriverOption[] };
      setDrivers(data.drivers || []);
    } catch {
      // ignore
    }
  }, []);

  const fetchInbox = useCallback(async () => {
    if (!activePhone || activePhone.length < 8) return;
    try {
      const res = await fetch(`/api/sim/inbox?phone=${encodeURIComponent(activePhone)}`);
      if (!res.ok) return;
      const data = (await res.json()) as {
        messages: InboxMessage[];
        hasConsent: boolean;
      };
      setMessages(data.messages || []);
      setHasConsent(Boolean(data.hasConsent));
    } catch {
      // ignore
    }
  }, [activePhone]);

  useEffect(() => {
    void loadDrivers();
    if (typeof window !== "undefined") {
      const p = new URLSearchParams(window.location.search);
      const from = p.get("from");
      const to = p.get("to");
      if (from && to) setRouteInput(`${from}-${to}`);
    }
  }, [loadDrivers]);

  useEffect(() => {
    void fetchInbox();
    const id = setInterval(() => {
      void fetchInbox();
    }, 2500);
    return () => clearInterval(id);
  }, [fetchInbox]);

  async function grantConsent() {
    setErrorMsg(null);
    setBusy(true);
    try {
      const mcRes = await fetch("/api/driver/missed-call", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phone: activePhone,
          assistedBy: assistedBy.trim() || undefined,
          language,
        }),
      });
      if (!mcRes.ok) {
        const d = (await mcRes.json()) as { error?: string };
        setErrorMsg(d.error || "Could not start session.");
        return;
      }

      const cRes = await fetch("/api/driver/consent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phone: activePhone,
          digit: "1",
          language,
          channel: assistedBy.trim() ? "assisted" : "ivr",
        }),
      });
      const cData = (await cRes.json()) as { error?: string; log?: string[] };
      if (!cRes.ok) {
        setErrorMsg(cData.error || "Could not record consent.");
        return;
      }
      setHasConsent(true);
      if (cData.log) setStepsLog(cData.log);
      await Promise.all([fetchInbox(), loadDrivers()]);
    } catch {
      setErrorMsg("Network error starting driver session.");
    } finally {
      setBusy(false);
    }
  }

  async function uploadAudio(blob: Blob, filename: string) {
    setErrorMsg(null);
    setBusy(true);
    setStepsLog(["Uploading voice note for Odia transcription..."]);
    try {
      const form = new FormData();
      form.append("phone", activePhone);
      form.append("audio", blob, filename);

      const res = await fetch("/api/driver/voice", {
        method: "POST",
        body: form,
      });
      const data = (await res.json()) as { error?: string; log?: string[] };
      if (!res.ok) {
        setErrorMsg(data.error || "Could not process voice note.");
        return;
      }
      if (data.log) setStepsLog(data.log);
      await fetchInbox();
    } catch {
      setErrorMsg("Network error sending voice note.");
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
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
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
      setErrorMsg("Tap Start and give consent first before recording.");
      return;
    }
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setErrorMsg("Microphone unavailable. Open over HTTPS or use manual route below.");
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
        void uploadAudio(blob, `voice-note.${ext}`);
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecording(true);
      setSecondsLeft(20);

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
      setErrorMsg("Microphone permission denied. Allow mic access or enter route below.");
    }
  }

  async function sendCommand(text: string) {
    if (!text.trim()) return;
    setErrorMsg(null);
    setBusy(true);
    try {
      const res = await fetch("/api/sms/inbound", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          from: activePhone,
          text: text.trim(),
          msgId: crypto.randomUUID(),
        }),
      });
      const data = (await res.json()) as { error?: string; log?: string[] };
      if (!res.ok) {
        setErrorMsg(data.error || "Command failed.");
      }
      if (data.log) setStepsLog(data.log);
      setRouteInput("");
      await Promise.all([fetchInbox(), loadDrivers()]);
    } catch {
      setErrorMsg("Network error sending command.");
    } finally {
      setBusy(false);
    }
  }

  const latestOfferId = extractLatestOfferId(messages);

  return (
    <main className="container" style={{ maxWidth: 600 }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 12,
          flexWrap: "wrap",
          marginBottom: 16,
        }}
      >
        <div>
          <h1>Driver voice mode</h1>
          <p className="hint">
            Smartphone interface using your real microphone, Odia speech
            recognition, and one-tap offers.
          </p>
        </div>
        <span className={`pill ${hasConsent ? "pill-go" : "pill-wait"}`}>
          <ShieldCheck size={14} aria-hidden="true" />
          {hasConsent ? "Consent active" : "Consent needed"}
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

      <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        {/* Step 1: Identity & Consent */}
        <section
          className="panel"
          style={{ padding: 16, display: "flex", flexDirection: "column", gap: 12 }}
        >
          <h2>1. Driver details and consent</h2>

          <div className="field">
            <label htmlFor="sp-driver">Driver profile (synthetic)</label>
            <select
              id="sp-driver"
              className="select"
              value={useCustomPhone ? "__custom__" : phone}
              onChange={(e) => {
                if (e.target.value === "__custom__") {
                  setUseCustomPhone(true);
                } else {
                  setUseCustomPhone(false);
                  setPhone(e.target.value);
                }
              }}
            >
              {drivers.map((d) => (
                <option key={d.id} value={d.phone}>
                  {d.name || d.phone} ({d.phone})
                </option>
              ))}
              <option value="__custom__">Enter another phone number</option>
            </select>
          </div>

          {useCustomPhone && (
            <div className="field">
              <label htmlFor="sp-custom-phone">Phone number</label>
              <input
                id="sp-custom-phone"
                className="input"
                value={customPhone}
                onChange={(e) => setCustomPhone(e.target.value)}
                placeholder="9000000099"
              />
            </div>
          )}

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "1fr 1fr",
              gap: 10,
            }}
          >
            <div className="field">
              <label htmlFor="sp-lang">Prompt language</label>
              <select
                id="sp-lang"
                className="select"
                value={language}
                onChange={(e) => setLanguage(e.target.value as "or" | "en")}
              >
                <option value="or">Odia (ଓଡ଼ିଆ)</option>
                <option value="en">English</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="sp-assisted">Assisted by (optional)</label>
              <input
                id="sp-assisted"
                className="input"
                value={assistedBy}
                onChange={(e) => setAssistedBy(e.target.value)}
                placeholder="Dhaba or union desk"
              />
            </div>
          </div>

          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button
              type="button"
              className="btn btn-primary"
              disabled={busy || recording}
              onClick={grantConsent}
            >
              <ShieldCheck size={16} aria-hidden="true" />
              {hasConsent ? "Consent active (re-confirm)" : "Start and give consent"}
            </button>
            {hasConsent && (
              <button
                type="button"
                className="btn btn-danger"
                disabled={busy || recording}
                onClick={() => void sendCommand("STOP")}
              >
                <Trash2 size={16} aria-hidden="true" />
                Delete my data
              </button>
            )}
          </div>
        </section>

        {/* Step 2: Voice Recorder */}
        <section
          className="panel"
          style={{ padding: 16, display: "flex", flexDirection: "column", gap: 12 }}
        >
          <h2>2. Speak your route (up to 20 seconds)</h2>
          <p className="hint" lang={language === "or" ? "or" : "en"}>
            {language === "or"
              ? "କହନ୍ତୁ ଆପଣ କେଉଁଠୁ କେଉଁଠିକୁ ଯିବେ — ଯେପରି: ମୁଁ କଟକ ରୁ ଭୁବନେଶ୍ୱର ଯିବି।"
              : "Say where you are and where you are going, for example: Mu Cuttack ru Bhubaneswar jibi."}
          </p>

          <button
            type="button"
            className={`btn ${recording ? "btn-danger" : "btn-dark"}`}
            style={{ minHeight: 54, fontSize: 16 }}
            disabled={busy}
            onClick={toggleRecording}
          >
            {recording ? (
              <>
                <Square size={18} aria-hidden="true" />
                Stop recording ({secondsLeft} s left)
              </>
            ) : (
              <>
                <Mic size={18} aria-hidden="true" />
                Tap to record voice note
              </>
            )}
          </button>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendCommand(routeInput);
            }}
            style={{ display: "flex", gap: 8, marginTop: 4 }}
          >
            <div className="field" style={{ flex: 1 }}>
              <label htmlFor="sp-route">Or type route directly</label>
              <input
                id="sp-route"
                className="input"
                value={routeInput}
                onChange={(e) => setRouteInput(e.target.value)}
                placeholder="CTC-BBSR or Cuttack-Khurda"
              />
            </div>
            <div style={{ alignSelf: "flex-end" }}>
              <button
                type="submit"
                className="btn"
                disabled={busy || !routeInput.trim()}
              >
                <Send size={15} aria-hidden="true" />
                Find load
              </button>
            </div>
          </form>

          {stepsLog.length > 0 && (
            <div
              style={{
                background: "var(--surface-soft)",
                borderRadius: 12,
                padding: 12,
                fontSize: 13,
                display: "flex",
                flexDirection: "column",
                gap: 4,
              }}
            >
              {stepsLog.map((line, i) => (
                <div key={i}>{line}</div>
              ))}
            </div>
          )}
        </section>

        {/* Step 3: Live Offers & Messages */}
        <section
          className="panel"
          style={{ padding: 16, display: "flex", flexDirection: "column", gap: 12 }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: 8,
            }}
          >
            <h2>3. Offers and status</h2>
            <button
              type="button"
              className="btn btn-sm"
              disabled={busy}
              onClick={() => void sendCommand("STATUS")}
            >
              <RefreshCw size={14} aria-hidden="true" />
              Check status
            </button>
          </div>

          {latestOfferId && (
            <div
              className="panel plate-enter"
              style={{
                padding: 12,
                background: "var(--wait-bg)",
                borderColor: "var(--wait)",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: 10,
                flexWrap: "wrap",
              }}
            >
              <span>
                Latest offer <span className="plate">M-{latestOfferId}</span>
              </span>
              <div style={{ display: "flex", gap: 8 }}>
                <button
                  type="button"
                  className="btn btn-sm btn-primary"
                  disabled={busy}
                  onClick={() => void sendCommand(`YES M${latestOfferId}`)}
                >
                  <Check size={14} aria-hidden="true" />
                  Accept load
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  disabled={busy}
                  onClick={() => void sendCommand(`NO M${latestOfferId}`)}
                >
                  <X size={14} aria-hidden="true" />
                  Decline
                </button>
              </div>
            </div>
          )}

          {messages.length === 0 ? (
            <p className="hint">
              No messages yet. Record a voice note or type a route above to
              receive load offers.
            </p>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {[...messages].reverse().map((m) => (
                <div
                  key={m.id}
                  style={{
                    padding: "10px 12px",
                    borderRadius: 12,
                    border: "1px solid var(--rule)",
                    background:
                      m.direction === "in" ? "var(--surface-soft)" : "var(--surface)",
                    fontSize: 14,
                  }}
                  lang={/[\u0B00-\u0B7F]/.test(m.body) ? "or" : "en"}
                >
                  <div className="hint" style={{ fontSize: 12, marginBottom: 2 }}>
                    {m.direction === "in" ? "You" : "Khali Gaadi"} ·{" "}
                    {new Date(m.created_at).toLocaleTimeString("en-IN")}
                  </div>
                  <div>{formatWithPlates(m.body)}</div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
