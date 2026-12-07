import React from "react";

export const LEDGER_TABS = [
  { id: "overview", label: "Overview" },
  { id: "transactions", label: "Transactions" },
  { id: "plan", label: "Plan" },
  { id: "family", label: "Family assets" },
  { id: "settings", label: "Settings" },
];

export default function LedgerTabBar({ activeTab, onChange }) {
  function focusTab(tabId) {
    onChange(tabId);
    requestAnimationFrame(() => {
      document.getElementById(`ledger-tab-${tabId}`)?.focus();
    });
  }

  function handleKeyDown(e) {
    const index = LEDGER_TABS.findIndex((tab) => tab.id === activeTab);
    if (index < 0) return;

    let nextIndex = null;
    if (e.key === "ArrowRight") nextIndex = (index + 1) % LEDGER_TABS.length;
    else if (e.key === "ArrowLeft") {
      nextIndex = (index - 1 + LEDGER_TABS.length) % LEDGER_TABS.length;
    } else if (e.key === "Home") nextIndex = 0;
    else if (e.key === "End") nextIndex = LEDGER_TABS.length - 1;

    if (nextIndex === null) return;
    e.preventDefault();
    focusTab(LEDGER_TABS[nextIndex].id);
  }

  return (
    <div
      role="tablist"
      aria-label="Main sections"
      className="ledger-tab-nav"
      onKeyDown={handleKeyDown}
      style={{
        display: "flex",
        gap: 4,
        flexWrap: "wrap",
        width: "100%",
      }}
    >
      {LEDGER_TABS.map((tab) => {
        const selected = activeTab === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            id={`ledger-tab-${tab.id}`}
            aria-selected={selected}
            aria-controls={`ledger-tabpanel-${tab.id}`}
            tabIndex={selected ? 0 : -1}
            className={`seg-btn ledger-tab-btn${selected ? " active" : ""}`}
            onClick={() => onChange(tab.id)}
          >
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}