/** The one source of "now", so closing dates, reminders and effective dates can be tested. */
let override: Date | null = null;

export const now = (): Date => override ?? new Date();
export const setNow = (value: Date | null): void => { override = value; };

/** Today as YYYY-MM-DD (UTC). */
export const today = (): string => now().toISOString().slice(0, 10);

export const addDays = (isoDate: string, days: number): string => {
  const d = new Date(`${isoDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};
