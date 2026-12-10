"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, Check, Search, Truck } from "lucide-react";

interface Hub {
  code: string;
  name_en: string;
  name_or: string | null;
}

interface TraderLoadItem {
  id: string;
  short_id: number;
  pickup_hub: string;
  drop_hub: string;
  goods: string;
  weight_t: number;
  price_inr: number | null;
  ewb_no: string | null;
  entry_mode: string;
  status: string;
  match: {
    matchShortId: number;
    status: string;
    driverMasked: string;
  } | null;
}

export default function TraderPage() {
  const [hubs, setHubs] = useState<Hub[]>([]);
  const [loads, setLoads] = useState<TraderLoadItem[]>([]);
  const [totalOpen, setTotalOpen] = useState(0);

  const [ewbNo, setEwbNo] = useState("");
  const [ewbNotice, setEwbNotice] = useState<string | null>(null);
  const [ewbError, setEwbError] = useState<string | null>(null);
  const [entryMode, setEntryMode] = useState<"api" | "manual">("manual");
  const [fetchingEwb, setFetchingEwb] = useState(false);

  const [hubFilter, setHubFilter] = useState("");
  const [pickupHub, setPickupHub] = useState("CTC");
  const [dropHub, setDropHub] = useState("BBSR");
  const [goods, setGoods] = useState("");
  const [weightT, setWeightT] = useState("2");
  const [priceInr, setPriceInr] = useState("2800");
  const [pickupHours, setPickupHours] = useState("3");
  const [phone, setPhone] = useState("9000010001");
  const [traderName, setTraderName] = useState("");
  const [assistedBy, setAssistedBy] = useState("");

  const [posting, setPosting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [postedLoad, setPostedLoad] = useState<{
    short_id: number;
    matchShortId: number | null;
  } | null>(null);

  const refreshData = useCallback(async () => {
    try {
      const [hubRes, loadRes] = await Promise.all([
        fetch("/api/hubs"),
        fetch("/api/trader/loads"),
      ]);
      if (hubRes.ok) {
        const hData = (await hubRes.json()) as { hubs: Hub[] };
        setHubs(hData.hubs || []);
      }
      if (loadRes.ok) {
        const lData = (await loadRes.json()) as {
          loads: TraderLoadItem[];
          totalOpen?: number;
        };
        setLoads(lData.loads || []);
        setTotalOpen(lData.totalOpen ?? lData.loads?.length ?? 0);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    void refreshData();
    if (typeof window !== "undefined") {
      const p = new URLSearchParams(window.location.search);
      const from = p.get("from");
      const to = p.get("to");
      if (from) setPickupHub(from);
      if (to) setDropHub(to);
    }
  }, [refreshData]);

  async function fetchEwayBill() {
    const code = ewbNo.trim();
    if (!code) {
      setEwbError("Enter an e-way bill number first.");
      return;
    }
    setEwbError(null);
    setEwbNotice(null);
    setFetchingEwb(true);
    try {
      const res = await fetch(
        `/api/mock/ewaybill/${encodeURIComponent(code)}`,
        { signal: AbortSignal.timeout(3_000) }
      );
      if (!res.ok) {
        setEwbError("Couldn't fetch e-way bill details. Enter them below.");
        setEntryMode("manual");
        return;
      }
      const data = (await res.json()) as {
        fromHub: string;
        toHub: string;
        goods: string;
        weightKg: number;
        suggestedPriceInr?: number;
      };
      setPickupHub(data.fromHub);
      setDropHub(data.toHub);
      setGoods(data.goods);
      setWeightT(String(Math.round((data.weightKg / 1000) * 100) / 100));
      if (data.suggestedPriceInr) {
        setPriceInr(String(data.suggestedPriceInr));
      }
      setEntryMode("api");
      setEwbNotice("E-way bill details filled below. Review and post load.");
    } catch {
      setEwbError("Couldn't fetch e-way bill details. Enter them below.");
      setEntryMode("manual");
    } finally {
      setFetchingEwb(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    setPostedLoad(null);
    setPosting(true);
    try {
      const pickupBy = new Date(
        Date.now() + Number(pickupHours || 3) * 3_600_000
      ).toISOString();

      const res = await fetch("/api/trader/loads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phone,
          traderName: traderName.trim() || undefined,
          assistedBy: assistedBy.trim() || undefined,
          pickupHub,
          dropHub,
          goods,
          weightT,
          priceInr,
          pickupBy,
          ewbNo: ewbNo.trim() || undefined,
          entryMode,
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        load?: { short_id: number };
        matchOffered?: { short_id: number } | null;
      };
      if (!res.ok || !data.load) {
        setFormError(data.error || "Could not post load.");
        return;
      }
      setPostedLoad({
        short_id: data.load.short_id,
        matchShortId: data.matchOffered?.short_id ?? null,
      });
      setGoods("");
      setEwbNo("");
      setEwbNotice(null);
      await refreshData();
    } catch {
      setFormError("Network error posting load.");
    } finally {
      setPosting(false);
    }
  }

  const filteredHubs = hubs.filter((h) => {
    if (!hubFilter.trim()) return true;
    const q = hubFilter.toLowerCase();
    return (
      h.code.toLowerCase().includes(q) ||
      h.name_en.toLowerCase().includes(q) ||
      (h.name_or && h.name_or.includes(hubFilter))
    );
  });

  const hubOptions = filteredHubs.length > 0 ? filteredHubs : hubs;

  return (
    <main className="container" style={{ maxWidth: 760 }}>
      <div style={{ marginBottom: 16 }}>
        <h1>Post a return load</h1>
        <p className="hint">
          Enter an optional synthetic e-way bill (for example EWB-OD-1001) or
          fill pickup and drop details directly.
        </p>
      </div>

      {postedLoad && (
        <div
          className="panel plate-enter"
          role="status"
          style={{
            padding: 14,
            marginBottom: 16,
            background: "var(--go-bg)",
            borderColor: "var(--go)",
            color: "var(--go)",
            display: "flex",
            alignItems: "center",
            gap: 10,
            flexWrap: "wrap",
          }}
        >
          <Check size={16} aria-hidden="true" />
          <span>
            Load{" "}
            <span className="plate">
              L-{String(postedLoad.short_id).padStart(3, "0")}
            </span>{" "}
            posted. We&apos;ll SMS you when a truck accepts.
            {postedLoad.matchShortId
              ? ` Waiting driver offered M-${postedLoad.matchShortId}.`
              : ""}
          </span>
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="panel"
        style={{
          padding: 20,
          display: "flex",
          flexDirection: "column",
          gap: 16,
          maxWidth: 580,
        }}
      >
        <div className="field">
          <label htmlFor="ewb-no">E-way bill number (optional)</label>
          <div style={{ display: "flex", gap: 8 }}>
            <input
              id="ewb-no"
              className="input"
              value={ewbNo}
              onChange={(e) => setEwbNo(e.target.value)}
              placeholder="EWB-OD-1001"
            />
            <button
              type="button"
              className="btn"
              onClick={fetchEwayBill}
              disabled={fetchingEwb}
            >
              <Search size={15} aria-hidden="true" />
              {fetchingEwb ? "Fetching..." : "Fetch details"}
            </button>
          </div>
          {ewbError && (
            <span className="error-text" role="alert">
              {ewbError}
            </span>
          )}
          {ewbNotice && (
            <span style={{ fontSize: 13, color: "var(--go)" }}>{ewbNotice}</span>
          )}
        </div>

        <div className="field">
          <label htmlFor="hub-search">Filter hubs (English or Odia)</label>
          <input
            id="hub-search"
            className="input"
            value={hubFilter}
            onChange={(e) => setHubFilter(e.target.value)}
            placeholder="Search Cuttack, Puri, କଟକ..."
          />
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: 12,
          }}
        >
          <div className="field">
            <label htmlFor="pickup-hub">Pickup hub</label>
            <select
              id="pickup-hub"
              className="select"
              value={pickupHub}
              onChange={(e) => setPickupHub(e.target.value)}
            >
              {hubOptions.map((h) => (
                <option key={h.code} value={h.code}>
                  {h.name_en} ({h.code}) {h.name_or ? `— ${h.name_or}` : ""}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="drop-hub">Drop hub</label>
            <select
              id="drop-hub"
              className="select"
              value={dropHub}
              onChange={(e) => setDropHub(e.target.value)}
            >
              {hubOptions.map((h) => (
                <option key={h.code} value={h.code}>
                  {h.name_en} ({h.code}) {h.name_or ? `— ${h.name_or}` : ""}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="field">
          <label htmlFor="goods">Goods</label>
          <input
            id="goods"
            className="input"
            required
            value={goods}
            onChange={(e) => setGoods(e.target.value)}
            placeholder="2 t rice bags, 40 crates tomato"
          />
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(3, 1fr)",
            gap: 12,
          }}
        >
          <div className="field">
            <label htmlFor="weight-t">Weight (tonnes)</label>
            <input
              id="weight-t"
              type="number"
              step="0.1"
              min="0.1"
              className="input"
              required
              value={weightT}
              onChange={(e) => setWeightT(e.target.value)}
            />
          </div>

          <div className="field">
            <label htmlFor="price-inr">Offered price (₹)</label>
            <input
              id="price-inr"
              type="number"
              min="100"
              step="50"
              className="input"
              value={priceInr}
              onChange={(e) => setPriceInr(e.target.value)}
            />
          </div>

          <div className="field">
            <label htmlFor="pickup-hours">Pickup within</label>
            <select
              id="pickup-hours"
              className="select"
              value={pickupHours}
              onChange={(e) => setPickupHours(e.target.value)}
            >
              <option value="2">2 hours</option>
              <option value="3">3 hours</option>
              <option value="4">4 hours</option>
              <option value="6">6 hours</option>
            </select>
          </div>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: 12,
          }}
        >
          <div className="field">
            <label htmlFor="trader-phone">Phone number</label>
            <input
              id="trader-phone"
              className="input"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="9000010001"
            />
          </div>

          <div className="field">
            <label htmlFor="assisted-by">Assisted by (optional mandi)</label>
            <input
              id="assisted-by"
              className="input"
              value={assistedBy}
              onChange={(e) => setAssistedBy(e.target.value)}
              placeholder="Pipili Mandi Desk"
            />
          </div>
        </div>

        <div className="field">
          <label htmlFor="trader-name">Business or trader name (optional)</label>
          <input
            id="trader-name"
            className="input"
            value={traderName}
            onChange={(e) => setTraderName(e.target.value)}
            placeholder="Malgodown Grain Traders"
          />
        </div>

        {formError && (
          <div
            className="error-text"
            role="alert"
            style={{ display: "flex", alignItems: "center", gap: 6 }}
          >
            <AlertTriangle size={15} aria-hidden="true" />
            <span>{formError}</span>
          </div>
        )}

        <div>
          <button
            type="submit"
            className="btn btn-primary"
            disabled={posting}
          >
            <Truck size={16} aria-hidden="true" />
            {posting ? "Posting..." : "Post load"}
          </button>
        </div>
      </form>

      <section style={{ marginTop: 28 }}>
        <h2 style={{ marginBottom: 10 }}>
          Open loads on corridors{totalOpen > 0 ? ` (${totalOpen} open)` : ""}
        </h2>
        <div className="table-wrap">
          <table className="ops-table">
            <thead>
              <tr>
                <th>Load</th>
                <th>Route</th>
                <th>Goods</th>
                <th>Price</th>
                <th>Entry</th>
                <th>Truck status</th>
              </tr>
            </thead>
            <tbody>
              {loads.length === 0 ? (
                <tr>
                  <td colSpan={6} className="hint">
                    No open loads right now. Post one above to match returning
                    trucks.
                  </td>
                </tr>
              ) : (
                loads.map((l) => (
                  <tr key={l.id} style={{ cursor: "default" }}>
                    <td>
                      <span className="plate">
                        L-{String(l.short_id).padStart(3, "0")}
                      </span>
                    </td>
                    <td>
                      {l.pickup_hub} to {l.drop_hub}
                    </td>
                    <td>
                      {l.weight_t} t {l.goods}
                    </td>
                    <td className="num">
                      {l.price_inr ? `₹${l.price_inr}` : "—"}
                    </td>
                    <td>{l.entry_mode}</td>
                    <td>
                      {l.match ? (
                        <span className="pill pill-wait">
                          Driver {l.match.driverMasked} ({l.match.status})
                        </span>
                      ) : (
                        <span className="pill pill-neutral">Open</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
