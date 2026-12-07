import React from "react";

export default function LedgerTabPanel({ tabId, activeTab, when = true, children }) {
  if (activeTab !== tabId || !when) return null;

  return (
    <div
      id={`ledger-tabpanel-${tabId}`}
      role="tabpanel"
      aria-labelledby={`ledger-tab-${tabId}`}
    >
      {children}
    </div>
  );
}