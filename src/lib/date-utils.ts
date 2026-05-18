/**
 * 将日期字符串转换为 UTC 范围
 * 返回当天的 00:00:00.000 UTC 到 23:59:59.999 UTC
 */
export function getDateRangeUTC(dateStr: string): { start: Date; end: Date } {
  const [year, month, day] = dateStr.split("-").map(Number);
  const start = new Date(Date.UTC(year, month - 1, day, 0, 0, 0, 0));
  const end = new Date(Date.UTC(year, month - 1, day, 23, 59, 59, 999));
  return { start, end };
}

/**
 * 验证日期范围
 */
export function validateDateRange(start: Date, end: Date): boolean {
  return start <= end;
}

/**
 * 检查日期字符串是否有效
 */
export function isValidDateString(dateStr: string): boolean {
  if (!dateStr) return false;
  const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
  if (!dateRegex.test(dateStr)) return false;
  const [year, month, day] = dateStr.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}
