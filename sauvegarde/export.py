import json
import os
import requests
from openpyxl import Workbook

URL = os.environ["SUPABASE_URL"].rstrip("/")
KEY = os.environ["SUPABASE_SERVICE_KEY"]
TABLES = [
    "profiles", "parcelles", "interventions", "pannes", "besoins",
    "machines", "entretiens", "modeles_entretien", "rappels", "stock_atelier", "cuves", "mouvements_cuve",
    "ventes", "ventes_a_vendre", "ventes_cultures",
]
PAGE = 1000

wb = Workbook()
wb.remove(wb.active)

for table in TABLES:
    rows, start = [], 0
    while True:
        r = requests.get(
            f"{URL}/rest/v1/{table}?select=*&order=id",
            headers={
                "apikey": KEY,
                **({"Authorization": f"Bearer {KEY}"} if KEY.startswith("eyJ") else {}),
                "Range-Unit": "items",
                "Range": f"{start}-{start + PAGE - 1}",
            },
            timeout=60,
        )
        r.raise_for_status()
        data = r.json()
        rows += data
        if len(data) < PAGE:
            break
        start += PAGE
    ws = wb.create_sheet(table[:31])
    if rows:
        cols = list(rows[0].keys())
        ws.append(cols)
        for row in rows:
            ws.append([json.dumps(row[c], ensure_ascii=False) if isinstance(row[c], (dict, list)) else row[c] for c in cols])
    if table == "profiles" and not rows:
        raise SystemExit("La table profiles est vide : la cle SUPABASE_SERVICE_KEY est probablement la mauvaise (utilisez la cle secret, pas la publishable).")
    print(f"{table}: {len(rows)} lignes")

wb.save("sauvegarde-ferme.xlsx")
