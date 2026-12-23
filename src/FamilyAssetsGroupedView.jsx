import React, { useMemo, useState } from "react";
import {
  FINANCE_RECORD_TYPES,
  financeRecordTypeMap,
  groupRecordsByType,
} from "./familyFinance.js";
import FamilyAssetsTable from "./FamilyAssetsTable.jsx";
import FamilyAssetsMobileView from "./FamilyAssetsMobileView.jsx";
import FamilyAssetsTypeHeader from "./FamilyAssetsTypeHeader.jsx";
import { useNarrowViewport } from "./useNarrowViewport.js";
import {
  compareFamilyAssetRows,
  countActiveFamilyAssetFilters,
  emptyFamilyAssetFilters,
  familyAssetRowMatchesFilters,
  parseInterestRateFromNotes,
  recordMemberName,
} from "./familyAssetsDisplay.js";

export default function FamilyAssetsGroupedView({
  registry,
  records,
  showMemberColumn,
  showValues,
  showGridBalances = true,
  onToggleGridBalances,
  onEditRecord,
  onRemoveRecord,
  onUpdateBalanceRecord,
  onCloneRecord,
}) {
  const [filters, setFilters] = useState(emptyFamilyAssetFilters);
  const [sortKey, setSortKey] = useState("maturityDate");
  const [sortDir, setSortDir] = useState("asc");
  const narrow = useNarrowViewport(720);

  function handleSort(key) {
    if (sortKey === key) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir(key === "maturityDate" ? "asc" : "desc");
    }
  }

  const enriched = useMemo(
    () =>
      records.map((record) => ({
        ...record,
        _memberName: recordMemberName(registry, record.memberId),
        _interestRate: parseInterestRateFromNotes(record.notes),
      })),
    [records, registry]
  );

  const filtered = useMemo(
    () =>
      enriched.filter((row) =>
        familyAssetRowMatchesFilters(row, filters, { showMemberColumn, showValues })
      ),
    [enriched, filters, showMemberColumn, showValues]
  );

  const grouped = useMemo(() => {
    const groups = groupRecordsByType(filtered);
    for (const type of FINANCE_RECORD_TYPES) {
      groups[type.id].sort((a, b) => compareFamilyAssetRows(a, b, sortKey, sortDir));
    }
    return groups;
  }, [filtered, sortKey, sortDir]);

  const typesWithRecords = useMemo(
    () => FINANCE_RECORD_TYPES.filter((t) => grouped[t.id].length > 0),
    [grouped]
  );

  const activeFilterCount = countActiveFamilyAssetFilters(filters);

  if (records.length === 0) return null;

  if (typesWithRecords.length === 0) {
    return (
      <div
        style={{
          padding: "24px 16px",
          textAlign: "center",
          color: "var(--ledger-muted)",
          border: "1px dashed var(--ledger-border)",
          borderRadius: 6,
        }}
      >
        No rows match the current filters.{" "}
        <button
          type="button"
          className="family-assets-action"
          style={{ fontSize: 13 }}
          onClick={() => setFilters(emptyFamilyAssetFilters())}
        >
          Clear filters
        </button>
      </div>
    );
  }

  if (narrow) {
    return (
      <>
        {onToggleGridBalances && (
          <div className="family-assets-grid-toolbar" style={{ marginBottom: 8 }}>
            <button
              type="button"
              className="ledger-btn ledger-btn-ghost"
              style={{
                textTransform: "none",
                letterSpacing: "normal",
                fontWeight: 500,
                padding: "6px 12px",
                fontSize: 12.5,
              }}
              onClick={onToggleGridBalances}
              aria-pressed={showGridBalances}
            >
              {showGridBalances ? "Hide balance column" : "Show balance column"}
            </button>
          </div>
        )}
      <FamilyAssetsMobileView
        typesWithRecords={typesWithRecords}
        grouped={grouped}
        filters={filters}
        setFilters={setFilters}
        sortKey={sortKey}
        sortDir={sortDir}
        onSortChange={(key, dir) => {
          setSortKey(key);
          setSortDir(dir);
        }}
        showMemberColumn={showMemberColumn}
        showValues={showValues}
        showGridBalances={showGridBalances}
        filteredCount={filtered.length}
        totalCount={records.length}
        activeFilterCount={activeFilterCount}
        onEditRecord={onEditRecord}
        onRemoveRecord={onRemoveRecord}
        onUpdateBalanceRecord={onUpdateBalanceRecord}
        onCloneRecord={onCloneRecord}
      />
      </>
    );
  }

  return (
    <div className="family-assets-grouped">
      {onToggleGridBalances && (
        <div className="family-assets-grid-toolbar">
          <button
            type="button"
            className="ledger-btn ledger-btn-ghost"
            style={{
              textTransform: "none",
              letterSpacing: "normal",
              fontWeight: 500,
              padding: "6px 12px",
              fontSize: 12.5,
            }}
            onClick={onToggleGridBalances}
            aria-pressed={showGridBalances}
          >
            {showGridBalances ? "Hide balance column" : "Show balance column"}
          </button>
        </div>
      )}
      {activeFilterCount > 0 && (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 12,
            marginBottom: 12,
            fontSize: 12.5,
            color: "var(--ledger-muted)",
          }}
        >
          <span>
            Showing {filtered.length} of {records.length} record
            {records.length === 1 ? "" : "s"} · {activeFilterCount} filter
            {activeFilterCount === 1 ? "" : "s"} active
          </span>
          <button
            type="button"
            className="ledger-btn ledger-btn-ghost"
            style={{
              textTransform: "none",
              letterSpacing: "normal",
              fontWeight: 500,
              padding: "6px 10px",
              fontSize: 12,
            }}
            onClick={() => setFilters(emptyFamilyAssetFilters())}
          >
            Clear filters
          </button>
        </div>
      )}

      {typesWithRecords.map((typeDef, index) => {
        const typeRecords = grouped[typeDef.id];
        const meta = financeRecordTypeMap[typeDef.id] || typeDef;
        return (
          <section key={typeDef.id} className="family-assets-type-grid">
            <FamilyAssetsTypeHeader typeDef={meta} records={typeRecords} showValues={showValues} />
            <FamilyAssetsTable
              registry={registry}
              records={typeRecords}
              holdingTypeId={typeDef.id}
              showMemberColumn={showMemberColumn}
              showValues={showValues}
              showGridBalances={showGridBalances}
              onEditRecord={onEditRecord}
              onRemoveRecord={onRemoveRecord}
              onUpdateBalanceRecord={onUpdateBalanceRecord}
              onCloneRecord={onCloneRecord}
              filters={filters}
              onFiltersChange={setFilters}
              sortKey={sortKey}
              sortDir={sortDir}
              onSort={handleSort}
              showFilterRow={index === 0}
              skipClientFilter
              embedded
            />
          </section>
        );
      })}
    </div>
  );
}