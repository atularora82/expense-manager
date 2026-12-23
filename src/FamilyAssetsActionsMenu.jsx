import React, { useEffect, useId, useRef, useState } from "react";

export function holdingRowActions({
  record,
  onEditRecord,
  onCloneRecord,
  onUpdateBalanceRecord,
  onRemoveRecord,
}) {
  const actions = [{ label: "Edit", onClick: () => onEditRecord(record) }];
  if (onCloneRecord) {
    actions.push({ label: "Clone", onClick: () => onCloneRecord(record) });
  }
  if (onUpdateBalanceRecord) {
    actions.push({
      label: "Update balance",
      onClick: () => onUpdateBalanceRecord(record),
    });
  }
  actions.push({
    label: "Remove",
    onClick: () => onRemoveRecord(record.id),
    danger: true,
  });
  return actions;
}

/**
 * @param {{ label: string, onClick: () => void, danger?: boolean }[]} actions
 */
export default function FamilyAssetsActionsMenu({ actions, align = "right" }) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return;
    function onDoc(e) {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false);
    }
    function onKey(e) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (!actions?.length) return null;

  return (
    <div
      className={`family-assets-actions-menu family-assets-actions-menu--${align}`}
      ref={wrapRef}
    >
      <button
        type="button"
        className="family-assets-actions-menu-trigger"
        aria-expanded={open}
        aria-haspopup="menu"
        aria-controls={menuId}
        onClick={() => setOpen((v) => !v)}
        aria-label="Actions"
      >
        <span className="family-assets-actions-menu-burger" aria-hidden="true">
          <span />
          <span />
          <span />
        </span>
      </button>
      {open && (
        <div id={menuId} className="family-assets-actions-menu-panel" role="menu">
          {actions.map((action) => (
            <button
              key={action.label}
              type="button"
              role="menuitem"
              className={`family-assets-actions-menu-item${
                action.danger ? " family-assets-actions-menu-item--danger" : ""
              }`}
              onClick={() => {
                setOpen(false);
                action.onClick();
              }}
            >
              {action.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}