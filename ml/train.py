"""Train the confirmshaming classifier and export it for in-browser inference.

Run from the repo root:  python ml/train.py
Outputs: src/ml/model.json, tests/fixtures/parity_cases.json

Dataset: ml/data/labeled/buttons.csv combines the curated seed set with brand-filtered
confirmshaming positives and clean UI/navigation negatives from the Apache-2.0
yamanalab/ec-darkpattern dataset (raw checkout in git-ignored ml/data/raw/).
"""

import json
import re
from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import classification_report, precision_recall_curve
from sklearn.model_selection import cross_val_predict, train_test_split
from sklearn.pipeline import make_pipeline

DATA = Path("ml/data/labeled/buttons.csv")
MODEL_OUT = Path("src/ml/model.json")
PARITY_OUT = Path("tests/fixtures/parity_cases.json")
TOKEN_RE = re.compile(r"[a-z0-9']+")


def normalize(text: str) -> str:
    # Must match normalizeText/tokenize in src/ml/classifier.ts
    return text.replace("\u2018", "'").replace("\u2019", "'").lower()


def tokenize(text: str) -> list[str]:
    return TOKEN_RE.findall(normalize(text))


def main() -> None:
    df = pd.read_csv(DATA).dropna()
    df["text"] = df["text"].astype(str).str.strip()
    df = df.drop_duplicates(subset="text")
    print(df["label"].value_counts())

    X_train, X_test, y_train, y_test = train_test_split(
        df["text"], df["label"], test_size=0.2, stratify=df["label"], random_state=42
    )

    vec = TfidfVectorizer(
        tokenizer=tokenize,
        token_pattern=None,
        lowercase=False,
        ngram_range=(1, 2),
        min_df=2,
        max_features=3000,
        norm="l2",
    )
    clf = LogisticRegression(C=4.0, class_weight="balanced", max_iter=1000)
    pipe = make_pipeline(vec, clf)

    # Pick the lowest threshold that gives >= 0.90 precision, using out-of-fold predictions.
    oof = cross_val_predict(pipe, X_train, y_train, cv=5, method="predict_proba")[:, 1]
    prec, _rec, thr = precision_recall_curve(y_train, oof)
    ok = np.where(prec[:-1] >= 0.90)[0]
    threshold = float(thr[ok[0]]) if len(ok) else 0.5
    print(f"chosen threshold: {threshold:.3f}")

    pipe.fit(X_train, y_train)
    proba = pipe.predict_proba(X_test)[:, 1]
    print(classification_report(y_test, (proba >= threshold).astype(int), digits=3))

    terms = [""] * len(vec.vocabulary_)
    for term, idx in vec.vocabulary_.items():
        terms[int(idx)] = term
    model = {
        "version": 1,
        "threshold": threshold,
        "terms": terms,
        "idf": [float(x) for x in vec.idf_],
        "coef": [float(x) for x in clf.coef_[0]],
        "intercept": float(clf.intercept_[0]),
    }
    MODEL_OUT.parent.mkdir(parents=True, exist_ok=True)
    MODEL_OUT.write_text(json.dumps(model))

    sample = list(X_test.iloc[:20]) + [
        "No thanks, I hate saving money",
        "Continue",
        "",
        "???",
    ]
    parity = [{"text": t, "proba": float(pipe.predict_proba([t])[0, 1])} for t in sample]
    PARITY_OUT.parent.mkdir(parents=True, exist_ok=True)
    PARITY_OUT.write_text(json.dumps(parity, indent=2))
    print(
        f"wrote {MODEL_OUT} ({MODEL_OUT.stat().st_size / 1024:.0f} KB) and {PARITY_OUT}"
    )


if __name__ == "__main__":
    main()
