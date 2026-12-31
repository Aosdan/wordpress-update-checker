import { classifyUpdate, parseVersion, type UpdateKind } from "./version.js";

export interface InventoryItem {
  name: string;
  slug: string;
  type: "plugin" | "theme" | "core";
  current: string;
  latest: string;
  security: boolean;
  active: boolean | null;
}

export interface CheckedItem extends InventoryItem {
  kind: UpdateKind;
  note: string | null;
}

export interface Report {
  site: string | null;
  checkedAt: string | null;
  items: CheckedItem[];
  summary: Record<UpdateKind, number>;
  problems: string[];
}

const KIND_ORDER: Record<UpdateKind, number> = {
  security: 0,
  major: 1,
  minor: 2,
  patch: 3,
  unknown: 4,
  ahead: 5,
  "up-to-date": 6,
};

/**
 * Accepts two shapes:
 * 1. This tool's own format: { site?, checkedAt?, items: [...] } or a bare
 *    array of items with name/current/latest.
 * 2. WP-CLI output (`wp plugin list --format=json` / `wp theme list`),
 *    where the fields are name/version/update/update_version.
 *
 * Bad rows are collected in `problems` instead of aborting the whole
 * report: one broken plugin entry should not hide a security update
 * sitting further down the list.
 */
export function parseInventory(data: unknown): {
  site: string | null;
  checkedAt: string | null;
  items: InventoryItem[];
  problems: string[];
} {
  const problems: string[] = [];
  let site: string | null = null;
  let checkedAt: string | null = null;
  let rows: unknown[] = [];

  if (Array.isArray(data)) {
    rows = data;
  } else if (data !== null && typeof data === "object") {
    const obj = data as Record<string, unknown>;
    site = typeof obj.site === "string" ? obj.site : null;
    checkedAt = typeof obj.checkedAt === "string" ? obj.checkedAt : null;
    if (Array.isArray(obj.items)) rows = obj.items;
    else problems.push("inventory object has no \"items\" array");
  } else {
    problems.push("inventory is neither an array nor an object");
  }

  const items: InventoryItem[] = [];
  rows.forEach((row, index) => {
    const item = parseRow(row);
    if (item) items.push(item);
    else problems.push(`row ${index + 1}: skipped, missing name or version fields`);
  });
  return { site, checkedAt, items, problems };
}

function parseRow(row: unknown): InventoryItem | null {
  if (row === null || typeof row !== "object") return null;
  const r = row as Record<string, unknown>;
  const name = typeof r.name === "string" ? r.name.trim() : "";
  if (!name) return null;

  const current = String(r.current ?? r.version ?? "").trim();
  const latest = String(r.latest ?? r.update_version ?? "").trim();
  if (!current) return null;

  const type =
    r.type === "theme" || r.type === "core" ? r.type : "plugin";
  const status = typeof r.status === "string" ? r.status : null;

  return {
    name,
    slug: typeof r.slug === "string" && r.slug ? r.slug : name,
    type,
    current,
    // WP-CLI leaves update_version empty when nothing is pending.
    latest: latest || current,
    security: r.security === true,
    active:
      typeof r.active === "boolean"
        ? r.active
        : status === null
          ? null
          : status === "active" || status === "active-network",
  };
}

export function checkInventory(data: unknown): Report {
  const { site, checkedAt, items, problems } = parseInventory(data);
  const checked: CheckedItem[] = items.map((item) => {
    const kind = classifyUpdate(
      parseVersion(item.current),
      parseVersion(item.latest),
      item.security,
    );
    let note: string | null = null;
    if (kind === "unknown") {
      note = `could not parse version "${item.current}" -> "${item.latest}"`;
    } else if (kind === "ahead") {
      note = "installed version is newer than the listed latest (dev build or stale inventory)";
    } else if (item.active === false && kind !== "up-to-date") {
      note = "inactive, update anyway or remove it";
    }
    return { ...item, kind, note };
  });

  checked.sort(
    (a, b) =>
      KIND_ORDER[a.kind] - KIND_ORDER[b.kind] || a.name.localeCompare(b.name),
  );

  const summary: Record<UpdateKind, number> = {
    security: 0,
    major: 0,
    minor: 0,
    patch: 0,
    unknown: 0,
    ahead: 0,
    "up-to-date": 0,
  };
  for (const item of checked) summary[item.kind]++;

  return { site, checkedAt, items: checked, summary, problems };
}

/** Exit-code helper for cron/CI: 1 when an update at or above the level exists. */
export function shouldFail(report: Report, level: "security" | "major" | "any"): boolean {
  const s = report.summary;
  if (level === "security") return s.security > 0;
  if (level === "major") return s.security + s.major > 0;
  return s.security + s.major + s.minor + s.patch > 0;
}
