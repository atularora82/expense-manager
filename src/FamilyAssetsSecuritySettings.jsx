import React, { useEffect, useState } from "react";
import {
  familyAssetsLockIsActive,
  hashFamilyAssetsPin,
  normalizeFamilyAssetsLock,
  pinFormatValid,
  verifyFamilyAssetsPin,
} from "./familyAssetsLock.js";

export default function FamilyAssetsSecuritySettings({ lock, onSaveLock }) {
  const active = familyAssetsLockIsActive(lock);
  const [enabled, setEnabled] = useState(lock.enabled);
  const [currentPin, setCurrentPin] = useState("");
  const [newPin, setNewPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setEnabled(lock.enabled);
  }, [lock.enabled, lock.pinHash]);

  function pinInput(value) {
    return value.replace(/\D/g, "").slice(0, 8);
  }

  async function handleSave(e) {
    e.preventDefault();
    setMessage("");
    setError("");

    if (!enabled) {
      if (active) {
        if (!pinFormatValid(currentPin)) {
          setError("Enter your current PIN to turn protection off.");
          return;
        }
        setBusy(true);
        try {
          const ok = await verifyFamilyAssetsPin(currentPin, lock.pinHash);
          if (!ok) {
            setError("Current PIN is incorrect.");
            return;
          }
          await onSaveLock(normalizeFamilyAssetsLock({ enabled: false, pinHash: "" }));
          setMessage("PIN protection turned off.");
          setCurrentPin("");
          setNewPin("");
          setConfirmPin("");
        } finally {
          setBusy(false);
        }
      } else {
        await onSaveLock(normalizeFamilyAssetsLock({ enabled: false, pinHash: "" }));
        setMessage("PIN protection is off.");
      }
      return;
    }

    if (!pinFormatValid(newPin)) {
      setError("Choose a PIN with 4–8 digits.");
      return;
    }
    if (newPin !== confirmPin) {
      setError("New PIN and confirmation do not match.");
      return;
    }
    if (active) {
      if (!pinFormatValid(currentPin)) {
        setError("Enter your current PIN to change it.");
        return;
      }
      setBusy(true);
      try {
        const ok = await verifyFamilyAssetsPin(currentPin, lock.pinHash);
        if (!ok) {
          setError("Current PIN is incorrect.");
          return;
        }
        const pinHash = await hashFamilyAssetsPin(newPin);
        await onSaveLock({ enabled: true, pinHash });
        setMessage(active ? "PIN updated." : "PIN protection enabled.");
        setCurrentPin("");
        setNewPin("");
        setConfirmPin("");
      } finally {
        setBusy(false);
      }
      return;
    }

    setBusy(true);
    try {
      const pinHash = await hashFamilyAssetsPin(newPin);
      await onSaveLock({ enabled: true, pinHash });
      setMessage("PIN protection enabled for Family assets.");
      setNewPin("");
      setConfirmPin("");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <p style={{ fontSize: 13, color: "var(--ledger-muted)", lineHeight: 1.55, marginBottom: 14 }}>
        When enabled, the <strong>Family assets</strong> tab requires your PIN each time you open it.
        The PIN is stored only as a hash on this device or account sync — not in backups.
      </p>
      <form onSubmit={handleSave}>
        <label
          style={{
            display: "flex",
            alignItems: "center",
            gap: 10,
            fontSize: 14,
            color: "var(--ledger-text)",
            marginBottom: 16,
            cursor: "pointer",
          }}
        >
          <input
            type="checkbox"
            checked={enabled}
            onChange={(e) => {
              setEnabled(e.target.checked);
              setError("");
              setMessage("");
            }}
          />
          Require PIN to open Family assets
        </label>

        {active && enabled && (
          <>
            <label style={labelStyle}>Current PIN</label>
            <input
              className="ledger-input"
              type="password"
              inputMode="numeric"
              value={currentPin}
              onChange={(e) => setCurrentPin(pinInput(e.target.value))}
              style={{ width: "100%", maxWidth: 200, marginBottom: 12 }}
            />
          </>
        )}

        {enabled && (
          <>
            <label style={labelStyle}>{active ? "New PIN" : "Choose PIN"}</label>
            <input
              className="ledger-input"
              type="password"
              inputMode="numeric"
              value={newPin}
              onChange={(e) => setNewPin(pinInput(e.target.value))}
              placeholder="4–8 digits"
              style={{ width: "100%", maxWidth: 200, marginBottom: 12 }}
            />
            <label style={labelStyle}>Confirm PIN</label>
            <input
              className="ledger-input"
              type="password"
              inputMode="numeric"
              value={confirmPin}
              onChange={(e) => setConfirmPin(pinInput(e.target.value))}
              style={{ width: "100%", maxWidth: 200, marginBottom: 12 }}
            />
          </>
        )}

        {error && <div style={{ fontSize: 13, color: "#A93B3B", marginBottom: 10 }}>{error}</div>}
        {message && (
          <div style={{ fontSize: 13, color: "#2F6B4F", marginBottom: 10 }}>{message}</div>
        )}

        <button
          type="submit"
          className="ledger-btn"
          disabled={busy}
          style={{ padding: "9px 14px" }}
        >
          {busy ? "Saving…" : "Save security settings"}
        </button>
      </form>
    </div>
  );
}

const labelStyle = {
  fontSize: 11,
  fontWeight: 600,
  color: "var(--ledger-muted)",
  textTransform: "uppercase",
  letterSpacing: "0.06em",
  display: "block",
  marginBottom: 5,
};