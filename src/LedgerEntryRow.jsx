import React, { useEffect, useId, useRef, useState } from "react";
import { useConfirmDelete } from "./ConfirmDeleteProvider.jsx";

export default function LedgerEntryRow({
  entry: en,
  cat,
  isFirst,
  showBulkSelect,
  isSelected,
  onToggleSelect,
  fmtDateFull,
  fmtMoney,
  accountLabel,
  accounts,
  onToggleHidden,
  onSplit,
  onEdit,
  onDelete,
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);
  const menuId = useId();
  const confirmDelete = useConfirmDelete();

  useEffect(() => {
    if (!menuOpen) return;
    function onDocClick(e) {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, [menuOpen]);

  const isIncome = en.type === "income";
  const isInvestment = en.type === "investment";
  const amountColor = isIncome
    ? "#2F6B4F"
    : isInvestment
    ? "#4A5A91"
    : "var(--ledger-text)";
  const amountPrefix = isIncome ? "+" : isInvestment ? "↗" : "-";
  const amountText = `${amountPrefix}${fmtMoney(en.amount)}`;

  const actionItems = [
    {
      label: en.hidden ? "Unhide" : "Hide",
      onClick: () => onToggleHidden(en.id),
      color: en.hidden ? "#3C6E91" : "var(--ledger-muted)",
    },
    { label: "Split", onClick: () => onSplit(en), color: "#8B5E34" },
    { label: "Edit", onClick: () => onEdit(en) },
    {
      label: "Delete",
      onClick: () =>
        confirmDelete({
          title: "Delete transaction?",
          message: `“${en.description}” will be permanently removed from the ledger.`,
          onConfirm: () => onDelete(en.id),
        }),
      danger: true,
    },
  ];

  function runAction(item) {
    setMenuOpen(false);
    item.onClick();
  }

  return (
    <div
      className="ledger-entry-row row-hover"
      style={{
        borderTop: isFirst ? "none" : "1px dashed var(--ledger-border-light)",
        opacity: en.hidden ? 0.65 : 1,
        background: isSelected ? "#F0EBDD" : en.hidden ? "#FAF7F0" : undefined,
      }}
    >
      {showBulkSelect && (
        <div className="ledger-entry-bulk">
          <input
            type="checkbox"
            className="import-preview-check"
            checked={isSelected}
            onChange={() => onToggleSelect(en.id)}
            aria-label={`Select ${en.description}`}
          />
        </div>
      )}

      <div className="ledger-entry-date">
        <div>{fmtDateFull(en.date)}</div>
        {en.recordedAt && en.date !== en.recordedAt.slice(0, 10) && (
          <div className="ledger-entry-logged">
            Logged {fmtDateFull(en.recordedAt.slice(0, 10))}
          </div>
        )}
      </div>

      <div className="ledger-entry-secondary">
        <div className="ledger-entry-details">
          <div className="ledger-entry-desc">{en.description}</div>
          {en.hidden && (
            <div className="ledger-entry-meta">Hidden from totals &amp; reports</div>
          )}
          {en.label && (
            <div className="ledger-entry-meta ledger-entry-meta-label">{en.label}</div>
          )}
          {en.splitGroupId && (
            <div className="ledger-entry-meta ledger-entry-meta-split">
              Split entry
              {en.description.includes(" — ") && (
                <span className="ledger-entry-meta-muted">
                  {" "}
                  · {en.description.slice(en.description.indexOf(" — ") + 3)}
                </span>
              )}
            </div>
          )}
          {en.accountId && accountLabel(accounts, en.accountId) && (
            <div className="ledger-entry-meta">{accountLabel(accounts, en.accountId)}</div>
          )}
        </div>
        {cat && (
          <span
            className="cat-stamp ledger-entry-cat"
            style={{ color: cat.color, borderColor: cat.color }}
          >
            {cat.label}
          </span>
        )}
      </div>

      <div className="ledger-entry-amount" style={{ color: amountColor }}>
        {amountText}
      </div>

      <div className="ledger-entry-actions-wrap" ref={menuRef}>
        <div className="ledger-entry-actions-inline">
          {actionItems.map((item) => (
            <button
              key={item.label}
              type="button"
              className="ledger-entry-action-btn"
              style={
                item.danger ? { color: "#A93B3B" } : item.color ? { color: item.color } : undefined
              }
              onClick={() => runAction(item)}
            >
              {item.label}
            </button>
          ))}
        </div>
        <button
          type="button"
          className="ledger-entry-actions-menu-btn ledger-btn ledger-btn-ghost"
          aria-expanded={menuOpen}
          aria-haspopup="menu"
          aria-controls={menuId}
          aria-label="Entry actions"
          onClick={() => setMenuOpen((v) => !v)}
        >
          ⋮
        </button>
        {menuOpen && (
          <div id={menuId} role="menu" className="ledger-entry-actions-menu">
            {actionItems.map((item) => (
              <button
                key={item.label}
                type="button"
                role="menuitem"
                className="ledger-entry-actions-menu-item"
                style={
                  item.danger ? { color: "#A93B3B" } : item.color ? { color: item.color } : undefined
                }
                onClick={() => runAction(item)}
              >
                {item.label}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}