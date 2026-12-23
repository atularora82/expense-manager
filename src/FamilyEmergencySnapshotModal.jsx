import React, { useEffect, useMemo, useState } from "react";
import LedgerModal from "./LedgerModal.jsx";
import { effectiveInterestRate } from "./familyAssetsDisplay.js";
import { buildFamilyEmergencySnapshotReport } from "./familyAssetsReport.js";

function fmtDate(iso) {
  if (!iso) return "—";
  const d = new Date(String(iso).slice(0, 10) + "T00:00:00");
  return d.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

const thClass = "family-assets-print-th";

function EmergencyLine({ item }) {
  const rate = effectiveInterestRate(item);
  return (
    <tr>
      <td className="family-assets-print-td">{item.title}</td>
      <td className="family-assets-print-td">{item.institution || "—"}</td>
      <td className="family-assets-print-td family-assets-print-td-mono">{item.identifier || "—"}</td>
      <td className="family-assets-print-td">{item.nominee || "—"}</td>
      <td className="family-assets-print-td">{fmtDate(item.maturityDate)}</td>
      <td className="family-assets-print-td">{rate ? `${rate}%` : "—"}</td>
      <td className="family-assets-print-td">{item.notes || "—"}</td>
    </tr>
  );
}

function OtherDetailLine({ item }) {
  return (
    <tr>
      <td className="family-assets-print-td">{item.categoryLabel}</td>
      <td className="family-assets-print-td">{item.title}</td>
      <td className="family-assets-print-td">{item.provider || "—"}</td>
      <td className="family-assets-print-td family-assets-print-td-mono">{item.reference || "—"}</td>
      <td className="family-assets-print-td">{item.contact || "—"}</td>
      <td className="family-assets-print-td">{item.billingCycle || "—"}</td>
      <td className="family-assets-print-td">{item.notes || "—"}</td>
    </tr>
  );
}

export default function FamilyEmergencySnapshotModal({ registry, onClose, onPrint }) {
  const [selectedMemberIds, setSelectedMemberIds] = useState(() =>
    registry.members.map((m) => m.id)
  );

  useEffect(() => {
    setSelectedMemberIds(registry.members.map((m) => m.id));
  }, [registry.members]);

  const report = useMemo(
    () => buildFamilyEmergencySnapshotReport(registry, { memberIds: selectedMemberIds }),
    [registry, selectedMemberIds]
  );

  const allSelected = selectedMemberIds.length >= registry.members.length;
  const noneSelected = selectedMemberIds.length === 0;

  function toggleMember(id) {
    setSelectedMemberIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  const scopeLabel = report.allMembersIncluded
    ? "Household"
    : `${report.memberCount} selected member${report.memberCount === 1 ? "" : "s"}`;

  const hasContent = report.members.length > 0 || report.otherDetails.length > 0;

  return (
    <LedgerModal
      onClose={onClose}
      className="family-assets-report-modal"
      style={{ maxWidth: 960, width: "95vw", maxHeight: "90vh", overflow: "auto" }}
      labelledBy="family-emergency-snapshot-title"
    >
      <div className="family-assets-print">
        <div
          id="family-emergency-snapshot-title"
          style={{
            fontFamily: "'Fraunces', serif",
            fontSize: 22,
            fontWeight: 600,
            marginBottom: 4,
          }}
        >
          Family emergency details summary snapshot
        </div>
        <p
          className="family-assets-print-meta"
          style={{ margin: "0 0 14px", lineHeight: 1.55, maxWidth: 640 }}
        >
          Account and contact details for emergencies or handoff to family —{" "}
          <strong>balances and net worth are not included</strong>.
        </p>
        <div className="family-assets-print-meta" style={{ marginBottom: 14 }}>
          {scopeLabel} · {report.recordCount} holding{report.recordCount === 1 ? "" : "s"}
          {report.otherDetailCount > 0 &&
            ` · ${report.otherDetailCount} household service${report.otherDetailCount === 1 ? "" : "s"}`}
          {" · "}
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
                  onClick={() => setSelectedMemberIds(registry.members.map((m) => m.id))}
                  disabled={allSelected}
                >
                  Select all
                </button>
                <button
                  type="button"
                  className="family-assets-action"
                  onClick={() => setSelectedMemberIds([])}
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
                Select at least one member to print holdings.
              </p>
            )}
          </div>
        )}

        {report.otherDetails.length > 0 && (
          <section style={{ marginBottom: 26, pageBreakInside: "avoid" }}>
            <div className="family-assets-print-section-label" style={{ marginBottom: 6 }}>
              Household other details
              <span className="family-assets-print-section-detail">
                {" "}
                · {report.otherDetails.length} item{report.otherDetails.length === 1 ? "" : "s"}
              </span>
            </div>
            <table className="family-assets-print-table">
              <thead>
                <tr>
                  <th className={thClass}>Category</th>
                  <th className={thClass}>Service</th>
                  <th className={thClass}>Provider</th>
                  <th className={thClass}>Account / ref</th>
                  <th className={thClass}>Contact</th>
                  <th className={thClass}>Billing</th>
                  <th className={thClass}>Notes</th>
                </tr>
              </thead>
              <tbody>
                {report.otherDetails.map((item) => (
                  <OtherDetailLine key={item.id} item={item} />
                ))}
              </tbody>
            </table>
          </section>
        )}

        {report.members.length === 0 ? (
          report.otherDetails.length === 0 && (
            <p className="family-assets-print-meta">No holdings or services to include.</p>
          )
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
              </div>

              {block.typeSections.map((section) => (
                <div key={section.typeId} style={{ marginBottom: 16 }}>
                  <div className="family-assets-print-section-label" style={{ marginBottom: 6 }}>
                    {section.label}{" "}
                    <span className="family-assets-print-section-detail">
                      · {section.count} account{section.count === 1 ? "" : "s"}
                    </span>
                  </div>
                  <table className="family-assets-print-table">
                    <thead>
                      <tr>
                        <th className={thClass}>Name / description</th>
                        <th className={thClass}>Bank / provider</th>
                        <th className={thClass}>Account / ref</th>
                        <th className={thClass}>Nominee</th>
                        <th className={thClass}>Maturity</th>
                        <th className={thClass}>Rate</th>
                        <th className={thClass}>Notes</th>
                      </tr>
                    </thead>
                    <tbody>
                      {section.items.map((item) => (
                        <EmergencyLine key={item.id} item={item} />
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
          disabled={!hasContent || (registry.members.length > 0 && noneSelected)}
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