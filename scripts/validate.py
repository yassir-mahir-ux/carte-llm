"""Vérifie que le JSON des modèles a le bon format. Code de sortie 1 en cas d'erreur."""
import json, sys

PATH = "data/llm_landscape.json"
REQUIRED = ["id", "name", "provider", "country", "access", "category", "status",
            "contextKTokens", "inputPricePer1M", "outputPricePer1M", "latency", "bestFor", "notes", "verifiedDate"]

def check(payload):
    errors = []
    models = payload.get("models", [])
    if payload.get("metadata", {}).get("totalModels") != len(models):
        errors.append(f"metadata.totalModels ({payload.get('metadata', {}).get('totalModels')}) différent du nombre de modèles ({len(models)})")
    seen = set()
    for m in models:
        for k in REQUIRED:
            if k not in m:
                errors.append(f"{m.get('id', '?')} : champ manquant « {k} »")
        if m.get("id") in seen:
            errors.append(f"{m.get('id')} : id en double")
        seen.add(m.get("id"))
        for k in ("inputPricePer1M", "outputPricePer1M", "contextKTokens"):
            v = m.get(k)
            if v is not None and (not isinstance(v, (int, float)) or v < 0):
                errors.append(f"{m.get('id')} : {k} invalide ({v!r})")
    return errors

if __name__ == "__main__":
    errs = check(json.load(open(PATH, encoding="utf-8")))
    for e in errs:
        print("ERREUR", e)
    print("OK" if not errs else f"{len(errs)} erreur(s)")
    sys.exit(1 if errs else 0)
