import React, { useEffect, useState } from "react";
import { FINANCE_RECORD_TYPES } from "./familyFinance.js";
import LedgerModal from "./LedgerModal.jsx";

const labelStyle = {
  fontSize: 11,
  fontWeight: 600,
  color: "var(--ledger-muted)",
  textTransform: "uppercase",
  letterSpacing: "0.06em",
  display: "block",
  marginBottom: 5,
};

const emptyForm = {
  formMemberId: "",
  type: "bank",
  title: "",
  institution: "",
  value: "",
  identifier: "",
  maturityDate: "",
  notes: "",
};

export default function FamilyAddHoldingModal({
  open,
  onClose,
  members,
  defaultMemberId,
  onAddRecord,
}) {
  const [form, setForm] = useState(emptyForm);

  useEffect(() => {
    if (!open) return;
    const memberId = defaultMemberId || members[0]?.id || "";
    setForm({
      ...emptyForm,
      formMemberId: memberId,
    });
  }, [open, defaultMemberId, members]);

  if (!open) return null;

  function updateField(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  function handleSubmit(e) {
    e.preventDefault();
    const ok = onAddRecord({
      memberId: form.formMemberId,
      type: form.type,
      title: form.title,
      institution: form.institution,
      value: form.value,
      identifier: form.identifier,
      maturityDate: form.maturityDate || null,
      notes: form.notes,
    });
    if (ok) onClose();
  }

  return (
    <LedgerModal
      onClose={onClose}
      style={{ maxWidth: 640, width: "95vw" }}
      labelledBy="add-holding-title"
    >
      <div
        id="add-holding-title"
        style={{
          fontFamily: "'Fraunces', serif",
          fontSize: 18,
          fontWeight: 600,
          marginBottom: 8,
        }}
      >
        Add holding
      </div>
      <p style={{ fontSize: 13, color: "var(--ledger-muted)", marginBottom: 16, lineHeight: 1.45 }}>
        Add an asset or liability snapshot for a household member.
      </p>
      <form onSubmit={handleSubmit}>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: 10,
            alignItems: "end",
          }}
          className="family-finance-form-grid"
        >
          {members.length > 1 && (
            <div style={{ gridColumn: "1 / -1" }}>
              <label style={labelStyle}>Member</label>
              <select
                className="ledger-select"
                value={form.formMemberId}
                onChange={(e) => updateField("formMemberId", e.target.value)}
              >
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </div>
          )}
          <div style={{ gridColumn: "1 / -1" }}>
            <label style={labelStyle}>Type</label>
            <select
              className="ledger-select"
              value={form.type}
              onChange={(e) => updateField("type", e.target.value)}
            >
              <optgroup label="Assets">
                {FINANCE_RECORD_TYPES.filter((t) => t.side === "asset").map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </optgroup>
              <optgroup label="Liabilities">
                {FINANCE_RECORD_TYPES.filter((t) => t.side === "liability").map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </optgroup>
            </select>
          </div>
          <div style={{ gridColumn: "1 / -1" }}>
            <label style={labelStyle}>Name / description</label>
            <input
              className="ledger-input"
              value={form.title}
              onChange={(e) => updateField("title", e.target.value)}
              placeholder="HDFC Savings, LIC Jeevan…"
              required
            />
          </div>
          <div>
            <label style={labelStyle}>Current value</label>
            <input
              className="ledger-input"
              type="number"
              step="1"
              value={form.value}
              onChange={(e) => updateField("value", e.target.value)}
              required
            />
          </div>
          <div>
            <label style={labelStyle}>Bank / provider</label>
            <input
              className="ledger-input"
              value={form.institution}
              onChange={(e) => updateField("institution", e.target.value)}
              placeholder="Optional"
            />
          </div>
          <div>
            <label style={labelStyle}>Account / policy ref</label>
            <input
              className="ledger-input"
              value={form.identifier}
              onChange={(e) => updateField("identifier", e.target.value)}
              placeholder="Last 4 digits, folio…"
            />
          </div>
          <div>
            <label style={labelStyle}>Maturity (assets)</label>
            <input
              className="ledger-input"
              type="date"
              value={form.maturityDate}
              onChange={(e) => updateField("maturityDate", e.target.value)}
            />
          </div>
          <div style={{ gridColumn: "1 / -1" }}>
            <label style={labelStyle}>Notes</label>
            <input
              className="ledger-input"
              value={form.notes}
              onChange={(e) => updateField("notes", e.target.value)}
              placeholder="Optional"
            />
          </div>
        </div>
        <div style={{ display: "flex", gap: 10, marginTop: 18, flexWrap: "wrap" }}>
          <button type="submit" className="ledger-btn" style={{ padding: "10px 16px" }}>
            Save record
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