import React from "react";
import LedgerModal from "./LedgerModal.jsx";

const TITLE_ID = "confirm-delete-title";
const DESC_ID = "confirm-delete-desc";

export default function ConfirmDeleteModal({
  title = "Confirm delete",
  message,
  confirmLabel = "Delete",
  cancelLabel = "Cancel",
  onConfirm,
  onCancel,
  backdropZIndex = 110,
}) {
  return (
    <LedgerModal
      onClose={onCancel}
      labelledBy={TITLE_ID}
      describedBy={DESC_ID}
      style={{ maxWidth: 420 }}
      backdropZIndex={backdropZIndex}
    >
      <div
        id={TITLE_ID}
        style={{
          fontFamily: "'Fraunces', serif",
          fontSize: 18,
          fontWeight: 600,
          marginBottom: 10,
          color: "var(--ledger-text)",
        }}
      >
        {title}
      </div>
      <p
        id={DESC_ID}
        style={{
          fontSize: 14,
          color: "var(--ledger-muted)",
          lineHeight: 1.55,
          margin: "0 0 20px",
        }}
      >
        {message}
      </p>
      <div style={{ display: "flex", gap: 10, justifyContent: "flex-end", flexWrap: "wrap" }}>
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
          {cancelLabel}
        </button>
        <button
          type="button"
          className="ledger-btn"
          style={{
            padding: "10px 16px",
            background: "#A93B3B",
            borderColor: "#A93B3B",
          }}
          onClick={onConfirm}
        >
          {confirmLabel}
        </button>
      </div>
    </LedgerModal>
  );
}