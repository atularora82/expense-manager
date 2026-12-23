import { holdingGridColumnFlags } from "./familyFinance.js";

/**
 * Column model for FamilyAssetsTable (one holding type per grid).
 * @param {string | null} holdingTypeId
 * @param {{ showMemberColumn?: boolean }} options
 */
export function buildHoldingGridColumns(holdingTypeId, { showMemberColumn = false } = {}) {
  const flags = holdingTypeId
    ? holdingGridColumnFlags(holdingTypeId)
    : {
        nominee: true,
        annualFee: true,
        maturity: true,
        interest: true,
      };

  /** @type {Array<{ id: string, label: string, sortKey?: string, filterKey?: string, align?: string, width: number, grow?: boolean }>} */
  const cols = [
    {
      id: "identifier",
      label: "Acct #",
      sortKey: "identifier",
      filterKey: "identifier",
      width: 108,
    },
  ];

  if (showMemberColumn) {
    cols.push({
      id: "member",
      label: "Member",
      sortKey: "memberName",
      filterKey: "memberName",
      width: 88,
    });
  }

  cols.push(
    {
      id: "title",
      label: "Description",
      sortKey: "title",
      filterKey: "title",
      width: 160,
      grow: true,
    },
    {
      id: "institution",
      label: "Bank",
      sortKey: "institution",
      filterKey: "institution",
      width: 108,
    }
  );

  if (flags.nominee) {
    cols.push({ id: "nominee", label: "Nominee", width: 100 });
  }

  cols.push({
    id: "balance",
    label: "Balance",
    sortKey: "value",
    filterKey: "balance",
    align: "right",
    width: 116,
  });

  if (flags.interest) {
    cols.push({
      id: "interest",
      label: "Rate",
      sortKey: "interestRate",
      filterKey: "interestRate",
      align: "right",
      width: 72,
    });
  }

  if (flags.annualFee) {
    cols.push({
      id: "annualFee",
      label: "Annual fee",
      align: "right",
      width: 96,
    });
  }

  if (flags.maturity) {
    cols.push(
      {
        id: "maturityAmt",
        label: "Mat. amount",
        align: "right",
        width: 108,
      },
      {
        id: "maturityDate",
        label: "Maturity",
        sortKey: "maturityDate",
        filterKey: "maturityDate",
        align: "right",
        width: 100,
      }
    );
  }

  cols.push({ id: "actions", label: "", width: 52 });

  return cols;
}

export function holdingGridMinWidth(columns) {
  const fixed = columns.reduce((sum, c) => sum + (c.grow ? 0 : c.width), 0);
  const growMin = columns.some((c) => c.grow) ? 140 : 0;
  return fixed + growMin;
}