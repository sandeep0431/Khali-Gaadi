"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Lock } from "lucide-react";

export default function OpsLoginPage() {
  const router = useRouter();
  const [passcode, setPasscode] = useState("");
  const [actor, setActor] = useState("coordinator");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/ops/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ passcode, actor }),
      });
      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        setError(data.error || "Invalid passcode.");
        return;
      }
      router.push("/ops");
      router.refresh();
    } catch {
      setError("Network error signing in.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="container" style={{ maxWidth: 420, marginTop: 32 }}>
      <form
        onSubmit={handleLogin}
        className="panel"
        style={{ padding: 22, display: "flex", flexDirection: "column", gap: 16 }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <Lock size={18} aria-hidden="true" />
          <h1>Ops sign in</h1>
        </div>
        <p className="hint">
          Contact reveal and no-show controls require an ops passcode. Local
          default when OPS_PASSCODE is unset: <code>khali2026</code>.
        </p>

        <div className="field">
          <label htmlFor="ops-actor">Reviewer name</label>
          <input
            id="ops-actor"
            className="input"
            value={actor}
            onChange={(e) => setActor(e.target.value)}
            required
          />
        </div>

        <div className="field">
          <label htmlFor="ops-passcode">Passcode</label>
          <input
            id="ops-passcode"
            type="password"
            className="input"
            value={passcode}
            onChange={(e) => setPasscode(e.target.value)}
            required
          />
        </div>

        {error && (
          <div className="error-text" role="alert">
            {error}
          </div>
        )}

        <button type="submit" className="btn btn-primary" disabled={busy}>
          {busy ? "Signing in..." : "Sign in"}
        </button>
      </form>
    </main>
  );
}
