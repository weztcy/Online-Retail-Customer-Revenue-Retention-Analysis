"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  AlertTriangle,
  ArrowDownUp,
  BarChart3,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Compass,
  FileSpreadsheet,
  Filter,
  Globe2,
  Info,
  Layers,
  LayoutDashboard,
  Package,
  RefreshCw,
  Search,
  ShieldAlert,
  TrendingUp,
  Users,
} from "lucide-react";
import {
  DAY_NAME_ID,
  SEGMENT_BADGE_STYLES,
  formatGBP,
  formatInt,
  formatPct,
} from "@/lib/format";

const DATA_BASE_URL = "http://127.0.0.1:8000";

interface OverviewResponse {
  kpis: {
    gross_sales_revenue: number;
    cancellation_amount: number;
    net_revenue: number;
    cancellation_rate_pct: number;
    gross_orders: number;
    cancelled_orders: number;
    aov_net: number;
    aov_gross: number;
    identified_customers: number;
    repeat_customers: number;
    repeat_purchase_rate_pct: number;
    identified_net_revenue: number;
    guest_net_revenue: number;
    yoy_jan_nov_2010: number;
    yoy_jan_nov_2011: number;
    yoy_jan_nov_growth_pct: number | null;
  };
  monthly_series: Array<{
    year_month: string;
    gross_sales_revenue: number;
    merchandise_gross_revenue: number;
    cancellation_amount: number;
    cancellation_abs: number;
    net_revenue: number;
    cancellation_rate_pct: number;
    gross_orders: number;
    active_customers: number;
    new_customers: number;
    returning_customers: number;
    is_partial: boolean;
  }>;
  temporal_patterns: {
    day_of_week: Array<{
      day_of_week_num: number;
      day_of_week: string;
      gross_revenue: number;
      orders: number;
    }>;
  };
}

interface CohortResponse {
  benchmarks: Record<
    string,
    {
      cohorts_count: number;
      weighted_customer_retention_pct: number | null;
      weighted_revenue_retention_pct: number | null;
    }
  >;
  retention_curve: Array<{
    cohort_index: number;
    cohorts: number;
    customer_retention_pct: number;
    revenue_retention_pct: number;
  }>;
  heatmap: Array<{
    cohort_month: string;
    cohort_index: number;
    cohort_size: number;
    active_customers: number;
    retention_rate_pct: number;
    revenue_retention_pct: number;
  }>;
}

interface RfmResponse {
  segments: Array<{
    rfm_segment: string;
    customers: number;
    net_revenue: number;
    gross_revenue: number;
    cancellation_amount: number;
    avg_recency_days: number;
    avg_frequency: number;
    avg_net_monetary: number;
    median_net_monetary: number;
    customer_share_pct: number;
    revenue_share_pct: number;
    cancellation_rate_pct: number;
  }>;
  pareto_curve: Array<{
    customer_pct: number;
    customer_count: number;
    cum_revenue_share_pct: number;
  }>;
  statistical_tests: {
    mannwhitney_aov_intl_vs_uk: {
      uk_median_aov_net: number;
      intl_median_aov_net: number;
      p_value: number;
    };
    chi2_repeat_buyer_vs_uk_region: {
      uk_repeat_rate_pct: number;
      intl_repeat_rate_pct: number;
      p_value: number;
    };
    spearman_freq_vs_cancellation_rate: {
      rho: number;
    };
    spearman_recency_vs_net_monetary: {
      rho: number;
    };
  };
}

interface GeoProdResponse {
  countries: Array<{
    country_clean: string;
    region_group: string;
    gross_revenue: number;
    cancellation_amount: number;
    net_revenue: number;
    gross_orders: number;
    identified_customers: number;
    cancellation_rate_pct: number;
    aov_net: number;
    net_revenue_share_pct: number;
  }>;
  top_products: Array<{
    StockCode: string;
    description_clean: string;
    is_merchandise: boolean;
    gross_revenue: number;
    cancellation_amount: number;
    net_revenue: number;
    units_sold: number;
    gross_orders: number;
    unique_customers: number;
    cancellation_rate_pct: number;
  }>;
  top_cancelled_skus: Array<{
    StockCode: string;
    description_clean: string;
    is_merchandise: boolean;
    gross_revenue: number;
    cancellation_amount: number;
    net_revenue: number;
    cancelled_orders: number;
  }>;
}

interface CustomersResponse {
  total: number;
  page: number;
  page_size: number;
  items: Array<{
    customer_id: number;
    country_primary: string;
    region_group: string;
    rfm_segment: string;
    recency_days: number;
    frequency_orders: number;
    cancelled_orders: number;
    gross_monetary: number;
    cancellation_monetary: number;
    net_monetary: number;
    avg_order_value_net: number;
    cancellation_rate_pct: number;
    first_purchase_dt: string;
    last_purchase_dt: string;
  }>;
}

const NAV_ITEMS = [
  { id: "ringkasan", label: "Ringkasan Eksekutif", icon: LayoutDashboard },
  { id: "tren", label: "Tren & Pembatalan", icon: TrendingUp },
  { id: "kohort", label: "Retensi Kohort", icon: Layers },
  { id: "rfm", label: "Segmentasi RFM", icon: Users },
  { id: "geografi", label: "Geografi & Produk", icon: Globe2 },
  { id: "pelanggan", label: "Detail Pelanggan", icon: FileSpreadsheet },
  { id: "insights", label: "Insights & Aksi", icon: Compass },
  { id: "konteks", label: "Definisi & Catatan", icon: Info },
];

const SEGMENT_COLORS: Record<string, string> = {
  Champions: "#10B981",
  "Loyal Customers": "#06B6D4",
  "At Risk": "#F43F5E",
  "Can't Lose Them": "#F97316",
  "Potential Loyalists": "#38BDF8",
  "Need Attention": "#F59E0B",
  "Hibernating / Lost": "#64748B",
  "Recent Customers": "#818CF8",
};

function heatColor(pct: number | undefined, isM0 = false): string {
  if (pct === undefined) return "bg-slate-900/40 text-slate-600";
  if (isM0) return "bg-emerald-500/30 text-emerald-200 font-semibold";
  if (pct >= 35) return "bg-emerald-500/35 text-emerald-100";
  if (pct >= 28) return "bg-emerald-500/25 text-emerald-200";
  if (pct >= 22) return "bg-cyan-500/25 text-cyan-200";
  if (pct >= 15) return "bg-sky-500/20 text-sky-200";
  return "bg-slate-800/80 text-slate-300";
}

export default function DashboardApp() {
  const [months, setMonths] = useState<string[]>([]);
  const [regions, setRegions] = useState<string[]>(["All"]);
  const [segments, setSegments] = useState<string[]>(["All"]);

  const [startMonth, setStartMonth] = useState("2009-12");
  const [endMonth, setEndMonth] = useState("2011-12");
  const [region, setRegion] = useState("All");
  const [includePartial, setIncludePartial] = useState(true);
  const [includeNonMerch, setIncludeNonMerch] = useState(false);

  const [custSegment, setCustSegment] = useState("All");
  const [custSearch, setCustSearch] = useState("");
  const [custSort, setCustSort] = useState("net_monetary");
  const [custOrder, setCustOrder] = useState<"asc" | "desc">("desc");
  const [custPage, setCustPage] = useState(1);

  const [overview, setOverview] = useState<OverviewResponse | null>(null);
  const [cohort, setCohort] = useState<CohortResponse | null>(null);
  const [rfm, setRfm] = useState<RfmResponse | null>(null);
  const [geoProd, setGeoProd] = useState<GeoProdResponse | null>(null);
  const [customers, setCustomers] = useState<CustomersResponse | null>(null);

  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [activeNav, setActiveNav] = useState("ringkasan");

  // Load filter options once
  useEffect(() => {
    fetch(`${DATA_BASE_URL}/api/filters`)
      .then((r) => r.json())
      .then((d) => {
        if (d.months) setMonths(d.months);
        if (d.regions) setRegions(d.regions);
        if (d.segments) setSegments(d.segments);
      })
      .catch(() => {
        setErrorMsg("Gagal memuat opsi filter analisis.");
      });
  }, []);

  // Load main analytical sections when global filters change
  useEffect(() => {
    let active = true;
    setLoading(true);
    setErrorMsg(null);

    const effStart = startMonth <= endMonth ? startMonth : endMonth;
    const effEnd = endMonth >= startMonth ? endMonth : startMonth;

    Promise.all([
      fetch(
        `${DATA_BASE_URL}/api/overview?start_month=${effStart}&end_month=${effEnd}&region=${encodeURIComponent(
          region
        )}&include_partial=${includePartial}`
      ).then((r) => r.json()),
      fetch(`${DATA_BASE_URL}/api/cohort?include_partial=${includePartial}`).then((r) =>
        r.json()
      ),
      fetch(`${DATA_BASE_URL}/api/rfm?region=${encodeURIComponent(region)}`).then((r) =>
        r.json()
      ),
      fetch(
        `${DATA_BASE_URL}/api/geography-products?region=${encodeURIComponent(
          region
        )}&include_non_merchandise=${includeNonMerch}`
      ).then((r) => r.json()),
    ])
      .then(([ov, coh, rf, gp]) => {
        if (!active) return;
        setOverview(ov);
        setCohort(coh);
        setRfm(rf);
        setGeoProd(gp);
        setLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setErrorMsg("Terjadi kendala saat mengambil data metrik retensi dan transaksi.");
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [startMonth, endMonth, region, includePartial, includeNonMerch]);

  // Load paginated customer table
  useEffect(() => {
    let active = true;
    fetch(
      `${DATA_BASE_URL}/api/customers?segment=${encodeURIComponent(
        custSegment
      )}&region=${encodeURIComponent(region)}&search=${encodeURIComponent(
        custSearch
      )}&sort_by=${custSort}&order=${custOrder}&page=${custPage}&page_size=10`
    )
      .then((r) => r.json())
      .then((d) => {
        if (active) setCustomers(d);
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [custSegment, region, custSearch, custSort, custOrder, custPage]);

  // Build pivoted cohort matrix (select representative mature monthly cohorts 2010-01 .. 2011-06)
  const cohortMatrix = useMemo(() => {
    if (!cohort) return { rows: [], maxIdx: 12 };
    const byMonth = new Map<
      string,
      { cohort_size: number; cells: Map<number, number> }
    >();
    for (const item of cohort.heatmap) {
      if (item.cohort_month < "2010-01" || item.cohort_month > "2011-06") continue;
      if (!byMonth.has(item.cohort_month)) {
        byMonth.set(item.cohort_month, {
          cohort_size: item.cohort_size,
          cells: new Map(),
        });
      }
      byMonth.get(item.cohort_month)!.cells.set(item.cohort_index, item.retention_rate_pct);
    }
    const rows = Array.from(byMonth.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      // Show every cohort smoothly; 18 cohorts fits cleanly in table
      .map(([month, val]) => ({
        month,
        cohort_size: val.cohort_size,
        cells: val.cells,
      }));
    return { rows, maxIdx: 12 };
  }, [cohort]);

  const isReady = Boolean(!loading && overview && cohort && rfm && geoProd && customers);

  const k = overview?.kpis;

  const handleSort = (col: string) => {
    if (custSort === col) {
      setCustOrder((prev) => (prev === "desc" ? "asc" : "desc"));
    } else {
      setCustSort(col);
      setCustOrder("desc");
    }
    setCustPage(1);
  };

  const resetFilters = () => {
    setStartMonth("2009-12");
    setEndMonth("2011-12");
    setRegion("All");
    setIncludePartial(true);
    setIncludeNonMerch(false);
    setCustSegment("All");
    setCustSearch("");
    setCustPage(1);
  };

  const totalPages = customers ? Math.max(1, Math.ceil(customers.total / customers.page_size)) : 1;

  return (
    <div
      data-dashboard-ready={isReady ? "true" : "false"}
      className="min-h-screen flex bg-[#090D16] text-slate-100"
    >
      {/* Left Sidebar (stretches full document height to prevent blank voids in full-page captures) */}
      <aside className="w-60 shrink-0 bg-[#0C1220] border-r border-slate-800/80 flex flex-col">
        <div className="sticky top-0 flex flex-col h-screen justify-between p-5">
          <div>
            <div className="flex items-center gap-2.5 mb-6">
              <div className="w-8 h-8 rounded-lg bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
                <BarChart3 className="w-4 h-4" />
              </div>
              <div>
                <p className="text-xs font-semibold tracking-wider uppercase text-emerald-400">
                  Retail Analytics
                </p>
                <p className="text-[11px] text-slate-400">Retensi &amp; Pendapatan</p>
              </div>
            </div>

            <nav className="space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = activeNav === item.id;
                return (
                  <a
                    key={item.id}
                    href={`#${item.id}`}
                    onClick={() => setActiveNav(item.id)}
                    className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
                      isActive
                        ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/25"
                        : "text-slate-400 hover:text-slate-100 hover:bg-slate-800/60"
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span>{item.label}</span>
                  </a>
                );
              })}
            </nav>
          </div>

          <div className="pt-4 border-t border-slate-800/80 space-y-2.5 text-[11px] text-slate-400">
            <div className="bg-slate-900/90 border border-slate-800 rounded-lg p-3 space-y-1.5">
              <p className="font-semibold text-slate-200">Cakupan Rekaman</p>
              <p>Periode: Des 2009 – Des 2011</p>
              <p>1.033.036 baris tervalidasi</p>
              <p>Mata Uang: GBP (£)</p>
            </div>
            <p className="text-[10px] text-slate-500 leading-relaxed">
              *Des 2011 hanya mencakup 9 hari pertama (s.d. 9 Des 2011).
            </p>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 min-w-0 px-7 py-6 space-y-6">
        {/* Header & Global Filter Bar */}
        <header id="ringkasan" className="space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1.5 max-w-4xl">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-emerald-500/10 text-emerald-300 border border-emerald-500/25">
                  Periode: Des 2009 – Des 2011
                </span>
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-slate-800 text-slate-300 border border-slate-700">
                  Sumber: Transaksi Online Retail II · 43 Wilayah
                </span>
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-amber-500/10 text-amber-300 border border-amber-500/25">
                  Des 2011 Parsial (s.d. 9 Des)
                </span>
              </div>
              <h1 className="text-2xl font-bold tracking-tight text-white">
                Online Retail Customer &amp; Revenue Retention Analysis
              </h1>
              <p className="text-sm text-slate-400">
                Evaluasi kinerja Net Revenue, kebocoran pembatalan pesanan, dinamika retensi
                kohort, segmentasi nilai pelanggan (RFM), serta perbandingan pasar UK vs.
                Internasional.
              </p>
            </div>

            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-700 transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Reset Filter
            </button>
          </div>

          {/* Filter Strip */}
          <div className="bg-[#111827] border border-slate-800/90 rounded-xl px-4 py-3 flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-2 text-xs font-medium text-slate-300">
              <Filter className="w-3.5 h-3.5 text-emerald-400" />
              <span>Filter Global:</span>
            </div>

            <div className="flex items-center gap-2">
              <label className="text-xs text-slate-400" htmlFor="filter-start">
                Dari
              </label>
              <select
                id="filter-start"
                value={startMonth}
                onChange={(e) => setStartMonth(e.target.value)}
                className="bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-emerald-500"
              >
                {(months.length ? months : ["2009-12"]).map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2">
              <label className="text-xs text-slate-400" htmlFor="filter-end">
                Sampai
              </label>
              <select
                id="filter-end"
                value={endMonth}
                onChange={(e) => setEndMonth(e.target.value)}
                className="bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-emerald-500"
              >
                {(months.length ? months : ["2011-12"]).map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2">
              <label className="text-xs text-slate-400" htmlFor="filter-region">
                Wilayah
              </label>
              <select
                id="filter-region"
                value={region}
                onChange={(e) => {
                  setRegion(e.target.value);
                  setCustPage(1);
                }}
                className="bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-emerald-500"
              >
                {regions.map((r) => (
                  <option key={r} value={r}>
                    {r === "All" ? "Semua Wilayah" : r}
                  </option>
                ))}
              </select>
            </div>

            <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer ml-auto">
              <input
                type="checkbox"
                checked={includePartial}
                onChange={(e) => setIncludePartial(e.target.checked)}
                className="rounded border-slate-700 bg-slate-900 text-emerald-500 focus:ring-emerald-500"
              />
              <span>Sertakan Des 2011 Parsial</span>
            </label>
          </div>
        </header>

        {errorMsg && (
          <div className="bg-rose-500/10 border border-rose-500/30 rounded-xl p-4 text-sm text-rose-200 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* KPI Grid (6 Cards) */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
          <div className="bg-[#111827] border border-slate-800/90 rounded-xl p-4 space-y-1.5">
            <p className="text-[11px] font-medium text-slate-400 uppercase tracking-wide">
              Net Revenue
            </p>
            <p className="text-2xl font-bold text-white tabular-nums">
              {k ? formatGBP(k.net_revenue, true) : "..."}
            </p>
            <p className="text-[11px] text-slate-400">
              Gross: {k ? formatGBP(k.gross_sales_revenue, true) : "..."}
            </p>
            <p className="text-[11px] font-medium text-emerald-400">
              YoY Jan–Nov:{" "}
              {k?.yoy_jan_nov_growth_pct !== null && k?.yoy_jan_nov_growth_pct !== undefined
                ? `${k.yoy_jan_nov_growth_pct >= 0 ? "+" : ""}${formatPct(
                    k.yoy_jan_nov_growth_pct
                  )}`
                : "-"}
            </p>
          </div>

          <div className="bg-[#111827] border border-slate-800/90 rounded-xl p-4 space-y-1.5">
            <p className="text-[11px] font-medium text-slate-400 uppercase tracking-wide">
              Cancellation Leakage
            </p>
            <p className="text-2xl font-bold text-rose-400 tabular-nums">
              {k ? formatGBP(Math.abs(k.cancellation_amount), true) : "..."}
            </p>
            <p className="text-[11px] text-slate-400">
              Rasio vs Gross: {k ? formatPct(k.cancellation_rate_pct) : "..."}
            </p>
            <p className="text-[11px] text-slate-400">
              {k ? formatInt(k.cancelled_orders) : "..."} faktur pembatalan
            </p>
          </div>

          <div className="bg-[#111827] border border-slate-800/90 rounded-xl p-4 space-y-1.5">
            <p className="text-[11px] font-medium text-slate-400 uppercase tracking-wide">
              Net AOV
            </p>
            <p className="text-2xl font-bold text-white tabular-nums">
              {k ? formatGBP(k.aov_net) : "..."}
            </p>
            <p className="text-[11px] text-slate-400">
              Gross AOV: {k ? formatGBP(k.aov_gross) : "..."}
            </p>
            <p className="text-[11px] text-cyan-400">
              {k ? formatInt(k.gross_orders) : "..."} pesanan valid
            </p>
          </div>

          <div className="bg-[#111827] border border-slate-800/90 rounded-xl p-4 space-y-1.5">
            <p className="text-[11px] font-medium text-slate-400 uppercase tracking-wide">
              Repeat Purchase Rate
            </p>
            <p className="text-2xl font-bold text-emerald-400 tabular-nums">
              {k ? formatPct(k.repeat_purchase_rate_pct) : "..."}
            </p>
            <p className="text-[11px] text-slate-400">
              {k ? formatInt(k.repeat_customers) : "..."} repeat buyers
            </p>
            <p className="text-[11px] text-slate-400">
              dari {k ? formatInt(k.identified_customers) : "..."} pelanggan teridentifikasi
            </p>
          </div>

          <div className="bg-[#111827] border border-slate-800/90 rounded-xl p-4 space-y-1.5">
            <p className="text-[11px] font-medium text-slate-400 uppercase tracking-wide">
              Cohort Retention (M1→M12)
            </p>
            <p className="text-2xl font-bold text-cyan-400 tabular-nums">
              {cohort
                ? `${formatPct(cohort.benchmarks.month_1.weighted_customer_retention_pct, 1)} → ${formatPct(
                    cohort.benchmarks.month_12.weighted_customer_retention_pct,
                    1
                  )}`
                : "..."}
            </p>
            <p className="text-[11px] text-slate-400">
              Rev Retention M12:{" "}
              {cohort
                ? formatPct(cohort.benchmarks.month_12.weighted_revenue_retention_pct)
                : "..."}
            </p>
            <p className="text-[11px] text-slate-400">Basis kohort penuh non-parsial</p>
          </div>

          <div className="bg-[#111827] border border-slate-800/90 rounded-xl p-4 space-y-1.5">
            <p className="text-[11px] font-medium text-slate-400 uppercase tracking-wide">
              Pareto Top 20% Pelanggan
            </p>
            <p className="text-2xl font-bold text-amber-400 tabular-nums">
              {rfm && rfm.pareto_curve.length >= 2
                ? formatPct(rfm.pareto_curve[1].cum_revenue_share_pct)
                : "..."}
            </p>
            <p className="text-[11px] text-slate-400">
              Top 10%:{" "}
              {rfm && rfm.pareto_curve.length >= 1
                ? formatPct(rfm.pareto_curve[0].cum_revenue_share_pct)
                : "..."}
            </p>
            <p className="text-[11px] text-slate-400">
              {rfm && rfm.pareto_curve.length >= 2
                ? `${formatInt(rfm.pareto_curve[1].customer_count)} akun teratas`
                : "..."}
            </p>
          </div>
        </section>

        {/* Section 2: Monthly Revenue & Cancellation Trend + New vs Returning Customers */}
        <section id="tren" className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          <div className="xl:col-span-8 bg-[#111827] border border-slate-800/90 rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-white">
                  Tren Net Revenue, Gross Revenue &amp; Kebocoran Pembatalan Bulanan
                </h2>
                <p className="text-xs text-slate-400">
                  Puncak musiman terjadi di Q4 (Nov 2010 &amp; Nov 2011); lonjakan pembatalan Jan
                  2011 &amp; Des 2011 dipicu dua pesanan grosir ekstrem yang dibatalkan seketika.
                </p>
              </div>
              <div className="flex items-center gap-3 text-[11px] text-slate-300">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-emerald-400" />
                  Net Revenue
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-slate-500" />
                  Gross Revenue
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-rose-400" />
                  Pembatalan (£)
                </span>
              </div>
            </div>

            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart
                  data={overview?.monthly_series ?? []}
                  margin={{ top: 8, right: 12, left: 4, bottom: 0 }}
                >
                  <CartesianGrid stroke="#1E293B" strokeDasharray="3 3" vertical={false} />
                  <XAxis
                    dataKey="year_month"
                    tick={{ fill: "#94A3B8", fontSize: 11 }}
                    axisLine={{ stroke: "#334155" }}
                    tickLine={false}
                    interval={1}
                  />
                  <YAxis
                    tick={{ fill: "#94A3B8", fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) => `£${Math.round(v / 1000)}k`}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#0F172A",
                      borderColor: "#334155",
                      borderRadius: "10px",
                      fontSize: "12px",
                    }}
                    formatter={(val: number, name: string) => [formatGBP(val), name]}
                    labelFormatter={(label) =>
                      label === "2011-12" ? `${label} (Parsial s.d. 9 Des)` : `Bulan ${label}`
                    }
                  />
                  <Area
                    type="monotone"
                    dataKey="gross_sales_revenue"
                    name="Gross Revenue"
                    stroke="#64748B"
                    fill="#334155"
                    fillOpacity={0.22}
                    strokeWidth={1.5}
                    isAnimationActive={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="net_revenue"
                    name="Net Revenue"
                    stroke="#10B981"
                    strokeWidth={2.5}
                    dot={{ r: 3, fill: "#10B981" }}
                    isAnimationActive={false}
                  />
                  <Bar
                    dataKey="cancellation_abs"
                    name="Nilai Pembatalan"
                    fill="#F43F5E"
                    fillOpacity={0.85}
                    radius={[3, 3, 0, 0]}
                    barSize={12}
                    isAnimationActive={false}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="xl:col-span-4 bg-[#111827] border border-slate-800/90 rounded-xl p-5 space-y-4">
            <div>
              <h2 className="text-base font-semibold text-white">
                Pelanggan Baru vs. Berulang &amp; Ritme Hari
              </h2>
              <p className="text-xs text-slate-400">
                Pada akhir 2011, ~85–89% pelanggan aktif bulanan berasal dari pelanggan berulang.
              </p>
            </div>

            <div className="h-44 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={overview?.monthly_series ?? []}
                  margin={{ top: 4, right: 18, left: -12, bottom: 0 }}
                >
                  <CartesianGrid stroke="#1E293B" strokeDasharray="3 3" vertical={false} />
                  <XAxis
                    dataKey="year_month"
                    tick={{ fill: "#94A3B8", fontSize: 10 }}
                    axisLine={{ stroke: "#334155" }}
                    tickLine={false}
                    interval={3}
                  />
                  <YAxis
                    tick={{ fill: "#94A3B8", fontSize: 10 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#0F172A",
                      borderColor: "#334155",
                      borderRadius: "10px",
                      fontSize: "12px",
                    }}
                    formatter={(val: number, name: string) => [formatInt(val), name]}
                  />
                  <Bar
                    dataKey="returning_customers"
                    stackId="cust"
                    name="Pelanggan Berulang"
                    fill="#06B6D4"
                    isAnimationActive={false}
                  />
                  <Bar
                    dataKey="new_customers"
                    stackId="cust"
                    name="Pelanggan Baru"
                    fill="#10B981"
                    radius={[3, 3, 0, 0]}
                    isAnimationActive={false}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>

            {/* Day of Week Mini Rhythm */}
            <div className="pt-2 border-t border-slate-800/80 space-y-2">
              <p className="text-xs font-medium text-slate-300">
                Pola Gross Revenue per Hari (B2B Weekday Peak)
              </p>
              <div className="grid grid-cols-7 gap-1.5">
                {(overview?.temporal_patterns.day_of_week ?? []).map((d) => {
                  const maxRev = 4_200_000;
                  const pct = Math.max(4, Math.round((d.gross_revenue / maxRev) * 100));
                  return (
                    <div
                      key={d.day_of_week}
                      className="bg-slate-900/80 border border-slate-800 rounded-lg p-1.5 text-center space-y-1"
                    >
                      <p className="text-[10px] text-slate-400">
                        {DAY_NAME_ID[d.day_of_week]?.slice(0, 3) ?? d.day_of_week.slice(0, 3)}
                      </p>
                      <div className="h-7 flex items-end justify-center">
                        <div
                          className={`w-3.5 rounded-t ${
                            d.day_of_week === "Saturday" ? "bg-rose-500/50" : "bg-cyan-400/80"
                          }`}
                          style={{ height: `${pct}%` }}
                        />
                      </div>
                      <p className="text-[10px] font-medium text-slate-200 tabular-nums">
                        {formatGBP(d.gross_revenue, true).replace("£", "")}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* Section 3: Cohort Retention Curve & Heatmap Matrix */}
        <section id="kohort" className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          <div className="xl:col-span-5 bg-[#111827] border border-slate-800/90 rounded-xl p-5 space-y-4">
            <div>
              <h2 className="text-base font-semibold text-white">
                Kurva Retensi Pelanggan vs. Revenue Retention (M0–M18)
              </h2>
              <p className="text-xs text-slate-400">
                Retensi pelanggan stabil di ~21–25% pasca-M1, namun Net Revenue Retention naik
                ke 33,86% di M12 karena ekspansi belanja pelanggan yang bertahan.
              </p>
            </div>

            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart
                  data={(cohort?.retention_curve ?? []).filter((r) => r.cohort_index >= 1)}
                  margin={{ top: 8, right: 12, left: -8, bottom: 0 }}
                >
                  <CartesianGrid stroke="#1E293B" strokeDasharray="3 3" vertical={false} />
                  <XAxis
                    dataKey="cohort_index"
                    tick={{ fill: "#94A3B8", fontSize: 11 }}
                    tickFormatter={(v) => `M${v}`}
                    axisLine={{ stroke: "#334155" }}
                  />
                  <YAxis
                    tick={{ fill: "#94A3B8", fontSize: 11 }}
                    tickFormatter={(v) => `${v}%`}
                    domain={[0, 45]}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#0F172A",
                      borderColor: "#334155",
                      borderRadius: "10px",
                      fontSize: "12px",
                    }}
                    formatter={(val: number, name: string) => [formatPct(val), name]}
                    labelFormatter={(v) => `Bulan ke-${v} pasca akuisisi`}
                  />
                  <Line
                    type="monotone"
                    dataKey="revenue_retention_pct"
                    name="Net Revenue Retention"
                    stroke="#10B981"
                    strokeWidth={2.5}
                    dot={{ r: 3, fill: "#10B981" }}
                    isAnimationActive={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="customer_retention_pct"
                    name="Customer Retention"
                    stroke="#38BDF8"
                    strokeWidth={2.5}
                    dot={{ r: 3, fill: "#38BDF8" }}
                    isAnimationActive={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>

            <div className="grid grid-cols-4 gap-2 pt-1">
              {[
                { label: "M1 Retensi", val: cohort?.benchmarks.month_1 },
                { label: "M3 Retensi", val: cohort?.benchmarks.month_3 },
                { label: "M6 Retensi", val: cohort?.benchmarks.month_6 },
                { label: "M12 Retensi", val: cohort?.benchmarks.month_12 },
              ].map((b) => (
                <div
                  key={b.label}
                  className="bg-slate-900/80 border border-slate-800 rounded-lg p-2.5"
                >
                  <p className="text-[10px] text-slate-400">{b.label}</p>
                  <p className="text-sm font-bold text-cyan-300 tabular-nums">
                    {formatPct(b.val?.weighted_customer_retention_pct, 1)}
                  </p>
                  <p className="text-[10px] text-emerald-400 tabular-nums">
                    Rev: {formatPct(b.val?.weighted_revenue_retention_pct, 1)}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="xl:col-span-7 bg-[#111827] border border-slate-800/90 rounded-xl p-5 space-y-3">
            <div>
              <h2 className="text-base font-semibold text-white">
                Matriks Retensi Kohort Bulanan (% Pelanggan Aktif, 2010-01 s.d. 2011-06)
              </h2>
              <p className="text-xs text-slate-400">
                Setiap baris adalah kohort akuisisi pertama kali; kolom M1–M12 menunjukkan %
                pelanggan yang kembali bertransaksi di bulan ke-n.
              </p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-[11px] border-collapse">
                <thead>
                  <tr className="text-slate-400 border-b border-slate-800">
                    <th className="py-1.5 px-2 text-left font-medium">Kohort</th>
                    <th className="py-1.5 px-2 text-right font-medium">Ukuran</th>
                    {Array.from({ length: 13 }, (_, i) => (
                      <th key={i} className="py-1.5 px-1.5 text-center font-medium">
                        M{i}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {cohortMatrix.rows.map((row) => (
                    <tr key={row.month} className="border-b border-slate-800/40">
                      <td className="py-1 px-2 font-medium text-slate-200 whitespace-nowrap">
                        {row.month}
                      </td>
                      <td className="py-1 px-2 text-right text-slate-400 tabular-nums">
                        {row.cohort_size}
                      </td>
                      {Array.from({ length: 13 }, (_, idx) => {
                        const v = row.cells.get(idx);
                        return (
                          <td key={idx} className="p-0.5 text-center">
                            <span
                              className={`block rounded px-1 py-0.5 tabular-nums ${heatColor(
                                v,
                                idx === 0
                              )}`}
                            >
                              {v !== undefined ? `${v.toFixed(0)}%` : ""}
                            </span>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* Section 4: RFM Segmentation & Pareto Concentration */}
        <section id="rfm" className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          <div className="xl:col-span-7 bg-[#111827] border border-slate-800/90 rounded-xl p-5 space-y-4">
            <div>
              <h2 className="text-base font-semibold text-white">
                Segmentasi RFM: Pangsa Pelanggan vs. Kontribusi Net Revenue
              </h2>
              <p className="text-xs text-slate-400">
                Champions (21,95% pelanggan) menghasilkan 69,70% Net Revenue; sementara At Risk
                dan Potential Loyalists memiliki tingkat pembatalan tinggi (19,1% &amp; 23,5%).
              </p>
            </div>

            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={rfm?.segments ?? []}
                  layout="vertical"
                  margin={{ top: 4, right: 20, left: 24, bottom: 0 }}
                >
                  <CartesianGrid stroke="#1E293B" strokeDasharray="3 3" horizontal={false} />
                  <XAxis
                    type="number"
                    tick={{ fill: "#94A3B8", fontSize: 11 }}
                    tickFormatter={(v) => `${v}%`}
                  />
                  <YAxis
                    type="category"
                    dataKey="rfm_segment"
                    width={120}
                    tick={{ fill: "#E2E8F0", fontSize: 11 }}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#0F172A",
                      borderColor: "#334155",
                      borderRadius: "10px",
                      fontSize: "12px",
                    }}
                    formatter={(val: number, name: string) => [formatPct(val), name]}
                  />
                  <Bar
                    dataKey="revenue_share_pct"
                    name="% Net Revenue"
                    radius={[0, 4, 4, 0]}
                    barSize={11}
                    isAnimationActive={false}
                  >
                    {(rfm?.segments ?? []).map((s) => (
                      <Cell
                        key={s.rfm_segment}
                        fill={SEGMENT_COLORS[s.rfm_segment] ?? "#10B981"}
                      />
                    ))}
                  </Bar>
                  <Bar
                    dataKey="customer_share_pct"
                    name="% Pelanggan"
                    fill="#475569"
                    radius={[0, 4, 4, 0]}
                    barSize={11}
                    isAnimationActive={false}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-slate-400 border-b border-slate-800">
                    <th className="py-1.5 text-left font-medium">Segmen RFM</th>
                    <th className="py-1.5 text-right font-medium">Pelanggan</th>
                    <th className="py-1.5 text-right font-medium">Net Revenue</th>
                    <th className="py-1.5 text-right font-medium">Avg Freq</th>
                    <th className="py-1.5 text-right font-medium">Avg Recency</th>
                    <th className="py-1.5 text-right font-medium">Cancel Rate</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/50">
                  {(rfm?.segments ?? []).map((s) => (
                    <tr key={s.rfm_segment} className="hover:bg-slate-800/30">
                      <td className="py-1.5 font-medium text-slate-200">{s.rfm_segment}</td>
                      <td className="py-1.5 text-right text-slate-300 tabular-nums">
                        {formatInt(s.customers)} ({formatPct(s.customer_share_pct, 1)})
                      </td>
                      <td className="py-1.5 text-right text-emerald-300 font-medium tabular-nums">
                        {formatGBP(s.net_revenue, true)}
                      </td>
                      <td className="py-1.5 text-right text-slate-300 tabular-nums">
                        {s.avg_frequency.toFixed(1)}×
                      </td>
                      <td className="py-1.5 text-right text-slate-300 tabular-nums">
                        {Math.round(s.avg_recency_days)} hr
                      </td>
                      <td
                        className={`py-1.5 text-right tabular-nums font-medium ${
                          s.cancellation_rate_pct >= 10 ? "text-rose-400" : "text-slate-300"
                        }`}
                      >
                        {formatPct(s.cancellation_rate_pct, 1)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="xl:col-span-5 bg-[#111827] border border-slate-800/90 rounded-xl p-5 space-y-4">
            <div>
              <h2 className="text-base font-semibold text-white">
                Kurva Pareto Konsentrasi Pendapatan Pelanggan
              </h2>
              <p className="text-xs text-slate-400">
                Top 10% pelanggan (588 akun) menyumbang 63,27% Net Revenue dan Top 20% (1.176
                akun) menyumbang 76,90%.
              </p>
            </div>

            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart
                  data={rfm?.pareto_curve ?? []}
                  margin={{ top: 8, right: 12, left: -8, bottom: 0 }}
                >
                  <CartesianGrid stroke="#1E293B" strokeDasharray="3 3" vertical={false} />
                  <XAxis
                    dataKey="customer_pct"
                    tick={{ fill: "#94A3B8", fontSize: 11 }}
                    tickFormatter={(v) => `Top ${v}%`}
                  />
                  <YAxis
                    tick={{ fill: "#94A3B8", fontSize: 11 }}
                    tickFormatter={(v) => `${v}%`}
                    domain={[0, 100]}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#0F172A",
                      borderColor: "#334155",
                      borderRadius: "10px",
                      fontSize: "12px",
                    }}
                    formatter={(val: number) => [formatPct(val), "Kumulatif Net Revenue"]}
                    labelFormatter={(v) => `Top ${v}% Pelanggan Teratas`}
                  />
                  <Area
                    type="monotone"
                    dataKey="cum_revenue_share_pct"
                    stroke="#F59E0B"
                    fill="#F59E0B"
                    fillOpacity={0.18}
                    strokeWidth={2.5}
                    isAnimationActive={false}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>

            {/* Statistical Summary Box */}
            <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-4 space-y-2.5">
              <p className="text-xs font-semibold text-cyan-300 uppercase tracking-wide">
                Ringkasan Uji Statistik Non-Parametrik
              </p>
              <div className="space-y-1.5 text-xs text-slate-300">
                <p>
                  • <strong className="text-white">AOV Internasional vs. UK:</strong> Median Net AOV
                  Non-UK{" "}
                  <span className="text-emerald-300 font-semibold">
                    {rfm
                      ? formatGBP(rfm.statistical_tests.mannwhitney_aov_intl_vs_uk.intl_median_aov_net)
                      : "..."}
                  </span>{" "}
                  jauh lebih tinggi vs. UK{" "}
                  <span className="text-slate-200 font-semibold">
                    {rfm
                      ? formatGBP(rfm.statistical_tests.mannwhitney_aov_intl_vs_uk.uk_median_aov_net)
                      : "..."}
                  </span>{" "}
                  (Mann-Whitney <em>p</em> &lt; 0,001).
                </p>
                <p>
                  • <strong className="text-white">Repeat Purchase Rate:</strong> UK{" "}
                  {rfm
                    ? formatPct(rfm.statistical_tests.chi2_repeat_buyer_vs_uk_region.uk_repeat_rate_pct)
                    : "..."}{" "}
                  vs. Internasional{" "}
                  {rfm
                    ? formatPct(rfm.statistical_tests.chi2_repeat_buyer_vs_uk_region.intl_repeat_rate_pct)
                    : "..."}{" "}
                  (tidak berbeda signifikan, χ² <em>p</em> = 0,782).
                </p>
                <p>
                  • <strong className="text-white">Korelasi Spearman:</strong> Recency vs. Net
                  Monetary (ρ = {rfm?.statistical_tests.spearman_recency_vs_net_monetary.rho});
                  Frekuensi vs. Rasio Pembatalan (ρ = +
                  {rfm?.statistical_tests.spearman_freq_vs_cancellation_rate.rho}, asosiasi
                  deskriptif).
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Section 5: Geography & Top SKUs */}
        <section id="geografi" className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          <div className="xl:col-span-6 bg-[#111827] border border-slate-800/90 rounded-xl p-5 space-y-4">
            <div>
              <h2 className="text-base font-semibold text-white">
                Top 10 Pasar Negara Berdasarkan Net Revenue &amp; Net AOV
              </h2>
              <p className="text-xs text-slate-400">
                United Kingdom mendominasi 84,90% pendapatan, namun pasar Eropa (Belanda,
                Irlandia, Jerman, Prancis) mencatat AOV ekspor tinggi.
              </p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-slate-400 border-b border-slate-800">
                    <th className="py-1.5 text-left font-medium">Negara</th>
                    <th className="py-1.5 text-right font-medium">Net Revenue</th>
                    <th className="py-1.5 text-right font-medium">Pangsa</th>
                    <th className="py-1.5 text-right font-medium">Orders</th>
                    <th className="py-1.5 text-right font-medium">Net AOV</th>
                    <th className="py-1.5 text-right font-medium">Cancel %</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/50">
                  {(geoProd?.countries ?? []).slice(0, 10).map((c) => (
                    <tr key={c.country_clean} className="hover:bg-slate-800/30">
                      <td className="py-1.5 font-medium text-slate-200">{c.country_clean}</td>
                      <td className="py-1.5 text-right text-emerald-300 font-medium tabular-nums">
                        {formatGBP(c.net_revenue, true)}
                      </td>
                      <td className="py-1.5 text-right text-slate-300 tabular-nums">
                        {formatPct(c.net_revenue_share_pct)}
                      </td>
                      <td className="py-1.5 text-right text-slate-300 tabular-nums">
                        {formatInt(c.gross_orders)}
                      </td>
                      <td className="py-1.5 text-right text-cyan-300 tabular-nums">
                        {formatGBP(c.aov_net)}
                      </td>
                      <td
                        className={`py-1.5 text-right tabular-nums ${
                          c.cancellation_rate_pct >= 8 ? "text-rose-400" : "text-slate-300"
                        }`}
                      >
                        {formatPct(c.cancellation_rate_pct)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="xl:col-span-6 bg-[#111827] border border-slate-800/90 rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-white">
                  Top SKU Produk &amp; Sumber Pembatalan Terbesar
                </h2>
                <p className="text-xs text-slate-400">
                  Performa produk utama dan item pembatalan terbesar sepanjang periode.
                </p>
              </div>
              <label className="inline-flex items-center gap-1.5 text-xs text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeNonMerch}
                  onChange={(e) => setIncludeNonMerch(e.target.checked)}
                  className="rounded border-slate-700 bg-slate-900 text-emerald-500"
                />
                <span>Sertakan Non-Merchandise</span>
              </label>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-slate-400 border-b border-slate-800">
                    <th className="py-1.5 text-left font-medium">SKU</th>
                    <th className="py-1.5 text-left font-medium">Deskripsi Produk</th>
                    <th className="py-1.5 text-right font-medium">Net Revenue</th>
                    <th className="py-1.5 text-right font-medium">Unit Terjual</th>
                    <th className="py-1.5 text-right font-medium">Cancel %</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/50">
                  {(geoProd?.top_products ?? []).slice(0, 7).map((p) => (
                    <tr key={p.StockCode} className="hover:bg-slate-800/30">
                      <td className="py-1.5 font-mono text-[11px] text-cyan-300">
                        {p.StockCode}
                      </td>
                      <td className="py-1.5 text-slate-200 max-w-[220px] truncate">
                        {p.description_clean}
                      </td>
                      <td className="py-1.5 text-right text-emerald-300 font-medium tabular-nums">
                        {formatGBP(p.net_revenue, true)}
                      </td>
                      <td className="py-1.5 text-right text-slate-300 tabular-nums">
                        {formatInt(p.units_sold)}
                      </td>
                      <td className="py-1.5 text-right text-slate-300 tabular-nums">
                        {formatPct(p.cancellation_rate_pct)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="bg-rose-500/5 border border-rose-500/20 rounded-lg p-3 space-y-1.5">
              <p className="text-xs font-semibold text-rose-300 flex items-center gap-1.5">
                <ShieldAlert className="w-3.5 h-3.5" />
                Top 4 Sumber Kebocoran Pembatalan Terbesar
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px] text-slate-300">
                {(geoProd?.top_cancelled_skus ?? []).slice(0, 4).map((c) => (
                  <div
                    key={c.StockCode}
                    className="flex items-center justify-between bg-slate-900/80 px-2.5 py-1.5 rounded border border-slate-800"
                  >
                    <span className="truncate pr-2">
                      <strong className="text-slate-100">{c.StockCode}</strong> ·{" "}
                      {c.description_clean}
                    </span>
                    <span className="text-rose-400 font-semibold tabular-nums shrink-0">
                      {formatGBP(c.cancellation_amount, true)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Section 6: Detailed Filterable Customer Table */}
        <section id="pelanggan" className="bg-[#111827] border border-slate-800/90 rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-white">
                Direktori Pelanggan Teridentifikasi &amp; Skor RFM
              </h2>
              <p className="text-xs text-slate-400">
                Telusuri 5.878 pelanggan berdasarkan segmen RFM, nilai bersih, frekuensi, dan
                risiko pembatalan untuk tindakan CRM.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
                <input
                  type="text"
                  value={custSearch}
                  onChange={(e) => {
                    setCustSearch(e.target.value);
                    setCustPage(1);
                  }}
                  placeholder="Cari Customer ID / negara..."
                  className="bg-slate-900 border border-slate-700 rounded-lg pl-8 pr-3 py-1.5 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <select
                value={custSegment}
                onChange={(e) => {
                  setCustSegment(e.target.value);
                  setCustPage(1);
                }}
                className="bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-emerald-500"
              >
                {segments.map((s) => (
                  <option key={s} value={s}>
                    {s === "All" ? "Semua Segmen RFM" : s}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-slate-400 border-b border-slate-800">
                  <th className="py-2 text-left font-medium">Customer ID</th>
                  <th className="py-2 text-left font-medium">Negara</th>
                  <th className="py-2 text-left font-medium">Segmen RFM</th>
                  <th className="py-2 text-right font-medium">
                    <button
                      type="button"
                      onClick={() => handleSort("recency_days")}
                      className="inline-flex items-center gap-1 hover:text-white"
                    >
                      Recency (Hr)
                      <ArrowDownUp className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="py-2 text-right font-medium">
                    <button
                      type="button"
                      onClick={() => handleSort("frequency_orders")}
                      className="inline-flex items-center gap-1 hover:text-white"
                    >
                      Orders
                      <ArrowDownUp className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="py-2 text-right font-medium">
                    <button
                      type="button"
                      onClick={() => handleSort("net_monetary")}
                      className="inline-flex items-center gap-1 hover:text-white"
                    >
                      Net Monetary
                      <ArrowDownUp className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="py-2 text-right font-medium">
                    <button
                      type="button"
                      onClick={() => handleSort("avg_order_value_net")}
                      className="inline-flex items-center gap-1 hover:text-white"
                    >
                      Net AOV
                      <ArrowDownUp className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="py-2 text-right font-medium">
                    <button
                      type="button"
                      onClick={() => handleSort("cancellation_rate_pct")}
                      className="inline-flex items-center gap-1 hover:text-white"
                    >
                      Cancel %
                      <ArrowDownUp className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="py-2 text-right font-medium">Transaksi Terakhir</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/50">
                {(customers?.items ?? []).map((item) => (
                  <tr key={item.customer_id} className="hover:bg-slate-800/30">
                    <td className="py-2 font-mono text-slate-200">{item.customer_id}</td>
                    <td className="py-2 text-slate-300">{item.country_primary}</td>
                    <td className="py-2">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium border ${
                          SEGMENT_BADGE_STYLES[item.rfm_segment] ??
                          "bg-slate-800 text-slate-300 border-slate-700"
                        }`}
                      >
                        {item.rfm_segment}
                      </span>
                    </td>
                    <td className="py-2 text-right text-slate-300 tabular-nums">
                      {item.recency_days}
                    </td>
                    <td className="py-2 text-right text-slate-300 tabular-nums">
                      {item.frequency_orders}
                    </td>
                    <td className="py-2 text-right font-semibold text-emerald-300 tabular-nums">
                      {formatGBP(item.net_monetary)}
                    </td>
                    <td className="py-2 text-right text-cyan-300 tabular-nums">
                      {formatGBP(item.avg_order_value_net)}
                    </td>
                    <td
                      className={`py-2 text-right tabular-nums ${
                        item.cancellation_rate_pct >= 15 ? "text-rose-400" : "text-slate-300"
                      }`}
                    >
                      {formatPct(item.cancellation_rate_pct)}
                    </td>
                    <td className="py-2 text-right text-slate-400 tabular-nums">
                      {item.last_purchase_dt}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex items-center justify-between pt-1 text-xs text-slate-400">
            <span>
              Menampilkan {customers?.items.length ?? 0} dari{" "}
              {formatInt(customers?.total ?? 0)} pelanggan
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={custPage <= 1}
                onClick={() => setCustPage((p) => Math.max(1, p - 1))}
                className="p-1.5 rounded-lg bg-slate-900 border border-slate-700 disabled:opacity-40 hover:bg-slate-800"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <span className="tabular-nums">
                Halaman {custPage} / {totalPages}
              </span>
              <button
                type="button"
                disabled={custPage >= totalPages}
                onClick={() => setCustPage((p) => Math.min(totalPages, p + 1))}
                className="p-1.5 rounded-lg bg-slate-900 border border-slate-700 disabled:opacity-40 hover:bg-slate-800"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </section>

        {/* Section 7: Evidence-Backed Insights & Strategic Recommendations */}
        <section id="insights" className="grid grid-cols-1 xl:grid-cols-2 gap-5">
          <div className="bg-[#111827] border border-slate-800/90 rounded-xl p-5 space-y-3.5">
            <h2 className="text-base font-semibold text-white flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              Key Business Insights
            </h2>
            <div className="space-y-2.5 text-xs text-slate-300 leading-relaxed">
              <div className="bg-slate-900/80 border border-slate-800 rounded-lg p-3">
                <p className="font-semibold text-emerald-300 mb-1">
                  1. Pertumbuhan YoY Stagnan (+1,05%) Meski Retensi Inti Sangat Kuat
                </p>
                <p>
                  Net Revenue Jan–Nov 2011 (£8,56M) hanya naik +1,05% dibanding Jan–Nov 2010
                  (£8,47M). Basis pelanggan berulang menopang ~85–89% aktivitas bulanan di akhir
                  2011, menandakan perlambatan akuisisi pelanggan baru bersih.
                </p>
              </div>
              <div className="bg-slate-900/80 border border-slate-800 rounded-lg p-3">
                <p className="font-semibold text-cyan-300 mb-1">
                  2. Drop Awal M1 Tajam (23,45%), tetapi Net Revenue Retention M12 Naik ke 33,86%
                </p>
                <p>
                  Mayoritas pelanggan baru hilang setelah transaksi pertama, tetapi ~22,7% yang
                  bertahan hingga bulan ke-12 membelanjakan nilai lebih besar per akun (ekspansi
                  restocking B2B).
                </p>
              </div>
              <div className="bg-slate-900/80 border border-slate-800 rounded-lg p-3">
                <p className="font-semibold text-amber-300 mb-1">
                  3. Ketergantungan Ekstrem &amp; Risiko Churn di Segmen Bernilai Tinggi
                </p>
                <p>
                  Top 20% pelanggan menyumbang 76,90% Net Revenue. Sebanyak 224 pelanggan{" "}
                  <em>Can&apos;t Lose Them</em> (£831,9K) rata-rata sudah tidak bertransaksi 340
                  hari, sementara segmen <em>At Risk</em> mencatat rasio pembatalan 19,11%.
                </p>
              </div>
              <div className="bg-slate-900/80 border border-slate-800 rounded-lg p-3">
                <p className="font-semibold text-rose-300 mb-1">
                  4. Peluang Ekspansi Internasional &amp; Kontrol Pembatalan Pesanan Ekstrem
                </p>
                <p>
                  Median Net AOV pelanggan non-UK (£407,34) unggul +56,5% dibanding UK (£260,22)
                  dengan <em>repeat rate</em> setara (~72%). Sementara itu, 2 pembatalan instan
                  (Customer 16446 &amp; 12346) menyumbang £245,7K dari total £1,46M kebocoran.
                </p>
              </div>
            </div>
          </div>

          <div className="bg-[#111827] border border-slate-800/90 rounded-xl p-5 space-y-3.5">
            <h2 className="text-base font-semibold text-white flex items-center gap-2">
              <Package className="w-4 h-4 text-cyan-400" />
              Strategic Recommendations &amp; Action Plan
            </h2>
            <div className="space-y-2.5 text-xs text-slate-300 leading-relaxed">
              <div className="bg-slate-900/80 border border-slate-800 rounded-lg p-3">
                <div className="flex items-center justify-between mb-1">
                  <span className="font-semibold text-white">
                    [P1] Program Win-Back Segmen &ldquo;Can&apos;t Lose Them&rdquo; (224 Akun)
                  </span>
                  <span className="text-[10px] px-2 py-0.5 rounded bg-rose-500/15 text-rose-300 border border-rose-500/30">
                    Prioritas Tinggi
                  </span>
                </div>
                <p>
                  Luncurkan penawaran restocking personal &amp; account outreach sebelum puncak Q4.
                  Target: mereaktivasi 15–20% akun (potensi pemulihan £125K–£165K Net Revenue).
                </p>
              </div>
              <div className="bg-slate-900/80 border border-slate-800 rounded-lg p-3">
                <div className="flex items-center justify-between mb-1">
                  <span className="font-semibold text-white">
                    [P1] Gerbang Validasi Order Grosir (&gt;5.000 Unit / &gt;£10.000)
                  </span>
                  <span className="text-[10px] px-2 py-0.5 rounded bg-rose-500/15 text-rose-300 border border-rose-500/30">
                    Prioritas Tinggi
                  </span>
                </div>
                <p>
                  Terapkan konfirmasi dua langkah &amp; verifikasi kredit untuk pesanan massal guna
                  mencegah salah input dan pembatalan instan senilai ratusan ribu pound.
                </p>
              </div>
              <div className="bg-slate-900/80 border border-slate-800 rounded-lg p-3">
                <div className="flex items-center justify-between mb-1">
                  <span className="font-semibold text-white">
                    [P2] Onboarding 30 Hari Pertama untuk Menekan Drop M1 (76,5%)
                  </span>
                  <span className="text-[10px] px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30">
                    Prioritas Menengah
                  </span>
                </div>
                <p>
                  Kirim pengingat pemesanan ulang otomatis 21–30 hari pasca transaksi perdana
                  dengan rekomendasi SKU pelengkap (mis. seri <em>Regency</em> &amp;{" "}
                  <em>T-Light</em>) serta insentif registrasi akun bagi pembeli tamu (14,28%
                  pendapatan).
                </p>
              </div>
              <div className="bg-slate-900/80 border border-slate-800 rounded-lg p-3">
                <div className="flex items-center justify-between mb-1">
                  <span className="font-semibold text-white">
                    [P2] Akselerasi Akuisisi B2B Pasar Eropa (Belanda, Jerman, Prancis, Irlandia)
                  </span>
                  <span className="text-[10px] px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30">
                    Prioritas Menengah
                  </span>
                </div>
                <p>
                  Manfaatkan keunggulan median AOV ekspor (+56,5% vs. UK) melalui katalog harga
                  karton dan paket pengiriman konsolidasi Eropa pada hari kerja (Selasa–Kamis).
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Section 8: Definitions, Assumptions & Limitations */}
        <footer
          id="konteks"
          className="bg-[#111827] border border-slate-800/90 rounded-xl p-5 text-xs text-slate-400 space-y-2"
        >
          <p className="font-semibold text-slate-200">
            Konteks Data, Definisi Metrik &amp; Keterbatasan Analisis
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 leading-relaxed">
            <ul className="space-y-1 list-disc list-inside">
              <li>
                <strong className="text-slate-300">Net Revenue:</strong> Gross Sales Revenue
                (£20.465.198,39) dikurangi faktur pembatalan `C`-prefix (£1.462.424,18) ={" "}
                <strong className="text-slate-200">£19.002.774,21</strong> (setelah menghapus
                34.335 baris duplikat persis dan memisahkan penyesuaian bad-debt £147.614,08).
              </li>
              <li>
                <strong className="text-slate-300">Cakupan Pelanggan:</strong> 85,72% Net Revenue
                berasal dari 5.878 pelanggan teridentifikasi (plus 64 ID dengan hanya pembatalan),
                sedangkan 14,28% berasal dari transaksi tanpa Customer ID (guest) yang dikecualikan
                dari RFM &amp; Kohort.
              </li>
            </ul>
            <ul className="space-y-1 list-disc list-inside">
              <li>
                <strong className="text-slate-300">Asumsi &amp; Periode Parsial:</strong> Satuan
                moneter diasumsikan GBP (£) sesuai standar dataset UK. Bulan Desember 2011 hanya
                mencakup 9 hari (s.d. 2011-12-09), sehingga perbandingan YoY menggunakan Jan–Nov
                2010 vs. Jan–Nov 2011.
              </li>
              <li>
                <strong className="text-slate-300">Catatan Kausalitas:</strong> Seluruh temuan
                korelasi (mis. frekuensi vs. tingkat pembatalan) merupakan asosiasi deskriptif,
                bukan hubungan sebab-akibat langsung. Data biaya/COGS dan target anggaran tidak
                tersedia dalam dataset.
              </li>
            </ul>
          </div>
        </footer>
      </main>
    </div>
  );
}
