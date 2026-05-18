import { format } from "date-fns";
import { zhCN } from "date-fns/locale";

export function formatDate(date: string | Date): string {
  return format(new Date(date), "yyyy-MM-dd", { locale: zhCN });
}

export function formatDateTime(date: string | Date): string {
  return format(new Date(date), "yyyy-MM-dd HH:mm", { locale: zhCN });
}

export const statusMap: Record<string, { label: string; color: string; bg: string }> = {
  correct: { label: "全对", color: "text-green-700", bg: "bg-green-100" },
  revised: { label: "已订正", color: "text-blue-700", bg: "bg-blue-100" },
  not_revised: { label: "未订正", color: "text-red-700", bg: "bg-red-100" },
  no_record: { label: "未布置", color: "text-gray-500", bg: "bg-gray-100" },
};

export function cn(...classes: (string | false | null | undefined)[]) {
  return classes.filter(Boolean).join(" ");
}
