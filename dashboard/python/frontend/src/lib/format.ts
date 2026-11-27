export function formatGBP(value: number, compact = false): string {
  if (!Number.isFinite(value)) return "£0";
  const abs = Math.abs(value);
  const sign = value < 0 ? "-" : "";
  if (compact) {
    if (abs >= 1_000_000) {
      return `${sign}£${(abs / 1_000_000).toFixed(2).replace(".", ",")}M`;
    }
    if (abs >= 1_000) {
      return `${sign}£${(abs / 1_000).toFixed(1).replace(".", ",")}K`;
    }
  }
  return `${sign}£${abs.toLocaleString("id-ID", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatInt(value: number): string {
  if (!Number.isFinite(value)) return "0";
  return Math.round(value).toLocaleString("id-ID");
}

export function formatPct(value: number | null | undefined, digits = 2): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "-";
  return `${value.toFixed(digits).replace(".", ",")}%`;
}

export const DAY_NAME_ID: Record<string, string> = {
  Monday: "Senin",
  Tuesday: "Selasa",
  Wednesday: "Rabu",
  Thursday: "Kamis",
  Friday: "Jumat",
  Saturday: "Sabtu",
  Sunday: "Minggu",
};

export const SEGMENT_BADGE_STYLES: Record<string, string> = {
  Champions: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  "Loyal Customers": "bg-cyan-500/15 text-cyan-300 border-cyan-500/30",
  "Potential Loyalists": "bg-sky-500/15 text-sky-300 border-sky-500/30",
  "Recent Customers": "bg-indigo-500/15 text-indigo-300 border-indigo-500/30",
  "Need Attention": "bg-amber-500/15 text-amber-300 border-amber-500/30",
  "Can't Lose Them": "bg-orange-500/15 text-orange-300 border-orange-500/30",
  "At Risk": "bg-rose-500/15 text-rose-300 border-rose-500/30",
  "Hibernating / Lost": "bg-slate-500/15 text-slate-300 border-slate-600/40",
};
