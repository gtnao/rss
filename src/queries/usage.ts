import { automationDay } from "@/domain/settings";
import type { Database } from "@/prisma/client";

type Counts = {
  requests: number;
  inputTokens: number;
  cachedInputTokens: number;
  outputTokens: number;
  characters: number;
};

const none = (): Counts => ({
  requests: 0,
  inputTokens: 0,
  cachedInputTokens: 0,
  outputTokens: 0,
  characters: 0,
});

function add(counts: Counts, row: Omit<Counts, "requests">): void {
  counts.requests += 1;
  counts.inputTokens += row.inputTokens;
  counts.cachedInputTokens += row.cachedInputTokens;
  counts.outputTokens += row.outputTokens;
  counts.characters += row.characters;
}

// What the paid services were asked for over the days up to now, the day
// now is in included: every asking, by the day it was made (as the time zone
// has it), and in all by what it was for, by model, and by whether it was
// done unasked.
export async function readUsage(
  db: Database,
  input: { days: number; now: Date; timeZone: string },
) {
  const dayMs = 24 * 60 * 60 * 1_000;
  const days = Array.from({ length: input.days }, (_, index) =>
    automationDay(
      new Date(input.now.getTime() - (input.days - 1 - index) * dayMs),
      input.timeZone,
    ),
  );
  const rows = await db.usage.findMany({
    // A day more than shown: the first day shown began before as many whole
    // days ago.
    where: {
      createdAt: { gt: new Date(input.now.getTime() - input.days * dayMs) },
    },
    select: {
      purpose: true,
      provider: true,
      model: true,
      automatic: true,
      inputTokens: true,
      cachedInputTokens: true,
      outputTokens: true,
      characters: true,
      createdAt: true,
    },
  });
  const byDay = new Map(
    days.map((day) => [day, new Map<string, Counts>()] as const),
  );
  const byPurpose = new Map<string, Counts & { automatic: number }>();
  const byModel = new Map<
    string,
    Counts & { provider: string; model: string }
  >();
  for (const row of rows) {
    const day = byDay.get(automationDay(row.createdAt, input.timeZone));
    if (day == null) {
      continue;
    }
    const model = `${row.provider}:${row.model}`;
    // Each asking is counted under what it was for and under its model.
    for (const key of [`purpose:${row.purpose}`, `model:${model}`]) {
      const counts = day.get(key) ?? none();
      add(counts, row);
      day.set(key, counts);
    }
    const purpose = byPurpose.get(row.purpose) ?? { ...none(), automatic: 0 };
    add(purpose, row);
    purpose.automatic += row.automatic ? 1 : 0;
    byPurpose.set(row.purpose, purpose);
    const ofModel = byModel.get(model) ?? {
      ...none(),
      provider: row.provider,
      model: row.model,
    };
    add(ofModel, row);
    byModel.set(model, ofModel);
  }
  return {
    days: days.map((day) => ({
      day,
      counts: Object.fromEntries(byDay.get(day) ?? []),
    })),
    byPurpose: [...byPurpose].map(([purpose, counts]) => ({
      purpose,
      ...counts,
    })),
    byModel: [...byModel.values()].sort(
      (one, other) =>
        other.inputTokens +
        other.outputTokens -
        (one.inputTokens + one.outputTokens),
    ),
  };
}

export type Usage = Awaited<ReturnType<typeof readUsage>>;
