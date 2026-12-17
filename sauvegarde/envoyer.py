import os
import smtplib
from datetime import datetime
from email.message import EmailMessage

user = os.environ.get("suiviclauderomain@gmail.com", "").strip()
mot_de_passe = os.environ.get("liqlamhayclztmah", "").replace(" ", "").strip()
print("Adresse Gmail : longueur", len(user), "- contient un arobase :", "@" in user)
print("Mot de passe d'application : longueur", len(mot_de_passe), "(16 attendus)")
if "@" not in user or len(mot_de_passe) != 16:
    raise SystemExit("Adresse Gmail ou mot de passe d'application absent ou incorrect : voir les deux lignes ci-dessus.")
aujourdhui = datetime.now()

msg = EmailMessage()
msg["Subject"] = f"Sauvegarde ferme du {aujourdhui:%d/%m/%Y}"
msg["From"] = user
msg["To"] = user
msg.set_content("Export hebdomadaire de toutes les données de l'application, en pièce jointe (Excel).")

with open("sauvegarde-ferme.xlsx", "rb") as f:
    msg.add_attachment(
        f.read(),
        maintype="application",
        subtype="vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        filename=f"sauvegarde-ferme-{aujourdhui:%Y-%m-%d}.xlsx",
    )

def envoyer(serveur):
    serveur.login(user, mot_de_passe)
    serveur.send_message(msg)

try:
    with smtplib.SMTP_SSL("smtp.gmail.com", 465, timeout=60) as serveur:
        envoyer(serveur)
except Exception as erreur:
    print("Port 465 refusé (", erreur, "), nouvel essai sur le port 587")
    with smtplib.SMTP("smtp.gmail.com", 587, timeout=60) as serveur:
        serveur.starttls()
        envoyer(serveur)

print("e-mail envoyé")
