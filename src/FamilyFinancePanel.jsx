import React, { useEffect, useMemo, useState } from "react";
import {
  HOUSEHOLD_VIEW_ID,
  financeRecordTypeMap,
  memberLabel,
  MATURITY_ALERT_DAYS,
  listMaturingRecords,
  summarizeFamilyFinance,
} from "./familyFinance.js";
import FamilyFinanceBulkImport from "./FamilyFinanceBulkImport.jsx";
import FamilyAssetsPrintModal from "./FamilyAssetsPrintModal.jsx";
import FamilyEmergencySnapshotModal from "./FamilyEmergencySnapshotModal.jsx";
import FamilyAddHoldingModal from "./FamilyAddHoldingModal.jsx";
import FamilyHouseholdOtherDetails from "./FamilyHouseholdOtherDetails.jsx";
import FamilyAssetsGroupedView from "./FamilyAssetsGroupedView.jsx";
import { useConfirmDelete } from "./ConfirmDeleteProvider.jsx";
import FamilyUpdateBalanceModal from "./FamilyUpdateBalanceModal.jsx";
import { readGridBalancesPref, writeGridBalancesPref } from "./familyAssetsLock.js";

const MASKED_MONEY = "••••••";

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

function displayMoney(amount, showValues) {
  return showValues ? fmtMoney(amount) : MASKED_MONEY;
}

const labelStyle = {
  fontSize: 11,
  fontWeight: 600,
  color: "var(--ledger-muted)",
  textTransform: "uppercase",
  letterSpacing: "0.06em",
  display: "block",
  marginBottom: 5,
};

function SummaryCard({ label, amount, tone, showValues, className = "" }) {
  return (
    <div
      className={className}
      style={{
        border: "1px solid var(--ledger-border)",
        borderRadius: 6,
        padding: "12px 14px",
        background: "var(--ledger-surface)",
        height: "100%",
        boxSizing: "border-box",
      }}
    >
      <div style={{ fontSize: 11, fontWeight: 600, color: "var(--ledger-muted)", marginBottom: 6 }}>
        {label}
      </div>
      <div
        style={{
          fontFamily: "'IBM Plex Mono', monospace",
          fontSize: 17,
          fontWeight: 600,
          color: tone,
        }}
      >
        {displayMoney(amount, showValues)}
      </div>
    </div>
  );
}

function formatMaturityLabel(isoDate) {
  const d = new Date(isoDate + "T00:00:00");
  return d.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function daysUntilLabel(days) {
  if (days === 0) return "Matures today";
  if (days === 1) return "Matures tomorrow";
  return `Matures in ${days} days`;
}

function MaturingSoonAlert({ items, registry, showMemberNames, showValues }) {
  if (items.length === 0) return null;

  return (
    <div
      style={{
        marginBottom: 16,
        border: "1px solid #E4C88A",
        borderRadius: 8,
        background: "#FBF6EA",
        overflow: "hidden",
      }}
    >
      <div
        style={{
          padding: "10px 14px",
          borderBottom: "1px dashed #E4C88A",
          fontSize: 11,
          fontWeight: 600,
          letterSpacing: "0.08em",
          textTransform: "uppercase",
          color: "#8B5E34",
        }}
      >
        Maturing in the next {MATURITY_ALERT_DAYS} days
      </div>
      <ul style={{ listStyle: "none", margin: 0, padding: "6px 0" }}>
        {items.map(({ record, maturityDate, daysUntil }) => {
          const typeInfo = financeRecordTypeMap[record.type] || financeRecordTypeMap.bank;
          return (
            <li
              key={record.id}
              style={{
                display: "flex",
                flexWrap: "wrap",
                gap: 8,
                alignItems: "baseline",
                justifyContent: "space-between",
                padding: "10px 14px",
                borderTop: "1px dashed #EDE4CE",
              }}
            >
              <div style={{ flex: 1, minWidth: 160 }}>
                <div style={{ fontSize: 13.5, fontWeight: 600, color: "var(--ledger-text)" }}>
                  {record.title}
                </div>
                <div style={{ fontSize: 12, color: "var(--ledger-muted)", marginTop: 2 }}>
                  {typeInfo.label}
                  {showMemberNames && memberLabel(registry, record.memberId) && (
                    <span> · {memberLabel(registry, record.memberId)}</span>
                  )}
                  {record.institution && <span> · {record.institution}</span>}
                </div>
                <div style={{ fontSize: 12, color: "#8B5E34", marginTop: 4, fontWeight: 500 }}>
                  {daysUntilLabel(daysUntil)} · {formatMaturityLabel(maturityDate)}
                </div>
              </div>
              <div
                style={{
                  fontFamily: "'IBM Plex Mono', monospace",
                  fontSize: 13,
                  fontWeight: 600,
                  color: "#2F6B4F",
                  flexShrink: 0,
                }}
              >
                {displayMoney(Math.abs(record.value), showValues)}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function CollapseHeader({ title, meta, open, onToggle }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      style={{
        width: "100%",
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        gap: 12,
        padding: "10px 12px",
        background: "var(--ledger-fill)",
        border: "1px solid var(--ledger-border)",
        borderRadius: 6,
        cursor: "pointer",
        textAlign: "left",
      }}
    >
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 13.5, fontWeight: 600, color: "var(--ledger-text)" }}>{title}</div>
        {meta && (
          <div style={{ fontSize: 12, color: "var(--ledger-muted)", marginTop: 2 }}>{meta}</div>
        )}
      </div>
      <span style={{ fontSize: 12, color: "var(--ledger-muted)", flexShrink: 0 }}>
        {open ? "Hide" : "Show"}
      </span>
    </button>
  );
}

function MemberHoldingsView({
  registry,
  records,
  showMemberColumn,
  onRemoveRecord,
  onEditRecord,
  onUpdateBalanceRecord,
  onCloneRecord,
  showValues,
  showGridBalances,
  onToggleGridBalances,
}) {
  return (
    <FamilyAssetsGroupedView
      registry={registry}
      records={records}
      showMemberColumn={showMemberColumn}
      showValues={showValues}
      showGridBalances={showGridBalances}
      onToggleGridBalances={onToggleGridBalances}
      onEditRecord={onEditRecord}
      onRemoveRecord={onRemoveRecord}
      onUpdateBalanceRecord={onUpdateBalanceRecord}
      onCloneRecord={onCloneRecord}
    />
  );
}

export default function FamilyFinancePanel({
  registry,
  onAddMember,
  onRemoveMember,
  onAddRecord,
  onUpdateRecord,
  onRemoveRecord,
  onBulkImportRegistry,
  onAddOtherDetail,
  onUpdateOtherDetail,
  onRemoveOtherDetail,
}) {
  const [memberName, setMemberName] = useState("");
  const [viewMemberId, setViewMemberId] = useState(null);

  const [showManageMembers, setShowManageMembers] = useState(false);
  const [showAddHoldingModal, setShowAddHoldingModal] = useState(false);
  const [editRecord, setEditRecord] = useState(null);
  const [showBulkUpload, setShowBulkUpload] = useState(false);
  const [showValues, setShowValues] = useState(false);
  const [showGridBalances, setShowGridBalances] = useState(() => readGridBalancesPref());
  const [showPrintReport, setShowPrintReport] = useState(false);
  const [showEmergencySnapshot, setShowEmergencySnapshot] = useState(false);
  const [balanceUpdateRecord, setBalanceUpdateRecord] = useState(null);
  const [cloneRecord, setCloneRecord] = useState(null);
  const confirmDelete = useConfirmDelete();

  function startClone(record) {
    setEditRecord(null);
    setCloneRecord(record);
  }

  function startEdit(record) {
    setCloneRecord(null);
    setEditRecord(record);
  }

  useEffect(() => {
    writeGridBalancesPref(showGridBalances);
  }, [showGridBalances]);

  function confirmRemoveRecord(id) {
    const record = registry.records.find((r) => r.id === id);
    confirmDelete({
      title: "Remove holding?",
      message: record
        ? `Remove “${record.title}” from the family registry?`
        : "This holding will be permanently removed.",
      confirmLabel: "Remove",
      onConfirm: () => onRemoveRecord(id),
    });
  }

  function confirmRemoveMember(id) {
    const member = registry.members.find((m) => m.id === id);
    const holdingCount = registry.records.filter((r) => r.memberId === id).length;
    const holdingsNote =
      holdingCount > 0
        ? ` Their ${holdingCount} registered holding${holdingCount === 1 ? "" : "s"} will also be removed.`
        : "";
    confirmDelete({
      title: "Remove family member?",
      message: member
        ? `Remove ${member.name} from the household?${holdingsNote}`
        : `This member and their holdings will be permanently removed.${holdingsNote}`,
      confirmLabel: "Remove",
      onConfirm: () => onRemoveMember(id),
    });
  }

  useEffect(() => {
    if (registry.members.length === 0) {
      setViewMemberId(null);
      return;
    }
    const stillValid =
      viewMemberId &&
      (viewMemberId === HOUSEHOLD_VIEW_ID ||
        registry.members.some((m) => m.id === viewMemberId));
    if (!stillValid) {
      setViewMemberId(registry.members[0].id);
    }
  }, [registry.members, viewMemberId]);

  const isHouseholdView = viewMemberId === HOUSEHOLD_VIEW_ID;
  const activeMemberId = isHouseholdView ? null : viewMemberId;

  useEffect(() => {
    if (registry.members.length === 0) {
      setShowManageMembers(true);
      return;
    }
  }, [registry.members]);

  const householdSummary = useMemo(
    () => summarizeFamilyFinance(registry, {}),
    [registry]
  );

  const summary = useMemo(
    () => summarizeFamilyFinance(registry, activeMemberId ? { memberId: activeMemberId } : {}),
    [registry, activeMemberId]
  );

  const activeMemberRecords = useMemo(() => {
    if (!activeMemberId) return [];
    return registry.records.filter((r) => r.memberId === activeMemberId);
  }, [registry.records, activeMemberId]);

  const maturingSoon = useMemo(() => {
    const pool = activeMemberId
      ? registry.records.filter((r) => r.memberId === activeMemberId)
      : registry.records;
    return listMaturingRecords(pool);
  }, [registry.records, activeMemberId]);

  const defaultMemberForAdd =
    activeMemberId || registry.members[0]?.id || "";

  function handleAddMember(e) {
    e.preventDefault();
    const ok = onAddMember(memberName);
    if (ok) setMemberName("");
  }

  const viewLabel = isHouseholdView
    ? "Household"
    : memberLabel(registry, activeMemberId) || "Member";

  return (
    <div>
      <div style={{ fontSize: 13.5, color: "var(--ledger-muted)", lineHeight: 1.55, marginBottom: 18 }}>
        Holdings are grouped by asset type (bank, FD, MF, loans, etc.), each with its own
        table. Pick a member or <strong>Household</strong>. Use the filter row on the first grid
        to filter all sections.
      </div>

      <div className="family-assets-summary-grid">
        <div
          style={{
            border: "1px solid var(--ledger-border)",
            borderRadius: 6,
            padding: "12px 14px",
            background: "var(--ledger-bg)",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            gap: 10,
            minHeight: "100%",
            boxSizing: "border-box",
          }}
        >
          <div>
            <div style={{ ...labelStyle, marginBottom: 4 }}>Grand total (household)</div>
            <div
              style={{
                fontFamily: "'IBM Plex Mono', monospace",
                fontSize: 20,
                fontWeight: 600,
                color: householdSummary.netWorth >= 0 ? "#3C6E91" : "#A93B3B",
              }}
            >
              {displayMoney(householdSummary.netWorth, showValues)}
            </div>
            {showValues && householdSummary.recordCount > 0 && (
              <div style={{ fontSize: 12, color: "var(--ledger-muted)", marginTop: 4 }}>
                Assets {fmtMoney(householdSummary.assets)} · Liabilities{" "}
                {fmtMoney(householdSummary.liabilities)}
              </div>
            )}
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            <button
              type="button"
              className="ledger-btn ledger-btn-ghost"
              style={{
                textTransform: "none",
                letterSpacing: "normal",
                fontWeight: 600,
                padding: "9px 14px",
              }}
              onClick={() => setShowPrintReport(true)}
              disabled={registry.records.length === 0}
            >
              Print summary
            </button>
            <button
              type="button"
              className="ledger-btn ledger-btn-ghost"
              style={{
                textTransform: "none",
                letterSpacing: "normal",
                fontWeight: 600,
                padding: "9px 14px",
              }}
              onClick={() => setShowEmergencySnapshot(true)}
              disabled={
                registry.records.length === 0 &&
                (registry.otherDetails?.length ?? 0) === 0
              }
            >
              Emergency snapshot
            </button>
            <button
              type="button"
              className="ledger-btn ledger-btn-ghost"
              style={{
                textTransform: "none",
                letterSpacing: "normal",
                fontWeight: 600,
                padding: "9px 14px",
              }}
              onClick={() => setShowValues((v) => !v)}
              aria-pressed={showValues}
            >
              {showValues ? "Hide values" : "Show values"}
            </button>
          </div>
        </div>
        <SummaryCard
          label={isHouseholdView ? "Household assets" : `${viewLabel} assets`}
          amount={summary.assets}
          tone="#2F6B4F"
          showValues={showValues}
        />
        <SummaryCard
          label={isHouseholdView ? "Household liabilities" : `${viewLabel} liabilities`}
          amount={summary.liabilities}
          tone="#A93B3B"
          showValues={showValues}
        />
        <SummaryCard
          label={isHouseholdView ? "Household net worth" : `${viewLabel} net worth`}
          amount={summary.netWorth}
          tone={summary.netWorth >= 0 ? "#3C6E91" : "#A93B3B"}
          showValues={showValues}
        />
      </div>

      <MaturingSoonAlert
        items={maturingSoon}
        registry={registry}
        showMemberNames={isHouseholdView || !activeMemberId}
        showValues={showValues}
      />

      <div style={{ fontSize: 12, color: "var(--ledger-muted)", marginBottom: 16 }}>
        Viewing: <strong style={{ color: "var(--ledger-text)" }}>{viewLabel}</strong>
        {!isHouseholdView && summary.recordCount > 0 && (
          <span> · {summary.recordCount} record{summary.recordCount === 1 ? "" : "s"}</span>
        )}
      </div>

      <div
        style={{
          display: "flex",
          gap: 4,
          flexWrap: "wrap",
          marginBottom: 18,
          alignItems: "center",
        }}
      >
        {registry.members.map((member) => (
          <button
            key={member.id}
            type="button"
            className={`seg-btn ledger-tab-btn${viewMemberId === member.id ? " active" : ""}`}
            onClick={() => setViewMemberId(member.id)}
          >
            {member.name}
          </button>
        ))}
        {registry.members.length > 0 && (
          <button
            type="button"
            className={`seg-btn ledger-tab-btn${isHouseholdView ? " active" : ""}`}
            onClick={() => setViewMemberId(HOUSEHOLD_VIEW_ID)}
          >
            Household
          </button>
        )}
        {registry.members.length > 0 && (
          <button
            type="button"
            className="ledger-btn ledger-btn-ghost"
            style={{
              textTransform: "none",
              letterSpacing: "normal",
              fontWeight: 500,
              padding: "8px 12px",
              marginLeft: 4,
            }}
            onClick={() => {
              setEditRecord(null);
              setCloneRecord(null);
              setShowAddHoldingModal(true);
            }}
          >
            + Add holding
          </button>
        )}
      </div>

      {registry.members.length === 0 ? (
        <div
          style={{
            border: "1px dashed var(--ledger-border)",
            borderRadius: 6,
            padding: 16,
            marginBottom: 16,
          }}
        >
          <div style={{ fontSize: 13, color: "var(--ledger-muted)", marginBottom: 12 }}>
            Add at least one family member to start recording assets and loans.
          </div>
        </div>
      ) : isHouseholdView ? (
        <div style={{ marginBottom: 20 }}>
          <FamilyHouseholdOtherDetails
            otherDetails={registry.otherDetails || []}
            onAdd={onAddOtherDetail}
            onUpdate={onUpdateOtherDetail}
            onRemove={onRemoveOtherDetail}
          />
          {registry.records.length === 0 ? (
            <div style={{ fontSize: 13, color: "var(--ledger-muted)" }}>
              No holdings yet. Choose a member and use <strong>Add holding</strong>.
            </div>
          ) : (
            <MemberHoldingsView
              registry={registry}
              records={registry.records}
              showMemberColumn
              onRemoveRecord={confirmRemoveRecord}
              onEditRecord={startEdit}
              onUpdateBalanceRecord={setBalanceUpdateRecord}
              onCloneRecord={startClone}
              showValues={showValues}
              showGridBalances={showGridBalances}
              onToggleGridBalances={() => setShowGridBalances((v) => !v)}
            />
          )}
        </div>
      ) : (
        <div style={{ marginBottom: 20 }}>
          {activeMemberRecords.length === 0 ? (
            <div style={{ fontSize: 13, color: "var(--ledger-muted)", marginBottom: 12 }}>
              No records for {viewLabel} yet. Use <strong>Add holding</strong> above.
            </div>
          ) : (
            <MemberHoldingsView
              registry={registry}
              records={activeMemberRecords}
              showMemberColumn={false}
              onRemoveRecord={confirmRemoveRecord}
              onEditRecord={startEdit}
              onUpdateBalanceRecord={setBalanceUpdateRecord}
              onCloneRecord={startClone}
              showValues={showValues}
              showGridBalances={showGridBalances}
              onToggleGridBalances={() => setShowGridBalances((v) => !v)}
            />
          )}
        </div>
      )}

      <div style={{ marginBottom: 16 }}>
        <CollapseHeader
          title="Bulk upload"
          meta="Import or export family holdings from CSV / Excel"
          open={showBulkUpload}
          onToggle={() => setShowBulkUpload((v) => !v)}
        />
        {showBulkUpload && (
          <div
            style={{
              border: "1px solid var(--ledger-border)",
              borderTop: "none",
              borderRadius: "0 0 6px 6px",
              padding: "14px 16px",
              marginBottom: 8,
            }}
          >
            <FamilyFinanceBulkImport
              registry={registry}
              onImportComplete={(nextRegistry, stats) => {
                onBulkImportRegistry(nextRegistry, stats);
              }}
            />
          </div>
        )}
      </div>

      <div className="family-members-collapse">
        <CollapseHeader
          title="Family members"
          meta={
            registry.members.length > 0
              ? `${registry.members.length} member${registry.members.length === 1 ? "" : "s"}`
              : "Add household members"
          }
          open={showManageMembers}
          onToggle={() => setShowManageMembers((v) => !v)}
        />
        {showManageMembers && (
          <div
            style={{
              border: "1px solid var(--ledger-border)",
              borderTop: "none",
              borderRadius: "0 0 6px 6px",
              padding: "12px 14px",
              marginBottom: 8,
            }}
          >
            {registry.members.length > 0 && (
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 12 }}>
                {registry.members.map((member) => (
                  <div key={member.id} className="member-chip">
                    <div
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 8,
                        padding: "6px 10px",
                        borderRadius: 4,
                        border: "1px solid var(--ledger-border)",
                        fontSize: 13,
                      }}
                    >
                      {member.name}
                      <button
                        type="button"
                        onClick={() => confirmRemoveMember(member.id)}
                        style={{
                          background: "none",
                          border: "none",
                          cursor: "pointer",
                          color: "#A93B3B",
                          fontSize: 11,
                        }}
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
            <form onSubmit={handleAddMember}>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "end" }}>
                <div style={{ flex: "1 1 200px" }}>
                  <label style={labelStyle}>Member name</label>
                  <input
                    className="ledger-input"
                    value={memberName}
                    onChange={(e) => setMemberName(e.target.value)}
                    placeholder="Self, Spouse, Child…"
                  />
                </div>
                <button type="submit" className="ledger-btn" style={{ padding: "10px 14px" }}>
                  Add member
                </button>
              </div>
            </form>
          </div>
        )}
      </div>

      {(showAddHoldingModal || editRecord || cloneRecord) && (
        <FamilyAddHoldingModal
          open
          members={registry.members}
          defaultMemberId={defaultMemberForAdd}
          editRecord={editRecord}
          cloneFromRecord={cloneRecord}
          onAddRecord={onAddRecord}
          onUpdateRecord={onUpdateRecord}
          onClose={() => {
            setShowAddHoldingModal(false);
            setEditRecord(null);
            setCloneRecord(null);
          }}
        />
      )}

      {showPrintReport && (
        <FamilyAssetsPrintModal
          registry={registry}
          onClose={() => setShowPrintReport(false)}
          onPrint={() => window.print()}
        />
      )}

      {showEmergencySnapshot && (
        <FamilyEmergencySnapshotModal
          registry={registry}
          onClose={() => setShowEmergencySnapshot(false)}
          onPrint={() => window.print()}
        />
      )}

      {balanceUpdateRecord && (
        <FamilyUpdateBalanceModal
          record={balanceUpdateRecord}
          onClose={() => setBalanceUpdateRecord(null)}
          onSave={onUpdateRecord}
        />
      )}
    </div>
  );
}
