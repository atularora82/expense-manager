import React, { useEffect, useMemo, useState } from "react";
import LedgerModal from "./LedgerModal.jsx";
import { buildFamilyAssetsPrintReport } from "./familyAssetsReport.js";

function fmtMoney(n) {
  const sign = n < 0 ? "-" : "";
  return (
    sign +
    "\u20B9" +
    Math.abs(n).toLocaleString("en-IN", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })
  );
}

function fmtDate(iso) {
  if (!iso) return "—";
  const d = new Date(String(iso).slice(0, 10) + "T00:00:00");
  return d.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function SummaryTile({ label, value, accent }) {
  return (
    <div
      style={{
        border: "1px solid var(--ledger-border-light)",
        borderRadius: 6,
        padding: "10px 12px",
        background: "var(--ledger-surface)",
      }}
    >
      <div
        style={{
          fontSize: 10,
          fontWeight: 600,
          textTransform: "uppercase",
          letterSpacing: "0.08em",
          color: "var(--ledger-muted)",
        }}
      >
        {label}
      </div>
      <div
        style={{
          fontFamily: "'IBM Plex Mono', monospace",
          fontSize: 15,
          fontWeight: 600,
          color: accent,
          marginTop: 4,
        }}
      >
        {value}
      </div>
    </div>
  );
}

function LineItem({ record, side }) {
  const amount = Math.abs(Number(record.value) || 0);
  return (
    <tr>
      <td style={cellStyle}>{record.title}</td>
      <td style={cellStyle}>{record.institution || "—"}</td>
      <td style={cellStyle}>{record.identifier || "—"}</td>
      <td style={cellStyle}>{fmtDate(record.maturityDate)}</td>
      <td style={cellStyle}>{fmtDate(record.asOfDate)}</td>
      <td style={{ ...cellStyle, textAlign: "right", fontFamily: "'IBM Plex Mono', monospace", fontWeight: 600 }}>
        {side === "liability" ? "-" : ""}
        {fmtMoney(amount)}
      </td>
    </tr>
  );
}

const cellStyle = {
  padding: "7px 8px",
  borderBottom: "1px solid var(--ledger-border-light)",
  fontSize: 12,
  verticalAlign: "top",
};

const thStyle = {
  ...cellStyle,
  fontSize: 10,
  fontWeight: 600,
  textTransform: "uppercase",
  letterSpacing: "0.06em",
  color: "var(--ledger-muted)",
  textAlign: "left",
  background: "var(--ledger-bg)",
};

export default function FamilyAssetsPrintModal({ registry, onClose, onPrint }) {
  const [selectedMemberIds, setSelectedMemberIds] = useState(() =>
    registry.members.map((m) => m.id)
  );

  useEffect(() => {
    setSelectedMemberIds(registry.members.map((m) => m.id));
  }, [registry.members]);

  const report = useMemo(
    () => buildFamilyAssetsPrintReport(registry, { memberIds: selectedMemberIds }),
    [registry, selectedMemberIds]
  );

  const allSelected = selectedMemberIds.length >= registry.members.length;
  const noneSelected = selectedMemberIds.length === 0;

  function toggleMember(id) {
    setSelectedMemberIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  function selectAllMembers() {
    setSelectedMemberIds(registry.members.map((m) => m.id));
  }

  function clearMembers() {
    setSelectedMemberIds([]);
  }

  const scopeLabel = report.allMembersIncluded
    ? "Household"
    : `${report.memberCount} selected member${report.memberCount === 1 ? "" : "s"}`;

  return (
    <LedgerModal
      onClose={onClose}
      className="family-assets-report-modal"
      style={{ maxWidth: 920, width: "95vw", maxHeight: "90vh", overflow: "auto" }}
      labelledBy="family-assets-report-title"
    >
      <div className="family-assets-print">
        <div
          id="family-assets-report-title"
          style={{
            fontFamily: "'Fraunces', serif",
            fontSize: 22,
            fontWeight: 600,
            marginBottom: 4,
          }}
        >
          Family assets summary
        </div>
        <div style={{ fontSize: 13, color: "var(--ledger-muted)", marginBottom: 14 }}>
          {scopeLabel} · {report.recordCount} holding{report.recordCount === 1 ? "" : "s"} ·
          Generated{" "}
          {new Date(report.generatedAt).toLocaleDateString("en-IN", {
            day: "numeric",
            month: "short",
            year: "numeric",
          })}
        </div>

        {registry.members.length > 0 && (
          <div
            className="family-assets-report-picker"
            style={{
              marginBottom: 18,
              padding: "12px 14px",
              border: "1px solid var(--ledger-border)",
              borderRadius: 6,
              background: "var(--ledger-bg)",
            }}
          >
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
              <div style={{ fontSize: 12, fontWeight: 600, color: "var(--ledger-text)" }}>
                Members to include
              </div>
              <div style={{ display: "flex", gap: 10, fontSize: 12 }}>
                <button
                  type="button"
                  className="family-assets-action"
                  onClick={selectAllMembers}
                  disabled={allSelected}
                >
                  Select all
                </button>
                <button
                  type="button"
                  className="family-assets-action"
                  onClick={clearMembers}
                  disabled={noneSelected}
                >
                  Clear
                </button>
              </div>
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "10px 18px" }}>
              {registry.members.map((member) => {
                const checked = selectedMemberIds.includes(member.id);
                const holdingCount = registry.records.filter((r) => r.memberId === member.id)
                  .length;
                return (
                  <label
                    key={member.id}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 8,
                      fontSize: 13,
                      color: "var(--ledger-text)",
                      cursor: "pointer",
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleMember(member.id)}
                    />
                    {member.name}
                    <span style={{ fontSize: 11, color: "var(--ledger-muted)" }}>
                      ({holdingCount})
                    </span>
                  </label>
                );
              })}
            </div>
            {noneSelected && (
              <p style={{ fontSize: 12, color: "#A93B3B", margin: "10px 0 0" }}>
                Select at least one member to print.
              </p>
            )}
          </div>
        )}

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))",
            gap: 10,
            marginBottom: 22,
          }}
        >
          <SummaryTile
            label="Total assets"
            value={fmtMoney(report.household.assets)}
            accent="#2F6B4F"
          />
          <SummaryTile
            label="Total liabilities"
            value={fmtMoney(report.household.liabilities)}
            accent="#A93B3B"
          />
          <SummaryTile
            label="Net worth"
            value={fmtMoney(report.household.netWorth)}
            accent={report.household.netWorth >= 0 ? "#3C6E91" : "#A93B3B"}
          />
        </div>

        {report.members.length === 0 ? (
          <p style={{ fontSize: 13, color: "var(--ledger-muted)" }}>
            No holdings to include in the report.
          </p>
        ) : (
          report.members.map((block) => (
            <section key={block.member.id} style={{ marginBottom: 26, pageBreakInside: "avoid" }}>
              <div
                style={{
                  borderBottom: "2px solid var(--ledger-text)",
                  paddingBottom: 8,
                  marginBottom: 14,
                }}
              >
                <h2
                  style={{
                    fontFamily: "'Fraunces', serif",
                    fontSize: 17,
                    fontWeight: 600,
                    margin: 0,
                  }}
                >
                  {block.member.name}
                </h2>
                <div style={{ fontSize: 12, color: "var(--ledger-muted)", marginTop: 4 }}>
                  Assets {fmtMoney(block.summary.assets)} · Liabilities{" "}
                  {fmtMoney(block.summary.liabilities)} · Net {fmtMoney(block.summary.netWorth)}
                </div>
              </div>

              {block.typeSections.map((section) => (
                <div key={section.typeId} style={{ marginBottom: 16 }}>
                  <div
                    style={{
                      fontSize: 11,
                      fontWeight: 600,
                      letterSpacing: "0.08em",
                      textTransform: "uppercase",
                      color: "var(--ledger-muted)",
                      marginBottom: 6,
                    }}
                  >
                    {section.label}{" "}
                    <span style={{ fontWeight: 400, textTransform: "none", letterSpacing: 0 }}>
                      · {section.count} item{section.count === 1 ? "" : "s"} · Subtotal{" "}
                      {section.side === "liability" ? "-" : ""}
                      {fmtMoney(section.total)}
                    </span>
                  </div>
                  <table
                    style={{
                      width: "100%",
                      borderCollapse: "collapse",
                      border: "1px solid var(--ledger-border-light)",
                    }}
                  >
                    <thead>
                      <tr>
                        <th style={thStyle}>Name</th>
                        <th style={thStyle}>Institution</th>
                        <th style={thStyle}>Reference</th>
                        <th style={thStyle}>Maturity</th>
                        <th style={thStyle}>As of</th>
                        <th style={{ ...thStyle, textAlign: "right" }}>Value</th>
                      </tr>
                    </thead>
                    <tbody>
                      {section.items.map((record) => (
                        <LineItem key={record.id} record={record} side={section.side} />
                      ))}
                    </tbody>
                  </table>
                </div>
              ))}
            </section>
          ))
        )}
      </div>

      <div
        style={{ display: "flex", gap: 10, marginTop: 20 }}
        className="family-assets-report-actions"
      >
        <button
          type="button"
          className="ledger-btn"
          onClick={onPrint}
          disabled={report.members.length === 0 || noneSelected}
        >
          Print / Save PDF
        </button>
        <button type="button" className="ledger-btn ledger-btn-ghost" onClick={onClose}>
          Close
        </button>
      </div>
    </LedgerModal>
  );
}