import pandas as pd
import numpy as np
import re
from scipy import stats as scipy_stats
from typing import Any

EMAIL_RE = re.compile(r'^[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}$')
PHONE_RE = re.compile(r'^\+?[\d\s\-().]{7,20}$')
URL_RE   = re.compile(r'^https?://[^\s]+$', re.I)
DATE_FMTS = [
    '%Y-%m-%d','%d/%m/%Y','%m/%d/%Y','%d-%m-%Y','%Y/%m/%d',
    '%d %b %Y','%d %B %Y','%b %d %Y','%B %d %Y',
    '%Y-%m-%d %H:%M:%S','%d/%m/%Y %H:%M:%S',
]

def _safe(v):
    if isinstance(v, (np.integer,)): return int(v)
    if isinstance(v, (np.floating,)): return None if np.isnan(v) else float(v)
    if isinstance(v, (np.bool_,)): return bool(v)
    return v

def _is_date_col(series: pd.Series) -> bool:
    sample = series.dropna().astype(str).head(30)
    hits = 0
    for val in sample:
        for fmt in DATE_FMTS:
            try:
                pd.to_datetime(val, format=fmt)
                hits += 1
                break
            except Exception:
                pass
    return hits / max(len(sample), 1) > 0.6

def _numeric_as_text(series: pd.Series) -> int:
    if series.dtype != object:
        return 0
    count = 0
    for v in series.dropna():
        try:
            float(str(v).replace(',', ''))
            count += 1
        except Exception:
            pass
    return count

def _text_in_numeric(series: pd.Series) -> int:
    if series.dtype not in [np.float64, np.int64, float, int]:
        return 0
    return int(series.isna().sum())

def _outliers_iqr(series: pd.Series):
    q1, q3 = series.quantile(0.25), series.quantile(0.75)
    iqr = q3 - q1
    mask = (series < q1 - 1.5 * iqr) | (series > q3 + 1.5 * iqr)
    return mask

def _outliers_zscore(series: pd.Series):
    z = np.abs(scipy_stats.zscore(series.dropna()))
    outlier_vals = series.dropna()[z > 3]
    return series.isin(outlier_vals)

def run_quality_scan(df: pd.DataFrame) -> dict:
    rows, cols = df.shape
    issues = []
    col_profiles = []

    # ── dataset-level ──────────────────────────────────────────────
    dup_rows = int(df.duplicated().sum())
    empty_rows = int((df.isna().all(axis=1) | (df.astype(str).apply(lambda r: r.str.strip()) == '').all(axis=1)).sum())

    dup_cols_list = []
    seen = {}
    for c in df.columns:
        key = tuple(df[c].astype(str).values)
        if key in seen:
            dup_cols_list.append(c)
        else:
            seen[key] = c

    total_missing = int(df.isna().sum().sum())
    total_cells   = rows * cols
    missing_pct   = round(total_missing / total_cells * 100, 2) if total_cells else 0

    # high-correlation pairs
    num_df = df.select_dtypes(include=[np.number])
    high_corr_pairs = []
    if num_df.shape[1] >= 2:
        corr = num_df.corr().abs()
        for i, c1 in enumerate(corr.columns):
            for c2 in corr.columns[i+1:]:
                v = corr.loc[c1, c2]
                if not np.isnan(v) and v > 0.9:
                    high_corr_pairs.append({'col1': c1, 'col2': c2, 'correlation': round(float(v), 4)})

    # ── per-column ─────────────────────────────────────────────────
    for col in df.columns:
        s = df[col]
        dtype = str(s.dtype)
        missing = int(s.isna().sum())
        missing_pct_col = round(missing / rows * 100, 2) if rows else 0
        unique  = int(s.nunique())
        blank_strings = int((s.astype(str).str.strip() == '').sum()) if s.dtype == object else 0
        whitespace_only = int((s.astype(str).str.fullmatch(r'\s+').fillna(False)).sum()) if s.dtype == object else 0
        leading_trailing = int((s.astype(str).str.strip() != s.astype(str)).sum()) if s.dtype == object else 0
        special_chars = int(s.astype(str).str.contains(r'[^a-zA-Z0-9\s.,\-_@#$%&*()/]', regex=True, na=False).sum()) if s.dtype == object else 0
        constant = unique <= 1

        # mixed types
        mixed_types = False
        if s.dtype == object:
            type_set = set()
            for v in s.dropna().head(200):
                try:
                    float(str(v).replace(',', ''))
                    type_set.add('numeric')
                except Exception:
                    type_set.add('text')
            mixed_types = len(type_set) > 1

        # numeric stored as text
        num_as_text = _numeric_as_text(s)

        # outliers (numeric only)
        outlier_iqr = 0
        outlier_zscore = 0
        if s.dtype in [np.float64, np.int64]:
            clean = s.dropna()
            if len(clean) > 4:
                outlier_iqr    = int(_outliers_iqr(clean).sum())
                outlier_zscore = int(_outliers_zscore(clean).sum())

        # invalid emails
        invalid_emails = 0
        if s.dtype == object and 'email' in col.lower():
            invalid_emails = int(s.dropna().apply(lambda v: not bool(EMAIL_RE.match(str(v).strip()))).sum())

        # invalid phones
        invalid_phones = 0
        if s.dtype == object and any(k in col.lower() for k in ['phone', 'mobile', 'tel']):
            invalid_phones = int(s.dropna().apply(lambda v: not bool(PHONE_RE.match(str(v).strip()))).sum())

        # invalid dates
        invalid_dates = 0
        is_date = _is_date_col(s)
        if is_date and s.dtype == object:
            def _try_parse(v):
                for fmt in DATE_FMTS:
                    try:
                        pd.to_datetime(v, format=fmt)
                        return True
                    except Exception:
                        pass
                return False
            invalid_dates = int(s.dropna().apply(lambda v: not _try_parse(str(v))).sum())

        # negative values
        negative_vals = 0
        if s.dtype in [np.float64, np.int64]:
            negative_vals = int((s < 0).sum())

        # inconsistent capitalisation
        inconsistent_caps = 0
        if s.dtype == object:
            vals = s.dropna().astype(str)
            lower_set = vals.str.lower().unique()
            actual_set = vals.unique()
            inconsistent_caps = max(0, len(actual_set) - len(lower_set))

        # stats
        col_stats: dict[str, Any] = {}
        if s.dtype in [np.float64, np.int64]:
            col_stats = {
                'min': _safe(s.min()), 'max': _safe(s.max()),
                'mean': _safe(s.mean()), 'median': _safe(s.median()),
                'std': _safe(s.std()), 'q1': _safe(s.quantile(0.25)),
                'q3': _safe(s.quantile(0.75)),
            }

        # value counts (top 20)
        vc = s.value_counts().head(20)
        value_counts = [{'value': str(k), 'count': int(v)} for k, v in vc.items()]

        profile = {
            'name': col, 'dtype': dtype, 'missing': missing,
            'missing_pct': missing_pct_col, 'unique': unique,
            'blank_strings': blank_strings, 'whitespace_only': whitespace_only,
            'leading_trailing': leading_trailing, 'special_chars': special_chars,
            'constant': constant, 'mixed_types': mixed_types,
            'num_as_text': num_as_text, 'outlier_iqr': outlier_iqr,
            'outlier_zscore': outlier_zscore, 'invalid_emails': invalid_emails,
            'invalid_phones': invalid_phones, 'invalid_dates': invalid_dates,
            'negative_vals': negative_vals, 'inconsistent_caps': inconsistent_caps,
            'is_date_col': is_date, 'stats': col_stats, 'value_counts': value_counts,
        }
        col_profiles.append(profile)

        # ── generate issues ────────────────────────────────────────
        def add(severity, description, affected, fix):
            issues.append({
                'column': col, 'severity': severity,
                'description': description, 'affected_rows': affected,
                'recommended_fix': fix,
            })

        if missing > 0:
            sev = 'High' if missing_pct_col > 30 else ('Medium' if missing_pct_col > 10 else 'Low')
            add(sev, f'{missing_pct_col}% missing values ({missing} rows)', missing,
                'Fill with mean/median/mode or drop rows/column')

        if blank_strings > 0:
            add('Medium', f'{blank_strings} blank string values', blank_strings, 'Replace blank strings with NaN or a default value')

        if whitespace_only > 0:
            add('Low', f'{whitespace_only} whitespace-only cells', whitespace_only, 'Trim whitespace')

        if leading_trailing > 0:
            add('Low', f'{leading_trailing} values with leading/trailing spaces', leading_trailing, 'Apply trim spaces')

        if special_chars > 0:
            add('Low', f'{special_chars} values contain special characters', special_chars, 'Remove or escape special characters')

        if constant:
            add('High', 'Column has only one unique value (constant)', rows, 'Drop this column — it adds no information')

        if mixed_types:
            add('High', 'Column contains mixed data types (numeric + text)', rows, 'Split column or convert to consistent type')

        if num_as_text > 0 and s.dtype == object:
            add('Medium', f'{num_as_text} numeric values stored as text', num_as_text, 'Convert column to numeric type')

        if outlier_iqr > 0:
            add('Medium', f'{outlier_iqr} outliers detected (IQR method)', outlier_iqr, 'Remove, cap, or replace outliers with median/mean')

        if invalid_emails > 0:
            add('High', f'{invalid_emails} invalid email addresses', invalid_emails, 'Remove or correct invalid emails')

        if invalid_phones > 0:
            add('High', f'{invalid_phones} invalid phone numbers', invalid_phones, 'Remove or correct invalid phone numbers')

        if invalid_dates > 0:
            add('Medium', f'{invalid_dates} invalid date values', invalid_dates, 'Parse or remove invalid dates')

        if inconsistent_caps > 0:
            add('Medium', f'Inconsistent capitalisation detected ({inconsistent_caps} variants)', inconsistent_caps, 'Standardise to Title Case or lowercase')

    # dataset-level issues
    if dup_rows > 0:
        issues.insert(0, {'column': '__dataset__', 'severity': 'High',
            'description': f'{dup_rows} duplicate rows', 'affected_rows': dup_rows,
            'recommended_fix': 'Remove duplicate rows'})

    if dup_cols_list:
        issues.insert(0, {'column': '__dataset__', 'severity': 'High',
            'description': f'Duplicate columns: {", ".join(dup_cols_list)}',
            'affected_rows': rows, 'recommended_fix': 'Drop duplicate columns'})

    if empty_rows > 0:
        issues.insert(0, {'column': '__dataset__', 'severity': 'Medium',
            'description': f'{empty_rows} completely empty rows',
            'affected_rows': empty_rows, 'recommended_fix': 'Remove empty rows'})

    if high_corr_pairs:
        for p in high_corr_pairs:
            issues.append({'column': f"{p['col1']} & {p['col2']}", 'severity': 'Low',
                'description': f"Highly correlated columns (r={p['correlation']})",
                'affected_rows': 0, 'recommended_fix': 'Consider dropping one of the correlated columns'})

    # quality score
    total_issues = sum(
        (3 if i['severity'] == 'High' else 2 if i['severity'] == 'Medium' else 1)
        for i in issues
    )
    max_possible = len(issues) * 3 if issues else 1
    quality_score = max(0, round(100 - (total_issues / max_possible * 100), 1)) if issues else 100.0

    # category suggestions
    category_suggestions = _detect_category_inconsistencies(df)

    return {
        'summary': {
            'rows': rows, 'columns': cols,
            'total_missing': total_missing, 'missing_pct': missing_pct,
            'duplicate_rows': dup_rows, 'duplicate_columns': len(dup_cols_list),
            'empty_rows': empty_rows, 'high_corr_pairs': len(high_corr_pairs),
            'total_issues': len(issues), 'quality_score': quality_score,
        },
        'issues': issues,
        'column_profiles': col_profiles,
        'high_corr_pairs': high_corr_pairs,
        'category_suggestions': category_suggestions,
    }


def _detect_category_inconsistencies(df: pd.DataFrame) -> list:
    suggestions = []
    for col in df.select_dtypes(include='object').columns:
        vals = df[col].dropna().astype(str)
        if vals.nunique() > 50 or vals.nunique() < 2:
            continue
        groups: dict[str, list] = {}
        for v in vals.unique():
            key = v.strip().lower()
            groups.setdefault(key, []).append(v)
        inconsistent = {k: v for k, v in groups.items() if len(v) > 1}
        if inconsistent:
            for canonical_lower, variants in inconsistent.items():
                best = max(variants, key=lambda x: vals.value_counts().get(x, 0))
                counts = {v: int(vals.value_counts().get(v, 0)) for v in variants}
                suggestions.append({
                    'column': col,
                    'variants': variants,
                    'suggested_value': best,
                    'counts': counts,
                    'total_affected': sum(counts.values()),
                })
    return suggestions
