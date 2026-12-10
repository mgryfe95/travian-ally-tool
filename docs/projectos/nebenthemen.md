# Nebenthemen — travian-ally-tool

Punkte, die Projekt, Aufbau oder andere Bereiche betreffen, aber nicht direkt zum aktuellen Arbeitsschritt gehören.

## 2026-10-14 · [Chat](https://claude.ai/chat/3f8396b4-1960-410b-9762-e96c8eb5b39c)
- **Lens-Gating offen:** Die Master-Direktive ist noch nicht in den Custom Instructions des Claude-Projekts hinterlegt, und das Wissen ist noch nicht eingebunden. Die Session-Row wurde trotzdem angelegt, weil du einen Schnell-Run wolltest.
- **Beta-Tester-Lens gelöscht:** Laut Lifecycle ist sie Standard für `tested → done`. Bei Bedarf aus dem Notion-Papierkorb wiederherstellen.
- **Repo-Schnitt weicht vom Template ab:** ein Monorepo `travian-ally-tool` statt 5 Repos (`projectos-backend` usw.). Die Repos-DB in meta_environment ist noch nicht gepflegt.
- **CC-Auftrag liegt nicht als Feature in Notion:** Claude Code liest laut Konvention nur Notion. Optional als Feature mit Status `approved` in die Features-DB des Klons übernehmen.
- **Kanalname „Ressources“:** wie von dir vorgegeben übernommen, im Admin-UI umbenennbar. Alternativen: Ressourcen / Resources.
- **Annahmen im CC-Auftrag, die du noch bestätigen solltest:**
  - Task-Force-Nachrichten erscheinen nicht im Sammelraum „Alle“.
  - ADMIN und SYSTEMADMIN sehen alle Task-Forces.
  - Tags: 0..n pro Nachricht erlaubt.
- **ToS-Grenze:** keine Spielautomatisierung, kein Scraping eingeloggter Seiten. Bei künftigen Features im Blick behalten, etwa einer Browser-Erweiterung.
- **To-do Max:** Kurze Anfrage an den Travian-Support (Travian Games), ob die Daten aus der Knowledge Base in einem privaten Allianz-Tool verwendet werden dürfen.
- **Mockup:** Die Spieldaten-Screens zeigen Beispielwerte. Nach dem Import mit echten Werten gegenprüfen.

## 2026-10-14 · [Code-Session](https://claude.ai/code/session_01R8U6NZntnAU4Sd6J6QwApM)
- **CLAUDE.md-Template nennt FastAPI/Python**, das Projekt nutzt Next.js: im Repo-CLAUDE.md überschrieben. Notion-Direktive ggf. anpassen.
- **Session-Row:** CLAUDE.md verbietet Notion-Schreiben für Claude Code; Session-Row entsteht über den Reporter. Das Session-Start-Ritual (Schritt „Session-Row anlegen“) ist hier nicht ausgeführt.
- **Lens-Gating weiter offen** (siehe Eintrag oben).
- **`next lint` ist in Next 16 entfernt:** später auf ESLint-CLI migrieren.
- **`main` zeigt auf M1-Stand** (Branch-Kopie), daher enthält der erste PR M1+M2 (Diff nur ab Commit nach `main`). Sauberer Start mit leerem Root-Commit wurde blockiert.
- **Tribe-Mapping Natars:** auf dem Server ist `tribe=5` Natars; 4 (Natur) kommt in den Daten nicht vor.
- **Fixture enthält echte Spielernamen** (öffentliche Kartendaten, ~36 Zeilen) — bei Bedarf anonymisieren.
- **Allianz-Typen angenommen:** OWN, ALLIED, NAP, NEUTRAL, ENEMY (genannt waren nur „Allianz“ und „eigene Allianz“). Weitere Typen bei Bedarf ergänzen.
- **CC-Auftrag M3 ändert sich:** „Spieler der eigenen Allianz“ (Einladungsliste, Rename-Beweis, Austrittsmarkierung) = eigene Gruppe. Auftrag-Text in `docs/projectos/CC_AUFTRAG_MVP.md` ist noch der alte Stand.
- **Setup-Code für SYSTEMADMIN-Registrierung** ist eine Ergänzung zur Spezifikation (neue ENV `SYSTEMADMIN_SETUP_CODE`); ohne sie wäre die Admin-Adresse vorab kapern-bar, weil es keine E-Mail-Verifizierung gibt. Alternative: SMTP + Mail-Verifizierung (neues Infra-Thema).
- **E-Mail-Verifizierung/Passwort-Reset fehlen** (kein Mailversand im Auftrag). Passwort vergessen = Admin muss Konto löschen/neu einladen. Klären, ob SMTP gewünscht ist.
- **`.npmrc legacy-peer-deps`** wegen better-auth-Peers; bei Vitest-Upgrade auf 3 prüfen, ob es entfällt.
- **`next lint`-Deprecation** und **Prisma `package.json#prisma`-Config** (Prisma 7) stehen zur Migration an.
- **AUTH_SECRET-Länge:** Better Auth warnt unter 32 Zeichen; `.env.example` nennt `openssl rand -base64 32`.
- **Screenflow kam erst nach M3:** UI wurde nachträglich angeglichen; künftig vor dem Bauen prüfen, ob `docs/ui/screenflow.html` vorliegt.
- **Abweichungen vom Screenflow:** (1) „IGM-Text kopieren“ bei offener Einladung geht nicht (nur Hash gespeichert) → Button „Neuen Link erzeugen“. (2) Rechte-Matrix zeigt alle 15 Rechte statt 10 (chat.read, taskforce.manage, map.view, settings.edit, alliances.classify zusätzlich). (3) Admin-Tabs Allianzen, Konten, Audit zusätzlich. (4) Nachrichten-/Kanal-Tab ist bis M4 Platzhalter. (5) Importzeit im Gast-Screen aus `IMPORT_CRON` (stündlich xx:15) statt „02:15“.
- **Datenschutz Google Fonts:** Die Vorlage lädt Cinzel/IBM Plex vom Google-CDN (IP-Übertragung, DSGVO-relevant). Empfehlung: Fonts selbst hosten (`next/font` mit lokalen Dateien); braucht Internetzugriff beim Build bzw. Font-Dateien im Repo. Entscheidung offen.
- **SMTP (eingeplant):** Passwort-Reset und E-Mail-Verifizierung via `nodemailer`; ENV `SMTP_HOST/PORT/USER/PASS/FROM`; dann ließe sich auch der Setup-Code für Systemadmin durch E-Mail-Verifizierung ersetzen.
- **Task-Force „+“ im Screenflow** ist als eigene Seite `/chat/tf/new` umgesetzt (Vorlage zeigt keinen Dialog). Mitglieder-Verwaltung unter `/chat/tf/[id]`.
- **Anhänge „Signierte Links“:** nicht gebaut — Cookie-Auth reicht für `<img>`/Lightbox, es gibt keine öffentlichen URLs. Bei späterem Bedarf (z. B. Teilen außerhalb) nachrüstbar.
- **PDF-Vorschau** rendert fremde PDFs mit `pdftoppm` (Timeout 20 s, temporäres Verzeichnis). Für maximale Härte später in Sandbox/Container-Limit auslagern.
- **Gelöschte Nachrichten** bleiben als Zeile (`deletedAt`), der Text wird nicht geleert (Moderation/Audit). Bei DSGVO-Löschwunsch Body überschreiben — Entscheidung offen.
- **Kein Verlauf bearbeiteter Texte**; „bearbeitet“-Marker genügt (Auftrag verlangt nichts anderes).
- **Mobile Chat:** Kanal-Select + Tab-Bar wie im Screenflow; Touch-Ziele ≥ 44 px per CSS.
- **Spieldaten-Schritt 1 offen** (Netz blockiert). Blockiert auch Kosten/Nutzen in Dorf-Dashboard und KI-Tipps. Rechtliche Anfrage an Travian Games (To-do Max) weiterhin offen.
- **Mockup „Dörferstatistik-Upload“** auf der Übersicht ist ein generischer Screenshot-Upload ohne Dorfbezug (`villageId` leer); die Zuordnung der Dörfer aus dem Bild folgt mit der echten Pipeline.
- **Spieldaten-Seite ist für alle mit `map.view` sichtbar** (nur lesen); Bearbeiten (`gamedata.edit`) hat noch keine Oberfläche, weil es noch keine Daten gibt.
- **Produktion/h in der Dörfertabelle** zeigt „–“, bis Ressourcen-Screenshots ausgewertet werden.
- **Scraper für Spieldaten (halbjährlich):** vom Nutzer gewünscht; weicht vom Auftrag ab („kein fortlaufendes Scraping“). Voraussetzungen: Erlaubnis/Klärung mit Travian Games (To-do Max), Datenstruktur aus `probe-knowledgebase.ts`; dann Cron im Worker (`GAMEDATA_REFRESH_CRON`, standardmäßig aus), höflich (robots.txt, Pausen, Kennung) und mit Diff-Bericht statt automatischem Überschreiben.
- **Session-Report:** statt in `projectos-reporter` (nicht im Session-Scope) unter `docs/reports/` abgelegt. Bei Bedarf manuell ins Report-Repo kopieren (Frontmatter nach CLAUDE.md ergänzen).
- **Docker-Build** konnte hier nicht ausgeführt werden (kein Docker-Daemon); die Build-Env-Korrektur wurde per `next build` ohne `.env` verifiziert. Erster echter `docker compose build` bitte aufmerksam beobachten.
- **Screenshot-Erkennung (offen):** Muster fehlen für Kampfberichte-Varianten, Gebäudeansicht-Details (Slot/Name), Hospital/Ausbildung mit Inhalt, andere Völker/Sprachen; „Truppen in Dörfern“ und Kampfbericht werden gelesen, aber noch nicht in den Dorfzustand übernommen. Einheitennamen sind Spaltenpositionen, bis Spieldaten je Volk vorliegen. Die Produktionstabelle (Desktop) gibt Getreide brutto an, Dorfzustand speichert brutto getrennt (`productionGross`).
- **Datenschutz Lernmodus:** bestätigte Screenshots werden als Beispiele an die Anthropic-API gesendet (auch bei Lesungen anderer Mitglieder). Hinweis in Nutzungsbedingungen/Onboarding aufnehmen; Beispiel-Bilder enthalten Dorfnamen/Koordinaten.
- **Laufzeit Upload:** Erkennung läuft synchron (2 Durchläufe, ca. 20–60 s); Reverse-Proxy braucht `proxy_read_timeout ≥ 180s (DEPLOY.md: 240s)` für `/api/screenshots`. Später ggf. Warteschlange im Worker.
- **Völker/Einheitennamen:** Das Volk steht je Spieler in der map.sql (`Player.tribe`), die Erkennung bestimmt es nicht. Sie liefert nur den Einheitenplatz 1–10 (+Held) je Spalte; Namen je Volk/Platz kommen aus den Spieldaten (Volk des Spielers + Platz). Bei Unterstützungszeilen („Truppen von X“) ist X der Spieler, dessen Volk gilt.
- **Messenger-Datenschutz:** DMs sind nicht Ende-zu-Ende-verschlüsselt und für DB-Admins technisch lesbar; Hinweis in Onboarding/Nutzungsbedingungen aufnehmen. Offen: Anhänge/Markdown in DMs, Blockieren, Löschen/Aufbewahrungsfristen, Push-Benachrichtigung (E-Mail/Discord).
- **Task-Force-Gründerwechsel:** Gründerrolle ist nicht übertragbar (nur Archivieren); bei Bedarf „Gründer übertragen“ ergänzen.
- **Schedule:** Optional Wiederholungen (täglich/wöchentlich), Erinnerung vor Call, Rundnachricht zusätzlich zum Kanal-Post (war als Option besprochen, noch nicht gebaut).
- **Spieldaten – Stand 2026-10-15:** Die Entwicklungsumgebung erreicht travian.com nicht (DNS/Proxy blockiert); frei im Netz findbare Tabellen sind inoffiziell, versionsgemischt (Legends/Kingdoms) und widersprüchlich → nicht verwendbar. Nächster Schritt: `scripts/probe-knowledgebase.ts` auf dem Server ausführen, Rohdaten zurückgeben, dann Parser + Import. Halbjährlicher Scraper (`GAMEDATA_REFRESH_CRON`) erst danach, mit Welt-Bindung (`lib/world-profile.ts`) und Diff-Bericht statt Überschreiben; Erlaubnis von Travian Games weiterhin offen (To-do Max). Einheitennamen = Volk (aus map.sql) + Einheitenplatz → bis dahin „Einheit N“.
- **Truppen-Spieldaten fehlen:** Die Legends-Wissensdatenbank kennt nur Gebäude und Helden-Ausrüstung. Für Einheitennamen/-werte (je Volk, Platz 1–10) braucht es eine andere Quelle (z. B. Support-Artikel/Hilfe-Seiten) oder eine händisch gepflegte Namensliste (nur Namen, keine Werte). Entscheidung offen.

## 2026-10-15 · i18n (umgesetzt, siehe CHANGELOG)
- Englisch = Basissprache (Spieldaten sind englisch), Deutsch als Übersetzung; Sprache pro Nutzer am Konto, Default aus Browser. Eigener Extraktionsschritt, Pflicht für Beta.

## 2026-10-15 · KI-Advisor
- Advisor ist nur Stub (leere Liste, kein Cron, kein Stream). Offen: Datenbasis (Gebäude, Truppen, Dörfer, map.sql), Lauf 1–2×/Tag im Worker, gespeicherte Tipps + UI, Ausgabe in Nutzersprache (User.locale).

## 2026-10-16 · Redesign
- Nach Umsetzung des Backlogs und Deploy: komplettes Redesign des Tools. Inspiration: Gemini-Logo „HUMANS – Community · Humanity · Support“ (Pergament-Beige, Dunkelblau/Stahl, Gold-Banner, Weizen-Grün/Lorbeer, Keltischer Knoten, warme Sonne). Offen: Logo als Asset (Datei vom Nutzer), Dark/Light, Typografie.

## 2026-10-16 · Backlog
- S3 (Hetzner Object Storage) für Screenshots später anschließen: Bucket + Zugangsdaten in `.env` (siehe docs/DEPLOY.md); Code ist vorbereitet, derzeit lokale Ablage.

- 2026-10-16: Offen (Wunsch): Call-Typen frei anlegbar (z. B. Ressourcen), Ziel-Kanal je neuer Vorlage, optional Direktnachricht je Vorlage; Erwähnungen (@), Antworten eine Ebene tief, Seite „Meine Erwähnungen“ mit Sprung zur Nachricht.


## 2026-10-18 · Backlog-Stand
Erledigt seit 16.10.: S3 (Pflicht), Call-Typen/Vorlagen-Kanal/DM, Erwähnungen/Antworten/„Meine Erwähnungen“, Termin vs. Sendezeit, Tabellen-Prüfung mit Marken auf dem Bild, Kern-Beispiele, Import täglich 0:10 Serverzeit.
Offen:
1. KI-Advisor (Stub): Datenbasis, Lauf 1–2×/Tag im Worker, gespeicherte Tipps + UI, Nutzersprache.
2. Produktionsberechnung: Felder + Gebäudeboni + Gold-25 %-Schalter je Dorf + Oasen; Abgleich mit Screenshot-Produktion.
3. Truppen-Spieldaten (Werte/Unterhalt je Einheit) – Quelle offen; nötig für Getreide-Netto.
4. Erkennung: „Truppen in Dörfern“ und Kampfbericht in den Dorfzustand übernehmen; Upload asynchron (Worker-Warteschlange).
5. Schedule: Wiederholungen, Erinnerung vor Call; Entscheidung „nur für Admins sichtbar?“.
6. Eigene Rolle für enge Bündnispartner (weniger Rechte).
7. Messenger: Anhänge/Markdown, Blockieren, Aufbewahrung, Push (E-Mail/Discord).
8. Task-Force: Gründer übertragen.
9. Datenschutz-Hinweise (Lern-Beispiele an Anthropic-API, DMs nicht E2E) in Onboarding/Nutzungsbedingungen.
10. Deploy-Skript: Prüfung auf Container-Neustarts.
11. Spieldaten-Scraper halbjährlich (Erlaubnis Travian Games offen).
12. Session-Report nach `projectos-reporter` (Pflicht laut CLAUDE.md).

## 2026-10-20 · Menü & E-Mail
- Chat: Kanalliste steht jetzt doppelt (Seitenleiste + Chat-Spalte). Chat-Spalte auf Desktop ausblenden? (Sie enthält „Task-Force anlegen“ und Live-Ungelesen-Zähler; die Seitenleiste zählt nur beim Seitenwechsel.)
- Schedule für Mitglieder/Gäste (nur `schedule.view`) bleibt Hauptpunkt, weil sie keinen Admin-Bereich haben – bestätigen oder Schedule für sie ausblenden.
- `/villages` (alte Route „Meine Dörfer“) leitet weiter aufs größte Dorf; kann später entfallen.
- Live-Ungelesen-Zähler auch in der Seitenleiste (Socket) wäre ein Folgeschritt.

## 2026-10-22 · Betrieb
- Backups liegen im Repo-Verzeichnis auf demselben Datenträger. Besser: Ziel außerhalb (z. B. `/var/backups/ally` oder S3) und Aufbewahrung prüfen (`KEEP_DAYS`).
- Bereits gebaute alte Images enthielten `backups/` inkl. `.env`-Kopien → nach erfolgreichem Deploy mit `docker image prune -af` entfernen; Images nie in eine Registry pushen.

## 2026-10-25 · KI
- Bei erreichtem Budget läuft die Bilderkennung weiter (nur Vorschläge gesperrt) – bestätigen oder auch OCR sperren?
- Alte Advisor-Stub-Endpunkte `/api/advisor/account|village/:id` sind ungenutzt (noch im e2e-Test) – entfernen?
- Hetzner-Preise (1 TB inkl., 8,70 €/TB-Monat) sind aus Sekundärquellen – beim ersten Prüfen mit der offiziellen Preisliste abgleichen.
- Kampfbericht-Erkennung: neue `info`-Zeile im Prompt ist ungetestet gegen echte Berichte – erste echte Uploads prüfen und ggf. als Kern-Beispiel bestätigen.
- „Wann“ beim Incident wird als Berliner Zeit gelesen (wie im Schedule), nicht als Spielzeit.

## 2026-10-29 · Hilfe
- Hilfevideos zeigen Testdaten: Inaktivensuche ohne Treffer, OCR mit Hinweis „API-Key fehlt“. Für schönere Videos auf einer Staging-Instanz mit echten Daten neu aufnehmen.
- PDF-Übersicht (`public/help/overview.*.pdf`) zeigt Testdaten-Screenshots; die HTML-Quelle liegt nur im Session-Scratchpad. Bei größeren UI-Änderungen neu erzeugen (ggf. Quelle unter `docs/` ablegen).
- ~~Standard-Call-Vorlagen nur deutsch~~ → erledigt 2026-10-29 (englischer Text je Vorlage).
- Eine Kanal-Nachricht hat nur eine Sprache (die des Absenders); gemischte Allianzen sehen ggf. die andere Sprache.
- Truppen in Dörfern (Screenshot) später ggf. als „Truppen im Dorf inkl. Unterstützung“ getrennt speichern (Variante 1 vom 2026-11-02, vom Nutzer zurückgestellt).

## 2026-11-02 · Backlog-Review
- Erledigt bzw. schon vorhanden: Produktionsberechnung (entfällt, Werte aus Screenshots), Truppen-Spieldaten (auf dem Server importiert), Messenger-Markdown/-Anhänge, Task-Force-Gründer übertragen, Rolle für Bündnispartner (= Gast).
- Offen zur Entscheidung (Vorlage `entscheidungsvorlage-2026-11-03.md`): Backups nach S3, PTR, Call-Typ-Freigaben, Videos/PDF mit Echtdaten, Hetzner-Preise, Session-Report, Discord-Push, DM-Aufbewahrungsfrist.
- Upload-Warteschlange (Erkennung asynchron) weiter offen; Kampfberichte werden nur für Incidents genutzt (gewollt).
- Beta-Feedback: Kommentare hängen am CSS-Pfad; nach größeren Layout-Änderungen evtl. nicht mehr am Element sichtbar (im Panel/Export bleiben sie). Nach der Beta: Kennzeichen zurücksetzen oder Funktion abschalten.
- Französisch: Call-Standardvorlagen nur DE/EN (Franzosen sehen EN); Kurzclips je Hilfebereich (webm) nur DE/EN; Spieldaten-Namen (Gebäude/Einheiten) ohne französische Quelle → Englisch; Einladungstext bewusst Englisch. Deutsche Erklärvideos (KI-Stimme) bei Bedarf nachziehen.

## 2026-11-13 · App & Push
- APK konnte in der Cloud-Session nicht gebaut werden (Android-SDK-Download gesperrt); `scripts/build-apk.sh` ist daher auf dem Server noch ungetestet. Bei Problemen Ausgabe schicken.
- Push-Texte enthalten eine Vorschau der Nachricht (Ende-zu-Ende verschlüsselt über Web Push, auf dem Sperrbildschirm aber sichtbar). Bei Bedarf Option „ohne Inhalt“ ergänzen.
- iPhone: Push nur, wenn das Tool zum Home-Bildschirm hinzugefügt wurde (iOS 16.4+). Eine iOS-App (App Store) ist nicht geplant.
- Play Store wäre später möglich (gleiche TWA, dann aber App-Signing-Schlüssel von Google in `TWA_SHA256` ergänzen).

## 2026-11-13 · KI-Umbau
- Incident-Typen sind im Code festgelegt (`INCIDENT_TYPES`); Admin-Pflege im UI wäre ein Folgeschritt.
- Truppenkorrektur um Verluste (alte Checkbox) entfällt im neuen Ablauf – Truppen-Screenshot neu hochladen. Bei Bedarf als Frage in der Klärung ergänzen.
- „Neu einbetten (alle)“ wirkt je Nutzer (RLS); ein Admin-Knopf für alle Nutzer fehlt (Worker-Job möglich).
- KI-Chat antwortet ohne Streaming (Server-Action, wenige Sekunden). Streaming später möglich.
- MCP-Server: weiterhin keiner (nicht beauftragt).
- Vektor-Suche in Node (ohne pgvector) reicht für einige Tausend Einträge je Nutzer.
- 13.11.: APK vorerst weggelassen (Web-App genügt). Build-Skript ruht im Repo; Download-Route und Seite `/install` entfernt.
- Verlustwert nutzt nur die Summe der Ausbildungskosten (`UnitName.costTotal`); Aufteilung nach Holz/Lehm/Eisen/Getreide erst, wenn Einheitenkosten je Rohstoff importiert sind. Helden ohne Wert.
- Kampfbericht direkt im KI-Chat hochladen: noch nicht (Weg: Incident/Screenshot-Upload, dann Frage im Chat).

## 2026-11-18 · Wissen & Skills
- Websuche (Haiku 5.5) über `web_search_20250305`; neuere Variante mit dynamischem Filtern gibt es nur für größere Modelle. Ob die Websuche in der Anthropic-Konsole erlaubt ist, muss der Admin prüfen.
- Tabellen-Editor bewusst einfach (Formular je Zeile, 200 Zeilen je Seite); kein Sortieren/Filtern/Inline-Editing wie Notion – bei Bedarf nachziehen.
- MD-Spalte: Beschreibung kommt vom Nutzer oder von der KI (Werkzeug); automatisches Erzeugen für alle Zeilen per Knopf wäre ein Folgeschritt (Kosten!).
- Skills können noch nicht von der KI selbst angelegt werden.

## 2026-12-10 · Echte Haiku-Prüfung
- Korrektur zum 18.11.: Laut Anthropic-Doku unterstützt Haiku 5.5 die Websuche mit dynamischer Filterung (`web_search_20260318`); umgestellt. Falls die API sie trotzdem ablehnt, fällt der Chat automatisch auf „ohne Websuche“ zurück – dann ggf. auf `web_search_20250305` zurückdrehen.
- Smoke-Test läuft nur manuell auf dem Server (kostet Geld). Möglicher Folgeschritt: nach `deploy.sh` automatisch `npm run ai:smoke -- --rows 50 --only table,read` ausführen.
- Einbetten von 500 Zeilen läuft noch Zeile für Zeile (500 Einzel-INSERTs in `MemoryDoc`); bei spürbarer Wartezeit auf Sammel-Insert umstellen.
- Eager-Input-Streaming für Werkzeuge (`eager_input_streaming`) bewusst nicht aktiviert: würde nur die Anzeige beschleunigen, die Eingaben dann aber ungeprüft liefern.

