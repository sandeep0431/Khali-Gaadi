"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, MapPin, Navigation } from "lucide-react";

interface HubOption {
  code: string;
  name_en: string;
}

const DEFAULT_HUBS: HubOption[] = [
  { code: "CTC", name_en: "Cuttack" },
  { code: "BBSR", name_en: "Bhubaneswar" },
  { code: "KHD", name_en: "Khurda" },
  { code: "PURI", name_en: "Puri" },
  { code: "JJP", name_en: "Jajpur" },
  { code: "BLS", name_en: "Balasore" },
  { code: "SBP", name_en: "Sambalpur" },
];

export function HeroRouteBar() {
  const router = useRouter();
  const [hubs, setHubs] = useState<HubOption[]>(DEFAULT_HUBS);
  const [fromHub, setFromHub] = useState("CTC");
  const [toHub, setToHub] = useState("BBSR");
  const [channel, setChannel] = useState("/driver");

  useEffect(() => {
    fetch("/api/hubs")
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { hubs?: HubOption[] } | null) => {
        if (d?.hubs && d.hubs.length > 0) setHubs(d.hubs);
      })
      .catch(() => {});
  }, []);

  function handleGo(e: React.FormEvent) {
    e.preventDefault();
    router.push(`${channel}?from=${fromHub}&to=${toHub}`);
  }

  return (
    <form className="hero-filter-bar" onSubmit={handleGo}>
      <div className="field">
        <label htmlFor="hero-from">
          <MapPin size={12} style={{ verticalAlign: "-1px", marginRight: 4 }} aria-hidden="true" />
          Origin District / Hub
        </label>
        <select
          id="hero-from"
          className="select"
          value={fromHub}
          onChange={(e) => setFromHub(e.target.value)}
        >
          {hubs.map((h) => (
            <option key={h.code} value={h.code}>
              {h.name_en} ({h.code})
            </option>
          ))}
        </select>
      </div>

      <div className="field">
        <label htmlFor="hero-to">
          <Navigation size={12} style={{ verticalAlign: "-1px", marginRight: 4 }} aria-hidden="true" />
          Destination District / Hub
        </label>
        <select
          id="hero-to"
          className="select"
          value={toHub}
          onChange={(e) => setToHub(e.target.value)}
        >
          {hubs.map((h) => (
            <option key={h.code} value={h.code}>
              {h.name_en} ({h.code})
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
