import os
import smtplib
from datetime import datetime
from email.message import EmailMessage

user = os.environ["suiviclauderomain@gmail.com"]
mot_de_passe = os.environ["liqlamhayclztmah"]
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

with smtplib.SMTP_SSL("smtp.gmail.com", 465) as serveur:
    serveur.login(user, mot_de_passe)
    serveur.send_message(msg)

print("e-mail envoyé")
