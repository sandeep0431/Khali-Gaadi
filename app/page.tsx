import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Mic,
  PhoneCall,
  ShieldCheck,
  Truck,
} from "lucide-react";
import { HeroRouteBar } from "@/components/HeroRouteBar";

export default function HomePage() {
  return (
    <main className="container">
      {/* Hero section matching light-cyan frosted card aesthetic */}
      <section className="hero-card">
        <div className="hero-top">
          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <span
              className="pill"
              style={{
                alignSelf: "flex-start",
                background: "rgba(255,255,255,0.85)",
                color: "var(--accent-dark)",
              }}
            >
              Odisha Highway Return-Load Network
            </span>
            <h1>
              Return Loads,
              <br />
              Zero Empty Trips.
            </h1>
            <p style={{ color: "var(--ink-2)", fontSize: 16 }}>
              Trucks leave full and come back empty. Khali Gaadi matches
              returning small trucks with verified loads using Odia voice notes,
              missed calls, and plain SMS.
            </p>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap", paddingTop: 4 }}>
              <Link href="/driver" className="btn btn-primary">
                <Mic size={16} aria-hidden="true" />
                Try Smartphone Voice
              </Link>
              <Link href="/sim" className="btn">
                <PhoneCall size={16} aria-hidden="true" />
                Open Keypad Simulator
              </Link>
            </div>
          </div>

          {/* Clean floating corridor preview card */}
          <div
            className="panel"
            style={{
              padding: 20,
              borderRadius: 20,
              display: "flex",
              flexDirection: "column",
              gap: 14,
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <span className="pill pill-go">
                <CheckCircle2 size={13} aria-hidden="true" />
                Active Corridor Match
              </span>
              <span className="plate">M-123</span>
            </div>

            <div
              style={{
                background: "var(--surface-soft)",
                borderRadius: 14,
                padding: 14,
                display: "flex",
                flexDirection: "column",
                gap: 6,
              }}
            >
              <div style={{ fontSize: 12, color: "var(--ink-2)", fontWeight: 600 }}>
                Odia Voice Note
              </div>
              <div lang="or" style={{ fontSize: 15, fontWeight: 600 }}>
                &ldquo;ମୁଁ କଟକ ରୁ ଭୁବନେଶ୍ୱର ଯିବି, ଖାଲି ଗାଡ଼ି&rdquo;
              </div>
              <div style={{ fontSize: 13, color: "var(--ink-2)" }}>
                Extracted: CTC → BBSR · 3 open loads within 30 km
              </div>
            </div>

            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                fontSize: 13.5,
              }}
            >
              <span>
                <strong>2.0 t</strong> parboiled rice · <strong>₹2,600</strong>
              </span>
              <span className="plate">OD 05 X 1234</span>
            </div>
          </div>
        </div>

        <HeroRouteBar />
      </section>

      {/* 3-card Core Channels section */}
      <section>
        <div className="section-head">
          <h2>Core Channels</h2>
          <p>
            Built for feature phones on weak highway signals and smartphones
            alike.
          </p>
        </div>

        <div className="dept-grid">
          <Link href="/sim" className="dept-card">
            <span className="dept-icon">
              <PhoneCall size={28} strokeWidth={1.75} aria-hidden="true" />
            </span>
            <h3>Missed Call &amp; SMS</h3>
            <p className="hint">
              Keypad IVR flow with consent capture, 20 s voice note, and
              YES/NO SMS replies.
            </p>
          </Link>

          <Link href="/driver" className="dept-card">
            <span className="dept-icon">
              <Mic size={28} strokeWidth={1.75} aria-hidden="true" />
            </span>
            <h3>Odia Voice AI</h3>
            <p className="hint">
              Sarvam Odia speech-to-text paired with Gemini Flash and
              deterministic fallback.
            </p>
          </Link>

          <Link href="/ops" className="dept-card">
            <span className="dept-icon">
              <ShieldCheck size={28} strokeWidth={1.75} aria-hidden="true" />
            </span>
            <h3>Human Reveal Gate</h3>
            <p className="hint">
              Phone numbers stay masked until ops verifies the truck and
              approves contact exchange.
            </p>
          </Link>
        </div>
      </section>

      {/* 3-card Live Workflows section */}
      <section>
        <div className="section-head">
          <h2>Live Workflows</h2>
          <p>Jump directly into any role in the Odisha return-load network.</p>
        </div>

        <div className="service-grid">
          <Link href="/driver" className="service-card">
            <div className="service-thumb">
              <span className="pill pill-neutral" style={{ alignSelf: "flex-start" }}>
                Driver App
              </span>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <Mic size={22} color="var(--accent-dark)" aria-hidden="true" />
                <span style={{ fontWeight: 700, fontSize: 16 }}>
                  Smartphone Voice
                </span>
              </div>
            </div>
            <div style={{ padding: "2px 6px 8px" }}>
              <h3 style={{ marginBottom: 4 }}>Record in Odia</h3>
              <p className="hint">
                Speak your route with your phone microphone and accept matched
                loads in one tap.
              </p>
              <div
                style={{
                  marginTop: 10,
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                  fontWeight: 600,
                  fontSize: 13.5,
                  color: "var(--accent-dark)",
                }}
              >
                Open voice mode
                <ArrowRight size={14} aria-hidden="true" />
              </div>
            </div>
          </Link>

          <Link href="/trader" className="service-card">
            <div className="service-thumb">
              <span className="pill pill-neutral" style={{ alignSelf: "flex-start" }}>
                Shipper &amp; Mandi
              </span>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <Truck size={22} color="var(--accent-dark)" aria-hidden="true" />
                <span style={{ fontWeight: 700, fontSize: 16 }}>
                  Trader Load Entry
                </span>
              </div>
            </div>
            <div style={{ padding: "2px 6px 8px" }}>
              <h3 style={{ marginBottom: 4 }}>Post &amp; Pre-fill Loads</h3>
              <p className="hint">
                Pre-fill from e-way bill or enter manually with automatic
                corridor matching.
              </p>
              <div
                style={{
                  marginTop: 10,
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                  fontWeight: 600,
                  fontSize: 13.5,
                  color: "var(--accent-dark)",
                }}
              >
                Post a return load
                <ArrowRight size={14} aria-hidden="true" />
              </div>
            </div>
          </Link>

          <Link href="/sim" className="service-card">
            <div className="service-thumb">
              <span className="pill pill-neutral" style={{ alignSelf: "flex-start" }}>
                Feature Phone
              </span>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <PhoneCall size={22} color="var(--accent-dark)" aria-hidden="true" />
                <span style={{ fontWeight: 700, fontSize: 16 }}>
                  Keypad Simulator
                </span>
              </div>
            </div>
            <div style={{ padding: "2px 6px 8px" }}>
              <h3 style={{ marginBottom: 4 }}>Demo &amp; Failure Drills</h3>
              <p className="hint">
                Test missed call, DTMF consent, noisy audio fallback, duplicate
                SMS, and STOP deletion.
              </p>
              <div
                style={{
                  marginTop: 10,
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                  fontWeight: 600,
                  fontSize: 13.5,
                  color: "var(--accent-dark)",
                }}
              >
                Open simulator
                <ArrowRight size={14} aria-hidden="true" />
              </div>
            </div>
          </Link>
        </div>
      </section>
    </main>
  );
}
