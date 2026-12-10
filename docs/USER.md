# Admin-Kurzanleitung

## Start
`cp .env.example .env`, Werte setzen (`AUTH_SECRET` mit `openssl rand -base64 32`, `SYSTEMADMIN_EMAILS`, `TRAVIAN_ALLIANCE_ID=36`), `docker compose up -d`. Health: `/api/health`.

## E-Mail-Versand (Passwort vergessen, E-Mail-Bestätigung)
`SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` in der `.env` setzen, dann deployen – SMTP ist sofort aktiv, sonst bleibt alles wie bisher. Mit SMTP:
- **Passwort vergessen?** Reset-Link eine Stunde gültig, einmalig, beendet alle Sitzungen. Ob eine Adresse existiert, wird nie verraten.
- **E-Mail-Bestätigung:** Neue Konten bekommen nach der Registrierung einen Bestätigungslink (24 h). Erst danach ist das Konto freigeschaltet (zusätzlich zur Spieler-Verifizierung). „Link erneut senden“ auf der Verifizierungsseite. Bestehende Konten gelten als bestätigt; Notzugang-Adressen (`SYSTEMADMIN_EMAILS`) brauchen keine Bestätigung.
- Plesk-Beispiel: `SMTP_HOST=<mail-domain>`, `SMTP_PORT=587`, `SMTP_SECURE=false`, `SMTP_USER=noreply@<domain>` (Postfach in Plesk anlegen), `SMTP_PASS=…`, `SMTP_FROM=Ally Tool <noreply@<domain>>`.

## Erster Login (Admin)
Unter `/register` mit einer Adresse aus `SYSTEMADMIN_EMAILS` registrieren. Dafür ist der **Setup-Code** nötig (`SYSTEMADMIN_SETUP_CODE`, sonst der Wert von `AUTH_SECRET`), damit niemand die Admin-Adresse vorab belegen kann. SYSTEMADMIN gilt nur, solange die Adresse in der ENV-Liste steht; er ist im UI nicht änderbar.

## Allianz-Gruppe festlegen (Admin → Allianzen)
Allianzen, die zusammengehören, als **Eigene Allianz** oder **Allianz** markieren. Alle so markierten bilden zusammen die „eigene Gruppe“ und zählen überall als eine Allianz (Einladungen, Abgleich, Inaktiven-Suche blendet sie aus).

## Mitglieder einladen (Admin → Mitglieder)
1. Der Abgleich listet alle Spieler der Gruppe und ob sie ein verifiziertes Konto haben.
2. Bei Spielern ohne Konto auf **Einladung** klicken → der fertige IGM-Text mit Einmal-Link erscheint **nur jetzt** (7 Tage gültig). Kopieren und ingame schicken.
3. Wer den Link einlöst und sich registriert, ist sofort **verifiziert** und **Member**.
4. Ohne Einladung registrierte Nutzer sind **Gast**. Unter „Mein Konto“ beanspruchen sie einen Spieler und bekommen einen Code `ALLY-XXXX`, den sie als Teil eines Dorfnamens setzen. Nach dem nächsten Kartenimport werden sie automatisch verifiziert. Alternativ bestätigt ein Moderator unter „Ausstehende Verifizierungen“.
5. Duals sind erlaubt (mehrere Konten pro Spieler).
6. Verlässt ein Spieler die Gruppe, erscheint sein Konto unter „Konten außerhalb der Gruppe“ (nur Markierung, keine Sperre).

## Rollen & Rechte
Rollen: ADMIN > MODERATOR > MEMBER > GUEST. Admins sind gleichberechtigt: Sie haben immer alle Rechte, vergeben und ändern jede Rolle (auch andere Admins) und bearbeiten die Rechte-Matrix (Admin → Rechte) für Moderator, Mitglied und Gast. Nicht möglich: das eigene Konto sperren/löschen. Adressen in `SYSTEMADMIN_EMAILS` (.env) sind ein Notzugang: Diese Konten sind immer Admin und lassen sich nicht sperren oder löschen – so kommst du im Zweifel wieder an. Alle Änderungen stehen im Audit-Log.

## Chat (Admin → Kanäle & Tags)
- **Kanäle:** Die 8 Standardkanäle (Deff-Call, Deff-Reports, Off-Call, Off-Reports, Ressources, Settlement, Sitter, Mixed topics) lassen sich umbenennen, sortieren (↑/↓) und archivieren; neue Kanäle legst du unten an. Je Kanal gilt „lesen ab“ und „schreiben ab“ (Gast/Member/Moderator/Admin). Gäste sehen nur Kanäle mit „lesen ab = Gast“ (Standard: Mixed topics). Recht: `settings.edit`.
- **Tags:** Name + Farbe aus einem vorgegebenen Farbsatz (Kontrast garantiert). Recht: `tags.manage`. Tags sind optional, 0..n pro Nachricht (im Chat Standard: einer).
- **Sammelraum „Alle“:** zeigt Nachrichten aller Allianz-Kanäle, die du lesen darfst; Task-Forces erscheinen dort nie. Beim Schreiben im Sammelraum muss ein Kanal gewählt werden.
- **Task-Forces:** „+“ in der Kanalliste (Recht `taskforce.create`). Es entsteht ein eigener Kanal nur für Mitglieder (Admins sehen alle). Leads und Admins verwalten Mitglieder unter „Verwalten“ im Kanalkopf; archivieren blendet die Task-Force aus.
- **Anhänge:** 📎, Drag & Drop oder Strg+V (Screenshots), bis zu 10 Dateien pro Nachricht. Erlaubt: PNG, JPG, WebP, GIF, PDF, TXT/CSV/LOG (Bild max. 10 MB, sonst 20 MB; per ENV änderbar). Bilder werden ohne EXIF/Metadaten neu gespeichert, Vorschau und Lightbox inklusive. Dateien sind nur für Leser des Kanals abrufbar. Recht: `chat.upload` (Member aufwärts). Nicht gesendete Uploads werden nach 24 h automatisch gelöscht.
- **Moderation:** Eigene Nachrichten bearbeiten/löschen; mit `chat.moderate` auch fremde löschen (Anhänge werden mitgelöscht, im Audit-Log vermerkt).

## Truppenübersicht (Admin/Moderator)
Unter **Truppen** (Recht `troops.view`, Standard: Moderator und Admin) sehen Moderatoren und Admins die Truppen aller Mitglieder der Allianz-Gruppe mit Summen je Einheit, je Mitglied und je Dorf; veraltete Stände sind markiert (Schwelle `staleDays`, Standard 2 Tage). Grundlage sind die Stände, die Mitglieder im Dorf-Dashboard eintragen (später per Screenshot-Erkennung). Mitglieder werden darauf hingewiesen (Einladungsseite und Dorf-Dashboard); jede Einsicht steht im Audit-Log. Das Recht lässt sich in der Rechte-Matrix ändern.

## Screenshots (Erkennung & Lernmodus)
Unter **Screenshots** lädst du Bilder hoch (oder Strg+V). Art und Gerät werden erkannt. Am Anfang prüfst du jede Lesung: **„Stimmt, übernehmen“** oder mit Häkchen **„Werte korrigieren“** (JSON anpassen). Jede Bestätigung wird zum Lernbeispiel. Nach `VISION_LEARNING_MIN` (Standard 10) bestätigten Screenshots einer Art werden sehr sichere Lesungen automatisch übernommen; auffällige (Summen passen nicht, Dorf nicht zuordenbar) landen weiter in der Prüfung. Emojis/Kürzel für die KI: `npx tsx scripts/vision-alias.ts add "<Begriff>" "<Bedeutung>"`.

## Konto direkt einem Spieler zuordnen
**Admin → Konten:** In der Spalte „Spieler“ den Travian-Spieler der eigenen Gruppe wählen und **Zuordnen** (Recht `members.approve`, Moderator+). Das Konto gilt sofort als verifiziert (Gäste werden Mitglied), der Vorgang steht im Audit-Log. Gilt auch für Systemadmins.

## Tag-Typen & Tags (Admin → Kanäle & Tags)
Ein **Tag-Typ** ist eine Achse wie „Priorität“ oder „Status“ mit eigenen Tags. Je Typ legst Du fest: **ein Tag** (Einzelauswahl) oder **mehrere**, **Pflicht** (Nachricht braucht ein Tag dieses Typs), **Task-Forces** (auch in Task-Force-Kanälen anbieten) und die **Kanäle**, in denen er gilt. Beim Schreiben erscheinen nur die Typen des gewählten Kanals. Ein Typ lässt sich löschen, sobald er keine Tags mehr hat. Vorhandene Tags liegen im Typ „Kategorie“ (Einzelauswahl, alle Allianz-Kanäle).

## Allianz-Schedule (Calls)
Menü **Schedule** (alle Mitglieder sehen die anstehenden Calls). Admins (`schedule.manage`) legen Calls an: **Art** (Angriff, Deff-Unterstützung, Angriffstag, Sonstiges), **Koordinaten** `x|y`, optional **Zeit** (MEZ/MESZ) – leer = „auf Abruf“, nur per **Jetzt senden**. Spieler, Dorf und Link zur Spielerseite werden aus den Koordinaten ermittelt (letzte map.sql). Der Text kommt aus einer **Vorlage** (unten auf der Seite editierbar, Platzhalter `{art} {titel} {spieler} {dorf} {koordinaten} {zeit} {link} {notiz}`) und wird in den Kanal der Vorlage gepostet (überschreibbar). Geplante Calls sendet der Server automatisch (Prüfung alle 30 s). Abbrechen/Löschen jederzeit vor dem Senden.

## Task-Forces: Einladungen und Rollen
Wer eine Task-Force anlegt, ist **Gründer**. Im Kanal **Task-Force › Verwalten** lädt der Gründer (oder ein **Lead**) Allianzmitglieder ein; sie sehen die Einladung oben im Chat und **nehmen an oder lehnen ab** – erst nach Annahme sehen sie den Kanal. Rollen: **Gründer** (alles, nicht entfernbar), **Lead** (einladen, Mitglieder/Leser entfernen), **Mitglied** (lesen und schreiben), **Leser** (nur lesen). **Rollen ändert nur der Gründer** (Admins als Notausgang); auch das Archivieren ist dem Gründer vorbehalten. Mitglieder können die Task-Force selbst verlassen.

## Nachrichten (Messenger)
Menü **Nachrichten** (getrennt von den Kanälen, mit Ungelesen-Zähler in der Navigation). **Direkt:** 1:1-Unterhaltungen mit allen Mitgliedern (Gäste ausgeschlossen); „Neue Nachricht an …“ wählen, Enter sendet. **Rundnachrichten:** Moderatoren und Admins schreiben an alle Mitglieder, ab einer Rolle, eine Task-Force oder eine Auswahl. Empfänger lesen sie im Tab „Rundnachrichten“ und können per **Antworten** dem Absender eine Direktnachricht schicken (kein Antwort-an-alle). Absender sehen unter „Gesendet“, wie viele die Nachricht gelesen haben. Neue Nachrichten erscheinen live.

## Meine Bilder & Dateien
Link „Meine Bilder & Dateien“ links unten unter Deinem Namen. Dort siehst Du alle eigenen Screenshots und Chat-Anhänge mit Vorschau, Größe und Verwendung und kannst sie löschen (Screenshots samt daraus entstandener Lern-Beispiele). Bilder werden beim Hochladen komprimiert (WebP, ohne Metadaten; Screenshots in voller Auflösung, ca. 70–80 % kleiner). Screenshots löscht das System nach `SCREENSHOT_RETENTION_DAYS` (Standard 30) Tagen, außer sie sind Lern-Beispiele.

## Sprache
Unten in der Seitenleiste (und auf der Anmeldeseite) lässt sich zwischen Englisch und Deutsch wechseln. Die Wahl wird am Konto gespeichert; ohne Wahl gilt die Browsersprache, sonst Englisch.

## Speicherplatz
Jeder Nutzer hat 50 MB für Screenshots und Chat-Dateien. Unter „Meine Bilder & Dateien“ siehst du die Belegung und kannst Dateien löschen; im Chat bleibt dann der Hinweis „Datei vom Uploader entfernt“. Screenshots siehst du nur selbst (Admins ausgenommen).

## Registrierung & Verifizierung
Registrieren können sich nur Spieler unserer Allianz(en) und enger Bündnispartner (Admin → Allianzen → Typ „Enger Bündnispartner“). Nach dem Login sehen unverifizierte Konten nur die Verifizierungsseite: Dorf in den angezeigten Code umbenennen, dann „Verlinkung nachweisen“. Neue Kartendaten gibt es etwa einmal täglich; der Knopf prüft sofort, was schon da ist. Moderatoren können manuell bestätigen (Admin → Konten/Mitglieder).

## Schedule: Termin, Sendezeit, Typen, Vorlagen
- **Termin** = wann der Angriff/Ereignis stattfindet (steht als `{zeit}` im Text). **Nachricht senden am** = wann der Call in den Kanal gepostet wird; leer = nur auf Knopfdruck (einmal möglich).
- **Bearbeiten/Absagen:** Ändert oder sagt man einen schon gesendeten Call ab, meldet das Tool das automatisch im Kanal; optional zusätzlich als Rundmail (nur mit SMTP).
- **Call-Typen:** eigene Typen (z. B. Ressourcen) unter „Call-Typen“ anlegen, dann Vorlagen dafür erstellen (Ziel-Kanal wählbar, optional zusätzlich als Direktnachricht).

## Chat: Erwähnungen und Antworten
- `@Name` erwähnt jemanden (Leerzeichen im Namen als `_`; beim Tippen von `@` erscheint eine Auswahl). Erwähnte sehen die Nachricht unter **Meine Erwähnungen** (Profilmenü) und springen mit einem Klick direkt zur Nachricht.
- **Antworten** (Knopf an der Nachricht) gehen eine Ebene tief; die Zitatzeile springt zum Original.
- Tags werden nach Tag-Typ gruppiert angezeigt.
- Screenshots: Kontingent 50 MB; das Bild wird nach der Auswertung gelöscht (nur Lern-Beispiele bleiben, max. 30 je Art).

## Screenshots prüfen und Gebäude korrigieren
- Bei der Prüfung steht alles in Tabellen: Gebäude mit Platz/Name/Stufe (Namen aus den Spieldaten wählbar), Rohstofffelder, Zeilen. Art, Dorf und Werte lassen sich ändern, erst „Bestätigen“ übernimmt sie.
- Aus Versehen bestätigt? „Bestätigung zurücknehmen“ am Screenshot stellt ihn wieder zur Prüfung und entfernt das Lern-Beispiel. Schon übernommene Dorfdaten korrigierst du im Dorf unter „Gebäude bearbeiten“.
- Das Dorfzentrum-Bild zeigt keine Gebäudenamen. Gib sie einmal je Platz an; bei den nächsten Screenshots bleiben sie erhalten. Mit Namen zeigt die Dorfseite Nutzen und Kosten der nächsten Stufe.
- **Kern-Beispiel:** Bei der Prüfung entscheidest du per Haken, ob der Screenshot als Lernvorlage dient. Ohne Haken wird das Bild nach der Übernahme gelöscht. Unter „Lern-Beispiele“ (Screenshots-Seite) kannst du Beispiele korrigieren oder entfernen. Gelöschte Screenshots zählen nicht als Beispiel.
- Gebäude wählst du aus einer Liste, die nur die Gebäude des Volkes des Dorfes enthält; „Fehlende Plätze ergänzen“ legt leere Zeilen für noch nicht erkannte Plätze an.
- **Marken auf dem Bild:** In der Prüfung steht neben der Tabelle der Screenshot mit nummerierten Punkten an jeder erkannten Stufe. Maus auf einen Punkt → Werte direkt ändern; Klick hält das Feld offen. Ohne Punkt: in der Zeile „⌖“ drücken und auf die Stelle im Bild klicken. Ältere Screenshots ohne Punkte mit „Neu auslesen“ erneut erkennen lassen.
- **Art beim Upload wählen:** Über „Art des Screenshots“ siehst du, welcher Ausschnitt gebraucht wird, samt Beispielbild. „Automatisch erkennen“ geht weiterhin. Passt das Bild nicht zur Auswahl, landet es zur Prüfung.
- **Mobil:** Kopfleiste ausklappen, bevor du Rohstofffelder oder Dorfansicht aufnimmst – dann wird die Produktion pro Stunde mitgelesen.

## Rollen
- **Gast** = verifizierter enger Bündnispartner (eigene Rechte unter Admin → Rechte). Wer noch nicht verifiziert ist, sieht nur die Verifizierungsseite.
- **Rolle vorab vergeben:** In der Mitgliederliste kannst du Spielern ohne Konto eine Rolle geben (z. B. Admin). Sie gilt automatisch, sobald der Spieler sich registriert und verifiziert.
- Tabellen lassen sich per Klick auf die Spaltenköpfe sortieren.


## Menü
Übersicht (darunter deine Dörfer) · Inaktivensuche · Chats (darunter alle Kanäle und Task-Forces) · Nachrichten · OCR-Scans · Admin (Klick öffnet alle Reiter inkl. Schedule und Truppen) · Spieldaten. Konten ohne Admin-Bereich sehen Schedule weiterhin als eigenen Punkt.

## Mein Konto / Passwort ändern
Profilbereich → **Mein Konto**: zeigt die eigene Adresse und ob sie bestätigt ist. „Link per E-Mail senden“ schickt einen einmaligen Reset-Link (1 h gültig); er öffnet eine eigene Seite für das neue Passwort, danach ist man überall abgemeldet. Gut als Live-Test für SMTP.

## Deploy: „no space left on device“
`deploy.sh` räumt Build-Cache vor dem Build und nach erfolgreichem Start alle nicht laufenden Images (`docker image prune -af`) selbst auf. Reicht das nicht: `docker system df`, `du -sh /opt/travian-ally-tool/backups` (Backups älter als die Aufbewahrungsfrist werden gelöscht), ggf. `docker system prune -af` (löscht keine Volumes/Daten).

## KI-Vorschläge
Übersicht → „KI-Vorschläge aktualisieren“ (höchstens 1× am Tag und nur, wenn sich Daten oder Ziele geändert haben). Je Dorf lässt sich ein **Dorftyp** (Hauptdorf, Off, Hammer, Deff, Getreide, Handel, Siedeln) setzen. Vorschläge als „Erledigt“ oder „Verwerfen“ markieren – das fließt in den nächsten Lauf ein. Wer die KI nutzen darf, steuert das Recht „KI-Vorschläge nutzen“ (Gäste standardmäßig nicht). Admin → **KI & Kosten**: Monatskosten, Budget (Standard 15 €), Kurs und Hetzner-Preise; halbjährlich die Preise prüfen und bestätigen. Voraussetzung: `ANTHROPIC_API_KEY` in der `.env`.

## Incidents (Angriffe melden)
Menü **Incidents**: Kampfbericht hochladen (oder von Hand melden), Folgefragen beantworten, Verluste optional von den Truppen abziehen. Danach: „Lage bewerten“ (ein zusätzlicher KI-Lauf), „Hilfe im Deff-Call anfragen“, „Incident abschließen“. Für 3 Tage (1 Tag, wenn keine weiteren Angriffe erwartet werden) bevorzugen die KI-Vorschläge Verteidigung. Admins sehen alle offenen Incidents; das Recht „Alle Incidents einsehen“ lässt sich auch anderen Rollen geben.

## Hilfe
`/help` ist ohne Anmeldung erreichbar (auch über den Link „Hilfe“ im Profilbereich und auf der Anmeldeseite) und erklärt alle Funktionen: Erste Schritte & Konto, Übersicht & Dörfer, KI-Vorschläge, Incidents, Chat, OCR-Scans, Inaktivensuche, Spieldaten, Admin-Funktionen – je Funktion zum Aufklappen, mit Kurzvideo je Bereich. Sprache Englisch/Deutsch umschaltbar (oben rechts), Videos gibt es in beiden Sprachen. Links ins Tool funktionieren nach der Anmeldung; ohne Anmeldung führen sie erst zum Login. Einen Punkt direkt verlinken: `/help#admin-invite`. Eine 5-seitige Kurzübersicht als PDF (Englisch/Deutsch) gibt es ohne Anmeldung unter `/help/pdf` (Deutsch: `/help/pdf?lang=de`).

## Call-Vorlagen auf Englisch
Im Kalender (Vorlagen) hat jede Vorlage zusätzlich ein Feld „Englischer Text“. Mitglieder mit Sprache Englisch bekommen diese Fassung (Direktnachrichten, Mails); die Nachricht im Kanal erscheint in der Sprache dessen, der den Call sendet. Leer = deutscher Text für alle. Englische Platzhalter: {type} {title} {player} {village} {coords} {time} {note}.

## Truppen in anderen Dörfern
Auf der Dorfseite unter „Truppen“: Anzahl, optional Einheit, Zieldorf (x|y) und Notiz eintragen → „Hinzufügen“. Bleibt bis „Entfernen“. Truppen zählen immer nur im Heimatdorf – fremde Unterstützung in deinem Dorf wird nur angezeigt, nicht mitgezählt. „Truppen in Dörfern“-Screenshots werden derzeit nicht übernommen; bitte „Eigene Truppen“ oder den Versammlungsplatz hochladen. Screenshots lassen sich auch per Knopf „Aus Zwischenablage einfügen“ im Upload-Feld hochladen.

## Erinnerungen
Sind alle Rohstofffelder eines Dorfes auf Stufe 10, fragt das Tool dort nicht mehr nach neuen Rohstoff-Screenshots (Ausnahme Hauptstadt, dort geht es weiter). Admin: Seitenleiste und die Reiter oben im Admin-Bereich enthalten dieselben Punkte, inkl. Schedule und Truppen.

## Kalender und Calls (neu)
Der Kalender ist für alle sichtbar. Unter „Wer darf welchen Call-Typ senden?“ legen Admins je Typ fest, ab welcher Rolle er gesendet werden darf – im Kalender und direkt aus einem Incident. Mitglieder können eigene Calls bearbeiten und absagen. Neu: Wiederholung (täglich/wöchentlich, optional bis Datum) und Erinnerung im Kanal 15/30/60/120 Minuten vor dem Termin. Der System-Call „Angriff melden“ geht automatisch in den Deff-Call, wenn ein Incident weitere Angriffe erwarten lässt und gerade Angriffe laufen oder der letzte Angriff Rammen/Katapulte oder Senatoren/Häuptlinge hatte.

## Direktnachrichten
„Blockieren“ oben in der Unterhaltung: diese Person kann dir keine Direktnachrichten mehr schicken. Unter „Mein Konto“ → Benachrichtigungen: Mail bei neuen Direktnachrichten (höchstens 1× pro Stunde, ohne Text). Admins: Aufbewahrungsfrist über `DM_RETENTION_DAYS` in `.env`.

## Spieldaten-Abgleich
Optional halbjährlich (`GAMEDATA_REFRESH_CRON`, standardmäßig aus – erst nach Erlaubnis von Travian Games). Ergebnis steht auf der Spieldaten-Seite (nur für Spieldaten-Verwalter); übernommen wird erst nach Prüfung mit dem dort angezeigten Befehl.

## Beta-Test: Kommentare zu Elementen
Admin → Konten → „Zum Beta-Tester machen“. Tester (und Admins) sehen rechts am Rand den Reiter „Beta-Feedback“. Rechtsklick auf ein beliebiges Element (Knopf, Tabelle, Überschrift …) zeigt alle Kommentare dazu; dort antworten, Thread schließen/wieder öffnen oder neu kommentieren. Umschalt+Rechtsklick öffnet das normale Browsermenü. Im Reiter: alle Kommentare mit Filter (offen/geschlossen/alle, diese Seite/alle Seiten), „JSON kopieren“ und „JSON exportieren“. Der Video-Rundgang steht oben auf der Hilfeseite.

## Sprachen
Das Tool gibt es auf Englisch, Deutsch und Französisch (Sprachwahl unten links bzw. auf der Hilfeseite oben: EN · DE · FR). Die Erklärvideos und die PDF-Kurzübersicht gibt es auf Englisch und Französisch; auf Deutsch werden die englischen Videos gezeigt (mit Hinweis).

## App & Benachrichtigungen
Kontomenü → **App** (`/app`): oben die Anleitung, das Tool als Web-App aufs Handy zu holen (Android: Chrome → Menü ⋮ → „App installieren“; iPhone/iPad ab iOS 16.4: Safari → Teilen → „Zum Home-Bildschirm“, danach nur über das Symbol öffnen). Dann „Auf diesem Gerät einschalten“ und „Test senden“. Darunter für alle eigenen Geräte auswählen: Direktnachrichten, @-Erwähnungen, Rundnachrichten, „Angriff melden“-Alarme, einzelne Allianz-Kanäle (Standard aus) und Task-Forces (Standard an), dann „Speichern“.
**Admin, einmalig:** VAPID-Schlüssel erzeugen (`docker run --rm node:20 npx -y web-push generate-vapid-keys`) → `VAPID_PUBLIC_KEY`/`VAPID_PRIVATE_KEY` (+ `VAPID_SUBJECT=mailto:…`) in `.env`, deployen. Eine Android-APK gibt es vorerst nicht (Entscheidung 13.11.); `scripts/build-apk.sh` liegt für später bereit.

## KI-Bereich (Chat, Systemprompt, Wissen)
Menüpunkt **KI**. *Chats:* „+ Neuer Chat“, Frage stellen – die KI kennt deine Dörfer, Truppen, Ziele und Incidents und durchsucht frühere Incidents und Chats. Befehle mit „/“: `/tips` (KI-Vorschläge erstellen, landen auch auf der Übersicht), `/open` (offene Vorschläge), `/search Wörter`, `/incident`, `/help`. *Systemprompt:* eigene Wünsche an die KI (gilt für alle deine Chats). *Wissen (RAG):* alles, was die KI wiederfinden kann; „Neu einbetten“ nach Einrichtung oder Modellwechsel, Einträge löschen.
**Incident melden (neu):** Incidents → Kampfbericht hochladen oder „Ohne Screenshot melden“ → Typ, Dorf, kurze Beschreibung → „Weiter zur Klärung“. Im Chat die Fragen beantworten („fertig“ oder Knopf „Klärung abschließen“ beendet vorzeitig). Danach steht der Incident wie gewohnt bereit (Hilfe anfragen, KI-Lagebewertung).
**Admin:** `VOYAGE_API_KEY` (voyageai.com) in `.env` für die semantische Suche, danach im Reiter „Wissen“ „Alle neu einbetten“ (je Nutzer). `AI_CHAT_DAILY` begrenzt Chat-Nachrichten je Nutzer und Tag.

## KI-Chat: Streaming, Spieldaten, Verluste
Antworten erscheinen live. Die KI schlägt bei Bedarf selbst in den Spieldaten nach (alle Gebäudestufen mit Kosten und Vorteilen, Einheitenwerte) – sichtbar als „🔧 …“. Frage z. B. „Wer hat beim letzten Angriff mehr geopfert?“ – die Verluste beider Seiten werden in Rohstoffe umgerechnet; dasselbe steht auch direkt im Incident („Wer hat mehr geopfert?“). Hinter Plesk/nginx muss Streaming nicht gepuffert werden (das Tool setzt `X-Accel-Buffering: no`); kommt die Antwort trotzdem erst am Ende, in Plesk unter „Apache & nginx“ „Proxy-Puffer“ ausschalten.

## Map-Import prüfen
Auf dem Server: `docker compose exec worker npm run map:status` – zeigt Weltstatus, Zeitplan und die letzten Importe. Mit `-- --player <Name>` die Dörfer eines Spielers im Tool, mit `-- --fetch` die aktuelle map.sql vom Spielserver (neu oder schon importiert? Dörfer des Spielers darin), mit `-- --import` sofort importieren. Logs des Workers: `docker compose logs --tail 50 worker`.

## Wissen und Skills
**Wissen** (Menü): Tabellen anlegen (starten mit Name + Wert), Spalten mit Typ ergänzen (Text, Zahl, Auswahl, Häkchen, Link, Datum, MD-Seite = eigene Beschreibung je Zeile), Zeilen hinzufügen/bearbeiten, Wiki-Seiten in Markdown schreiben. Neu ist alles privat; „Einstellungen → Für die Allianz vorschlagen“ schickt es an die Admins. Admins/Moderatoren sehen oben „Vorschläge für die Allianz“ (Zahl im Menü) und übernehmen für alle oder lehnen ab.
**Im KI-Chat** z. B. „Was kostet es, meinen Helden wiederzubeleben?“ – die KI sucht in eurem Wissen, dann im Web, nennt die Quelle und bietet an, eine Tabelle anzulegen (auch mit Hunderten Zeilen auf einmal). Gibt es dazu noch kein Allianz-Wissen, schlägt sie es den Admins vor.
**Skills** (KI → Skills): Name, Anweisungen und verknüpfte Tabellen; „Neuer Chat“ startet einen Chat, in dem der Skill gilt.
**Admin:** Websuche muss in der Anthropic-Konsole erlaubt sein (Settings → Privacy/Web search); abschalten mit `AI_WEB_TOOLS=false`. Kosten: 1 Cent je Suche zusätzlich.

## KI mit echtem Modell prüfen (Smoke-Test)
Nach jedem Update der KI-Funktionen auf dem Server einmal ausführen: `docker compose exec app npm run ai:smoke`
Der Test legt einen Wegwerf-Nutzer an, chattet wie ein Mitglied und prüft: **web** (Websuche mit Quelle), **table** (Tabelle anlegen + 500 Zeilen auf einmal), **read** (Tabelle lesen), **update** (Zeile ändern), **doc** (Wiki-Seite), **skill** (Skill-Chat mit verknüpfter Tabelle). Am Ende steht je Schritt ✓/✗ mit Dauer, Kosten und benutzten Werkzeugen; danach wird alles gelöscht. Kosten mit Haiku 5.5: wenige Cent.
Optionen (nach `--`): `--rows 100` (weniger Zeilen), `--only web,table` (nur einzelne Schritte), `--keep` (Daten zum Ansehen behalten), `--lang en`.
Wenn **web** fehlschlägt: Websuche in der Anthropic-Konsole erlauben; im Log (`docker compose logs --tail 100 app`) steht bei Ablehnung „[ai] Server-Werkzeuge abgelehnt“. Der Chat funktioniert dann weiter, nur ohne Websuche. Wenn **table** fehlschlägt: Ausgabe (Zeilenzahl, Stichprobe) an Claude weitergeben. „err.aichat.gate.budget“ = Monatsbudget erschöpft (Admin → Kosten).
