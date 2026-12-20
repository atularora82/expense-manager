import React, { useState } from "react";
import { financeRecordTypeMap } from "./familyFinance.js";
import {
  emptyFamilyAssetFilters,
  formatBalanceCell,
  formatMaturityDateDDMMYYYY,
} from "./familyAssetsDisplay.js";
import FamilyAssetsTypeHeader from "./FamilyAssetsTypeHeader.jsx";

const SORT_OPTIONS = [
  { value: "maturityDate-asc", key: "maturityDate", dir: "asc", label: "Maturity (soonest)" },
  { value: "maturityDate-desc", key: "maturityDate", dir: "desc", label: "Maturity (latest)" },
  { value: "title-asc", key: "title", dir: "asc", label: "Name A–Z" },
  { value: "value-desc", key: "value", dir: "desc", label: "Balance (high–low)" },
  { value: "institution-asc", key: "institution", dir: "asc", label: "Bank A–Z" },
];

function MobileCard({
  record,
  showMemberColumn,
  showGridBalances,
  onEditRecord,
  onUpdateBalanceRecord,
  onCloneRecord,
  onRemoveRecord,
}) {
  return (
    <article className="family-assets-mobile-card">
      <div className="family-assets-mobile-card-head">
        <div className="family-assets-mobile-card-title">{record.title}</div>
        <div className="family-assets-mobile-card-balance">
          {formatBalanceCell(record, showGridBalances)}
        </div>
      </div>
      <dl className="family-assets-mobile-dl">
        {showMemberColumn && record._memberName && (
          <>
            <dt>Name</dt>
            <dd className="family-assets-name">{record._memberName}</dd>
          </>
        )}
        {record.identifier && (
          <>
            <dt>Account</dt>
            <dd className="family-assets-mobile-mono">{record.identifier}</dd>
          </>
        )}
        {record.institution && (
          <>
            <dt>Bank / provider</dt>
            <dd>{record.institution}</dd>
          </>
        )}
        {record._interestRate && (
          <>
            <dt>Interest rate</dt>
            <dd>{record._interestRate}%</dd>
          </>
        )}
        {record.maturityDate && (
          <>
            <dt>Maturity</dt>
            <dd>{formatMaturityDateDDMMYYYY(record.maturityDate)}</dd>
          </>
        )}
        {record.asOfDate && (
          <>
            <dt>As of</dt>
            <dd>{record.asOfDate}</dd>
          </>
        )}
      </dl>
      {record.notes && (
        <p className="family-assets-mobile-notes">{record.notes}</p>
      )}
      <div className="family-assets-mobile-card-actions">
        <button type="button" className="family-assets-action" onClick={() => onEditRecord(record)}>
          Edit
        </button>
        {onCloneRecord && (
          <button type="button" className="family-assets-action" onClick={() => onCloneRecord(record)}>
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
      </div>
    </article>
  );
}

export default function FamilyAssetsMobileView({
  typesWithRecords,
  grouped,
  filters,
  setFilters,
  sortKey,
  sortDir,
  onSortChange,
  showMemberColumn,
  showValues,
  showGridBalances = true,
  filteredCount,
  totalCount,
  activeFilterCount,
  onEditRecord,
  onUpdateBalanceRecord,
  onCloneRecord,
  onRemoveRecord,
}) {
  const [filtersOpen, setFiltersOpen] = useState(false);
  const sortValue =
    SORT_OPTIONS.find((o) => o.key === sortKey && o.dir === sortDir)?.value ||
    "maturityDate-asc";

  return (
    <div className="family-assets-mobile">
      <div className="family-assets-mobile-toolbar">
        <select
          className="ledger-select family-assets-mobile-sort"
          value={sortValue}
          onChange={(e) => {
            const opt = SORT_OPTIONS.find((o) => o.value === e.target.value);
            if (opt) onSortChange(opt.key, opt.dir);
          }}
          aria-label="Sort holdings"
        >
          {SORT_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <button
          type="button"
          className="ledger-btn ledger-btn-ghost family-assets-mobile-filter-btn"
          onClick={() => setFiltersOpen((v) => !v)}
        >
          Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ""}
        </button>
      </div>

      {filtersOpen && (
        <div className="family-assets-mobile-filters">
          <label className="family-assets-mobile-filter-label">
            Search all fields
            <input
              className="ledger-input"
              type="search"
              value={filters.quickSearch}
              onChange={(e) => setFilters((prev) => ({ ...prev, quickSearch: e.target.value }))}
              placeholder="Account, bank, name…"
            />
          </label>
          <label className="family-assets-mobile-filter-label">
            Account number
            <input
              className="ledger-input"
              type="search"
              value={filters.identifier}
              onChange={(e) => setFilters((prev) => ({ ...prev, identifier: e.target.value }))}
            />
          </label>
          <label className="family-assets-mobile-filter-label">
            Category / title
            <input
              className="ledger-input"
              type="search"
              value={filters.title}
              onChange={(e) => setFilters((prev) => ({ ...prev, title: e.target.value }))}
            />
          </label>
          <label className="family-assets-mobile-filter-label">
            Bank / provider
            <input
              className="ledger-input"
              type="search"
              value={filters.institution}
              onChange={(e) => setFilters((prev) => ({ ...prev, institution: e.target.value }))}
            />
          </label>
          {showMemberColumn && (
            <label className="family-assets-mobile-filter-label">
              Member name
              <input
                className="ledger-input"
                type="search"
                value={filters.memberName}
                onChange={(e) => setFilters((prev) => ({ ...prev, memberName: e.target.value }))}
              />
            </label>
          )}
          {activeFilterCount > 0 && (
            <button
              type="button"
              className="ledger-btn ledger-btn-ghost"
              style={{
                width: "100%",
                textTransform: "none",
                letterSpacing: "normal",
                fontWeight: 500,
                marginTop: 4,
              }}
              onClick={() => setFilters(emptyFamilyAssetFilters())}
            >
              Clear filters
            </button>
          )}
        </div>
      )}

      {(activeFilterCount > 0 || filteredCount !== totalCount) && (
        <p className="family-assets-mobile-count">
          Showing {filteredCount} of {totalCount} records
        </p>
      )}

      {typesWithRecords.map((typeDef) => {
        const typeRecords = grouped[typeDef.id];
        const meta = financeRecordTypeMap[typeDef.id] || typeDef;
        return (
          <section key={typeDef.id} className="family-assets-type-grid family-assets-type-grid--mobile">
            <FamilyAssetsTypeHeader typeDef={meta} records={typeRecords} showValues={showValues} />
            <div className="family-assets-mobile-cards">
              {typeRecords.map((record) => (
                <MobileCard
                  key={record.id}
                  record={record}
                  showMemberColumn={showMemberColumn}
                  showGridBalances={showGridBalances}
                  onEditRecord={onEditRecord}
                  onUpdateBalanceRecord={onUpdateBalanceRecord}
                  onCloneRecord={onCloneRecord}
                  onRemoveRecord={onRemoveRecord}
                />
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}