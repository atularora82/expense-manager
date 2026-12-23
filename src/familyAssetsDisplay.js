import { financeRecordTypeMap } from "./familyFinance.js";

export function parseInterestRateFromNotes(notes) {
  const m = String(notes || "").match(/interest\s*rate\s*:\s*([\d.]+)\s*%?/i);
  return m ? m[1] : "";
}

export function effectiveInterestRate(record) {
  return parseInterestRateFromNotes(record?.notes);
}

export function formatAnnualFeeCell(record, showValues) {
  const fee = record?.annualFee;
  if (fee == null || !Number.isFinite(Number(fee))) return "—";
  if (!showValues) return "••••";
  return Number(fee).toLocaleString("en-IN", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
}

export function formatMaturityDateDDMMYYYY(isoDate) {
  if (!isoDate) return "";
  const parts = String(isoDate).slice(0, 10).split("-");
  if (parts.length !== 3) return isoDate;
  const [y, m, d] = parts;
  return `${d}/${m}/${y}`;
}

export function formatAmountPlain(value, showValues) {
  if (!showValues) return "••••••";
  const n = Math.abs(Number(value) || 0);
  return n.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function formatBalanceCell(record, showValues) {
  if (!showValues) return "••••••";
  const typeInfo = financeRecordTypeMap[record.type];
  const isLiability = typeInfo?.side === "liability";
  const amount = formatAmountPlain(record.value, true);
  return `${amount} ${isLiability ? "Dr." : "Cr."}`;
}

export function recordMemberName(registry, memberId) {
  return registry.members.find((m) => m.id === memberId)?.name || "";
}

export function compareFamilyAssetRows(a, b, sortKey, sortDir) {
  const dir = sortDir === "desc" ? -1 : 1;

  function text(field) {
    return String(field ?? "").toLowerCase();
  }

  function num(field) {
    const n = Number(field);
    return Number.isFinite(n) ? n : null;
  }

  let cmp = 0;
  switch (sortKey) {
    case "identifier":
      cmp = text(a.identifier).localeCompare(text(b.identifier));
      break;
    case "memberName":
      cmp = text(a._memberName).localeCompare(text(b._memberName));
      break;
    case "title":
      cmp = text(a.title).localeCompare(text(b.title));
      break;
    case "institution":
      cmp = text(a.institution).localeCompare(text(b.institution));
      break;
    case "value":
      cmp = (num(a.value) ?? -Infinity) - (num(b.value) ?? -Infinity);
      break;
    case "interestRate":
      cmp = (num(a._interestRate) ?? -Infinity) - (num(b._interestRate) ?? -Infinity);
      break;
    case "maturityDate":
    default: {
      const da = a.maturityDate ? a.maturityDate : "9999-99-99";
      const db = b.maturityDate ? b.maturityDate : "9999-99-99";
      cmp = da.localeCompare(db);
      break;
    }
  }

  if (cmp === 0) {
    cmp = text(a.identifier).localeCompare(text(b.identifier));
  }
  return cmp * dir;
}

export const FAMILY_ASSETS_FILTER_KEYS = [
  "quickSearch",
  "identifier",
  "memberName",
  "title",
  "institution",
  "balance",
  "interestRate",
  "maturityDate",
];

export function emptyFamilyAssetFilters() {
  return {
    quickSearch: "",
    identifier: "",
    memberName: "",
    title: "",
    institution: "",
    balance: "",
    interestRate: "",
    maturityDate: "",
  };
}

function fieldIncludes(value, query) {
  const q = String(query || "").trim().toLowerCase();
  if (!q) return true;
  return String(value ?? "").toLowerCase().includes(q);
}

export function familyAssetRowMatchesFilters(row, filters, { showMemberColumn, showValues }) {
  if (filters.quickSearch?.trim()) {
    const q = filters.quickSearch.trim().toLowerCase();
    const blob = [
      row.identifier,
      row.title,
      row.institution,
      row._memberName,
      row.notes,
      row.maturityDate,
      formatMaturityDateDDMMYYYY(row.maturityDate),
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();
    if (!blob.includes(q)) return false;
  }

  if (!fieldIncludes(row.identifier, filters.identifier)) return false;
  if (showMemberColumn && !fieldIncludes(row._memberName, filters.memberName)) return false;
  if (!fieldIncludes(row.title, filters.title)) return false;
  if (!fieldIncludes(row.institution, filters.institution)) return false;

  if (filters.balance.trim()) {
    const balanceText = formatBalanceCell(row, showValues).toLowerCase();
    const raw = String(Math.abs(Number(row.value) || 0));
    const q = filters.balance.trim().toLowerCase();
    if (!balanceText.includes(q) && !raw.includes(q.replace(/,/g, ""))) return false;
  }

  if (!fieldIncludes(row._interestRate, filters.interestRate)) return false;

  if (filters.maturityDate.trim()) {
    const formatted = row.maturityDate ? formatMaturityDateDDMMYYYY(row.maturityDate) : "";
    const iso = row.maturityDate || "";
    const q = filters.maturityDate.trim().toLowerCase();
    if (!fieldIncludes(formatted, q) && !fieldIncludes(iso, q)) return false;
  }

  return true;
}

export function countActiveFamilyAssetFilters(filters) {
  return FAMILY_ASSETS_FILTER_KEYS.filter((k) => String(filters[k] || "").trim()).length;
}