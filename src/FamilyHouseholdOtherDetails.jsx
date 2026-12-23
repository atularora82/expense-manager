import React, { useState } from "react";
import LedgerModal from "./LedgerModal.jsx";
import {
  HOUSEHOLD_OTHER_DETAIL_CATEGORIES,
  householdOtherDetailCategoryLabel,
  householdOtherDetailFieldsFromForm,
} from "./familyFinance.js";
import { useConfirmDelete } from "./ConfirmDeleteProvider.jsx";
import FamilyAssetsActionsMenu from "./FamilyAssetsActionsMenu.jsx";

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
  category: "mobile_postpaid",
  title: "",
  provider: "",
  reference: "",
  contact: "",
  billingCycle: "",
  notes: "",
};

function formFromDetail(detail) {
  return {
    category: detail.category || "other",
    title: detail.title || "",
    provider: detail.provider || "",
    reference: detail.reference || "",
    contact: detail.contact || "",
    billingCycle: detail.billingCycle || "",
    notes: detail.notes || "",
  };
}

function OtherDetailForm({ initial, onSave, onCancel, title }) {
  const [form, setForm] = useState(initial);

  function update(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  function handleSubmit(e) {
    e.preventDefault();
    const fields = householdOtherDetailFieldsFromForm(form);
    if (!fields) return;
    onSave(fields);
  }

  return (
    <LedgerModal
      onClose={onCancel}
      style={{ maxWidth: 560, width: "95vw" }}
      labelledBy="other-detail-modal-title"
    >
      <div
        id="other-detail-modal-title"
        style={{
          fontFamily: "'Fraunces', serif",
          fontSize: 18,
          fontWeight: 600,
          marginBottom: 12,
        }}
      >
        {title}
      </div>
      <form onSubmit={handleSubmit}>
        <div style={{ display: "grid", gap: 10 }}>
          <div>
            <label style={labelStyle}>Category</label>
            <select
              className="ledger-select"
              value={form.category}
              onChange={(e) => update("category", e.target.value)}
            >
              {HOUSEHOLD_OTHER_DETAIL_CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label style={labelStyle}>Service name</label>
            <input
              className="ledger-input"
              value={form.title}
              onChange={(e) => update("title", e.target.value)}
              placeholder="Jio postpaid, ACT Fibre, Indane LPG…"
              required
            />
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
            <div>
              <label style={labelStyle}>Provider / company</label>
              <input
                className="ledger-input"
                value={form.provider}
                onChange={(e) => update("provider", e.target.value)}
                placeholder="Optional"
              />
            </div>
            <div>
              <label style={labelStyle}>Account / consumer no.</label>
              <input
                className="ledger-input"
                value={form.reference}
                onChange={(e) => update("reference", e.target.value)}
                placeholder="Mobile, CA no., vehicle no…"
              />
            </div>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
            <div>
              <label style={labelStyle}>Contact / helpline</label>
              <input
                className="ledger-input"
                value={form.contact}
                onChange={(e) => update("contact", e.target.value)}
                placeholder="Phone, email"
              />
            </div>
            <div>
              <label style={labelStyle}>Billing cycle</label>
              <input
                className="ledger-input"
                value={form.billingCycle}
                onChange={(e) => update("billingCycle", e.target.value)}
                placeholder="Monthly, quarterly…"
              />
            </div>
          </div>
          <div>
            <label style={labelStyle}>Notes</label>
            <input
              className="ledger-input"
              value={form.notes}
              onChange={(e) => update("notes", e.target.value)}
              placeholder="Plan, due date, login hint (no passwords)"
            />
          </div>
        </div>
        <div style={{ display: "flex", gap: 10, marginTop: 18, flexWrap: "wrap" }}>
          <button type="submit" className="ledger-btn" style={{ padding: "10px 16px" }}>
            Save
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
            onClick={onCancel}
          >
            Cancel
          </button>
        </div>
      </form>
    </LedgerModal>
  );
}

export default function FamilyHouseholdOtherDetails({
  otherDetails,
  onAdd,
  onUpdate,
  onRemove,
}) {
  const confirmDelete = useConfirmDelete();
  const [addOpen, setAddOpen] = useState(false);
  const [editId, setEditId] = useState(null);

  const editDetail = editId ? otherDetails.find((d) => d.id === editId) : null;

  function confirmRemove(detail) {
    confirmDelete({
      title: "Remove entry?",
      message: `Remove “${detail.title}” from household other details?`,
      confirmLabel: "Remove",
      onConfirm: () => onRemove(detail.id),
    });
  }

  return (
    <div style={{ marginBottom: 22 }}>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 12,
          flexWrap: "wrap",
          marginBottom: 10,
        }}
      >
        <div>
          <div
            style={{
              fontFamily: "'Fraunces', serif",
              fontSize: 16,
              fontWeight: 600,
              marginBottom: 4,
            }}
          >
            Other details
          </div>
          <div style={{ fontSize: 12, color: "var(--ledger-muted)", lineHeight: 1.45 }}>
            Utilities, subscriptions, and vehicles — reference info for the whole household
            (included in emergency snapshot).
          </div>
        </div>
        <button
          type="button"
          className="ledger-btn ledger-btn-ghost"
          style={{
            textTransform: "none",
            letterSpacing: "normal",
            fontWeight: 600,
            padding: "8px 12px",
          }}
          onClick={() => setAddOpen(true)}
        >
          + Add entry
        </button>
      </div>

      {otherDetails.length === 0 ? (
        <div
          style={{
            fontSize: 13,
            color: "var(--ledger-muted)",
            border: "1px dashed var(--ledger-border)",
            borderRadius: 6,
            padding: 14,
          }}
        >
          No entries yet. Add post-paid mobile, broadband, gas, electricity, vehicle RC, and similar
          details.
        </div>
      ) : (
        <div className="family-assets-table-wrap">
          <table
            className="family-assets-table family-assets-table--other-details"
            style={{ width: 920, minWidth: 920 }}
          >
            <colgroup>
              <col style={{ width: 128 }} />
              <col style={{ width: 160 }} />
              <col style={{ width: 140 }} />
              <col style={{ width: 140 }} />
              <col style={{ width: 120 }} />
              <col style={{ width: 100 }} />
              <col style={{ width: 52 }} />
            </colgroup>
            <thead>
              <tr>
                <th className="family-assets-th">Category</th>
                <th className="family-assets-th">Service</th>
                <th className="family-assets-th">Provider</th>
                <th className="family-assets-th">Account / ref</th>
                <th className="family-assets-th">Contact</th>
                <th className="family-assets-th">Billing</th>
                <th className="family-assets-th family-assets-th-actions"> </th>
              </tr>
            </thead>
            <tbody>
              {[...otherDetails]
                .sort(
                  (a, b) =>
                    householdOtherDetailCategoryLabel(a.category).localeCompare(
                      householdOtherDetailCategoryLabel(b.category)
                    ) || a.title.localeCompare(b.title)
                )
                .map((detail) => (
                  <tr key={detail.id}>
                    <td className="family-assets-td">
                      {householdOtherDetailCategoryLabel(detail.category)}
                    </td>
                    <td className="family-assets-td family-assets-td-title">{detail.title}</td>
                    <td className="family-assets-td">{detail.provider || "—"}</td>
                    <td className="family-assets-td family-assets-td-mono">
                      {detail.reference || "—"}
                    </td>
                    <td className="family-assets-td">{detail.contact || "—"}</td>
                    <td className="family-assets-td">{detail.billingCycle || "—"}</td>
                    <td className="family-assets-td family-assets-td-actions">
                      <FamilyAssetsActionsMenu
                        actions={[
                          { label: "Edit", onClick: () => setEditId(detail.id) },
                          {
                            label: "Remove",
                            onClick: () => confirmRemove(detail),
                            danger: true,
                          },
                        ]}
                      />
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      )}

      {addOpen && (
        <OtherDetailForm
          initial={emptyForm}
          title="Add household detail"
          onCancel={() => setAddOpen(false)}
          onSave={(fields) => {
            onAdd(fields);
            setAddOpen(false);
          }}
        />
      )}

      {editDetail && (
        <OtherDetailForm
          initial={formFromDetail(editDetail)}
          title="Edit household detail"
          onCancel={() => setEditId(null)}
          onSave={(fields) => {
            onUpdate(editDetail.id, fields);
            setEditId(null);
          }}
        />
      )}
    </div>
  );
}