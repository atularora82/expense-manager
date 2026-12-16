import React, { useRef } from "react";
import { useModalA11y } from "./useModalA11y.js";

export default function LedgerModal({
  onClose,
  closeOnBackdrop = true,
  className = "",
  style,
  labelledBy,
  describedBy,
  backdropZIndex = 100,
  children,
}) {
  const dialogRef = useRef(null);
  useModalA11y(dialogRef, onClose, Boolean(onClose));

  function handleBackdropClick() {
    if (closeOnBackdrop) onClose();
  }

  return (
    <div
      className="ledger-modal-backdrop"
      role="presentation"
      style={{ zIndex: backdropZIndex }}
      onClick={handleBackdropClick}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        aria-describedby={describedBy}
        tabIndex={-1}
        className={["ledger-modal", className].filter(Boolean).join(" ")}
        style={style}
        onClick={(e) => e.stopPropagation()}
      >
        {children}
      </div>
    </div>
  );
}