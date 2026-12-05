// For how many days articles can be kept before they are dropped.
export const retentionDaysRange = { min: 7, max: 3_650, step: 1 };

// The time before which articles are no longer kept. Null keeps them all.
export function retentionCutoff(days: number | null, now: Date): Date | null {
  return days == null
    ? null
    : new Date(now.getTime() - days * 24 * 60 * 60 * 1_000);
}
