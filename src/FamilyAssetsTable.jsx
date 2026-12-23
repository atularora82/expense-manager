import React, { useMemo, useState } from "react";
import {
  compareFamilyAssetRows,
  countActiveFamilyAssetFilters,
  emptyFamilyAssetFilters,
  familyAssetRowMatchesFilters,
  formatAmountPlain,
  formatAnnualFeeCell,
  formatBalanceCell,
  formatMaturityDateDDMMYYYY,
  parseInterestRateFromNotes,
  recordMemberName,
} from "./familyAssetsDisplay.js";
import FamilyAssetsActionsMenu, { holdingRowActions } from "./FamilyAssetsActionsMenu.jsx";
import {
  buildHoldingGridColumns,
  holdingGridMinWidth,
} from "./familyAssetsGridColumns.js";

function SortHeader({ label, sortKey, activeKey, sortDir, onSort, align = "left" }) {
  const active = activeKey === sortKey;
  return (
    <th
      className="family-assets-th sortable"
      style={{ textAlign: align }}
      scope="col"
      title={label}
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
  holdingTypeId = null,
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

  const columns = useMemo(
    () => buildHoldingGridColumns(holdingTypeId, { showMemberColumn }),
    [holdingTypeId, showMemberColumn]
  );
  const tableMinWidth = holdingGridMinWidth(columns);

  if (records.length === 0) return null;

  const wrapClass = embedded
    ? "family-assets-table-wrap family-assets-table-wrap--embedded"
    : "family-assets-table-wrap";

  function renderBodyCell(col, record) {
    const interest = record._interestRate;
    const maturityAmt = record.maturityDate
      ? formatAmountPlain(record.value, showGridBalances)
      : "—";

    switch (col.id) {
      case "identifier":
        return record.identifier || "—";
      case "member":
        return record._memberName || "—";
      case "title":
        return record.title;
      case "institution":
        return record.institution || "—";
      case "nominee":
        return record.nominee || "—";
      case "balance":
        return formatBalanceCell(record, showGridBalances);
      case "interest":
        return interest ? `${interest}%` : "—";
      case "annualFee":
        return formatAnnualFeeCell(record, showGridBalances);
      case "maturityAmt":
        return maturityAmt;
      case "maturityDate":
        return record.maturityDate
          ? formatMaturityDateDDMMYYYY(record.maturityDate)
          : "—";
      default:
        return null;
    }
  }

  function cellClassName(col) {
    if (col.id === "actions") return "family-assets-td family-assets-td-actions";
    const parts = ["family-assets-td"];
    if (col.id === "title") parts.push("family-assets-td-title");
    if (col.id === "identifier") parts.push("family-assets-td-mono");
    if (col.id === "member") parts.push("family-assets-name");
    if (col.align === "right" || col.id === "balance" || col.id === "interest") {
      parts.push("family-assets-td-num");
    }
    if (col.grow) parts.push("family-assets-td-grow");
    return parts.join(" ");
  }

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
        <table
          className="family-assets-table family-assets-table--holdings"
          style={{ width: "100%", minWidth: tableMinWidth }}
        >
          <colgroup>
            {columns.map((col) => (
              <col
                key={col.id}
                className={col.grow ? "family-assets-col-grow" : undefined}
                style={col.grow ? undefined : { width: col.width }}
              />
            ))}
          </colgroup>
          <thead>
            <tr>
              {columns.map((col) => {
                if (col.id === "actions") {
                  return <th key={col.id} className="family-assets-th family-assets-th-actions" />;
                }
                if (col.sortKey) {
                  return (
                    <SortHeader
                      key={col.id}
                      label={col.label}
                      sortKey={col.sortKey}
                      activeKey={sortKey}
                      sortDir={sortDir}
                      onSort={handleSort}
                      align={col.align || "left"}
                    />
                  );
                }
                return (
                  <th
                    key={col.id}
                    className="family-assets-th"
                    style={{ textAlign: col.align || "left" }}
                    title={col.label}
                  >
                    {col.label}
                  </th>
                );
              })}
            </tr>
            {showFilterRow && (
              <tr className="family-assets-filter-row">
                {columns.map((col) => {
                  if (col.id === "actions") {
                    return (
                      <th
                        key={col.id}
                        className="family-assets-th family-assets-th-filter family-assets-th-actions"
                      />
                    );
                  }
                  if (col.filterKey) {
                    return (
                      <FilterCell
                        key={col.id}
                        value={filters[col.filterKey]}
                        onChange={(v) => setFilter(col.filterKey, v)}
                        placeholder={col.filterKey === "maturityDate" ? "dd/mm…" : "Filter…"}
                        align={col.align || "left"}
                      />
                    );
                  }
                  return (
                    <th key={col.id} className="family-assets-th family-assets-th-filter" />
                  );
                })}
              </tr>
            )}
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td
                  colSpan={columns.length}
                  className="family-assets-td"
                  style={{ textAlign: "center", color: "var(--ledger-muted)", padding: "20px 12px" }}
                >
                  No rows match the current filters.
                </td>
              </tr>
            ) : (
              rows.map((record) => (
                <tr key={record.id}>
                  {columns.map((col) => {
                    if (col.id === "actions") {
                      return (
                        <td key={col.id} className={cellClassName(col)}>
                          <FamilyAssetsActionsMenu
                            actions={holdingRowActions({
                              record,
                              onEditRecord,
                              onCloneRecord,
                              onUpdateBalanceRecord,
                              onRemoveRecord,
                            })}
                          />
                        </td>
                      );
                    }
                    return (
                      <td
                        key={col.id}
                        className={cellClassName(col)}
                        style={col.align ? { textAlign: col.align } : undefined}
                      >
                        {renderBodyCell(col, record)}
                      </td>
                    );
                  })}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}