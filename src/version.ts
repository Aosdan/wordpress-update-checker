// WordPress versions are not strict semver. Plugins ship things like
// "2.2", "7.9.6", "1.0.0-beta.2" or occasionally "v3.1". This module
// parses what WordPress actually produces instead of rejecting it.

export interface ParsedVersion {
  segments: number[];
  prerelease: string | null;
  raw: string;
}

const VERSION_RE = /^v?(\d+(?:\.\d+)*)(?:[-+]([0-9A-Za-z.-]+))?$/;

export function parseVersion(value: unknown): ParsedVersion | null {
  if (typeof value !== "string") return null;
  const raw = value.trim();
  const match = VERSION_RE.exec(raw);
  if (!match) return null;
  return {
    segments: match[1].split(".").map((part) => Number(part)),
    prerelease: match[2] ?? null,
    raw,
  };
}

/** Returns -1, 0 or 1. Missing segments count as 0, so 2.2 == 2.2.0. */
export function compareVersions(a: ParsedVersion, b: ParsedVersion): number {
  const length = Math.max(a.segments.length, b.segments.length);
  for (let i = 0; i < length; i++) {
    const diff = (a.segments[i] ?? 0) - (b.segments[i] ?? 0);
    if (diff !== 0) return diff < 0 ? -1 : 1;
  }
  // Same numbers: a release is newer than its own prereleases (1.0 > 1.0-rc1).
  if (a.prerelease === b.prerelease) return 0;
  if (a.prerelease === null) return 1;
  if (b.prerelease === null) return -1;
  return comparePrerelease(a.prerelease, b.prerelease);
}

function comparePrerelease(a: string, b: string): number {
  const left = a.split(".");
  const right = b.split(".");
  const length = Math.max(left.length, right.length);
  for (let i = 0; i < length; i++) {
    const l = left[i];
    const r = right[i];
    if (l === undefined) return -1;
    if (r === undefined) return 1;
    const ln = /^\d+$/.test(l) ? Number(l) : null;
    const rn = /^\d+$/.test(r) ? Number(r) : null;
    if (ln !== null && rn !== null) {
      if (ln !== rn) return ln < rn ? -1 : 1;
    } else if (l !== r) {
      // Plain string order puts alpha < beta < rc, which matches practice.
      return l < r ? -1 : 1;
    }
  }
  return 0;
}

export type UpdateKind =
  | "security"
  | "major"
  | "minor"
  | "patch"
  | "up-to-date"
  | "ahead"
  | "unknown";

/**
 * Classifies the jump from current to latest. `security` is only set when
 * the inventory says so (e.g. from a vulnerability report) — a patch bump
 * alone does not prove a security fix, so this never guesses it.
 */
export function classifyUpdate(
  current: ParsedVersion | null,
  latest: ParsedVersion | null,
  security: boolean,
): UpdateKind {
  if (!current || !latest) return "unknown";
  const cmp = compareVersions(current, latest);
  if (cmp === 0) return "up-to-date";
  if (cmp > 0) return "ahead"; // installed is newer than "latest" (dev build, stale data)
  if (security) return "security";
  if ((current.segments[0] ?? 0) !== (latest.segments[0] ?? 0)) return "major";
  if ((current.segments[1] ?? 0) !== (latest.segments[1] ?? 0)) return "minor";
  return "patch";
}
