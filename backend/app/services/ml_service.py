import pandas as pd
import numpy as np
from sklearn.model_selection import train_test_split, cross_val_score
from sklearn.preprocessing import LabelEncoder, StandardScaler
from sklearn.ensemble import RandomForestClassifier, RandomForestRegressor, GradientBoostingClassifier
from sklearn.linear_model import LogisticRegression, LinearRegression, Ridge
from sklearn.cluster import KMeans, DBSCAN
from sklearn.metrics import (
    accuracy_score, classification_report, mean_squared_error,
    r2_score, silhouette_score, confusion_matrix
)
from sklearn.decomposition import PCA
import json

def prepare_features(df: pd.DataFrame, target_col: str = None, drop_cols: list = None):
    df = df.copy()
    drop = drop_cols or []
    if target_col:
        drop.append(target_col)
    feature_cols = [c for c in df.columns if c not in drop]

    le_map = {}
    for col in feature_cols:
        if df[col].dtype == object:
            le = LabelEncoder()
            df[col] = le.fit_transform(df[col].astype(str))
            le_map[col] = list(le.classes_)

    X = df[feature_cols].fillna(0)
    y = df[target_col] if target_col else None

    if y is not None and y.dtype == object:
        le = LabelEncoder()
        y = pd.Series(le.fit_transform(y.astype(str)), name=target_col)
        le_map[target_col] = list(le.classes_)

    return X, y, feature_cols, le_map

def run_classification(df: pd.DataFrame, config: dict) -> dict:
    target = config.get("target_column")
    if not target or target not in df.columns:
        raise ValueError("Invalid target column for classification")

    X, y, feature_cols, le_map = prepare_features(df, target)
    X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42)

    scaler = StandardScaler()
    X_train_s = scaler.fit_transform(X_train)
    X_test_s = scaler.transform(X_test)

    algo = config.get("algorithm", "random_forest")
    if algo == "logistic_regression":
        model = LogisticRegression(max_iter=1000, random_state=42)
    elif algo == "gradient_boosting":
        model = GradientBoostingClassifier(random_state=42)
    else:
        model = RandomForestClassifier(n_estimators=100, random_state=42)

    model.fit(X_train_s, y_train)
    y_pred = model.predict(X_test_s)
    accuracy = accuracy_score(y_test, y_pred)
    cv_scores = cross_val_score(model, scaler.transform(X), y, cv=5)

    report = classification_report(y_test, y_pred, output_dict=True)
    cm = confusion_matrix(y_test, y_pred).tolist()

    feature_importance = {}
    if hasattr(model, "feature_importances_"):
        feature_importance = dict(zip(feature_cols, [round(float(v), 4) for v in model.feature_importances_]))
        feature_importance = dict(sorted(feature_importance.items(), key=lambda x: x[1], reverse=True)[:10])

    return {
        "algorithm": algo,
        "accuracy": round(float(accuracy), 4),
        "cv_mean": round(float(cv_scores.mean()), 4),
        "cv_std": round(float(cv_scores.std()), 4),
        "classification_report": report,
        "confusion_matrix": cm,
        "feature_importance": feature_importance,
        "train_size": len(X_train),
        "test_size": len(X_test),
        "label_encoding": le_map
    }

def run_regression(df: pd.DataFrame, config: dict) -> dict:
    target = config.get("target_column")
    if not target or target not in df.columns:
        raise ValueError("Invalid target column for regression")

    X, y, feature_cols, le_map = prepare_features(df, target)
    X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42)

    scaler = StandardScaler()
    X_train_s = scaler.fit_transform(X_train)
    X_test_s = scaler.transform(X_test)

    algo = config.get("algorithm", "random_forest")
    if algo == "linear_regression":
        model = LinearRegression()
    elif algo == "ridge":
        model = Ridge(alpha=1.0)
    else:
        model = RandomForestRegressor(n_estimators=100, random_state=42)

    model.fit(X_train_s, y_train)
    y_pred = model.predict(X_test_s)

    mse = mean_squared_error(y_test, y_pred)
    r2 = r2_score(y_test, y_pred)
    rmse = np.sqrt(mse)

    feature_importance = {}
    if hasattr(model, "feature_importances_"):
        feature_importance = dict(zip(feature_cols, [round(float(v), 4) for v in model.feature_importances_]))
        feature_importance = dict(sorted(feature_importance.items(), key=lambda x: x[1], reverse=True)[:10])

    actual_vs_pred = {
        "actual": [round(float(v), 4) for v in y_test.values[:50]],
        "predicted": [round(float(v), 4) for v in y_pred[:50]]
    }

    return {
        "algorithm": algo,
        "r2_score": round(float(r2), 4),
        "mse": round(float(mse), 4),
        "rmse": round(float(rmse), 4),
        "feature_importance": feature_importance,
        "actual_vs_predicted": actual_vs_pred,
        "train_size": len(X_train),
        "test_size": len(X_test)
    }

def run_clustering(df: pd.DataFrame, config: dict) -> dict:
    X, _, feature_cols, _ = prepare_features(df)
    scaler = StandardScaler()
    X_scaled = scaler.fit_transform(X.fillna(0))

    algo = config.get("algorithm", "kmeans")
    n_clusters = config.get("n_clusters", 3)

    if algo == "dbscan":
        model = DBSCAN(eps=0.5, min_samples=5)
        labels = model.fit_predict(X_scaled)
        n_clusters_found = len(set(labels)) - (1 if -1 in labels else 0)
    else:
        model = KMeans(n_clusters=n_clusters, random_state=42, n_init=10)
        labels = model.fit_predict(X_scaled)
        n_clusters_found = n_clusters

    sil_score = None
    if n_clusters_found > 1 and len(set(labels)) > 1:
        try:
            sil_score = round(float(silhouette_score(X_scaled, labels)), 4)
        except Exception:
            pass

    cluster_counts = {str(k): int(v) for k, v in zip(*np.unique(labels, return_counts=True))}

    # PCA for 2D visualization
    pca = PCA(n_components=2)
    X_2d = pca.fit_transform(X_scaled)
    scatter_data = {
        "x": [round(float(v), 4) for v in X_2d[:200, 0]],
        "y": [round(float(v), 4) for v in X_2d[:200, 1]],
        "labels": labels[:200].tolist()
    }

    return {
        "algorithm": algo,
        "n_clusters": n_clusters_found,
        "silhouette_score": sil_score,
        "cluster_distribution": cluster_counts,
        "scatter_data": scatter_data,
        "explained_variance": [round(float(v), 4) for v in pca.explained_variance_ratio_]
    }
