import React, { useEffect, useState } from "react";
import LedgerModal from "./LedgerModal.jsx";

export default function FamilyUpdateBalanceModal({ record, onClose, onSave }) {
  const [value, setValue] = useState("");
  const [asOfDate, setAsOfDate] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!record) return;
    setValue(String(record.value ?? ""));
    setAsOfDate(record.asOfDate || new Date().toISOString().slice(0, 10));
    setError("");
  }, [record]);

  if (!record) return null;

  function handleSubmit(e) {
    e.preventDefault();
    const num = Number(value);
    if (!Number.isFinite(num) || num < 0) {
      setError("Enter a valid balance (0 or more).");
      return;
    }
    onSave(record.id, {
      value: num,
      asOfDate: asOfDate || new Date().toISOString().slice(0, 10),
    });
    onClose();
  }

  return (
    <LedgerModal onClose={onClose} labelledBy="update-balance-title" style={{ maxWidth: 400 }}>
      <div
        id="update-balance-title"
        style={{
          fontFamily: "'Fraunces', serif",
          fontSize: 18,
          fontWeight: 600,
          marginBottom: 6,
          color: "var(--ledger-text)",
        }}
      >
        Update balance
      </div>
      <p style={{ fontSize: 13, color: "var(--ledger-muted)", margin: "0 0 16px", lineHeight: 1.5 }}>
        {record.title}
        {record.identifier ? ` · ${record.identifier}` : ""}
      </p>
      <form onSubmit={handleSubmit}>
        <label style={labelStyle}>Balance (INR)</label>
        <input
          className="ledger-input"
          type="number"
          min="0"
          step="0.01"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          style={{ width: "100%", marginBottom: 12 }}
          autoFocus
        />
        <label style={labelStyle}>As of date</label>
        <input
          className="ledger-input"
          type="date"
          value={asOfDate}
          onChange={(e) => setAsOfDate(e.target.value)}
          style={{ width: "100%", marginBottom: 12 }}
        />
        {error && (
          <div style={{ fontSize: 13, color: "#A93B3B", marginBottom: 10 }}>{error}</div>
        )}
        <div style={{ display: "flex", gap: 10, marginTop: 8, flexWrap: "wrap" }}>
          <button type="submit" className="ledger-btn" style={{ padding: "10px 16px" }}>
            Save balance
          </button>
          <button
            type="button"
            className="ledger-btn ledger-btn-ghost"
            style={{
              textTransform: "none",
              letterSpacing: "normal",
              fontWeight: 500,
              padding: "10px 16px",
            }}
            onClick={onClose}
          >
            Cancel
          </button>
        </div>
      </form>
    </LedgerModal>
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