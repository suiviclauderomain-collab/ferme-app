# NE RIEN MODIFIER DANS CE FICHIER : MAIL_USER et RESEND_API_KEY sont les noms des secrets GitHub, pas votre adresse ni votre cle.
import base64
import os
from datetime import datetime

import requests

destinataire = os.environ.get("MAIL_USER", "").strip()
cle = os.environ.get("RESEND_API_KEY", "").strip()
print("Adresse de reception : longueur", len(destinataire), "- contient un arobase :", "@" in destinataire)
print("Cle Resend : longueur", len(cle), "- commence par re_ :", cle.startswith("re_"))
if "@" not in destinataire or not cle.startswith("re_"):
    raise SystemExit("Adresse ou cle Resend absente ou incorrecte : voir les deux lignes ci-dessus.")
aujourdhui = datetime.now()

with open("sauvegarde-ferme.xlsx", "rb") as f:
    contenu = base64.b64encode(f.read()).decode()

reponse = requests.post(
    "https://api.resend.com/emails",
    headers={
        "Authorization": f"Bearer {cle}",
        "Content-Type": "application/json",
        "User-Agent": "ferme-sauvegarde/1.0",
    },
    json={
        "from": "Sauvegarde ferme <onboarding@resend.dev>",
        "to": [destinataire],
        "subject": f"Sauvegarde ferme du {aujourdhui:%d/%m/%Y}",
        "text": "Export hebdomadaire de toutes les données de l'application, en pièce jointe (Excel).",
        "attachments": [
            {"filename": f"sauvegarde-ferme-{aujourdhui:%Y-%m-%d}.xlsx", "content": contenu}
        ],
    },
    timeout=60,
)
print("Réponse de Resend :", reponse.status_code, reponse.text[:300])
reponse.raise_for_status()
print("e-mail envoyé")
