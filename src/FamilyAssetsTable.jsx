import React, { useMemo, useState } from "react";
import {
  compareFamilyAssetRows,
  countActiveFamilyAssetFilters,
  emptyFamilyAssetFilters,
  familyAssetRowMatchesFilters,
  formatAmountPlain,
  formatBalanceCell,
  formatMaturityDateDDMMYYYY,
  parseInterestRateFromNotes,
  recordMemberName,
} from "./familyAssetsDisplay.js";

function SortHeader({ label, sortKey, activeKey, sortDir, onSort, align = "left" }) {
  const active = activeKey === sortKey;
  return (
    <th
      className="family-assets-th sortable"
      style={{ textAlign: align }}
      scope="col"
    >
      <button
        type="button"
        className="family-assets-sort-btn"
        onClick={() => onSort(sortKey)}
      >
        {label}
        {active && <span className="family-assets-sort-arrow">{sortDir === "asc" ? "▲" : "▼"}</span>}
      </button>
    </th>
  );
}

function FilterCell({ value, onChange, placeholder, align = "left" }) {
  return (
    <th className="family-assets-th family-assets-th-filter" style={{ textAlign: align }}>
      <input
        type="search"
        className="ledger-input family-assets-filter-input"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
      />
    </th>
  );
}

export default function FamilyAssetsTable({
  registry,
  records,
  showMemberColumn,
  showValues,
  showGridBalances = true,
  onEditRecord,
  onRemoveRecord,
  onUpdateBalanceRecord,
  onCloneRecord,
  filters: controlledFilters,
  onFiltersChange,
  sortKey: controlledSortKey,
  sortDir: controlledSortDir,
  onSort,
  showFilterRow = true,
  skipClientFilter = false,
  embedded = false,
}) {
  const [internalSortKey, setInternalSortKey] = useState("maturityDate");
  const [internalSortDir, setInternalSortDir] = useState("asc");
  const [internalFilters, setInternalFilters] = useState(emptyFamilyAssetFilters);

  const sortKey = controlledSortKey ?? internalSortKey;
  const sortDir = controlledSortDir ?? internalSortDir;
  const filters = controlledFilters ?? internalFilters;
  const setFilters = onFiltersChange ?? setInternalFilters;

  function handleSort(key) {
    if (onSort) {
      onSort(key);
      return;
    }
    if (sortKey === key) {
      setInternalSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setInternalSortKey(key);
      setInternalSortDir(key === "maturityDate" ? "asc" : "desc");
    }
  }

  function setFilter(key, value) {
    setFilters((prev) => ({ ...prev, [key]: value }));
  }

  const enriched = useMemo(() => {
    return records.map((record) => ({
      ...record,
      _memberName: record._memberName ?? recordMemberName(registry, record.memberId),
      _interestRate:
        record._interestRate ?? parseInterestRateFromNotes(record.notes),
    }));
  }, [records, registry]);

  const filteredRows = useMemo(() => {
    if (skipClientFilter) return enriched;
    return enriched.filter((row) =>
      familyAssetRowMatchesFilters(row, filters, { showMemberColumn, showValues })
    );
  }, [enriched, filters, showMemberColumn, showValues, skipClientFilter]);

  const rows = useMemo(() => {
    if (skipClientFilter) return filteredRows;
    return filteredRows
      .slice()
      .sort((a, b) => compareFamilyAssetRows(a, b, sortKey, sortDir));
  }, [filteredRows, sortKey, sortDir, skipClientFilter]);

  const activeFilterCount = countActiveFamilyAssetFilters(filters);

  if (records.length === 0) return null;

  const wrapClass = embedded
    ? "family-assets-table-wrap family-assets-table-wrap--embedded"
    : "family-assets-table-wrap";

  return (
    <div>
      {!embedded && activeFilterCount > 0 && (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 12,
            marginBottom: 8,
            fontSize: 12.5,
            color: "var(--ledger-muted)",
          }}
        >
          <span>
            Showing {rows.length} of {records.length} record{records.length === 1 ? "" : "s"}
            {activeFilterCount > 0 && ` · ${activeFilterCount} filter${activeFilterCount === 1 ? "" : "s"} active`}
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
      <div className={wrapClass}>
        <table className="family-assets-table">
          <colgroup>
            <col style={{ width: showMemberColumn ? "11%" : "12%" }} />
            {showMemberColumn && <col style={{ width: "9%" }} />}
            <col style={{ width: showMemberColumn ? "17%" : "19%" }} />
            <col style={{ width: "9%" }} />
            <col style={{ width: "5%" }} />
            <col style={{ width: "11%" }} />
            <col style={{ width: "7%" }} />
            <col style={{ width: "9%" }} />
            <col style={{ width: "9%" }} />
            <col style={{ width: "8%" }} />
          </colgroup>
          <thead>
            <tr>
              <SortHeader
                label="Account Number"
                sortKey="identifier"
                activeKey={sortKey}
                sortDir={sortDir}
                onSort={handleSort}
              />
              {showMemberColumn && (
                <SortHeader
                  label="Name"
                  sortKey="memberName"
                  activeKey={sortKey}
                  sortDir={sortDir}
                  onSort={handleSort}
                />
              )}
              <SortHeader
                label="Account Category"
                sortKey="title"
                activeKey={sortKey}
                sortDir={sortDir}
                onSort={handleSort}
              />
              <SortHeader
                label="Bank / Provider"
                sortKey="institution"
                activeKey={sortKey}
                sortDir={sortDir}
                onSort={handleSort}
              />
              <th className="family-assets-th" style={{ textAlign: "center" }}>
                Currency
              </th>
              <SortHeader
                label="Balance"
                sortKey="value"
                activeKey={sortKey}
                sortDir={sortDir}
                onSort={handleSort}
                align="right"
              />
              <SortHeader
                label="Interest Rate"
                sortKey="interestRate"
                activeKey={sortKey}
                sortDir={sortDir}
                onSort={handleSort}
                align="right"
              />
              <th className="family-assets-th" style={{ textAlign: "right" }}>
                Maturity Amount
              </th>
              <SortHeader
                label="Maturity Date"
                sortKey="maturityDate"
                activeKey={sortKey}
                sortDir={sortDir}
                onSort={handleSort}
                align="right"
              />
              <th className="family-assets-th family-assets-th-actions"> </th>
            </tr>
            {showFilterRow && (
            <tr className="family-assets-filter-row">
              <FilterCell
                value={filters.identifier}
                onChange={(v) => setFilter("identifier", v)}
                placeholder="Filter…"
              />
              {showMemberColumn && (
                <FilterCell
                  value={filters.memberName}
                  onChange={(v) => setFilter("memberName", v)}
                  placeholder="Filter…"
                />
              )}
              <FilterCell
                value={filters.title}
                onChange={(v) => setFilter("title", v)}
                placeholder="Filter…"
              />
              <FilterCell
                value={filters.institution}
                onChange={(v) => setFilter("institution", v)}
                placeholder="Filter…"
              />
              <th className="family-assets-th family-assets-th-filter" />
              <FilterCell
                value={filters.balance}
                onChange={(v) => setFilter("balance", v)}
                placeholder="Filter…"
                align="right"
              />
              <FilterCell
                value={filters.interestRate}
                onChange={(v) => setFilter("interestRate", v)}
                placeholder="Filter…"
                align="right"
              />
              <th className="family-assets-th family-assets-th-filter" />
              <FilterCell
                value={filters.maturityDate}
                onChange={(v) => setFilter("maturityDate", v)}
                placeholder="dd/mm…"
                align="right"
              />
              <th className="family-assets-th family-assets-th-filter family-assets-th-actions" />
            </tr>
            )}
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td
                  colSpan={showMemberColumn ? 11 : 10}
                  className="family-assets-td"
                  style={{ textAlign: "center", color: "var(--ledger-muted)", padding: "20px 12px" }}
                >
                  No rows match the current filters.
                </td>
              </tr>
            ) : (
              rows.map((record) => {
                const interest = record._interestRate;
                const maturityAmt = record.maturityDate
                  ? formatAmountPlain(record.value, showGridBalances)
                  : "—";
                return (
                  <tr key={record.id}>
                    <td className="family-assets-td family-assets-td-mono">
                      {record.identifier || "—"}
                    </td>
                    {showMemberColumn && (
                      <td className="family-assets-td family-assets-name">
                        {record._memberName || "—"}
                      </td>
                    )}
                    <td className="family-assets-td family-assets-td-title">{record.title}</td>
                    <td className="family-assets-td">{record.institution || "—"}</td>
                    <td className="family-assets-td" style={{ textAlign: "center" }}>
                      INR
                    </td>
                    <td className="family-assets-td family-assets-td-num">
                      {formatBalanceCell(record, showGridBalances)}
                    </td>
                    <td className="family-assets-td family-assets-td-num">
                      {interest ? interest : "—"}
                    </td>
                    <td className="family-assets-td family-assets-td-num">{maturityAmt}</td>
                    <td className="family-assets-td family-assets-td-num">
                      {record.maturityDate
                        ? formatMaturityDateDDMMYYYY(record.maturityDate)
                        : "—"}
                    </td>
                    <td className="family-assets-td family-assets-td-actions">
                      <button
                        type="button"
                        className="family-assets-action"
                        onClick={() => onEditRecord(record)}
                      >
                        Edit
                      </button>
                      {onCloneRecord && (
                        <button
                          type="button"
                          className="family-assets-action"
                          onClick={() => onCloneRecord(record)}
                        >
                          Clone
                        </button>
                      )}
                      {onUpdateBalanceRecord && (
                        <button
                          type="button"
                          className="family-assets-action"
                          onClick={() => onUpdateBalanceRecord(record)}
                        >
                          Update balance
                        </button>
                      )}
                      <button
                        type="button"
                        className="family-assets-action family-assets-action-remove"
                        onClick={() => onRemoveRecord(record.id)}
                      >
                        Remove
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}