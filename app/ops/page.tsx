"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Check,
  Clock,
  LogOut,
  RefreshCw,
  ShieldCheck,
  X,
} from "lucide-react";
import type { AuditEvent, OpsMatchRow } from "@/lib/types";

interface NeedsHelpItem {
  request: {
    id: string;
    origin_hub: string | null;
    dest_hub: string | null;
    transcript: string | null;
    source: string;
    created_at: string;
  };
  driver: {
    id: string;
    name: string | null;
    phone: string;
    vehicle_reg: string | null;
  } | null;
}

interface OpsPayload {
  tab: string;
  rows: OpsMatchRow[];
  needsHelpRequests: NeedsHelpItem[];
  auditEvents: AuditEvent[];
  counts: {
    waiting: number;
    active: number;
    needsHelp: number;
    audit: number;
  };
  outage: boolean;
}

function statusPill(status: string) {
  switch (status) {
    case "contacts_revealed":
      return { cls: "pill-go", label: "Contacts revealed" };
    case "completed":
      return { cls: "pill-go", label: "Completed" };
    case "no_show":
      return { cls: "pill-stop", label: "No-show" };
    case "cancelled":
    case "declined":
    case "expired":
      return { cls: "pill-stop", label: status };
    case "pending_approval":
      return { cls: "pill-wait", label: "Needs approval (3+ no-shows)" };
    case "accepted":
      return { cls: "pill-wait", label: "Accepted" };
    case "offered":
      return { cls: "pill-wait", label: "Offered" };
    default:
      return { cls: "pill-neutral", label: status };
  }
}

export default function OpsDashboardPage() {
  const router = useRouter();
  const [tab, setTab] = useState<
    "waiting" | "active" | "needs_help" | "history" | "audit"
  >("waiting");
  const [data, setData] = useState<OpsPayload | null>(null);
  const [selected, setSelected] = useState<OpsMatchRow | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [moreOpenId, setMoreOpenId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [revealedNotice, setRevealedNotice] = useState<{
    matchShortId: number;
    driverName: string;
    driverPhone: string;
    vehicleReg: string;
    traderName: string;
    traderPhone: string;
  } | null>(null);

  const loadData = useCallback(async () => {
    try {
      const apiTab = tab === "needs_help" || tab === "audit" ? "waiting" : tab;
      const res = await fetch(`/api/ops/matches?tab=${apiTab}`);
      if (res.status === 401) {
        router.push("/ops/login");
        return;
      }
      if (!res.ok) return;
      const json = (await res.json()) as OpsPayload;
      setData(json);
      if (selected) {
        const updated = json.rows.find((r) => r.id === selected.id) || null;
        setSelected(updated);
      }
    } catch {
      // ignore transient poll errors
    }
  }, [tab, router, selected]);

  useEffect(() => {
    void loadData();
    const id = setInterval(() => {
      void loadData();
    }, 4000);
    return () => clearInterval(id);
  }, [loadData]);

  async function runAction(matchId: string, action: string) {
    setErrorMsg(null);
    setBusyId(matchId);
    setMoreOpenId(null);
    try {
      const res = await fetch(`/api/ops/matches/${matchId}/${action}`, {
        method: "POST",
      });
      const d = (await res.json()) as {
        error?: string;
        matchShortId?: number;
        driver?: { name?: string | null; phone?: string | null; vehicle_reg?: string | null } | null;
        trader?: { name?: string | null; phone?: string | null } | null;
      };
      if (!res.ok) {
        setErrorMsg(d.error || `Failed to run ${action}.`);
        return;
      }
      if (action === "reveal" && d.matchShortId) {
        setRevealedNotice({
          matchShortId: d.matchShortId,
          driverName: d.driver?.name || "Driver",
          driverPhone: d.driver?.phone || "—",
          vehicleReg: d.driver?.vehicle_reg || "Unverified",
          traderName: d.trader?.name || "Trader",
          traderPhone: d.trader?.phone || "—",
        });
      }
      await loadData();
    } catch {
      setErrorMsg("Network error running action.");
    } finally {
      setBusyId(null);
    }
  }

  async function toggleOutage() {
    setErrorMsg(null);
    try {
      const next = !(data?.outage ?? false);
      const res = await fetch("/api/ops/flags", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ interop_outage: next }),
      });
      if (res.ok) {
        await loadData();
      }
    } catch {
      setErrorMsg("Failed to toggle outage flag.");
    }
  }

  async function signOut() {
    await fetch("/api/ops/logout", { method: "POST" });
    router.push("/ops/login");
  }

  const rows = data?.rows ?? [];
  const counts = data?.counts ?? { waiting: 0, active: 0, needsHelp: 0, audit: 0 };
  const outage = data?.outage ?? false;

  const selectedAudit = selected
    ? (data?.auditEvents ?? []).filter((ev) => ev.entity_id === selected.id)
    : [];

  return (
    <main className="container">
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 12,
          marginBottom: 16,
        }}
      >
        <div>
          <h1>Khali Gaadi ops</h1>
          <p className="hint">
            Approve contact reveal, monitor vehicle verification, and handle
            no-shows.
          </p>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button
            type="button"
            className={`btn btn-sm ${outage ? "btn-danger" : ""}`}
            onClick={toggleOutage}
          >
            <AlertTriangle size={15} aria-hidden="true" />
            {outage ? "Clear interop outage" : "Simulate interop outage"}
          </button>
          <button type="button" className="btn btn-sm" onClick={() => void loadData()}>
            <RefreshCw size={15} aria-hidden="true" />
            Refresh
          </button>
          <button type="button" className="btn btn-sm" onClick={signOut}>
            <LogOut size={15} aria-hidden="true" />
            Sign out
          </button>
        </div>
      </div>

      {outage && (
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
          <span>E-way bill lookup unavailable. Manual entry active.</span>
        </div>
      )}

      {revealedNotice && (
        <div
          className="panel plate-enter"
          role="status"
          style={{
            padding: "12px 16px",
            marginBottom: 16,
            background: "var(--go-bg)",
            color: "var(--go)",
            borderColor: "var(--go)",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 12,
            flexWrap: "wrap",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
            <Check size={16} aria-hidden="true" />
            <span>
              <strong>Contacts revealed</strong> for{" "}
              <span className="plate">M-{revealedNotice.matchShortId}</span>
              {" — "}
              Driver: <strong>{revealedNotice.driverName}</strong> (
              <span className="num">{revealedNotice.driverPhone}</span>,{" "}
              {revealedNotice.vehicleReg}) · Trader:{" "}
              <strong>{revealedNotice.traderName}</strong> (
              <span className="num">{revealedNotice.traderPhone}</span>). SMS
              sent to both.
            </span>
          </div>
          <button
            type="button"
            className="btn btn-sm"
            aria-label="Dismiss revealed contacts notice"
            onClick={() => setRevealedNotice(null)}
          >
            <X size={14} aria-hidden="true" />
          </button>
        </div>
      )}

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
          }}
        >
          {errorMsg}
        </div>
      )}

      <div
        style={{
          display: "flex",
          gap: 6,
          flexWrap: "wrap",
          marginBottom: 14,
          borderBottom: "1px solid var(--rule)",
          paddingBottom: 10,
        }}
        role="tablist"
        aria-label="Ops sections"
      >
        {[
          { key: "waiting", label: `Waiting for approval (${counts.waiting})` },
          { key: "active", label: `Active (${counts.active})` },
          { key: "needs_help", label: `Needs help (${counts.needsHelp})` },
          { key: "history", label: "Closed" },
          { key: "audit", label: `Audit log (${counts.audit})` },
        ].map((item) => (
          <button
            key={item.key}
            type="button"
            role="tab"
            aria-selected={tab === item.key}
            className={`btn btn-sm ${tab === item.key ? "btn-dark" : ""}`}
            onClick={() => {
              setTab(item.key as typeof tab);
              setSelected(null);
            }}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === "needs_help" ? (
        <div className="table-wrap">
          <table className="ops-table">
            <thead>
              <tr>
                <th>Driver</th>
                <th>Source</th>
                <th>Transcript / text</th>
                <th>Time</th>
              </tr>
            </thead>
            <tbody>
              {(data?.needsHelpRequests ?? []).length === 0 ? (
                <tr>
                  <td colSpan={4} className="hint">
                    No drivers waiting for desk help.
                  </td>
                </tr>
              ) : (
                data!.needsHelpRequests.map((item) => (
                  <tr key={item.request.id} style={{ cursor: "default" }}>
                    <td>
                      {item.driver?.name || "Driver"}{" "}
                      <span className="hint">{item.driver?.phone}</span>
                    </td>
                    <td>{item.request.source}</td>
                    <td>{item.request.transcript || "(none)"}</td>
                    <td>
                      {new Date(item.request.created_at).toLocaleTimeString("en-IN")}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      ) : tab === "audit" ? (
        <div className="table-wrap">
          <table className="ops-table">
            <thead>
              <tr>
                <th>Time</th>
                <th>Actor</th>
                <th>Entity</th>
                <th>Action</th>
                <th>Transition</th>
                <th>Detail</th>
              </tr>
            </thead>
            <tbody>
              {(data?.auditEvents ?? []).map((ev) => (
                <tr key={ev.id} style={{ cursor: "default" }}>
                  <td style={{ whiteSpace: "nowrap" }}>
                    {new Date(ev.at).toLocaleTimeString("en-IN")}
                  </td>
                  <td>{ev.actor}</td>
                  <td>{ev.entity}</td>
                  <td>{ev.action}</td>
                  <td>
                    {ev.old_status || ev.new_status
                      ? `${ev.old_status ?? "—"} -> ${ev.new_status ?? "—"}`
                      : "—"}
                  </td>
                  <td style={{ fontSize: 13, color: "var(--ink-2)" }}>
                    {ev.detail ? JSON.stringify(ev.detail) : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div
          className={`ops-grid${selected ? " ops-grid-with-drawer" : ""}`}
        >
          <div className="table-wrap">
            <table className="ops-table">
              <thead>
                <tr>
                  <th>Match</th>
                  <th>Driver route</th>
                  <th>Load</th>
                  <th>Vehicle</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {rows.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="hint">
                      {tab === "waiting"
                        ? "No matches waiting. New ones appear here when a driver accepts."
                        : "No matches in this view."}
                    </td>
                  </tr>
                ) : (
                  rows.map((row) => {
                    const pill = statusPill(row.status);
                    const isSelected = selected?.id === row.id;
                    const verified = row.driver?.vehicle_status === "verified";
                    return (
                      <tr
                        key={row.id}
                        className={isSelected ? "row-selected" : undefined}
                        onClick={() => setSelected(row)}
                      >
                        <td>
                          <span className="plate plate-enter">
                            M-{row.short_id}
                          </span>
                        </td>
                        <td>
                          <div>
                            {row.request?.origin_hub ?? "?"} to{" "}
                            {row.request?.dest_hub ?? "?"}
                          </div>
                          <div className="hint">
                            {row.driver?.name || "Driver"} ·{" "}
                            {row.status === "contacts_revealed" ||
                            row.status === "completed"
                              ? `${row.driver?.phone ?? "—"} / Trader: ${row.trader?.phone ?? "—"}`
                              : row.driver?.masked_phone}
                          </div>
                        </td>
                        <td>
                          {row.load ? (
                            <>
                              <div>
                                {row.load.weight_t} t {row.load.goods}
                              </div>
                              <div className="hint">
                                L-{String(row.load.short_id).padStart(3, "0")},{" "}
                                {row.load.pickup_hub} to {row.load.drop_hub}
                                {row.load.price_inr
                                  ? `, ₹${row.load.price_inr}`
                                  : ""}
                              </div>
                            </>
                          ) : (
                            "—"
                          )}
                        </td>
                        <td>
                          <span
                            className={`pill ${
                              verified ? "pill-go" : "pill-stop"
                            }`}
                          >
                            {verified ? (
                              <ShieldCheck size={13} aria-hidden="true" />
                            ) : (
                              <AlertTriangle size={13} aria-hidden="true" />
                            )}
                            {verified ? "Verified" : "Unverified"}
                          </span>
                          {row.driver?.vehicle_reg && (
                            <div style={{ marginTop: 4 }}>
                              <span className="plate" style={{ fontSize: 12 }}>
                                {row.driver.vehicle_reg}
                              </span>
                            </div>
                          )}
                        </td>
                        <td>
                          <span className={`pill ${pill.cls}`}>
                            {pill.label}
                          </span>
                        </td>
                        <td
                          onClick={(e) => e.stopPropagation()}
                          style={{ whiteSpace: "nowrap" }}
                        >
                          <div
                            style={{
                              display: "inline-flex",
                              gap: 6,
                              position: "relative",
                            }}
                          >
                            {row.status === "accepted" && (
                              <button
                                type="button"
                                className="btn btn-sm btn-dark"
                                disabled={busyId === row.id}
                                onClick={() => void runAction(row.id, "reveal")}
                              >
                                <Check size={14} aria-hidden="true" />
                                Reveal contacts
                              </button>
                            )}
                            {row.status === "pending_approval" && (
                              <button
                                type="button"
                                className="btn btn-sm btn-dark"
                                disabled={busyId === row.id}
                                onClick={() =>
                                  void runAction(row.id, "approve-offer")
                                }
                              >
                                Approve offer
                              </button>
                            )}
                            {row.status === "contacts_revealed" && (
                              <button
                                type="button"
                                className="btn btn-sm btn-dark"
                                disabled={busyId === row.id}
                                onClick={() =>
                                  void runAction(row.id, "no-show")
                                }
                              >
                                <Clock size={14} aria-hidden="true" />
                                Mark no-show
                              </button>
                            )}
                            {row.status === "offered" && (
                              <button
                                type="button"
                                className="btn btn-sm"
                                disabled={busyId === row.id}
                                onClick={() =>
                                  void runAction(row.id, "expire-now")
                                }
                              >
                                Expire offer
                              </button>
                            )}

                            {(row.status === "accepted" ||
                              row.status === "contacts_revealed" ||
                              row.status === "pending_approval") && (
                              <div style={{ position: "relative" }}>
                                <button
                                  type="button"
                                  className="btn btn-sm"
                                  onClick={() =>
                                    setMoreOpenId(
                                      moreOpenId === row.id ? null : row.id
                                    )
                                  }
                                >
                                  More
                                </button>
                                {moreOpenId === row.id && (
                                  <div
                                    className="panel"
                                    style={{
                                      position: "absolute",
                                      right: 0,
                                      top: 40,
                                      zIndex: 20,
                                      padding: 6,
                                      display: "flex",
                                      flexDirection: "column",
                                      gap: 4,
                                      minWidth: 140,
                                    }}
                                  >
                                    {row.status === "contacts_revealed" && (
                                      <button
                                        type="button"
                                        className="btn btn-sm"
                                        onClick={() =>
                                          void runAction(row.id, "complete")
                                        }
                                      >
                                        Complete trip
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      className="btn btn-sm btn-danger"
                                      onClick={() =>
                                        void runAction(row.id, "reject")
                                      }
                                    >
                                      Reject match
                                    </button>
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {selected && (
            <aside className="panel" style={{ padding: 16 }}>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginBottom: 12,
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <span className="plate">M-{selected.short_id}</span>
                  <h3>Match detail</h3>
                </div>
                <button
                  type="button"
                  className="btn btn-sm"
                  aria-label="Close detail"
                  onClick={() => setSelected(null)}
                >
                  <X size={15} aria-hidden="true" />
                </button>
              </div>

              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: 10,
                  fontSize: 14,
                }}
              >
                <div>
                  <strong>Driver:</strong> {selected.driver?.name || "Driver"} (
                  {selected.status === "contacts_revealed" ||
                  selected.status === "completed"
                    ? selected.driver?.phone
                    : selected.driver?.masked_phone}
                  )
                </div>
                <div>
                  <strong>Trader:</strong> {selected.trader?.name || "Trader"} (
                  {selected.status === "contacts_revealed" ||
                  selected.status === "completed"
                    ? selected.trader?.phone
                    : selected.trader?.masked_phone}
                  )
                </div>
                <div>
                  <strong>Detour score:</strong>{" "}
                  {Math.round(selected.score_km * 10) / 10} km
                </div>
                <div>
                  <strong>Driver no-show count:</strong>{" "}
                  {selected.driver?.no_show_count ?? 0}
                </div>
                {selected.driver?.assisted_by && (
                  <div>
                    <strong>Assisted by:</strong> {selected.driver.assisted_by}
                  </div>
                )}
                <div>
                  <strong>Transcript:</strong>
                  <div
                    className="panel"
                    style={{
                      padding: 10,
                      marginTop: 4,
                      background: "var(--surface-soft)",
                      borderRadius: 10,
                    }}
                    lang={
                      selected.request?.transcript &&
                      /[\u0B00-\u0B7F]/.test(selected.request.transcript)
                        ? "or"
                        : "en"
                    }
                  >
                    {selected.request?.transcript || "(none)"}
                  </div>
                </div>
                <div>
                  <strong>Extraction:</strong>
                  <pre
                    style={{
                      margin: "4px 0 0",
                      padding: 10,
                      background: "var(--surface-soft)",
                      borderRadius: 10,
                      fontSize: 12,
                      overflowX: "auto",
                    }}
                  >
                    {JSON.stringify(selected.request?.extraction ?? {}, null, 2)}
                  </pre>
                </div>

                <div>
                  <strong>Match audit trail</strong>
                  <div
                    style={{
                      marginTop: 6,
                      display: "flex",
                      flexDirection: "column",
                      gap: 6,
                    }}
                  >
                    {selectedAudit.length === 0 ? (
                      <span className="hint">No events recorded yet.</span>
                    ) : (
                      selectedAudit.map((ev) => (
                        <div
                          key={ev.id}
                          style={{
                            borderLeft: "2px solid var(--accent)",
                            paddingLeft: 10,
                            fontSize: 13,
                          }}
                        >
                          <div>
                            <strong>{ev.action}</strong> by {ev.actor}
                          </div>
                          <div className="hint">
                            {new Date(ev.at).toLocaleTimeString("en-IN")}
                            {ev.new_status ? ` · ${ev.new_status}` : ""}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </aside>
          )}
        </div>
      )}
    </main>
  );
}
