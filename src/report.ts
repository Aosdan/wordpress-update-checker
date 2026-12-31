import type { Report } from "./checker.js";

const LABEL: Record<string, string> = {
  security: "SECURITY",
  major: "MAJOR   ",
  minor: "minor   ",
  patch: "patch   ",
  unknown: "unknown ",
  ahead: "ahead   ",
  "up-to-date": "ok      ",
};

export function formatText(report: Report): string {
  const lines: string[] = [];
  const title = report.site ? `Update report for ${report.site}` : "Update report";
  lines.push(report.checkedAt ? `${title} (inventory from ${report.checkedAt})` : title);
  lines.push("");

  const pending = report.items.filter((i) => i.kind !== "up-to-date");
  if (pending.length === 0) {
    lines.push("Everything is up to date.");
  }
  for (const item of pending) {
    const arrow =
      item.kind === "up-to-date" || item.kind === "ahead"
        ? item.current
        : `${item.current} -> ${item.latest}`;
    lines.push(`[${LABEL[item.kind]}] ${item.name} (${item.type}) ${arrow}`);
    if (item.note) lines.push(`           ${item.note}`);
  }

  const s = report.summary;
  lines.push("");
  lines.push(
    `Summary: ${s.security} security, ${s.major} major, ${s.minor} minor, ` +
      `${s.patch} patch, ${s.unknown} unknown, ${s["up-to-date"]} up to date ` +
      `(${report.items.length} checked)`,
  );
  for (const problem of report.problems) lines.push(`Warning: ${problem}`);
  return lines.join("\n") + "\n";
}

export function formatJson(report: Report): string {
  return JSON.stringify(report, null, 2) + "\n";
}
