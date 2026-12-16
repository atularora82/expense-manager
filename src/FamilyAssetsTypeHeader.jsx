import React from "react";
import { summarizeBucketRecords } from "./familyFinance.js";
import { formatAmountPlain } from "./familyAssetsDisplay.js";

export default function FamilyAssetsTypeHeader({ typeDef, records, showValues }) {
  const stats = summarizeBucketRecords(records);
  const isLiability = typeDef.side === "liability";
  const total = isLiability ? stats.liabilities : stats.assets;

  return (
    <div className="family-assets-type-header">
      <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
        <span
          style={{
            width: 10,
            height: 10,
            borderRadius: "50%",
            background: typeDef.color,
            flexShrink: 0,
          }}
        />
        <span style={{ fontSize: 14, fontWeight: 600, color: "var(--ledger-text)" }}>
          {typeDef.label}
        </span>
        <span style={{ fontSize: 12, color: "var(--ledger-muted)" }}>
          {records.length} account{records.length === 1 ? "" : "s"}
        </span>
      </div>
      <div
        style={{
          fontFamily: "'IBM Plex Mono', monospace",
          fontSize: 13,
          fontWeight: 600,
          color: isLiability ? "#A93B3B" : "#2F6B4F",
          flexShrink: 0,
        }}
      >
        {showValues ? (
          <>
            {isLiability ? "Owed " : "Total "}
            ₹{formatAmountPlain(total, true)}
          </>
        ) : (
          "••••••"
        )}
      </div>
    </div>
  );
}