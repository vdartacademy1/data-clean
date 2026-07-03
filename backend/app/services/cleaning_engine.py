import pandas as pd
import numpy as np
import re
import os
import json
import uuid
from datetime import datetime
from scipy import stats as scipy_stats
from sklearn.preprocessing import LabelEncoder, MinMaxScaler, StandardScaler
from app.core.config import settings
from app.services.quality_scanner import DATE_FMTS, EMAIL_RE, PHONE_RE, _outliers_iqr, _outliers_zscore

# ── session store (in-memory, keyed by session_id) ─────────────────────────
_sessions: dict[str, dict] = {}


def _load(file_path: str, file_type: str) -> pd.DataFrame:
    if file_type == 'csv':
        return pd.read_csv(file_path)
    elif file_type in ('xlsx', 'xls'):
        return pd.read_excel(file_path)
    elif file_type == 'json':
        return pd.read_json(file_path)
    raise ValueError(f'Unsupported type: {file_type}')


def _save_csv(df: pd.DataFrame, path: str):
    df.to_csv(path, index=False)


def get_or_create_session(dataset_id: int, file_path: str, file_type: str) -> str:
    for sid, s in _sessions.items():
        if s['dataset_id'] == dataset_id:
            return sid
    sid = uuid.uuid4().hex
    df = _load(file_path, file_type)
    _sessions[sid] = {
        'dataset_id': dataset_id,
        'original': df.copy(),
        'current': df.copy(),
        'history': [],
        'redo_stack': [],
        'file_path': file_path,
        'file_type': file_type,
    }
    return sid


def get_session(session_id: str) -> dict | None:
    return _sessions.get(session_id)


def reset_session(session_id: str):
    s = _sessions.get(session_id)
    if s:
        s['current'] = s['original'].copy()
        s['history'] = []
        s['redo_stack'] = []


def _record(session_id: str, description: str, df_before: pd.DataFrame, df_after: pd.DataFrame):
    s = _sessions[session_id]
    s['history'].append({
        'id': uuid.uuid4().hex[:8],
        'description': description,
        'timestamp': datetime.utcnow().isoformat(),
        'rows_before': len(df_before),
        'rows_after': len(df_after),
        'cols_before': len(df_before.columns),
        'cols_after': len(df_after.columns),
        'snapshot': df_before.copy(),
    })
    s['redo_stack'] = []


def undo(session_id: str) -> bool:
    s = _sessions.get(session_id)
    if not s or not s['history']:
        return False
    last = s['history'].pop()
    s['redo_stack'].append({'description': last['description'], 'snapshot': s['current'].copy()})
    s['current'] = last['snapshot']
    return True


def redo(session_id: str) -> bool:
    s = _sessions.get(session_id)
    if not s or not s['redo_stack']:
        return False
    item = s['redo_stack'].pop()
    s['history'].append({
        'id': uuid.uuid4().hex[:8],
        'description': item['description'],
        'timestamp': datetime.utcnow().isoformat(),
        'rows_before': len(s['current']),
        'rows_after': len(item['snapshot']),
        'cols_before': len(s['current'].columns),
        'cols_after': len(item['snapshot'].columns),
        'snapshot': s['current'].copy(),
    })
    s['current'] = item['snapshot']
    return True


def apply_operation(session_id: str, op: str, params: dict) -> dict:
    s = _sessions.get(session_id)
    if not s:
        raise ValueError('Session not found')
    df = s['current'].copy()
    before = df.copy()
    msg = ''

    col = params.get('column')

    # ── Missing values ──────────────────────────────────────────────────────
    if op == 'remove_missing_rows':
        cols = params.get('columns') or df.columns.tolist()
        df = df.dropna(subset=cols)
        msg = f'Removed {len(before) - len(df)} rows with missing values'

    elif op == 'fill_missing':
        method = params.get('method', 'mean')
        cols = params.get('columns') or ([col] if col else df.columns.tolist())
        filled = 0
        for c in cols:
            n = df[c].isna().sum()
            if n == 0:
                continue
            if method == 'mean' and df[c].dtype in [np.float64, np.int64]:
                df[c] = df[c].fillna(df[c].mean())
            elif method == 'median' and df[c].dtype in [np.float64, np.int64]:
                df[c] = df[c].fillna(df[c].median())
            elif method == 'mode':
                mode = df[c].mode()
                df[c] = df[c].fillna(mode[0] if not mode.empty else 'Unknown')
            elif method == 'ffill':
                df[c] = df[c].ffill()
            elif method == 'bfill':
                df[c] = df[c].bfill()
            elif method == 'custom':
                df[c] = df[c].fillna(params.get('value', ''))
            filled += int(n)
        msg = f'Filled {filled} missing values using {method}'

    # ── Duplicates ──────────────────────────────────────────────────────────
    elif op == 'remove_duplicate_rows':
        df = df.drop_duplicates()
        msg = f'Removed {len(before) - len(df)} duplicate rows'

    elif op == 'remove_duplicate_columns':
        seen = {}
        drop = []
        for c in df.columns:
            key = tuple(df[c].astype(str).values)
            if key in seen:
                drop.append(c)
            else:
                seen[key] = c
        df = df.drop(columns=drop)
        msg = f'Removed {len(drop)} duplicate columns: {drop}'

    # ── Empty rows/cols ─────────────────────────────────────────────────────
    elif op == 'remove_empty_rows':
        df = df.dropna(how='all')
        df = df[~(df.astype(str).apply(lambda r: r.str.strip()) == '').all(axis=1)]
        msg = f'Removed {len(before) - len(df)} empty rows'

    elif op == 'remove_empty_columns':
        empty = [c for c in df.columns if df[c].isna().all()]
        df = df.drop(columns=empty)
        msg = f'Removed {len(empty)} empty columns'

    # ── Text operations ─────────────────────────────────────────────────────
    elif op == 'trim_spaces':
        cols = params.get('columns') or df.select_dtypes(include='object').columns.tolist()
        for c in cols:
            if df[c].dtype == object:
                df[c] = df[c].str.strip()
        msg = f'Trimmed spaces in {len(cols)} columns'

    elif op == 'to_uppercase':
        cols = params.get('columns') or ([col] if col else [])
        for c in cols:
            df[c] = df[c].astype(str).str.upper()
        msg = f'Converted to uppercase: {cols}'

    elif op == 'to_lowercase':
        cols = params.get('columns') or ([col] if col else [])
        for c in cols:
            df[c] = df[c].astype(str).str.lower()
        msg = f'Converted to lowercase: {cols}'

    elif op == 'to_titlecase':
        cols = params.get('columns') or ([col] if col else [])
        for c in cols:
            df[c] = df[c].astype(str).str.title()
        msg = f'Converted to title case: {cols}'

    elif op == 'remove_special_chars':
        cols = params.get('columns') or ([col] if col else df.select_dtypes(include='object').columns.tolist())
        pattern = params.get('pattern', r'[^a-zA-Z0-9\s.,\-_@]')
        for c in cols:
            if df[c].dtype == object:
                df[c] = df[c].astype(str).str.replace(pattern, '', regex=True)
        msg = f'Removed special characters from {len(cols)} columns'

    elif op == 'remove_extra_spaces':
        cols = params.get('columns') or df.select_dtypes(include='object').columns.tolist()
        for c in cols:
            if df[c].dtype == object:
                df[c] = df[c].astype(str).str.replace(r'\s+', ' ', regex=True).str.strip()
        msg = f'Removed extra spaces from {len(cols)} columns'

    elif op == 'replace_values':
        c = col
        find = params.get('find', '')
        replace = params.get('replace', '')
        regex = params.get('regex', False)
        df[c] = df[c].astype(str).str.replace(find, replace, regex=regex)
        msg = f"Replaced '{find}' with '{replace}' in '{c}'"

    elif op == 'find_replace_all':
        find = params.get('find', '')
        replace = params.get('replace', '')
        for c in df.select_dtypes(include='object').columns:
            df[c] = df[c].astype(str).str.replace(find, replace, regex=False)
        msg = f"Global find & replace: '{find}' → '{replace}'"

    # ── Column operations ───────────────────────────────────────────────────
    elif op == 'rename_column':
        old = params.get('old_name')
        new = params.get('new_name')
        df = df.rename(columns={old: new})
        msg = f"Renamed column '{old}' to '{new}'"

    elif op == 'drop_columns':
        cols = params.get('columns') or ([col] if col else [])
        df = df.drop(columns=[c for c in cols if c in df.columns])
        msg = f'Dropped columns: {cols}'

    elif op == 'change_dtype':
        c = col
        target = params.get('dtype')
        try:
            if target == 'int':
                df[c] = pd.to_numeric(df[c], errors='coerce').astype('Int64')
            elif target == 'float':
                df[c] = pd.to_numeric(df[c], errors='coerce')
            elif target == 'str':
                df[c] = df[c].astype(str)
            elif target == 'datetime':
                df[c] = pd.to_datetime(df[c], infer_datetime_format=True, errors='coerce')
            elif target == 'bool':
                df[c] = df[c].astype(bool)
            msg = f"Changed dtype of '{c}' to {target}"
        except Exception as e:
            raise ValueError(f'Type conversion failed: {e}')

    elif op == 'parse_dates':
        cols = params.get('columns') or ([col] if col else [])
        for c in cols:
            df[c] = pd.to_datetime(df[c], infer_datetime_format=True, errors='coerce')
        msg = f'Parsed date columns: {cols}'

    elif op == 'remove_invalid_dates':
        c = col
        df[c] = pd.to_datetime(df[c], infer_datetime_format=True, errors='coerce')
        before_n = len(df)
        df = df.dropna(subset=[c])
        msg = f"Removed {before_n - len(df)} rows with invalid dates in '{c}'"

    elif op == 'remove_invalid_emails':
        c = col
        mask = df[c].astype(str).apply(lambda v: bool(EMAIL_RE.match(v.strip())))
        df = df[mask | df[c].isna()]
        msg = f"Removed {len(before) - len(df)} rows with invalid emails in '{c}'"

    elif op == 'remove_invalid_phones':
        c = col
        mask = df[c].astype(str).apply(lambda v: bool(PHONE_RE.match(v.strip())))
        df = df[mask | df[c].isna()]
        msg = f"Removed {len(before) - len(df)} rows with invalid phones in '{c}'"

    elif op == 'remove_constant_columns':
        const = [c for c in df.columns if df[c].nunique() <= 1]
        df = df.drop(columns=const)
        msg = f'Removed {len(const)} constant columns: {const}'

    elif op == 'remove_high_corr_columns':
        threshold = params.get('threshold', 0.9)
        num_df = df.select_dtypes(include=[np.number])
        corr = num_df.corr().abs()
        upper = corr.where(np.triu(np.ones(corr.shape), k=1).astype(bool))
        to_drop = [c for c in upper.columns if any(upper[c] > threshold)]
        df = df.drop(columns=to_drop)
        msg = f'Removed {len(to_drop)} highly correlated columns: {to_drop}'

    # ── Outliers ────────────────────────────────────────────────────────────
    elif op == 'handle_outliers':
        c = col
        method = params.get('method', 'iqr')
        action = params.get('action', 'remove')
        clean = df[c].dropna()
        mask = _outliers_iqr(clean) if method == 'iqr' else _outliers_zscore(clean)
        outlier_idx = clean[mask].index
        if action == 'remove':
            df = df.drop(index=outlier_idx)
            msg = f"Removed {len(outlier_idx)} outliers from '{c}'"
        elif action == 'median':
            df.loc[outlier_idx, c] = df[c].median()
            msg = f"Replaced {len(outlier_idx)} outliers with median in '{c}'"
        elif action == 'mean':
            df.loc[outlier_idx, c] = df[c].mean()
            msg = f"Replaced {len(outlier_idx)} outliers with mean in '{c}'"
        else:
            msg = f"Ignored {len(outlier_idx)} outliers in '{c}'"

    # ── Transformations ─────────────────────────────────────────────────────
    elif op == 'normalize':
        cols = params.get('columns') or ([col] if col else df.select_dtypes(include=[np.number]).columns.tolist())
        scaler = MinMaxScaler()
        df[cols] = scaler.fit_transform(df[cols].fillna(0))
        msg = f'Min-Max normalized: {cols}'

    elif op == 'standardize':
        cols = params.get('columns') or ([col] if col else df.select_dtypes(include=[np.number]).columns.tolist())
        scaler = StandardScaler()
        df[cols] = scaler.fit_transform(df[cols].fillna(0))
        msg = f'Standardized (Z-score): {cols}'

    elif op == 'log_transform':
        c = col
        df[c] = np.log1p(df[c].clip(lower=0))
        msg = f"Log1p transform applied to '{c}'"

    elif op == 'label_encode':
        c = col
        le = LabelEncoder()
        df[c] = le.fit_transform(df[c].astype(str))
        msg = f"Label encoded '{c}'"

    elif op == 'one_hot_encode':
        c = col
        dummies = pd.get_dummies(df[c], prefix=c, drop_first=params.get('drop_first', False))
        df = pd.concat([df.drop(columns=[c]), dummies], axis=1)
        msg = f"One-hot encoded '{c}' → {list(dummies.columns)}"

    elif op == 'bin_column':
        c = col
        bins = params.get('bins', 5)
        labels = params.get('labels')
        df[f'{c}_binned'] = pd.cut(df[c], bins=bins, labels=labels)
        msg = f"Binned '{c}' into {bins} bins → '{c}_binned'"

    elif op == 'extract_date_features':
        c = col
        df[c] = pd.to_datetime(df[c], infer_datetime_format=True, errors='coerce')
        features = params.get('features', ['year', 'month', 'day', 'weekday', 'quarter', 'week'])
        for feat in features:
            if feat == 'year':      df[f'{c}_year']    = df[c].dt.year
            elif feat == 'month':   df[f'{c}_month']   = df[c].dt.month
            elif feat == 'day':     df[f'{c}_day']     = df[c].dt.day
            elif feat == 'weekday': df[f'{c}_weekday'] = df[c].dt.dayofweek
            elif feat == 'quarter': df[f'{c}_quarter'] = df[c].dt.quarter
            elif feat == 'week':    df[f'{c}_week']    = df[c].dt.isocalendar().week.astype(int)
        msg = f"Extracted date features from '{c}': {features}"

    # ── Category standardisation ────────────────────────────────────────────
    elif op == 'standardize_categories':
        c = col
        mapping = params.get('mapping', {})
        df[c] = df[c].astype(str).replace(mapping)
        msg = f"Standardised {len(mapping)} category values in '{c}'"

    # ── Filtering ───────────────────────────────────────────────────────────
    elif op == 'filter_rows':
        filters = params.get('filters', [])
        logic = params.get('logic', 'AND')
        masks = []
        for f in filters:
            fc, fop, fval = f.get('column'), f.get('operator'), f.get('value')
            s = df[fc]
            if fop == 'equals':         m = s.astype(str) == str(fval)
            elif fop == 'not_equals':   m = s.astype(str) != str(fval)
            elif fop == 'contains':     m = s.astype(str).str.contains(str(fval), na=False, case=False)
            elif fop == 'starts_with':  m = s.astype(str).str.startswith(str(fval), na=False)
            elif fop == 'ends_with':    m = s.astype(str).str.endswith(str(fval), na=False)
            elif fop == 'gt':           m = pd.to_numeric(s, errors='coerce') > float(fval)
            elif fop == 'lt':           m = pd.to_numeric(s, errors='coerce') < float(fval)
            elif fop == 'between':
                lo, hi = float(fval[0]), float(fval[1])
                m = pd.to_numeric(s, errors='coerce').between(lo, hi)
            elif fop == 'is_null':      m = s.isna()
            elif fop == 'not_null':     m = s.notna()
            else:                       m = pd.Series([True] * len(df), index=df.index)
            masks.append(m)
        if masks:
            combined = masks[0]
            for m in masks[1:]:
                combined = combined & m if logic == 'AND' else combined | m
            df = df[combined]
        msg = f'Filtered rows: {len(before) - len(df)} removed'

    # ── Sorting ─────────────────────────────────────────────────────────────
    elif op == 'sort_rows':
        sort_cols = params.get('columns', [])
        ascending = params.get('ascending', [True] * len(sort_cols))
        df = df.sort_values(by=sort_cols, ascending=ascending).reset_index(drop=True)
        msg = f'Sorted by {sort_cols}'

    else:
        raise ValueError(f'Unknown operation: {op}')

    s['current'] = df
    _record(session_id, msg, before, df)
    return {'message': msg, 'rows': len(df), 'columns': len(df.columns)}


def get_preview(session_id: str, page: int = 1, page_size: int = 100,
                search: str = '', sort_col: str = '', sort_asc: bool = True,
                highlight: list = None) -> dict:
    s = _sessions.get(session_id)
    if not s:
        raise ValueError('Session not found')
    df = s['current'].copy()

    if search:
        mask = df.astype(str).apply(lambda col: col.str.contains(search, case=False, na=False)).any(axis=1)
        df = df[mask]

    if sort_col and sort_col in df.columns:
        df = df.sort_values(by=sort_col, ascending=sort_asc)

    total = len(df)
    start = (page - 1) * page_size
    page_df = df.iloc[start:start + page_size]

    # highlight flags per cell
    orig = s['original']
    highlight_map: dict[str, set] = {}
    if highlight:
        for flag in highlight:
            if flag == 'missing':
                for c in page_df.columns:
                    idxs = page_df[page_df[c].isna()].index.tolist()
                    if idxs:
                        highlight_map.setdefault(c, set()).update(idxs)
            elif flag == 'duplicates':
                dup_idx = page_df[page_df.duplicated(keep=False)].index.tolist()
                for c in page_df.columns:
                    highlight_map.setdefault(c, set()).update(dup_idx)
            elif flag == 'outliers':
                for c in page_df.select_dtypes(include=[np.number]).columns:
                    clean = page_df[c].dropna()
                    if len(clean) > 4:
                        out_idx = clean[_outliers_iqr(clean)].index.tolist()
                        highlight_map.setdefault(c, set()).update(out_idx)

    rows_data = []
    for idx, row in page_df.iterrows():
        row_dict = {}
        for c in page_df.columns:
            val = row[c]
            cell: dict = {'v': None if (isinstance(val, float) and np.isnan(val)) else str(val) if not pd.isna(val) else None}
            if c in highlight_map and idx in highlight_map[c]:
                cell['h'] = True
            row_dict[c] = cell
        rows_data.append({'_idx': int(idx), **row_dict})

    return {
        'columns': list(page_df.columns),
        'rows': rows_data,
        'total': total,
        'page': page,
        'page_size': page_size,
        'total_pages': max(1, -(-total // page_size)),
    }


def export_cleaned(session_id: str, fmt: str) -> str:
    s = _sessions.get(session_id)
    if not s:
        raise ValueError('Session not found')
    df = s['current']
    os.makedirs(settings.REPORTS_DIR, exist_ok=True)
    ts = datetime.utcnow().strftime('%Y%m%d%H%M%S')
    if fmt == 'csv':
        path = os.path.join(settings.REPORTS_DIR, f'cleaned_{ts}.csv')
        df.to_csv(path, index=False)
    elif fmt == 'excel':
        path = os.path.join(settings.REPORTS_DIR, f'cleaned_{ts}.xlsx')
        df.to_excel(path, index=False)
    else:
        raise ValueError('Unsupported export format')
    return path


def get_comparison(session_id: str) -> dict:
    s = _sessions.get(session_id)
    if not s:
        raise ValueError('Session not found')
    orig = s['original']
    curr = s['current']

    orig_missing = int(orig.isna().sum().sum())
    curr_missing = int(curr.isna().sum().sum())
    orig_dups    = int(orig.duplicated().sum())
    curr_dups    = int(curr.duplicated().sum())

    orig_score = _calc_score(orig)
    curr_score = _calc_score(curr)

    return {
        'original_rows': len(orig), 'cleaned_rows': len(curr),
        'rows_removed': len(orig) - len(curr),
        'original_columns': len(orig.columns), 'cleaned_columns': len(curr.columns),
        'columns_removed': len(orig.columns) - len(curr.columns),
        'missing_before': orig_missing, 'missing_after': curr_missing,
        'missing_fixed': orig_missing - curr_missing,
        'duplicates_before': orig_dups, 'duplicates_after': curr_dups,
        'duplicates_removed': orig_dups - curr_dups,
        'score_before': orig_score, 'score_after': curr_score,
    }


def _calc_score(df: pd.DataFrame) -> float:
    rows, cols = df.shape
    if rows == 0 or cols == 0:
        return 100.0
    total_cells = rows * cols
    missing_pct  = df.isna().sum().sum() / total_cells
    dup_pct      = df.duplicated().sum() / rows
    penalty = missing_pct * 40 + dup_pct * 30
    return round(max(0, 100 - penalty * 100), 1)


def get_history(session_id: str) -> list:
    s = _sessions.get(session_id)
    if not s:
        return []
    return [
        {
            'id': h['id'], 'description': h['description'],
            'timestamp': h['timestamp'], 'rows_before': h['rows_before'],
            'rows_after': h['rows_after'], 'cols_before': h['cols_before'],
            'cols_after': h['cols_after'],
        }
        for h in s['history']
    ]
