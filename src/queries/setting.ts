import {
  type AutomationKind,
  type Settings,
  settingsSchema,
} from "@/domain/settings";
import type { Database } from "@/prisma/client";

// The settings: what the reader set, and what the app comes with for the
// rest. A value that no longer fits (an older version wrote it) counts as
// not set.
export async function readSettings(db: Database): Promise<Settings> {
  const rows = await db.setting.findMany({
    select: { key: true, value: true },
  });
  const set: Record<string, unknown> = {};
  for (const row of rows) {
    try {
      set[row.key] = JSON.parse(row.value);
    } catch {
      // Left as not set.
    }
  }
  return settingsSchema.parse(set);
}

// How many articles had each thing done to them without being asked for,
// on the day.
export async function readAutomationUsage(
  db: Database,
  input: { day: string },
): Promise<Record<AutomationKind, number>> {
  const rows = await db.automationUsage.findMany({
    where: { day: input.day },
    select: { kind: true, count: true },
  });
  const count = (kind: AutomationKind) =>
    rows.find((row) => row.kind === kind)?.count ?? 0;
  return { translate: count("translate"), summarize: count("summarize") };
}
