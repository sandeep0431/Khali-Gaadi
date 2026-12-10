"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, MapPin, Navigation } from "lucide-react";

const HUBS = [
  { code: "CTC", label: "Cuttack (CTC)" },
  { code: "BBSR", label: "Bhubaneswar (BBSR)" },
  { code: "KHD", label: "Khurda (KHD)" },
  { code: "PURI", label: "Puri (PURI)" },
  { code: "JJP", label: "Jajpur (JJP)" },
  { code: "BLS", label: "Balasore (BLS)" },
  { code: "PRD", label: "Paradip (PRD)" },
];

export function HeroRouteBar() {
  const router = useRouter();
  const [fromHub, setFromHub] = useState("CTC");
  const [toHub, setToHub] = useState("BBSR");
  const [channel, setChannel] = useState("/driver");

  function handleGo(e: React.FormEvent) {
    e.preventDefault();
    router.push(`${channel}?from=${fromHub}&to=${toHub}`);
  }

  return (
    <form className="hero-filter-bar" onSubmit={handleGo}>
      <div className="field">
        <label htmlFor="hero-from">
          <MapPin size={12} style={{ verticalAlign: "-1px", marginRight: 4 }} aria-hidden="true" />
          Origin Hub
        </label>
        <select
          id="hero-from"
          className="select"
          value={fromHub}
          onChange={(e) => setFromHub(e.target.value)}
        >
          {HUBS.map((h) => (
            <option key={h.code} value={h.code}>
              {h.label}
            </option>
          ))}
        </select>
      </div>

      <div className="field">
        <label htmlFor="hero-to">
          <Navigation size={12} style={{ verticalAlign: "-1px", marginRight: 4 }} aria-hidden="true" />
          Destination Hub
        </label>
        <select
          id="hero-to"
          className="select"
          value={toHub}
          onChange={(e) => setToHub(e.target.value)}
        >
          {HUBS.map((h) => (
            <option key={h.code} value={h.code}>
              {h.label}
            </option>
          ))}
        </select>
      </div>

      <div className="field">
        <label htmlFor="hero-channel">Experience</label>
        <select
          id="hero-channel"
          className="select"
          value={channel}
          onChange={(e) => setChannel(e.target.value)}
        >
          <option value="/driver">Smartphone Voice</option>
          <option value="/sim">Keypad Phone Simulator</option>
          <option value="/trader">Post Trader Load</option>
          <option value="/ops">Ops Review Queue</option>
        </select>
      </div>

      <button type="submit" className="btn btn-primary" style={{ minWidth: 140 }}>
        Continue
        <ArrowRight size={15} aria-hidden="true" />
      </button>
    </form>
  );
}
