/**
 * Rolling indexation window for per-date puzzle pages.
 *
 * Only the newest 30 days stay indexable and in the sitemap. Older date pages
 * remain live (200 OK) with `noindex, follow` so readers and bookmarks keep
 * working while link equity flows back to the hubs without hurting crawl
 * budget or site-wide indexation ratio.
 */
export const DATE_PAGE_INDEX_WINDOW_DAYS = 30;

export function isDatePageExpired(
  date: string,
  today: string,
  maxAgeDays: number = DATE_PAGE_INDEX_WINDOW_DAYS
): boolean {
  const targetMs = Date.parse(`${date}T00:00:00Z`);
  const todayMs = Date.parse(`${today}T00:00:00Z`);
  if (Number.isNaN(targetMs) || Number.isNaN(todayMs)) return false;
  const ageDays = Math.floor((todayMs - targetMs) / 86_400_000);
  return ageDays > maxAgeDays;
}
