"""Met à jour prix et contexte depuis l'API publique d'OpenRouter, pour les modèles listés dans
scripts/openrouter_map.json ({"id du modèle ici": "id OpenRouter"}). Les autres champs
(catégorie, usages, latence, statut) restent saisis à la main. Sans correspondance, ne fait rien."""
import datetime, json, sys, urllib.request

DATA = "data/llm_landscape.json"
MAP = "scripts/openrouter_map.json"
API = "https://openrouter.ai/api/v1/models"

def apply(payload, api_models, mapping, today):
    index = {m["id"]: m for m in api_models}
    changes = []
    for m in payload["models"]:
        oid = mapping.get(m["id"])
        if not oid or oid not in index:
            continue
        o = index[oid]
        try:
            pin = round(float(o["pricing"]["prompt"]) * 1e6, 4)
            pout = round(float(o["pricing"]["completion"]) * 1e6, 4)
        except (KeyError, TypeError, ValueError):
            continue
        ctx = o.get("context_length")
        new = {"inputPricePer1M": pin, "outputPricePer1M": pout}
        if ctx:
            new.update({"contextTokens": int(ctx), "contextKTokens": round(int(ctx) / 1000, 1)})
        diff = {k: (m.get(k), v) for k, v in new.items() if m.get(k) != v}
        if diff:
            m.update(new)
            m["verifiedDate"] = today
            changes.append((m["id"], diff))
    if changes:
        payload["metadata"]["lastUpdated"] = today
    return changes

if __name__ == "__main__":
    mapping = json.load(open(MAP, encoding="utf-8"))
    if not mapping:
        print("Aucune correspondance dans", MAP, ": rien à synchroniser.")
        sys.exit(0)
    payload = json.load(open(DATA, encoding="utf-8"))
    with urllib.request.urlopen(API, timeout=30) as r:
        api_models = json.load(r)["data"]
    changes = apply(payload, api_models, mapping, datetime.date.today().isoformat())
    for mid, diff in changes:
        print(mid, diff)
    if changes:
        with open(DATA, "w", encoding="utf-8") as f:
            json.dump(payload, f, ensure_ascii=False, indent=2)
            f.write("\n")
    print(f"{len(changes)} modèle(s) modifié(s).")
