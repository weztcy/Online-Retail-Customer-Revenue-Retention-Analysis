"""
Backend service for Online Retail Customer & Revenue Retention Analysis dashboard.
Loads pre-validated Parquet and JSON outputs from ../../dataset/ and exposes
filtered analytical endpoints with zero hard-coded values.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Optional

from fastapi import FastAPI, Query
from fastapi.middleware.cors import CORSMiddleware
import numpy as np
import pandas as pd

PROJECT_ROOT = Path(__file__).resolve().parents[3]
DATASET_DIR = PROJECT_ROOT / "dataset"

app = FastAPI(title="Online Retail Analytics Service", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class DataStore:
    def __init__(self) -> None:
        self.tx = pd.read_parquet(DATASET_DIR / "online_retail_II_transformed.parquet")
        self.monthly = pd.read_parquet(DATASET_DIR / "online_retail_II_monthly_kpis.parquet")
        self.rfm = pd.read_parquet(DATASET_DIR / "online_retail_II_customer_rfm.parquet")
        self.cohort = pd.read_parquet(DATASET_DIR / "online_retail_II_cohort_retention.parquet")
        self.country = pd.read_parquet(DATASET_DIR / "online_retail_II_country_summary.parquet")
        self.product = pd.read_parquet(DATASET_DIR / "online_retail_II_product_summary.parquet")
        self.analysis = json.loads((DATASET_DIR / "analysis_results.json").read_text(encoding="utf-8"))

        # Pre-filter retail transactions (valid sales + cancellations)
        self.retail = self.tx[
            self.tx["record_type"].isin(["valid_merchandise_sale", "non_merchandise_sale", "cancellation"])
        ].copy()


store = DataStore()


@app.get("/api/health")
def health() -> dict:
    return {"status": "ok", "rows": int(len(store.tx))}


@app.get("/api/filters")
def get_filter_options() -> dict:
    months = sorted(store.monthly["year_month"].tolist())
    regions = ["All", "United Kingdom", "Europe (excl. UK)", "Rest of World", "Unspecified"]
    segments = ["All"] + store.rfm["rfm_segment"].value_counts().index.tolist()
    return {
        "months": months,
        "regions": regions,
        "segments": segments,
    }


@app.get("/api/overview")
def get_overview(
    start_month: str = Query("2009-12"),
    end_month: str = Query("2011-12"),
    region: str = Query("All"),
    include_partial: bool = Query(True),
) -> dict:
    eff_end = end_month if include_partial else min(end_month, "2011-11")

    df_m = store.retail[
        (store.retail["year_month"] >= start_month) & (store.retail["year_month"] <= eff_end)
    ]
    if region != "All":
        df_m = df_m[df_m["region_group"] == region]

    df_sales = df_m[df_m["is_valid_sale"]]
    df_cancel = df_m[df_m["is_cancellation"]]

    gross_rev = float(df_sales["line_amount"].sum())
    cancel_amt = float(df_cancel["line_amount"].sum())
    net_rev = gross_rev + cancel_amt
    gross_orders = int(df_sales["Invoice"].nunique())
    cancelled_orders = int(df_cancel["Invoice"].nunique())
    cancel_rate_pct = round((-cancel_amt) / gross_rev * 100, 2) if gross_rev > 0 else 0.0
    aov_net = round(net_rev / gross_orders, 2) if gross_orders > 0 else 0.0
    aov_gross = round(gross_rev / gross_orders, 2) if gross_orders > 0 else 0.0

    # Customer metrics within filtered slice
    id_sales = df_sales[df_sales["has_customer_id"]]
    cust_orders = id_sales.groupby("customer_id")["Invoice"].nunique()
    identified_customers = int(len(cust_orders))
    repeat_customers = int((cust_orders >= 2).sum())
    repeat_rate_pct = round(repeat_customers / identified_customers * 100, 2) if identified_customers > 0 else 0.0

    id_net_rev = float(df_m.loc[df_m["has_customer_id"], "line_amount"].sum())
    guest_net_rev = float(df_m.loc[~df_m["has_customer_id"], "line_amount"].sum())

    # Monthly series for filtered range & region
    m_s = (
        df_sales.groupby("year_month")
        .agg(
            gross_sales_revenue=("line_amount", "sum"),
            merchandise_gross_revenue=("line_amount", lambda s: s[df_sales.loc[s.index, "is_merchandise"]].sum()),
            gross_orders=("Invoice", "nunique"),
            active_customers=("customer_id", "nunique"),
        )
        .reset_index()
    )
    m_c = (
        df_cancel.groupby("year_month")
        .agg(
            cancellation_amount=("line_amount", "sum"),
            cancelled_orders=("Invoice", "nunique"),
        )
        .reset_index()
    )
    # First purchase month globally for new vs returning classification
    global_first = store.rfm.set_index("customer_id")["cohort_month"]
    id_sales_c = id_sales.copy()
    id_sales_c["cohort_month"] = id_sales_c["customer_id"].map(global_first)
    id_sales_c["is_new"] = id_sales_c["year_month"] == id_sales_c["cohort_month"]
    m_nr = (
        id_sales_c.groupby("year_month")
        .agg(
            new_customers=("customer_id", lambda s: s[id_sales_c.loc[s.index, "is_new"]].nunique()),
            returning_customers=("customer_id", lambda s: s[~id_sales_c.loc[s.index, "is_new"]].nunique()),
        )
        .reset_index()
    )

    monthly_df = (
        m_s.merge(m_c, on="year_month", how="left")
        .merge(m_nr, on="year_month", how="left")
        .fillna(0)
        .sort_values("year_month")
    )
    monthly_df["net_revenue"] = (monthly_df["gross_sales_revenue"] + monthly_df["cancellation_amount"]).round(2)
    monthly_df["gross_sales_revenue"] = monthly_df["gross_sales_revenue"].round(2)
    monthly_df["cancellation_amount"] = monthly_df["cancellation_amount"].round(2)
    monthly_df["cancellation_abs"] = (-monthly_df["cancellation_amount"]).round(2)
    monthly_df["cancellation_rate_pct"] = np.where(
        monthly_df["gross_sales_revenue"] > 0,
        ((-monthly_df["cancellation_amount"]) / monthly_df["gross_sales_revenue"] * 100).round(2),
        0.0,
    )
    monthly_df["is_partial"] = monthly_df["year_month"] == "2011-12"

    # YoY apples-to-apples (Jan-Nov 2010 vs Jan-Nov 2011) under region filter
    yoy_2010 = float(monthly_df[monthly_df["year_month"].between("2010-01", "2010-11")]["net_revenue"].sum())
    yoy_2011 = float(monthly_df[monthly_df["year_month"].between("2011-01", "2011-11")]["net_revenue"].sum())
    yoy_growth = round((yoy_2011 - yoy_2010) / yoy_2010 * 100, 2) if yoy_2010 > 0 else None

    return {
        "kpis": {
            "gross_sales_revenue": round(gross_rev, 2),
            "cancellation_amount": round(cancel_amt, 2),
            "net_revenue": round(net_rev, 2),
            "cancellation_rate_pct": cancel_rate_pct,
            "gross_orders": gross_orders,
            "cancelled_orders": cancelled_orders,
            "aov_net": aov_net,
            "aov_gross": aov_gross,
            "identified_customers": identified_customers,
            "repeat_customers": repeat_customers,
            "repeat_purchase_rate_pct": repeat_rate_pct,
            "identified_net_revenue": round(id_net_rev, 2),
            "guest_net_revenue": round(guest_net_rev, 2),
            "yoy_jan_nov_2010": round(yoy_2010, 2),
            "yoy_jan_nov_2011": round(yoy_2011, 2),
            "yoy_jan_nov_growth_pct": yoy_growth,
        },
        "monthly_series": monthly_df.to_dict(orient="records"),
        "temporal_patterns": store.analysis["temporal_patterns"],
    }


@app.get("/api/cohort")
def get_cohort(include_partial: bool = Query(True)) -> dict:
    df_c = store.cohort.copy()
    if not include_partial:
        # Exclude observations falling in 2011-12
        c_ym = pd.PeriodIndex(df_c["cohort_month"], freq="M") + df_c["cohort_index"]
        df_c = df_c[(df_c["cohort_month"] != "2011-12") & (c_ym.astype(str) != "2011-12")]

    # Build retention curve summary by cohort_index (0..18) excluding partial 2011-12
    full_c = store.cohort.copy()
    c_ym_full = pd.PeriodIndex(full_c["cohort_month"], freq="M") + full_c["cohort_index"]
    full_c = full_c[(full_c["cohort_month"] != "2011-12") & (c_ym_full.astype(str) != "2011-12")]

    curve = (
        full_c[full_c["cohort_index"] <= 18]
        .groupby("cohort_index")
        .agg(
            cohorts=("cohort_month", "count"),
            sum_active=("active_customers", "sum"),
            sum_size=("cohort_size", "sum"),
            sum_rev=("cohort_net_revenue", "sum"),
            sum_m0_rev=("cohort_m0_net_revenue", "sum"),
        )
        .reset_index()
    )
    curve["customer_retention_pct"] = (curve["sum_active"] / curve["sum_size"] * 100).round(2)
    curve["revenue_retention_pct"] = (curve["sum_rev"] / curve["sum_m0_rev"] * 100).round(2)

    # Heatmap rows: select key cohorts (every cohort from 2010-01 to 2011-11, index 0..12)
    heatmap_cohorts = sorted(df_c[df_c["cohort_month"].between("2010-01", "2011-11")]["cohort_month"].unique().tolist())
    heatmap_sub = df_c[(df_c["cohort_month"].isin(heatmap_cohorts)) & (df_c["cohort_index"] <= 12)]

    return {
        "benchmarks": store.analysis["cohort_benchmarks"],
        "retention_curve": curve[["cohort_index", "cohorts", "customer_retention_pct", "revenue_retention_pct"]].to_dict(orient="records"),
        "heatmap": heatmap_sub[["cohort_month", "cohort_index", "cohort_size", "active_customers", "retention_rate_pct", "revenue_retention_pct"]].to_dict(orient="records"),
    }


@app.get("/api/rfm")
def get_rfm(region: str = Query("All")) -> dict:
    df_r = store.rfm.copy()
    if region != "All":
        df_r = df_r[df_r["region_group"] == region]

    total_cust = len(df_r)
    total_rev = float(df_r["net_monetary"].sum()) if total_cust > 0 else 0.0

    seg = (
        df_r.groupby("rfm_segment")
        .agg(
            customers=("customer_id", "count"),
            net_revenue=("net_monetary", "sum"),
            gross_revenue=("gross_monetary", "sum"),
            cancellation_amount=("cancellation_monetary", "sum"),
            avg_recency_days=("recency_days", "mean"),
            avg_frequency=("frequency_orders", "mean"),
            avg_net_monetary=("net_monetary", "mean"),
            median_net_monetary=("net_monetary", "median"),
        )
        .reset_index()
    )
    if total_cust > 0:
        seg["customer_share_pct"] = (seg["customers"] / total_cust * 100).round(2)
        seg["revenue_share_pct"] = (seg["net_revenue"] / total_rev * 100).round(2) if total_rev != 0 else 0.0
        seg["cancellation_rate_pct"] = np.where(
            seg["gross_revenue"] > 0,
            ((-seg["cancellation_amount"]) / seg["gross_revenue"] * 100).round(2),
            0.0,
        )
    for c in ["net_revenue", "gross_revenue", "cancellation_amount", "avg_recency_days", "avg_frequency", "avg_net_monetary", "median_net_monetary"]:
        seg[c] = seg[c].round(2)
    seg = seg.sort_values("net_revenue", ascending=False)

    # Pareto curve (deciles 10%..100%)
    df_sorted = df_r.sort_values("net_monetary", ascending=False).reset_index(drop=True)
    pareto = []
    if total_cust > 0 and total_rev > 0:
        for pct in range(10, 101, 10):
            n = int(np.ceil(total_cust * pct / 100))
            cum_rev = float(df_sorted.iloc[:n]["net_monetary"].sum())
            pareto.append({
                "customer_pct": pct,
                "customer_count": n,
                "cum_revenue_share_pct": round(cum_rev / total_rev * 100, 2),
            })

    return {
        "segments": seg.to_dict(orient="records"),
        "pareto_curve": pareto,
        "distributions": store.analysis["rfm_distributions"],
        "statistical_tests": store.analysis["statistical_tests"],
    }


@app.get("/api/geography-products")
def get_geography_and_products(
    region: str = Query("All"),
    include_non_merchandise: bool = Query(False),
) -> dict:
    df_c = store.country.copy()
    if region != "All":
        df_c = df_c[df_c["region_group"] == region]

    df_p = store.product.copy()
    if not include_non_merchandise:
        df_p = df_p[df_p["is_merchandise"]]

    top_products = df_p.sort_values("net_revenue", ascending=False).head(12)
    top_cancelled = store.product.sort_values("cancellation_amount", ascending=True).head(8)

    return {
        "countries": df_c.head(15).to_dict(orient="records"),
        "region_breakdown": (
            store.country.groupby("region_group")
            .agg(
                net_revenue=("net_revenue", "sum"),
                gross_orders=("gross_orders", "sum"),
                identified_customers=("identified_customers", "sum"),
                cancellation_amount=("cancellation_amount", "sum"),
            )
            .reset_index()
            .sort_values("net_revenue", ascending=False)
            .to_dict(orient="records")
        ),
        "top_products": top_products.to_dict(orient="records"),
        "top_cancelled_skus": top_cancelled.to_dict(orient="records"),
    }


@app.get("/api/customers")
def get_customers(
    segment: str = Query("All"),
    region: str = Query("All"),
    search: str = Query(""),
    sort_by: str = Query("net_monetary"),
    order: str = Query("desc"),
    page: int = Query(1, ge=1),
    page_size: int = Query(10, ge=5, le=50),
) -> dict:
    df_r = store.rfm.copy()
    if segment != "All":
        df_r = df_r[df_r["rfm_segment"] == segment]
    if region != "All":
        df_r = df_r[df_r["region_group"] == region]
    if search.strip():
        q = search.strip().lower()
        df_r = df_r[
            df_r["customer_id"].astype(str).str.contains(q)
            | df_r["country_primary"].str.lower().str.contains(q)
            | df_r["rfm_segment"].str.lower().str.contains(q)
        ]

    allowed_sort = {
        "net_monetary", "gross_monetary", "frequency_orders",
        "recency_days", "cancellation_rate_pct", "avg_order_value_net",
    }
    sort_col = sort_by if sort_by in allowed_sort else "net_monetary"
    df_r = df_r.sort_values(sort_col, ascending=(order == "asc"))

    total = int(len(df_r))
    start = (page - 1) * page_size
    end = start + page_size
    page_df = df_r.iloc[start:end].copy()
    page_df["first_purchase_dt"] = page_df["first_purchase_dt"].dt.strftime("%Y-%m-%d")
    page_df["last_purchase_dt"] = page_df["last_purchase_dt"].dt.strftime("%Y-%m-%d")

    return {
        "total": total,
        "page": page,
        "page_size": page_size,
        "items": page_df[
            [
                "customer_id", "country_primary", "region_group", "rfm_segment",
                "recency_days", "frequency_orders", "cancelled_orders",
                "gross_monetary", "cancellation_monetary", "net_monetary",
                "avg_order_value_net", "cancellation_rate_pct",
                "first_purchase_dt", "last_purchase_dt",
            ]
        ].to_dict(orient="records"),
    }


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="127.0.0.1", port=8000)
