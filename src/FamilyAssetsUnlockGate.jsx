import React, { useState } from "react";
import { pinFormatValid, verifyFamilyAssetsPin } from "./familyAssetsLock.js";

export default function FamilyAssetsUnlockGate({ lock, onUnlocked }) {
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    if (!pinFormatValid(pin)) {
      setError("Enter a 4–8 digit PIN.");
      return;
    }
    setBusy(true);
    try {
      const ok = await verifyFamilyAssetsPin(pin, lock.pinHash);
      if (!ok) {
        setError("Incorrect PIN. Try again.");
        setPin("");
        return;
      }
      onUnlocked();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      style={{
        maxWidth: 420,
        margin: "48px auto",
        padding: "28px 24px",
        border: "1px solid var(--ledger-border)",
        borderRadius: 8,
        background: "var(--ledger-surface)",
        textAlign: "center",
      }}
    >
      <div
        style={{
          fontFamily: "'Fraunces', serif",
          fontSize: 20,
          fontWeight: 600,
          marginBottom: 8,
          color: "var(--ledger-text)",
        }}
      >
        Family assets locked
      </div>
      <p style={{ fontSize: 14, color: "var(--ledger-muted)", lineHeight: 1.55, margin: "0 0 20px" }}>
        Enter your PIN to view balances and holdings. You can change this in Settings.
      </p>
      <form onSubmit={handleSubmit}>
        <label
          style={{
            display: "block",
            fontSize: 11,
            fontWeight: 600,
            color: "var(--ledger-muted)",
            textTransform: "uppercase",
            letterSpacing: "0.06em",
            marginBottom: 6,
            textAlign: "left",
          }}
        >
          PIN
        </label>
        <input
          className="ledger-input"
          type="password"
          inputMode="numeric"
          autoComplete="current-password"
          value={pin}
          onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 8))}
          placeholder="••••"
          style={{ width: "100%", textAlign: "center", letterSpacing: "0.2em", fontSize: 18 }}
          autoFocus
        />
        {error && (
          <div style={{ fontSize: 13, color: "#A93B3B", marginTop: 10, textAlign: "left" }}>{error}</div>
        )}
        <button
          type="submit"
          className="ledger-btn"
          disabled={busy}
          style={{ width: "100%", marginTop: 16, padding: "11px 16px" }}
        >
          {busy ? "Checking…" : "Unlock"}
        </button>
      </form>
    </div>
  );
}