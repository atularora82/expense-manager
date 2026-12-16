import React, { createContext, useCallback, useContext, useState } from "react";
import ConfirmDeleteModal from "./ConfirmDeleteModal.jsx";

const ConfirmDeleteContext = createContext(null);

export function ConfirmDeleteProvider({ children }) {
  const [pending, setPending] = useState(null);

  const confirmDelete = useCallback((options) => {
    setPending(options);
  }, []);

  const handleCancel = useCallback(() => setPending(null), []);

  const handleConfirm = useCallback(() => {
    setPending((current) => {
      if (current?.onConfirm) current.onConfirm();
      return null;
    });
  }, []);

  return (
    <ConfirmDeleteContext.Provider value={confirmDelete}>
      {children}
      {pending && (
        <ConfirmDeleteModal
          title={pending.title}
          message={pending.message}
          confirmLabel={pending.confirmLabel}
          cancelLabel={pending.cancelLabel}
          onConfirm={handleConfirm}
          onCancel={handleCancel}
        />
      )}
    </ConfirmDeleteContext.Provider>
  );
}

export function useConfirmDelete() {
  const ctx = useContext(ConfirmDeleteContext);
  if (!ctx) {
    throw new Error("useConfirmDelete must be used within ConfirmDeleteProvider");
  }
  return ctx;
}