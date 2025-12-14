import pandas as pd
import numpy as np
import io
import json


def analyze_csv(df: pd.DataFrame) -> dict:
    df = df.reset_index(drop=True)
    df.columns = [f'feature {i+1}' for i in range(len(df.columns))]
    anomalies = detect_anomalies(df)
    return create_json(df, anomalies)

def create_json(data: pd.DataFrame, anomalies: dict) -> dict:
    result = {
        "data": data.to_dict(orient="records"),
        "anomalies": {col: anomalies[col] for col in anomalies}
    }
    return result

def load_csv_from_text(text: str) -> pd.DataFrame:
    df = pd.read_csv(io.StringIO(text))
    return df

def detect_anomalies(df: pd.DataFrame) -> dict:
    numeric_cols = df.select_dtypes(include=[np.number]).columns
    anomalies: dict[str, list[dict]] = {}

    for col in numeric_cols:
        series = df[col]
        mean = series.mean()
        std = series.std()
        
        if std == 0 or np.isnan(std):
            anomalies[col] = []
            continue

        margin = 3 * std
        col_anomalies = []

        for idx, value in series.items():
            if (value > mean + margin) or (value < mean - margin):
                col_anomalies.append({
                    "index": int(idx),
                    "value": float(value),
                    "mean": float(mean),
                    "std": float(std),
                    "z_score": float((value - mean) / std),
                    "upper_threshold": float(mean + margin),
                    "lower_threshold": float(mean - margin),
                })

        anomalies[col] = col_anomalies

    return anomalies