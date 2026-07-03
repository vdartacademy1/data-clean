import pandas as pd
import numpy as np
from typing import Any
import json

def load_dataset(file_path: str, file_type: str) -> pd.DataFrame:
    if file_type == "csv":
        return pd.read_csv(file_path)
    elif file_type in ("xlsx", "xls"):
        return pd.read_excel(file_path)
    elif file_type == "json":
        return pd.read_json(file_path)
    raise ValueError(f"Unsupported file type: {file_type}")

def clean_dataframe(df: pd.DataFrame) -> tuple[pd.DataFrame, dict]:
    report = {"original_shape": list(df.shape), "changes": []}
    original_rows = len(df)

    # Drop fully duplicate rows
    df = df.drop_duplicates()
    removed = original_rows - len(df)
    if removed:
        report["changes"].append(f"Removed {removed} duplicate rows")

    # Fill missing values
    for col in df.columns:
        missing = df[col].isna().sum()
        if missing == 0:
            continue
        if df[col].dtype in [np.float64, np.int64, float, int]:
            df[col] = df[col].fillna(df[col].median())
            report["changes"].append(f"Filled {missing} missing numeric values in '{col}' with median")
        else:
            df[col] = df[col].fillna(df[col].mode()[0] if not df[col].mode().empty else "Unknown")
            report["changes"].append(f"Filled {missing} missing categorical values in '{col}' with mode")

    report["final_shape"] = list(df.shape)
    return df, report

def get_column_info(df: pd.DataFrame) -> list[dict]:
    info = []
    for col in df.columns:
        dtype = str(df[col].dtype)
        col_info = {
            "name": col,
            "dtype": dtype,
            "missing": int(df[col].isna().sum()),
            "unique": int(df[col].nunique()),
        }
        if df[col].dtype in [np.float64, np.int64]:
            col_info.update({
                "min": safe_val(df[col].min()),
                "max": safe_val(df[col].max()),
                "mean": safe_val(df[col].mean()),
                "std": safe_val(df[col].std()),
            })
        info.append(col_info)
    return info

def safe_val(v):
    if isinstance(v, (np.integer,)):
        return int(v)
    if isinstance(v, (np.floating,)):
        return float(v) if not np.isnan(v) else None
    return v

def run_eda(df: pd.DataFrame) -> dict:
    numeric_cols = df.select_dtypes(include=[np.number]).columns.tolist()
    categorical_cols = df.select_dtypes(include=["object", "category"]).columns.tolist()

    results = {
        "shape": list(df.shape),
        "numeric_columns": numeric_cols,
        "categorical_columns": categorical_cols,
        "missing_values": {col: int(df[col].isna().sum()) for col in df.columns},
        "dtypes": {col: str(df[col].dtype) for col in df.columns},
    }

    # Descriptive stats
    if numeric_cols:
        desc = df[numeric_cols].describe().round(4)
        results["descriptive_stats"] = json.loads(desc.to_json())

    # Correlation matrix
    if len(numeric_cols) >= 2:
        corr = df[numeric_cols].corr().round(4)
        results["correlation"] = json.loads(corr.to_json())

    # Value counts for categoricals
    results["value_counts"] = {}
    for col in categorical_cols[:5]:
        vc = df[col].value_counts().head(10)
        results["value_counts"][col] = {"labels": vc.index.tolist(), "values": vc.values.tolist()}

    # Distribution data for numerics
    results["distributions"] = {}
    for col in numeric_cols[:8]:
        clean = df[col].dropna()
        hist, edges = np.histogram(clean, bins=20)
        results["distributions"][col] = {
            "counts": hist.tolist(),
            "edges": [round(float(e), 4) for e in edges.tolist()]
        }

    return results

def generate_insights(df: pd.DataFrame, eda_results: dict) -> str:
    insights = []
    rows, cols = eda_results["shape"]
    insights.append(f"Dataset contains {rows:,} rows and {cols} columns.")

    total_missing = sum(eda_results["missing_values"].values())
    if total_missing:
        pct = round(total_missing / (rows * cols) * 100, 1)
        insights.append(f"Found {total_missing:,} missing values ({pct}% of total data).")
    else:
        insights.append("No missing values detected — dataset is complete.")

    num_cols = eda_results.get("numeric_columns", [])
    cat_cols = eda_results.get("categorical_columns", [])
    insights.append(f"Dataset has {len(num_cols)} numeric and {len(cat_cols)} categorical features.")

    corr = eda_results.get("correlation", {})
    if corr and len(num_cols) >= 2:
        high_corr = []
        cols_list = list(corr.keys())
        for i, c1 in enumerate(cols_list):
            for c2 in cols_list[i+1:]:
                val = corr.get(c1, {}).get(c2, 0)
                if val and abs(val) > 0.7:
                    high_corr.append(f"{c1} & {c2} ({val:.2f})")
        if high_corr:
            insights.append(f"High correlations detected: {', '.join(high_corr[:3])}.")

    stats = eda_results.get("descriptive_stats", {})
    if stats and "mean" in stats:
        for col, mean_val in list(stats["mean"].items())[:3]:
            std_val = stats.get("std", {}).get(col, 0)
            if mean_val and std_val and std_val > abs(mean_val) * 0.5:
                insights.append(f"Column '{col}' shows high variability (CV={round(std_val/abs(mean_val)*100,1)}%).")

    return " ".join(insights)
