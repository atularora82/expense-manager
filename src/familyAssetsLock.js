export const FAMILY_ASSETS_LOCK_STORAGE_KEY = "ledger-family-assets-lock";
export const FAMILY_ASSETS_GRID_BALANCES_KEY = "ledger-family-assets-show-grid-balances";

export function normalizeFamilyAssetsLock(raw) {
  if (!raw || typeof raw !== "object") {
    return { enabled: false, pinHash: "" };
  }
  return {
    enabled: Boolean(raw.enabled),
    pinHash: typeof raw.pinHash === "string" ? raw.pinHash : "",
  };
}

export function familyAssetsLockIsActive(lock) {
  return Boolean(lock?.enabled && lock?.pinHash);
}

export function pinFormatValid(pin) {
  const s = String(pin || "").trim();
  return /^\d{4,8}$/.test(s);
}

export async function hashFamilyAssetsPin(pin) {
  const text = String(pin || "").trim();
  const data = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export async function verifyFamilyAssetsPin(pin, pinHash) {
  if (!pinHash) return false;
  const hash = await hashFamilyAssetsPin(pin);
  return hash === pinHash;
}

export function readGridBalancesPref() {
  try {
    return localStorage.getItem(FAMILY_ASSETS_GRID_BALANCES_KEY) !== "0";
  } catch {
    return true;
  }
}

export function writeGridBalancesPref(show) {
  try {
    localStorage.setItem(FAMILY_ASSETS_GRID_BALANCES_KEY, show ? "1" : "0");
  } catch {
    // ignore
  }
}