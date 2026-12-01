"""
Stages 5, 6, and 7: Data Transformation, Exploratory Data Analysis (EDA),
and Statistical / Business Analysis for Online Retail II UCI.

Reads:
- dataset/online_retail_II_cleaned.parquet

Outputs:
- dataset/online_retail_II_transformed.parquet
- dataset/online_retail_II_monthly_kpis.parquet
- dataset/online_retail_II_customer_rfm.parquet
- dataset/online_retail_II_cohort_retention.parquet
- dataset/online_retail_II_country_summary.parquet
- dataset/online_retail_II_product_summary.parquet
- dataset/analysis_results.json
"""

from __future__ import annotations

import json
from pathlib import Path
import numpy as np
import pandas as pd
from scipy import stats

PROJECT_ROOT = Path(__file__).resolve().parent.parent
DATASET_DIR = PROJECT_ROOT / "dataset"
CLEANED_PARQUET = DATASET_DIR / "online_retail_II_cleaned.parquet"

EUROPEAN_COUNTRIES = {
    "Austria", "Belgium", "Channel Islands", "Cyprus", "Czech Republic",
    "Denmark", "European Community", "Finland", "France", "Germany",
    "Greece", "Iceland", "Ireland", "Italy", "Lithuania", "Malta",
    "Netherlands", "Norway", "Poland", "Portugal", "Spain", "Sweden",
    "Switzerland",
}


def assign_rfm_segment(row: pd.Series) -> str:
    r, f, m = int(row["r_score"]), int(row["f_score"]), int(row["m_score"])
    if r >= 4 and f >= 4 and m >= 4:
        return "Champions"
    if f >= 4 and r >= 3:
        return "Loyal Customers"
    if r >= 4 and f in (2, 3):
        return "Potential Loyalists"
    if r >= 4 and f == 1:
        return "Recent Customers"
    if r == 3 and f in (1, 2, 3):
        return "Need Attention"
    if r <= 2 and f >= 4 and m >= 4:
        return "Can't Lose Them"
    if r <= 2 and f >= 2:
        return "At Risk"
    return "Hibernating / Lost"


def safe_qcut_score(series: pd.Series, labels: list[int], reverse: bool = False) -> pd.Series:
    ranked = series.rank(method="first")
    bins = pd.qcut(ranked, q=len(labels), labels=labels)
    res = bins.astype(int)
    if reverse:
        res = (max(labels) + min(labels)) - res
    return res


def main() -> None:
    print(f"Loading cleaned dataset from {CLEANED_PARQUET} ...")
    df = pd.read_parquet(CLEANED_PARQUET)

    # --- Stage 5: Data Transformation ---
    df["year"] = df["invoice_dt"].dt.year
    df["quarter"] = df["invoice_dt"].dt.to_period("Q").astype(str)
    df["year_month"] = df["invoice_dt"].dt.to_period("M").astype(str)
    df["day_of_week"] = df["invoice_dt"].dt.day_name()
    df["day_of_week_num"] = df["invoice_dt"].dt.dayofweek
    df["hour"] = df["invoice_dt"].dt.hour
    df["is_uk"] = df["country_clean"] == "United Kingdom"

    def map_region(c: str) -> str:
        if c == "United Kingdom":
            return "United Kingdom"
        if c == "Unspecified":
            return "Unspecified"
        if c in EUROPEAN_COUNTRIES:
            return "Europe (excl. UK)"
        return "Rest of World"

    df["region_group"] = df["country_clean"].map(map_region)

    # Focus analytical table: valid sales + cancellations (exclude adjustments & zero-price write-offs from revenue)
    df_retail = df[df["record_type"].isin(["valid_merchandise_sale", "non_merchandise_sale", "cancellation"])].copy()
    df_sales = df[df["is_valid_sale"]].copy()
    df_cancel = df[df["is_cancellation"]].copy()

    # Save transformed transaction table
    df.to_parquet(DATASET_DIR / "online_retail_II_transformed.parquet", index=False)

    # --- Monthly KPIs ---
    # First identify each customer's first valid purchase month
    cust_sales = df_sales[df_sales["has_customer_id"]].copy()
    cust_first_month = (
        cust_sales.groupby("customer_id")["invoice_dt"]
        .min()
        .dt.to_period("M")
        .astype(str)
        .rename("cohort_month")
    )
    cust_sales = cust_sales.merge(cust_first_month, on="customer_id", how="left")
    cust_sales["is_new_customer_tx"] = cust_sales["year_month"] == cust_sales["cohort_month"]

    m_sales = (
        df_sales.groupby("year_month")
        .agg(
            gross_sales_revenue=("line_amount", "sum"),
            merchandise_gross_revenue=("line_amount", lambda s: s[df_sales.loc[s.index, "is_merchandise"]].sum()),
            non_merchandise_revenue=("line_amount", lambda s: s[~df_sales.loc[s.index, "is_merchandise"]].sum()),
            gross_orders=("Invoice", "nunique"),
            units_sold_gross=("Quantity", "sum"),
            active_identified_customers=("customer_id", "nunique"),
        )
        .reset_index()
    )

    m_cancel = (
        df_cancel.groupby("year_month")
        .agg(
            cancellation_amount=("line_amount", "sum"),
            cancelled_orders=("Invoice", "nunique"),
            units_cancelled=("Quantity", "sum"),
        )
        .reset_index()
    )

    m_cust_split = (
        cust_sales.groupby("year_month")
        .agg(
            new_customers=("customer_id", lambda s: s[cust_sales.loc[s.index, "is_new_customer_tx"]].nunique()),
            returning_customers=("customer_id", lambda s: s[~cust_sales.loc[s.index, "is_new_customer_tx"]].nunique()),
        )
        .reset_index()
    )

    monthly_kpis = (
        m_sales.merge(m_cancel, on="year_month", how="left")
        .merge(m_cust_split, on="year_month", how="left")
        .fillna(0)
        .sort_values("year_month")
        .reset_index(drop=True)
    )
    monthly_kpis["net_revenue"] = monthly_kpis["gross_sales_revenue"] + monthly_kpis["cancellation_amount"]
    monthly_kpis["cancellation_rate_pct"] = (
        (-monthly_kpis["cancellation_amount"]) / monthly_kpis["gross_sales_revenue"] * 100
    ).round(2)
    monthly_kpis["aov_gross"] = (monthly_kpis["gross_sales_revenue"] / monthly_kpis["gross_orders"]).round(2)
    monthly_kpis["aov_net"] = (monthly_kpis["net_revenue"] / monthly_kpis["gross_orders"]).round(2)
    monthly_kpis["is_partial_month"] = monthly_kpis["year_month"] == "2011-12"
    for col in ["gross_sales_revenue", "merchandise_gross_revenue", "non_merchandise_revenue", "cancellation_amount", "net_revenue"]:
        monthly_kpis[col] = monthly_kpis[col].round(2)
    for col in ["gross_orders", "cancelled_orders", "units_sold_gross", "units_cancelled", "active_identified_customers", "new_customers", "returning_customers"]:
        monthly_kpis[col] = monthly_kpis[col].astype(int)

    monthly_kpis.to_parquet(DATASET_DIR / "online_retail_II_monthly_kpis.parquet", index=False)

    # --- Customer RFM & Retention Table (Identified Customers with >=1 Valid Sale) ---
    ref_date = pd.Timestamp("2011-12-10 00:00:00")
    c_sales_agg = (
        cust_sales.groupby("customer_id")
        .agg(
            first_purchase_dt=("invoice_dt", "min"),
            last_purchase_dt=("invoice_dt", "max"),
            frequency_orders=("Invoice", "nunique"),
            gross_monetary=("line_amount", "sum"),
            total_line_items_gross=("Invoice", "count"),
            total_units_gross=("Quantity", "sum"),
            unique_skus=("StockCode", "nunique"),
            country_primary=("country_clean", lambda s: s.value_counts().index[0]),
            region_group=("region_group", lambda s: s.value_counts().index[0]),
        )
        .reset_index()
    )

    cust_cancel = df_cancel[df_cancel["has_customer_id"]].copy()
    c_cancel_agg = (
        cust_cancel.groupby("customer_id")
        .agg(
            cancelled_orders=("Invoice", "nunique"),
            cancellation_monetary=("line_amount", "sum"),
            units_cancelled=("Quantity", "sum"),
        )
        .reset_index()
    )

    rfm = c_sales_agg.merge(c_cancel_agg, on="customer_id", how="left").fillna(
        {"cancelled_orders": 0, "cancellation_monetary": 0.0, "units_cancelled": 0}
    )
    rfm["cancelled_orders"] = rfm["cancelled_orders"].astype(int)
    rfm["units_cancelled"] = rfm["units_cancelled"].astype(int)
    rfm["cohort_month"] = rfm["first_purchase_dt"].dt.to_period("M").astype(str)
    rfm["recency_days"] = (ref_date - rfm["last_purchase_dt"]).dt.days
    rfm["customer_lifespan_days"] = (rfm["last_purchase_dt"] - rfm["first_purchase_dt"]).dt.days
    rfm["net_monetary"] = (rfm["gross_monetary"] + rfm["cancellation_monetary"]).round(2)
    rfm["gross_monetary"] = rfm["gross_monetary"].round(2)
    rfm["cancellation_monetary"] = rfm["cancellation_monetary"].round(2)
    rfm["avg_order_value_net"] = (rfm["net_monetary"] / rfm["frequency_orders"]).round(2)
    rfm["cancellation_rate_pct"] = np.where(
        rfm["gross_monetary"] > 0,
        ((-rfm["cancellation_monetary"]) / rfm["gross_monetary"] * 100).round(2),
        0.0,
    )
    rfm["is_repeat_buyer"] = rfm["frequency_orders"] >= 2
    rfm["is_uk"] = rfm["country_primary"] == "United Kingdom"

    # RFM scoring (1..5)
    rfm["r_score"] = safe_qcut_score(rfm["recency_days"], [1, 2, 3, 4, 5], reverse=True)
    rfm["f_score"] = safe_qcut_score(rfm["frequency_orders"], [1, 2, 3, 4, 5], reverse=False)
    rfm["m_score"] = safe_qcut_score(rfm["net_monetary"], [1, 2, 3, 4, 5], reverse=False)
    rfm["rfm_score_sum"] = rfm["r_score"] + rfm["f_score"] + rfm["m_score"]
    rfm["rfm_segment"] = rfm.apply(assign_rfm_segment, axis=1)

    rfm.to_parquet(DATASET_DIR / "online_retail_II_customer_rfm.parquet", index=False)

    # --- Cohort Retention Table (Customer & Net Revenue Retention) ---
    cust_tx_retail = df_retail[df_retail["has_customer_id"]].merge(
        rfm[["customer_id", "cohort_month"]], on="customer_id", how="inner"
    )
    tx_period = cust_tx_retail["invoice_dt"].dt.to_period("M")
    cohort_period = pd.PeriodIndex(cust_tx_retail["cohort_month"], freq="M")
    cust_tx_retail["cohort_index"] = (tx_period.astype(int) - cohort_period.astype(int))

    cohort_sizes = rfm.groupby("cohort_month")["customer_id"].nunique().rename("cohort_size").reset_index()
    cohort_base_rev = (
        cust_tx_retail[cust_tx_retail["cohort_index"] == 0]
        .groupby("cohort_month")["line_amount"]
        .sum()
        .rename("cohort_m0_net_revenue")
        .reset_index()
    )

    cohort_grid = (
        cust_tx_retail[cust_tx_retail["cohort_index"] >= 0]
        .groupby(["cohort_month", "cohort_index"])
        .agg(
            active_customers=("customer_id", lambda s: s[cust_tx_retail.loc[s.index, "is_valid_sale"]].nunique()),
            cohort_net_revenue=("line_amount", "sum"),
        )
        .reset_index()
    )
    cohort_grid = cohort_grid.merge(cohort_sizes, on="cohort_month", how="left").merge(cohort_base_rev, on="cohort_month", how="left")
    cohort_grid["retention_rate_pct"] = (cohort_grid["active_customers"] / cohort_grid["cohort_size"] * 100).round(2)
    cohort_grid["revenue_retention_pct"] = np.where(
        cohort_grid["cohort_m0_net_revenue"] > 0,
        (cohort_grid["cohort_net_revenue"] / cohort_grid["cohort_m0_net_revenue"] * 100).round(2),
        0.0,
    )
    cohort_grid["cohort_net_revenue"] = cohort_grid["cohort_net_revenue"].round(2)
    cohort_grid["cohort_m0_net_revenue"] = cohort_grid["cohort_m0_net_revenue"].round(2)
    cohort_grid.to_parquet(DATASET_DIR / "online_retail_II_cohort_retention.parquet", index=False)

    # --- Country Summary ---
    c_sales = (
        df_sales.groupby(["country_clean", "region_group"])
        .agg(
            gross_revenue=("line_amount", "sum"),
            gross_orders=("Invoice", "nunique"),
            units_sold=("Quantity", "sum"),
            identified_customers=("customer_id", "nunique"),
        )
        .reset_index()
    )
    c_cancel = (
        df_cancel.groupby("country_clean")
        .agg(
            cancellation_amount=("line_amount", "sum"),
            cancelled_orders=("Invoice", "nunique"),
        )
        .reset_index()
    )
    country_summary = c_sales.merge(c_cancel, on="country_clean", how="left").fillna(0)
    country_summary["cancelled_orders"] = country_summary["cancelled_orders"].astype(int)
    country_summary["net_revenue"] = (country_summary["gross_revenue"] + country_summary["cancellation_amount"]).round(2)
    country_summary["gross_revenue"] = country_summary["gross_revenue"].round(2)
    country_summary["cancellation_amount"] = country_summary["cancellation_amount"].round(2)
    country_summary["cancellation_rate_pct"] = np.where(
        country_summary["gross_revenue"] > 0,
        ((-country_summary["cancellation_amount"]) / country_summary["gross_revenue"] * 100).round(2),
        0.0,
    )
    country_summary["aov_net"] = (country_summary["net_revenue"] / country_summary["gross_orders"]).round(2)
    total_net_rev = float(country_summary["net_revenue"].sum())
    country_summary["net_revenue_share_pct"] = (country_summary["net_revenue"] / total_net_rev * 100).round(2)
    country_summary = country_summary.sort_values("net_revenue", ascending=False).reset_index(drop=True)
    country_summary.to_parquet(DATASET_DIR / "online_retail_II_country_summary.parquet", index=False)

    # --- Product (SKU) Summary ---
    p_sales = (
        df_sales.groupby("StockCode")
        .agg(
            description_clean=("description_clean", lambda s: s.value_counts().index[0]),
            is_merchandise=("is_merchandise", "first"),
            gross_revenue=("line_amount", "sum"),
            units_sold=("Quantity", "sum"),
            gross_orders=("Invoice", "nunique"),
            unique_customers=("customer_id", "nunique"),
            avg_unit_price=("Price", "mean"),
        )
        .reset_index()
    )
    p_cancel = (
        df_cancel.groupby("StockCode")
        .agg(
            cancellation_amount=("line_amount", "sum"),
            units_cancelled=("Quantity", "sum"),
            cancelled_orders=("Invoice", "nunique"),
        )
        .reset_index()
    )
    product_summary = p_sales.merge(p_cancel, on="StockCode", how="left").fillna(
        {"cancellation_amount": 0.0, "units_cancelled": 0, "cancelled_orders": 0}
    )
    product_summary["units_cancelled"] = product_summary["units_cancelled"].astype(int)
    product_summary["cancelled_orders"] = product_summary["cancelled_orders"].astype(int)
    product_summary["net_revenue"] = (product_summary["gross_revenue"] + product_summary["cancellation_amount"]).round(2)
    product_summary["gross_revenue"] = product_summary["gross_revenue"].round(2)
    product_summary["cancellation_amount"] = product_summary["cancellation_amount"].round(2)
    product_summary["avg_unit_price"] = product_summary["avg_unit_price"].round(2)
    product_summary["cancellation_rate_pct"] = np.where(
        product_summary["gross_revenue"] > 0,
        ((-product_summary["cancellation_amount"]) / product_summary["gross_revenue"] * 100).round(2),
        0.0,
    )
    product_summary = product_summary.sort_values("net_revenue", ascending=False).reset_index(drop=True)
    product_summary.to_parquet(DATASET_DIR / "online_retail_II_product_summary.parquet", index=False)

    # --- Stage 6 & 7: EDA, Pareto, Seasonality, Cohort Benchmarks, Statistical Tests ---
    # Overall KPIs
    gross_rev_all = float(df_sales["line_amount"].sum())
    cancel_amt_all = float(df_cancel["line_amount"].sum())
    net_rev_all = gross_rev_all + cancel_amt_all
    adj_amt_all = float(df.loc[df["record_type"] == "adjustment", "line_amount"].sum())
    gross_orders_all = int(df_sales["Invoice"].nunique())
    cancel_orders_all = int(df_cancel["Invoice"].nunique())

    # Apples-to-apples Jan-Nov 2010 vs Jan-Nov 2011 comparison (excluding Dec 2009 & partial Dec 2011)
    m_2010 = monthly_kpis[monthly_kpis["year_month"].between("2010-01", "2010-11")]
    m_2011 = monthly_kpis[monthly_kpis["year_month"].between("2011-01", "2011-11")]
    rev_2010_jan_nov = float(m_2010["net_revenue"].sum())
    rev_2011_jan_nov = float(m_2011["net_revenue"].sum())
    yoy_jan_nov_pct = round((rev_2011_jan_nov - rev_2010_jan_nov) / rev_2010_jan_nov * 100, 2)

    # Customer Pareto concentration (among positive net_monetary customers)
    rfm_sorted = rfm.sort_values("net_monetary", ascending=False).reset_index(drop=True)
    total_cust = len(rfm_sorted)
    total_cust_net_rev = float(rfm_sorted["net_monetary"].sum())
    top_10_pct_n = int(np.ceil(total_cust * 0.10))
    top_20_pct_n = int(np.ceil(total_cust * 0.20))
    top_10_rev_share = round(float(rfm_sorted.iloc[:top_10_pct_n]["net_monetary"].sum() / total_cust_net_rev * 100), 2)
    top_20_rev_share = round(float(rfm_sorted.iloc[:top_20_pct_n]["net_monetary"].sum() / total_cust_net_rev * 100), 2)

    # RFM Segment Summary
    seg_summary = (
        rfm.groupby("rfm_segment")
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
    seg_summary["customer_share_pct"] = (seg_summary["customers"] / total_cust * 100).round(2)
    seg_summary["revenue_share_pct"] = (seg_summary["net_revenue"] / total_cust_net_rev * 100).round(2)
    seg_summary["cancellation_rate_pct"] = (
        (-seg_summary["cancellation_amount"]) / seg_summary["gross_revenue"] * 100
    ).round(2)
    for c in ["net_revenue", "gross_revenue", "cancellation_amount", "avg_recency_days", "avg_frequency", "avg_net_monetary", "median_net_monetary"]:
        seg_summary[c] = seg_summary[c].round(2)
    seg_summary = seg_summary.sort_values("net_revenue", ascending=False).reset_index(drop=True)

    # Cohort retention averages across mature cohorts (excluding Dec 2011 partial month for index > 0)
    valid_cohort_rows = cohort_grid[cohort_grid["cohort_month"] != "2011-12"].copy()
    # Map cohort_index to actual observation month to exclude 2011-12 partial month from retention averages
    c_ym = pd.PeriodIndex(valid_cohort_rows["cohort_month"], freq="M") + valid_cohort_rows["cohort_index"]
    valid_cohort_rows["obs_month"] = c_ym.astype(str)
    full_month_cohorts = valid_cohort_rows[valid_cohort_rows["obs_month"] != "2011-12"]

    def avg_retention_at(idx: int) -> dict:
        sub = full_month_cohorts[full_month_cohorts["cohort_index"] == idx]
        if sub.empty:
            return {"cohorts_count": 0, "weighted_customer_retention_pct": None, "weighted_revenue_retention_pct": None}
        w_cust = round(float(sub["active_customers"].sum() / sub["cohort_size"].sum() * 100), 2)
        w_rev = round(float(sub["cohort_net_revenue"].sum() / sub["cohort_m0_net_revenue"].sum() * 100), 2)
        return {
            "cohorts_count": int(len(sub)),
            "weighted_customer_retention_pct": w_cust,
            "weighted_revenue_retention_pct": w_rev,
        }

    # Day of week & Hour patterns (on valid sales)
    dow_summary = (
        df_sales.groupby(["day_of_week_num", "day_of_week"])
        .agg(
            gross_revenue=("line_amount", "sum"),
            orders=("Invoice", "nunique"),
            line_items=("Invoice", "count"),
        )
        .reset_index()
        .sort_values("day_of_week_num")
    )
    dow_summary["gross_revenue"] = dow_summary["gross_revenue"].round(2)

    hour_summary = (
        df_sales.groupby("hour")
        .agg(
            gross_revenue=("line_amount", "sum"),
            orders=("Invoice", "nunique"),
        )
        .reset_index()
        .sort_values("hour")
    )
    hour_summary["gross_revenue"] = hour_summary["gross_revenue"].round(2)

    # Statistical Hypothesis Tests (Stage 7)
    uk_cust = rfm[rfm["is_uk"]]
    intl_cust = rfm[~rfm["is_uk"]]
    u_aov, p_aov = stats.mannwhitneyu(intl_cust["avg_order_value_net"], uk_cust["avg_order_value_net"], alternative="two-sided")
    u_freq, p_freq = stats.mannwhitneyu(intl_cust["frequency_orders"], uk_cust["frequency_orders"], alternative="two-sided")

    rho_freq_cancel, p_freq_cancel = stats.spearmanr(rfm["frequency_orders"], rfm["cancellation_rate_pct"])
    rho_rec_mon, p_rec_mon = stats.spearmanr(rfm["recency_days"], rfm["net_monetary"])

    ct_repeat_region = pd.crosstab(rfm["is_uk"], rfm["is_repeat_buyer"])
    chi2_rep, p_chi2_rep, dof_rep, _ = stats.chi2_contingency(ct_repeat_region)

    # Distribution skewness / kurtosis of RFM variables
    rfm_dist = {}
    for col in ["recency_days", "frequency_orders", "net_monetary", "avg_order_value_net"]:
        s = rfm[col]
        rfm_dist[col] = {
            "mean": round(float(s.mean()), 2),
            "std": round(float(s.std()), 2),
            "min": round(float(s.min()), 2),
            "q1": round(float(s.quantile(0.25)), 2),
            "median": round(float(s.median()), 2),
            "q3": round(float(s.quantile(0.75)), 2),
            "p90": round(float(s.quantile(0.90)), 2),
            "p99": round(float(s.quantile(0.99)), 2),
            "max": round(float(s.max()), 2),
            "skewness": round(float(s.skew()), 2),
        }

    # Guest vs Identified Revenue split
    guest_gross = float(df_sales.loc[~df_sales["has_customer_id"], "line_amount"].sum())
    guest_cancel = float(df_cancel.loc[~df_cancel["has_customer_id"], "line_amount"].sum())
    id_gross = float(df_sales.loc[df_sales["has_customer_id"], "line_amount"].sum())
    id_cancel = float(df_cancel.loc[df_cancel["has_customer_id"], "line_amount"].sum())

    analysis_results = {
        "overall_kpis": {
            "gross_sales_revenue": round(gross_rev_all, 2),
            "cancellation_amount": round(cancel_amt_all, 2),
            "net_revenue": round(net_rev_all, 2),
            "cancellation_rate_pct": round((-cancel_amt_all) / gross_rev_all * 100, 2),
            "bad_debt_adjustments_excluded": round(adj_amt_all, 2),
            "gross_orders": gross_orders_all,
            "cancelled_orders": cancel_orders_all,
            "order_cancellation_rate_pct": round(cancel_orders_all / gross_orders_all * 100, 2),
            "aov_gross": round(gross_rev_all / gross_orders_all, 2),
            "aov_net": round(net_rev_all / gross_orders_all, 2),
            "identified_customers": total_cust,
            "repeat_customers": int(rfm["is_repeat_buyer"].sum()),
            "repeat_purchase_rate_pct": round(float(rfm["is_repeat_buyer"].mean() * 100), 2),
            "one_time_customers": int((~rfm["is_repeat_buyer"]).sum()),
            "identified_net_revenue": round(id_gross + id_cancel, 2),
            "identified_net_revenue_share_pct": round((id_gross + id_cancel) / net_rev_all * 100, 2),
            "guest_net_revenue": round(guest_gross + guest_cancel, 2),
            "guest_net_revenue_share_pct": round((guest_gross + guest_cancel) / net_rev_all * 100, 2),
            "yoy_jan_nov_2010_net_rev": round(rev_2010_jan_nov, 2),
            "yoy_jan_nov_2011_net_rev": round(rev_2011_jan_nov, 2),
            "yoy_jan_nov_growth_pct": yoy_jan_nov_pct,
        },
        "pareto_concentration": {
            "top_10_pct_customers_count": top_10_pct_n,
            "top_10_pct_net_revenue_share_pct": top_10_rev_share,
            "top_20_pct_customers_count": top_20_pct_n,
            "top_20_pct_net_revenue_share_pct": top_20_rev_share,
            "uk_net_revenue_share_pct": float(country_summary.loc[country_summary["country_clean"] == "United Kingdom", "net_revenue_share_pct"].iloc[0]),
            "top_5_countries": country_summary.head(5).to_dict(orient="records"),
            "top_10_merchandise_skus": product_summary[product_summary["is_merchandise"]].head(10).to_dict(orient="records"),
            "top_5_cancelled_skus": product_summary.sort_values("cancellation_amount").head(5).to_dict(orient="records"),
        },
        "cohort_benchmarks": {
            "month_1": avg_retention_at(1),
            "month_3": avg_retention_at(3),
            "month_6": avg_retention_at(6),
            "month_12": avg_retention_at(12),
            "month_18": avg_retention_at(18),
        },
        "rfm_segments": seg_summary.to_dict(orient="records"),
        "rfm_distributions": rfm_dist,
        "temporal_patterns": {
            "day_of_week": dow_summary.to_dict(orient="records"),
            "hour_of_day": hour_summary.to_dict(orient="records"),
        },
        "statistical_tests": {
            "mannwhitney_aov_intl_vs_uk": {
                "uk_median_aov_net": round(float(uk_cust["avg_order_value_net"].median()), 2),
                "intl_median_aov_net": round(float(intl_cust["avg_order_value_net"].median()), 2),
                "u_statistic": round(float(u_aov), 2),
                "p_value": float(p_aov),
            },
            "mannwhitney_freq_intl_vs_uk": {
                "uk_median_freq": round(float(uk_cust["frequency_orders"].median()), 2),
                "intl_median_freq": round(float(intl_cust["frequency_orders"].median()), 2),
                "u_statistic": round(float(u_freq), 2),
                "p_value": float(p_freq),
            },
            "spearman_freq_vs_cancellation_rate": {
                "rho": round(float(rho_freq_cancel), 4),
                "p_value": float(p_freq_cancel),
            },
            "spearman_recency_vs_net_monetary": {
                "rho": round(float(rho_rec_mon), 4),
                "p_value": float(p_rec_mon),
            },
            "chi2_repeat_buyer_vs_uk_region": {
                "uk_repeat_rate_pct": round(float(uk_cust["is_repeat_buyer"].mean() * 100), 2),
                "intl_repeat_rate_pct": round(float(intl_cust["is_repeat_buyer"].mean() * 100), 2),
                "chi2": round(float(chi2_rep), 4),
                "dof": int(dof_rep),
                "p_value": float(p_chi2_rep),
            },
        },
    }

    (DATASET_DIR / "analysis_results.json").write_text(json.dumps(analysis_results, indent=2), encoding="utf-8")
    print("Transformation and analysis complete.")
    print(json.dumps(analysis_results["overall_kpis"], indent=2))
    print("RFM Segments:")
    print(seg_summary[["rfm_segment", "customers", "customer_share_pct", "net_revenue", "revenue_share_pct"]].to_string(index=False))
    print("Cohort Retention Benchmarks:")
    print(json.dumps(analysis_results["cohort_benchmarks"], indent=2))


if __name__ == "__main__":
    main()
