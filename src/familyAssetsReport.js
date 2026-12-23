import {
  FINANCE_RECORD_TYPES,
  financeRecordTypeMap,
  householdOtherDetailCategoryLabel,
  summarizeFamilyFinance,
} from "./familyFinance.js";

/** Soonest maturity first; no maturity date sorts last; title breaks ties. */
function sortByMaturityEarliest(a, b) {
  const da = a.maturityDate ? String(a.maturityDate).slice(0, 10) : "9999-99-99";
  const db = b.maturityDate ? String(b.maturityDate).slice(0, 10) : "9999-99-99";
  const cmp = da.localeCompare(db);
  if (cmp !== 0) return cmp;
  return String(a.title).localeCompare(String(b.title));
}

function scopeRegistryMembers(registry, options = {}) {
  const allMemberIds = registry.members.map((m) => m.id);
  const memberIds = options.memberIds;
  const useAllMembers =
    memberIds == null ||
    (Array.isArray(memberIds) && memberIds.length >= allMemberIds.length);
  const idSet = useAllMembers
    ? new Set(allMemberIds)
    : new Set(Array.isArray(memberIds) ? memberIds : []);

  const scopedMembers = registry.members.filter((m) => idSet.has(m.id));
  const scopedRecords = registry.records.filter((r) => idSet.has(r.memberId));

  return {
    scopedMembers,
    scopedRecords,
    scopedRegistry: { members: scopedMembers, records: scopedRecords },
    useAllMembers,
    idSet,
    allMemberIds,
  };
}

function groupRecordsByTypeForMembers(scopedMembers, scopedRecords) {
  return [...scopedMembers]
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((member) => {
      const records = scopedRecords.filter((r) => r.memberId === member.id);
      const byType = Object.create(null);
      for (const record of records) {
        if (!byType[record.type]) byType[record.type] = [];
        byType[record.type].push(record);
      }

      const typeSections = FINANCE_RECORD_TYPES.map((typeDef) => {
        const items = byType[typeDef.id];
        if (!items?.length) return null;
        const sorted = [...items].sort(sortByMaturityEarliest);
        return { typeDef, sorted };
      }).filter(Boolean);

      return { member, typeSections };
    })
    .filter((block) => block.typeSections.length > 0);
}

function reportMeta(registry, scopedMembers, scopedRecords, useAllMembers, idSet) {
  return {
    memberCount: scopedMembers.length,
    recordCount: scopedRecords.length,
    totalMemberCount: registry.members.length,
    allMembersIncluded: useAllMembers || idSet.size >= registry.members.length,
    includedMemberIds: [...idSet],
  };
}

export function toEmergencySnapshotItem(record) {
  const typeInfo = financeRecordTypeMap[record.type];
  return {
    id: record.id,
    title: record.title,
    typeLabel: typeInfo?.label || record.type,
    institution: record.institution || "",
    identifier: record.identifier || "",
    nominee: record.nominee || "",
    maturityDate: record.maturityDate || null,
    notes: record.notes || "",
  };
}

export function toEmergencyOtherDetailItem(detail) {
  return {
    id: detail.id,
    categoryLabel: householdOtherDetailCategoryLabel(detail.category),
    title: detail.title,
    provider: detail.provider || "",
    reference: detail.reference || "",
    contact: detail.contact || "",
    billingCycle: detail.billingCycle || "",
    notes: detail.notes || "",
  };
}

/**
 * Emergency snapshot: holdings contact/reference details only (no balances or totals).
 * @param {{ memberIds?: string[] | null }} options
 */
export function buildFamilyEmergencySnapshotReport(registry, options = {}) {
  const { scopedMembers, scopedRecords, useAllMembers, idSet } = scopeRegistryMembers(
    registry,
    options
  );

  const members = groupRecordsByTypeForMembers(scopedMembers, scopedRecords).map(
    ({ member, typeSections }) => ({
      member,
      typeSections: typeSections.map(({ typeDef, sorted }) => ({
        typeId: typeDef.id,
        label: typeDef.label,
        side: typeDef.side,
        count: sorted.length,
        items: sorted.map(toEmergencySnapshotItem),
      })),
    })
  );

  const otherDetails = (registry.otherDetails || [])
    .map(toEmergencyOtherDetailItem)
    .sort(
      (a, b) =>
        a.categoryLabel.localeCompare(b.categoryLabel) || a.title.localeCompare(b.title)
    );

  return {
    generatedAt: new Date().toISOString(),
    members,
    otherDetails,
    otherDetailCount: otherDetails.length,
    ...reportMeta(registry, scopedMembers, scopedRecords, useAllMembers, idSet),
  };
}

/**
 * Build a household print report: each member → sections per holding type → line items.
 * @param {{ memberIds?: string[] | null }} options — when set, only these member ids are included
 */
export function buildFamilyAssetsPrintReport(registry, options = {}) {
  const { scopedMembers, scopedRecords, scopedRegistry, useAllMembers, idSet } =
    scopeRegistryMembers(registry, options);

  const household = summarizeFamilyFinance(scopedRegistry, {});

  const members = groupRecordsByTypeForMembers(scopedMembers, scopedRecords).map(
    ({ member, typeSections }) => {
      const summary = summarizeFamilyFinance(scopedRegistry, { memberId: member.id });
      return {
        member,
        summary,
        typeSections: typeSections.map(({ typeDef, sorted }) => {
          const total = sorted.reduce((sum, r) => sum + Math.abs(Number(r.value) || 0), 0);
          return {
            typeId: typeDef.id,
            label: typeDef.label,
            side: typeDef.side,
            total,
            count: sorted.length,
            items: sorted,
          };
        }),
      };
    }
  );

  return {
    generatedAt: new Date().toISOString(),
    household,
    members,
    ...reportMeta(registry, scopedMembers, scopedRecords, useAllMembers, idSet),
  };
}

export function recordTypeLabel(typeId) {
  return financeRecordTypeMap[typeId]?.label || typeId;
}