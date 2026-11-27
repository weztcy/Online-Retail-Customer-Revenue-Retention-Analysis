"""
Stage 2, 3, and 4: Data Profiling, Quality Assessment, and Data Cleaning
for Online Retail II UCI Dataset.

Preserves raw dataset at dataset/online_retail_II.csv and outputs:
- dataset/online_retail_II_cleaned.parquet
- dataset/profiling_and_cleaning_report.json
"""

from __future__ import annotations

import json
from pathlib import Path
import numpy as np
import pandas as pd

PROJECT_ROOT = Path(__file__).resolve().parent.parent
RAW_CSV = PROJECT_ROOT / "dataset" / "online_retail_II.csv"
CLEANED_PARQUET = PROJECT_ROOT / "dataset" / "online_retail_II_cleaned.parquet"
PROFILE_JSON = PROJECT_ROOT / "dataset" / "profiling_and_cleaning_report.json"

NON_MERCHANDISE_CODES = {
    "POST",
    "DOT",
    "M",
    "C2",
    "D",
    "S",
    "BANK CHARGES",
    "ADJUST",
    "ADJUST2",
    "AMAZONFEE",
    "CRUK",
    "B",
    "TEST001",
    "TEST002",
    "PADS",
}

COUNTRY_DISPLAY_MAP = {
    "EIRE": "Ireland",
    "RSA": "South Africa",
}


def compute_numeric_stats(series: pd.Series) -> dict:
    s = series.dropna()
    q1 = float(s.quantile(0.25))
    q3 = float(s.quantile(0.75))
    iqr = q3 - q1
    lower_fence = q1 - 1.5 * iqr
    upper_fence = q3 + 1.5 * iqr
    return {
        "count": int(s.shape[0]),
        "mean": round(float(s.mean()), 4),
        "std": round(float(s.std()), 4),
        "min": round(float(s.min()), 4),
        "p01": round(float(s.quantile(0.01)), 4),
        "p05": round(float(s.quantile(0.05)), 4),
        "q1": round(q1, 4),
        "median": round(float(s.median()), 4),
        "q3": round(q3, 4),
        "p95": round(float(s.quantile(0.95)), 4),
        "p99": round(float(s.quantile(0.99)), 4),
        "max": round(float(s.max()), 4),
        "iqr": round(iqr, 4),
        "iqr_lower_fence": round(lower_fence, 4),
        "iqr_upper_fence": round(upper_fence, 4),
        "iqr_outlier_count": int(((s < lower_fence) | (s > upper_fence)).sum()),
        "iqr_outlier_pct": round(float(((s < lower_fence) | (s > upper_fence)).mean() * 100), 2),
    }


def main() -> None:
    print(f"Loading raw dataset from {RAW_CSV} ...")
    df_raw = pd.read_csv(
        RAW_CSV,
        dtype={
            "Invoice": "string",
            "StockCode": "string",
            "Description": "string",
            "Quantity": "int64",
            "InvoiceDate": "string",
            "Price": "float64",
            "Customer ID": "float64",
            "Country": "string",
        },
    )

    raw_rows, raw_cols = df_raw.shape
    raw_mem_mb = round(float(df_raw.memory_usage(deep=True).sum() / (1024 ** 2)), 2)

    # Pre-cleaning quality metrics
    exact_dups = int(df_raw.duplicated().sum())
    missing_counts = {col: int(df_raw[col].isna().sum()) for col in df_raw.columns}
    missing_pcts = {col: round(cnt / raw_rows * 100, 3) for col, cnt in missing_counts.items()}

    inv_raw = df_raw["Invoice"].str.strip()
    sc_raw = df_raw["StockCode"].str.strip()
    desc_raw = df_raw["Description"].str.strip()

    raw_dt = pd.to_datetime(df_raw["InvoiceDate"], errors="coerce")
    dt_parse_failures = int(raw_dt.isna().sum())

    # Check StockCode inconsistencies (same StockCode, multiple Descriptions)
    sc_desc_pairs = (
        df_raw.assign(sc=sc_raw, desc=desc_raw)
        .dropna(subset=["desc"])
        .groupby("sc")["desc"]
        .nunique()
    )
    sc_multi_desc_count = int((sc_desc_pairs > 1).sum())

    # Check Country & Customer ID consistency (same Customer ID, multiple Countries)
    cust_country_pairs = (
        df_raw.dropna(subset=["Customer ID"])
        .groupby("Customer ID")["Country"]
        .nunique()
    )
    multi_country_customers = int((cust_country_pairs > 1).sum())

    raw_quality = {
        "row_count": raw_rows,
        "col_count": raw_cols,
        "memory_mb": raw_mem_mb,
        "date_min": str(raw_dt.min()),
        "date_max": str(raw_dt.max()),
        "date_parse_failures": dt_parse_failures,
        "exact_duplicate_rows": exact_dups,
        "exact_duplicate_pct": round(exact_dups / raw_rows * 100, 3),
        "missing_counts": missing_counts,
        "missing_pcts": missing_pcts,
        "unique_invoices": int(inv_raw.nunique()),
        "unique_stock_codes": int(sc_raw.nunique()),
        "unique_descriptions_nonnull": int(desc_raw.nunique()),
        "unique_customers": int(df_raw["Customer ID"].nunique()),
        "unique_countries": int(df_raw["Country"].nunique()),
        "c_invoice_rows": int(inv_raw.str.startswith("C").sum()),
        "a_invoice_rows": int(inv_raw.str.startswith("A").sum()),
        "qty_le_zero_rows": int((df_raw["Quantity"] <= 0).sum()),
        "qty_le_zero_non_c_rows": int(((df_raw["Quantity"] <= 0) & (~inv_raw.str.startswith("C"))).sum()),
        "price_lt_zero_rows": int((df_raw["Price"] < 0).sum()),
        "price_eq_zero_rows": int((df_raw["Price"] == 0).sum()),
        "non_merchandise_code_rows": int(sc_raw.str.upper().isin(NON_MERCHANDISE_CODES).sum()),
        "unspecified_country_rows": int((df_raw["Country"] == "Unspecified").sum()),
        "stockcodes_with_multiple_descriptions": sc_multi_desc_count,
        "customers_with_multiple_countries": multi_country_customers,
        "numeric_stats_raw": {
            "Quantity": compute_numeric_stats(df_raw["Quantity"]),
            "Price": compute_numeric_stats(df_raw["Price"]),
        },
    }

    # --- Cleaning Pipeline ---
    df = df_raw.copy()

    # C1: Deduplicate exact rows
    df = df.drop_duplicates().reset_index(drop=True)
    rows_after_dedup = int(len(df))

    # C2: Trim strings & standardize identifiers
    df["Invoice"] = df["Invoice"].str.strip()
    df["StockCode"] = df["StockCode"].str.strip()
    df["Country"] = df["Country"].str.strip()
    df["Description_raw"] = df["Description"]
    df["Description"] = df["Description"].str.strip()

    # C3: Parse timestamp & customer ID
    df["invoice_dt"] = pd.to_datetime(df["InvoiceDate"], format="%Y-%m-%d %H:%M:%S")
    df["has_customer_id"] = df["Customer ID"].notna()
    df["customer_id"] = df["Customer ID"].astype("Int64")

    # C4: Impute missing Description from modal valid description per StockCode
    valid_desc_mask = (
        df["Description"].notna()
        & (df["Description"] != "")
        & (~df["Description"].str.contains(r"^\?+$|^damages|^lost|^short|^check|^found|^wet|^broken", case=False, regex=True))
    )
    modal_desc_map = (
        df.loc[valid_desc_mask]
        .groupby("StockCode")["Description"]
        .agg(lambda x: x.value_counts().index[0])
        .to_dict()
    )
    was_missing_desc = df["Description"].isna() | (df["Description"] == "")
    df["description_clean"] = df["Description"]
    df.loc[was_missing_desc, "description_clean"] = df.loc[was_missing_desc, "StockCode"].map(modal_desc_map)
    imputed_by_stockcode = int((was_missing_desc & df["description_clean"].notna()).sum())
    still_missing_desc = int(df["description_clean"].isna().sum())
    df["description_clean"] = df["description_clean"].fillna("Unknown Product")
    df["was_description_imputed"] = was_missing_desc

    # C5: Country clean label
    df["country_clean"] = df["Country"].replace(COUNTRY_DISPLAY_MAP)

    # C6: Record classification flags
    sc_upper = df["StockCode"].str.upper()
    is_gift = sc_upper.str.startswith("GIFT_")
    is_non_merch = sc_upper.isin(NON_MERCHANDISE_CODES) | is_gift
    is_adj_inv = df["Invoice"].str.startswith("A")
    is_c_inv = df["Invoice"].str.startswith("C")

    conditions = [
        is_adj_inv | (sc_upper == "B"),
        is_c_inv & (df["Quantity"] > 0),
        is_c_inv & (df["Quantity"] < 0) & (df["Price"] > 0),
        (df["Quantity"] <= 0) | (df["Price"] <= 0),
        is_non_merch,
    ]
    choices = [
        "adjustment",
        "cancellation_anomaly",
        "cancellation",
        "write_off_or_zero",
        "non_merchandise_sale",
    ]
    df["record_type"] = np.select(conditions, choices, default="valid_merchandise_sale")
    df["is_cancellation"] = df["record_type"] == "cancellation"
    df["is_valid_sale"] = df["record_type"].isin(["valid_merchandise_sale", "non_merchandise_sale"])
    df["is_merchandise"] = ~is_non_merch & ~is_adj_inv
    df["line_amount"] = (df["Quantity"] * df["Price"]).round(4)

    # Check top extreme wholesale orders and whether they were cancelled
    top_qty_rows = (
        df[df["Quantity"] >= 10000]
        [["Invoice", "StockCode", "description_clean", "Quantity", "Price", "line_amount", "customer_id", "invoice_dt", "record_type"]]
        .sort_values("Quantity", ascending=False)
        .head(10)
    )
    top_cancel_rows = (
        df[df["Quantity"] <= -10000]
        [["Invoice", "StockCode", "description_clean", "Quantity", "Price", "line_amount", "customer_id", "invoice_dt", "record_type"]]
        .sort_values("Quantity", ascending=True)
        .head(10)
    )

    # Record type breakdown
    rt_summary = (
        df.groupby("record_type")
        .agg(
            rows=("Invoice", "count"),
            invoices=("Invoice", "nunique"),
            gross_amount=("line_amount", "sum"),
        )
        .reset_index()
    )
    rt_summary["pct_rows"] = (rt_summary["rows"] / rows_after_dedup * 100).round(3)
    rt_summary["gross_amount"] = rt_summary["gross_amount"].round(2)

    valid_sales_df = df[df["is_valid_sale"]]
    valid_merch_df = df[df["record_type"] == "valid_merchandise_sale"]

    clean_summary = {
        "rows_before_cleaning": raw_rows,
        "exact_duplicates_removed": raw_rows - rows_after_dedup,
        "rows_after_dedup": rows_after_dedup,
        "description_missing_before": int(was_missing_desc.sum()),
        "description_imputed_from_stockcode": imputed_by_stockcode,
        "description_fallback_unknown": still_missing_desc,
        "record_type_breakdown": rt_summary.to_dict(orient="records"),
        "valid_sales_rows": int(len(valid_sales_df)),
        "valid_merchandise_rows": int(len(valid_merch_df)),
        "valid_sales_identified_customer_rows": int(valid_sales_df["has_customer_id"].sum()),
        "valid_sales_guest_rows": int((~valid_sales_df["has_customer_id"]).sum()),
        "valid_sales_revenue_total": round(float(valid_sales_df["line_amount"].sum()), 2),
        "valid_sales_revenue_identified": round(float(valid_sales_df.loc[valid_sales_df["has_customer_id"], "line_amount"].sum()), 2),
        "cancellation_amount_total": round(float(df.loc[df["is_cancellation"], "line_amount"].sum()), 2),
        "cancellation_amount_identified": round(float(df.loc[df["is_cancellation"] & df["has_customer_id"], "line_amount"].sum()), 2),
        "numeric_stats_valid_sales": {
            "Quantity": compute_numeric_stats(valid_sales_df["Quantity"]),
            "Price": compute_numeric_stats(valid_sales_df["Price"]),
            "line_amount": compute_numeric_stats(valid_sales_df["line_amount"]),
        },
        "top_extreme_positive_qty": top_qty_rows.assign(
            invoice_dt=top_qty_rows["invoice_dt"].astype(str),
            customer_id=top_qty_rows["customer_id"].astype("string").fillna("NULL"),
        ).to_dict(orient="records"),
        "top_extreme_negative_qty": top_cancel_rows.assign(
            invoice_dt=top_cancel_rows["invoice_dt"].astype(str),
            customer_id=top_cancel_rows["customer_id"].astype("string").fillna("NULL"),
        ).to_dict(orient="records"),
    }

    # Drop temporary raw description column before saving cleaned dataset
    cols_to_save = [
        "Invoice",
        "StockCode",
        "description_clean",
        "Quantity",
        "invoice_dt",
        "Price",
        "line_amount",
        "customer_id",
        "has_customer_id",
        "Country",
        "country_clean",
        "record_type",
        "is_cancellation",
        "is_valid_sale",
        "is_merchandise",
        "was_description_imputed",
    ]
    df[cols_to_save].to_parquet(CLEANED_PARQUET, index=False)

    report = {
        "raw_quality": raw_quality,
        "cleaning_summary": clean_summary,
    }
    PROFILE_JSON.write_text(json.dumps(report, indent=2), encoding="utf-8")

    print("Cleaning complete.")
    print(f"Saved cleaned dataset: {CLEANED_PARQUET} ({rows_after_dedup:,} rows)")
    print(f"Saved profiling report: {PROFILE_JSON}")
    print(json.dumps(rt_summary.to_dict(orient="records"), indent=2))


if __name__ == "__main__":
    main()
