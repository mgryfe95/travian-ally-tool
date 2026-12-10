# Changelog (append-only)

## 2026-10-14 · travian-ally-tool/core/m1-geruest
Was & Warum: M1 Gerüst — Next.js 15 (App Router, strict), Tailwind, Prisma + erste Migration/Seed, Custom Server mit Socket.IO, Worker-Stub (node-cron), Health-Endpoint, Docker Compose (app/worker/db), `npm run ci`, Vitest. Anker: `travian-ally-tool` · `3f912988-7097-813a-be0b-e9ee8831f987`.

## 2026-10-14 · travian-ally-tool/core/m2-mapsql
Was & Warum: M2 map.sql-Import und Auswertung. Parser (verifiziert an echter map.sql von ts12.x1.europe: 23 611 Zeilen, 16 Spalten, Zusatzspalten 11–15 = region, isCapital, isCity, hasHarbor, victoryPoints), Importer mit SHA-256-Skip, Snapshot/VillageSnapshot/Player/Alliance/Village/PlayerDailyStat/Event, Status- und Delta-Berechnung, Event-Diff, Distanz mit Kartenwrap (401er Torus), Seiten Inaktive/Spieler/Allianz/Ereignisse. Worker importiert beim Start und per Cron.

## 2026-10-14 · travian-ally-tool/core/alliance-group
Was & Warum: Dringende Ergänzung — mehrere Allianzen gelten intern als eine. Allianzen bekommen einen Typ (`AllianceClassification`: OWN „Eigene Allianz“, ALLIED „Allianz“, NAP, NEUTRAL, ENEMY). OWN + ALLIED bilden die „eigene Gruppe“. Abgleich „Mitglieder im System“ vs. „Mitglieder der Gruppe“ in `compareMembers`; Inaktiven-Suche blendet die Gruppe standardmäßig aus. Admin-UI zum Setzen folgt mit M3 (Recht `alliances.classify`).

## 2026-10-14 · travian-ally-tool/core/m3-accounts
Was & Warum: M3 Accounts, Rollen, Verifizierung. Better Auth (E-Mail + Passwort mit argon2id, DB-Sessions, Rate-Limit), Rollen SYSTEMADMIN (nur ENV) > ADMIN > MODERATOR > MEMBER > GUEST, editierbare Rechte-Matrix mit geseedeten Defaults, harte SYSTEMADMIN-Schutzregeln (serverseitig, getestet → 403), PlayerLink/Invite (nur Hash gespeichert)/Dorf-Umbenennungs-Code/manuelle Freigabe, Audit-Log, Admin-UI (Allianzen/Allianz-Gruppe, Mitglieder & Abgleich, Nutzer, Rechte, Audit), `/login`, `/register`, `/invite/[token]`, `/account`. Seiten der Karte verlangen `map.view`. Playwright-E2E für Einladung → Einlösen → verifiziert.

## 2026-10-14 · travian-ally-tool/ui/screenflow-alignment
Was & Warum: `screenflow.html` (UI-Vorlage, verbindlich) lag erst nach M3 vor. UI angeglichen: Design-Tokens/Komponenten in `globals.css`, Sidebar-Shell mit Server-/Allianz-Kopf, Auth-Screens (Login, Einladung mit Passwort-Wiederholung, Gast-Verifizierung `/claim`), Inaktive nach Vorlage (Ursprung = eigene Dörfer des verifizierten Spielers oder freie Koordinate, zuletzt gewählter Ursprung pro Nutzer gespeichert, Filter, Δ 7 Tage, Status), Admin als Tabs (Mitglieder & Einladungen inkl. Rolle je Konto und „Alle Uneingeladenen: Links erzeugen“, Rechte-Matrix mit Checkboxen, Kanäle & Tags als Platzhalter für M4). Zusätzliche Tabs Allianzen (Allianz-Gruppe), Konten, Audit-Log. Platzhalter-Seiten Meine Dörfer, Chat, Spieldaten. Planungsdokumente (Auftrag v2, Entscheidungen v2, Screenflow) ins Repo übernommen (`docs/ui/`, `docs/projectos/`).

## 2026-10-14 · travian-ally-tool/chat/m4-chat
Was & Warum: M4 Chat. Kanäle (Baum ALLY mit 8 Standardkanälen, Baum TASKFORCE), Sammelraum „Alle“, Nachrichten (Markdown-Teilmenge ohne HTML-Ausgabe, Koordinaten → Links), Tags 0..n, Task-Forces mit Mitgliedern/Leads, Realtime per Socket.IO (Rechteprüfung beim Join), Ungelesen-Zähler, Cursor-Pagination, Volltextsuche (Postgres `tsvector`-Index), Anhänge (Upload vor dem Senden, MIME-Sniffing, sharp: EXIF-Strip, Thumbnail 480 px/Web 1920 px, PDF-Seitenvorschau via pdftoppm, Text-Snippet; `StorageAdapter`; authentifizierte Auslieferung mit Kanal-Leserecht, nosniff/CSP), Rate-Limits, Aufräum-Cron für verwaiste Uploads, Admin-Tab „Kanäle & Tags“, Chat-UI nach Screenflow (Desktop + Mobile-Select/Tab-Bar, Lightbox). GUEST bekommt `chat.read` (Kanäle steuern per minReadRole). Tests: Unit (Zugriff, Markdown, Anhänge), DB-Integration (17), E2E (Tag/Sammelraum/Paste/Lightbox, Task-Force-Sichtbarkeit, Realtime, Anhangs-Zugriff).

## 2026-10-14 · travian-ally-tool/auth/smtp-reset
Was & Warum: SMTP (nodemailer, ENV `SMTP_*`) für Passwort-Reset über Better Auth (`/forgot`, `/reset-password`): Link 1 h gültig, einmalig, beendet Sitzungen; unbekannte Adressen ohne Mail und ohne Fehler. Ohne `SMTP_HOST` bleibt nur der Hinweis. E-Mail-Verifizierung bei Registrierung ist nicht aktiviert (weiterhin Setup-Code für Systemadmin-Adressen).

## 2026-10-14 · travian-ally-tool/villages/m5-phase2-geruest
Was & Warum: M5 + Phase-2-Gerüst nach Screenflow. **M5:** `User.aiInstructions`, `VillageProfile`, Übersicht (`/`: Account-KI-Instruktionen prominent, „Aktualisierungen fällig“, Empfehlungen-Leerzustand, Dörferstatistik-Upload, Dörfertabelle mit Alter je Bereich), Dorf-Dashboard (`/villages/[id]`: Uploads je Zweck, Dorf-Instruktionen mit read-only Account-Text, Leerzustände für Rohstoffe/Truppen/Gebäude), „Meine Dörfer“ = Dörfer der verifizierten Spieler (fremde Dörfer → 404). **Phase 2 (nur Schema/Gerüst):** `VillageState` (Zeitstempel je Bereich), `Screenshot`, Spieldaten-Schema (`GameDataVersion`, `Tribe`, `Building`, `BuildingLevel`, `Unit`), Seite Spieldaten mit 3 Tabs + Leerzustand (Zeiten würden aus Basiswert × Server-Speed berechnet), Interfaces `AiClient`/`ScreenshotPipeline` mit Stubs, Advisor-Endpunkte `POST /api/advisor/account|village/:id` (leere Liste), Screenshot-Upload `POST /api/screenshots` (speichert, Pipeline-Stub), Erinnerungslogik `lib/reminders.ts` (Schwelle Default 2 Tage, Setting `staleDays`). Keine echten Claude-Calls, kein Spieldaten-Import.

## 2026-10-14 · travian-ally-tool/ops/deploy-world-gamedata
Was & Warum: Betrieb und Datenpflege. Mehrere Allianz-IDs (`TRAVIAN_ALLIANCE_ID=36,7`, `lib/ids.ts`); Weltende-Erkennung (36 fehlgeschlagene stündliche Importe in Folge → „beendet“, Hinweis im UI, Auto-Reset bei Erfolg) und `scripts/new-world.ts` (Weltdaten leeren, Konten/Chat behalten, Member → Gast); Pruning der Dorf-Rohzeilen (nur die letzten 3 Snapshots); Spieldaten-Importformat + validierter Importer (`scripts/import-gamedata.ts`, `docs/gamedata-format.md`) und Probe-Skript für die Wissensdatenbank (`scripts/probe-knowledgebase.ts`, läuft auf dem Server); Docker: Build mit Platzhalter-Env (ohne sie schlug `next build` fehl), Healthchecks, `restart`, Port nur lokal, Worker-Volume; `scripts/backup.sh`, `scripts/deploy.sh`, `docs/DEPLOY.md`; `docs/reports/`.

## 2026-10-14 · travian-ally-tool/villages/troops-overview
Was & Warum: Neue Anforderung — Admins und Moderatoren sehen die Truppen der Mitglieder (Planung/Koordination). Neues Recht `troops.view` (Moderator, Admin; Migration `troops_permission`), Seite `/troops` (Summen je Einheit, je Mitglied und Dorf, Alter der Stände markiert, Filter), Einsicht wird im Audit-Log vermerkt. Datenquelle: manuelle Eingabe im Dorf-Dashboard (`lib/troops.ts`, Format `Name; im Dorf; unterwegs; Unterstützung`), später Screenshot-Pipeline. Transparenz: Hinweis für Mitglieder auf Einladungsseite und im Dorf-Dashboard.

## 2026-10-14 · travian-ally-tool/phase2/vision
Was & Warum: Screenshot-Erkennung für 1.0 (Anker `travian-ally-tool` · `3f912988-7097-813a-be0b-e9ee8831f987`). Claude Vision mit Structured Outputs liest 12 Screenshot-Arten (Mobil + Desktop, DE/EN) aus 14 Mustern in ein einheitliches Format; Konfidenz aus deterministischen Prüfungen + Konsens mehrerer Durchläufe; Lernmodus (Review-Seite `/screenshots`, Bestätigungen werden Beispiele, Auto-Übernahme erst nach `VISION_LEARNING_MIN`); Übernahme in `VillageState` (Truppen, Rohstoffe, Felder, Gebäude, Queues); `scripts/eval-vision.ts` und `scripts/vision-alias.ts`. Echte Genauigkeit lässt sich nur mit API-Key messen (Eval-Skript). Migration `vision_learning`.

## 2026-10-15 · travian-ally-tool/m3/assign-player
Was & Warum: Admin → Konten: Moderator/Admin kann ein Konto direkt einem Spieler der eigenen Gruppe zuordnen (`assignPlayer`, Audit `link.assign`, Gast → Mitglied), ohne dass das Konto vorher einen Claim startet. Anlass: erster Systemadmin hatte keinen Weg zur Verknüpfung. Anker `travian-ally-tool` · `3f912988-7097-813a-be0b-e9ee8831f987`.

## 2026-10-15 · travian-ally-tool/m4/tag-types
Was & Warum: Tag-Typen (Achsen) an Kanäle gebunden — je Typ Einzel-/Mehrfachauswahl, Pflicht, Task-Force-Geltung, Kanalzuweisung; Admin-UI „Tag-Typen & Tags“, Chat-Composer zeigt nur Typen des Zielkanals, Validierung serverseitig; Migration `tag_types`. Zusätzlich Layout-Fix Admin → Kanäle & Tags. Anker `travian-ally-tool` · `3f912988-7097-813a-be0b-e9ee8831f987`.

## 2026-10-15 · travian-ally-tool/m6/schedule
Was & Warum: Allianz-Schedule — Admins legen Calls (Angriff, Deff, Angriffstag) mit Koordinaten an; Text aus Vorlage mit Platzhaltern, Spieler/Dorf/Link automatisch aus map.sql; geplant (automatisch zur Zeit) oder auf Abruf; Seite `/schedule`, Rechte `schedule.view/manage`, Migration `schedule`. Folgt: Task-Force-Einladungen/Rollen, Messenger. Anker `travian-ally-tool` · `3f912988-7097-813a-be0b-e9ee8831f987`.

## 2026-10-15 · travian-ally-tool/m4/taskforce-roles
Was & Warum: Task-Forces verwaltbar — Einladung mit Annahme, vier Rollen (Gründer/Lead/Mitglied/Leser), Rollenvergabe und Archivieren nur durch den Gründer, Selbst-Verlassen; Einladungsbanner im Chat, Verwaltungsseite erweitert; Migration `taskforce_invites`. Anker `travian-ally-tool` · `3f912988-7097-813a-be0b-e9ee8831f987`.

## 2026-10-15 · travian-ally-tool/m7/messenger
Was & Warum: Messenger getrennt von den Kanälen — 1:1-Direktnachrichten (alle Mitglieder), Rundnachrichten (Moderator+; Zielgruppen alle/Rolle/Task-Force/Auswahl, Antwort per DM, Lesestatus für den Absender), Ungelesen-Zähler in der Navigation, Live-Zustellung über persönliche Socket-Räume; Rechte `messenger.use/broadcast`, Migration `messenger`. Anker `travian-ally-tool` · `3f912988-7097-813a-be0b-e9ee8831f987`.

## 2026-10-15 · travian-ally-tool/phase2/files
Was & Warum: (1) Fix Screenshot-Erkennung: API-Schema hatte 19 Union-Parameter (Limit 16) → Wire-Format ohne Unions (Strings/Sentinels). (2) Screenshots werden beim Upload zu WebP komprimiert (Original wird nicht gespeichert) mit Vorschau; Aufbewahrungsfrist per Worker; Seite „Meine Bilder & Dateien“ (`/files`) zum Verwalten/Löschen; Migration `screenshot_files`. Anker `travian-ally-tool` · `3f912988-7097-813a-be0b-e9ee8831f987`.

## 2026-10-15 · travian-ally-tool/phase2/village-view
Was & Warum: Dorfseite zeigt jetzt die erkannten Werte (Rohstoffe inkl. Produktion/brutto/Händler, Rohstofffeld-Stufen, Gebäude mit Stufen, Bauschleife) – zuvor wurden freigegebene Gebäude gespeichert, aber nicht angezeigt. Bestätigen meldet einen Fehler, wenn die Lesung keinem eigenen Dorf zugeordnet werden kann; in der Prüfansicht lässt sich das Dorf ausdrücklich wählen; Upload zeigt „Zur Prüfung“. Anker `travian-ally-tool` · `3f912988-7097-813a-be0b-e9ee8831f987`.

## 2026-10-15 · travian-ally-tool/gamedata/world-binding
Was & Warum: Vertrags-Invariante für Spieldaten — Import nur für die eigene Welt: Host, Spielversion (`GAME_VERSION`, Standard legends) und Server-Geschwindigkeit (aus Host `xN` oder `GAME_SPEED`) müssen zur Datei passen, sonst Ablehnung der gesamten Datei; keine Umrechnung. Format: `world` + `serverSpeed` Pflicht; `GameDataVersion` speichert Welt/Version; Migration `gamedata_world`. Anker `travian-ally-tool` · `3f912988-7097-813a-be0b-e9ee8831f987`.

## 2026-10-15 · travian-ally-tool/gamedata/kb-buildings
Was & Warum: Spieldaten-Import aus der Legends-Wissensdatenbank (Gebäude: 49, 995 Stufen, 9 Völker) mit eigenem sicheren Literal-Parser, Welt-/Speed-Bindung und Trockenlauf; `Building.gid`; Migration `building_gid`. Befund: die Wissensdatenbank enthält keine Truppen → Einheitennamen brauchen eine andere Quelle. Anker `travian-ally-tool` · `3f912988-7097-813a-be0b-e9ee8831f987`.

## 2026-10-15 · travian-ally-tool/gamedata/unit-names
Was & Warum: Einheitennamen je Volk (Plätze 1–6 für alle 7 Völker) aus dem offiziellen Legends-Support-Artikel, nur Namen; Truppen aus Screenshots erhalten dadurch echte Namen (Volk aus map.sql); Probe-Skript für Support-Artikel; Migration `unit_names`. Offen: Plätze 7–10, deutsche Namen (Probe der DE-Fassung). Anker `travian-ally-tool` · `3f912988-7097-813a-be0b-e9ee8831f987`.

## 2026-10-15 · UI-Datenschutz (E-Mail/Admin-Rolle) · Notion-Root 3f912988-7097-813a-be0b-e9ee8831f987
- Keine fremden E-Mail-Adressen mehr im Frontend (auch nicht für Admins): Spalte aus Admin→Konten entfernt, Admin→Mitglieder zeigt den Namen; `email` verlässt `loadMemberRows`/`MemberRow` nicht mehr, `maskEmail` entfernt.
- Rolle „Systemadmin“ ist im UI nicht mehr sichtbar (Anzeige „Admin“, 🔒 nicht änderbar); Rechte-Matrix ohne Systemadmin-Spalte. Backend-Logik und `SYSTEMADMIN_EMAILS` unverändert.
- Entscheidung: Englisch ist Pflicht für die Beta und wird Basissprache (i18n-Dateien, Nutzersprache am Konto) – nächster Schritt.

## 2026-10-15 · i18n (EN Basis, DE Übersetzung) · Notion-Root 3f912988-7097-813a-be0b-e9ee8831f987
- UI komplett zweisprachig: Wörterbücher `lib/i18n/{en,de}/<namespace>.ts` (ca. 1000 Schlüssel, Typ erzwingt Parität; Test `lib/i18n/i18n.test.ts`). Englisch ist Quelle/Fallback.
- Sprache pro Konto (`User.locale`, Migration `user_locale`), Reihenfolge Konto > Cookie `lang` > Browser > Englisch. Umschalter in Sidebar und auf Login-/Registrierungsseiten.
- Fehler: alle Fehlerklassen erben von `AppError(key, params)`; `message` ist Englisch, Anzeige per `localizeError`. Mails, Einladungstext, Call-Texte nutzen die Sprache des Empfängers/Auslösers.
- `fmt/delta` brauchen jetzt die Locale; `fmtDate` (Europe/Berlin). E2E laufen mit `de-DE`.
- Noch nicht übersetzt: KI-Prompts, Seed-Vorlagen/-Kanäle, Audit-Rohwerte, gelöschter Nutzer in Listen (immer „deleted“), Better-Auth-Eigentexte.

## 2026-10-16 · Spieldaten-Vorteile, S3, Kontingent · Notion-Root 3f912988-7097-813a-be0b-e9ee8831f987
- Spieldaten: Gebäude-Tabelle zeigt je Stufe die Vorteile (Produktion, Boni, Lager/Versteck, Zeitfaktoren, Fallen …) mit einheitlicher Darstellung und Δ zur Vorstufe; neuer Tab „Vorteile“ vergleicht einen Vorteil über alle Gebäude. Zentrale Beschreibung in `lib/gamedata/effects.ts` (Art/Einheit/Richtung je Vorteil), dieselben Funktionen liefern der KI normalisierte Werte (`levelBenefits`, `benefitsMarkdown`).
- Truppen-Tab zeigt die importierten Einheitennamen (Plätze 1–10, DE/EN); Völker-Tab ohne Roh-JSON; Quelle im Kopf nur als Host.
- Screenshots in eigenem S3-kompatiblen Bucket (`S3_BUCKET_SCREENSHOTS`, …; alte lokale Dateien bleiben lesbar); Chat-Dateien bleiben lokal.
- Speicherplatz 10 MB je Nutzer (`USER_QUOTA_MB`) für Screenshots + Chat-Dateien; Upload über Limit → 413; Anzeige auf „Meine Bilder & Dateien“.
- Gelöschte Chat-Dateien hinterlassen einen Platzhalter („Datei vom Uploader entfernt“), zählen nicht mehr zum Kontingent (Migration `attachment_removed`).

## 2026-10-16 · Registrierung nur für berechtigte Allianzen, Verifizierungssperre · Notion-Root 3f912988-7097-813a-be0b-e9ee8831f987
- Neuer Allianz-Typ „Enge Bündnispartner“ (`CLOSE_ALLY`, Migration `close_ally`): nicht Teil der eigenen Gruppe, aber verifizierbar.
- Registrierung ohne Einladung nur mit Ingame-Spielernamen, dessen Allianz eigene Gruppe oder enger Bündnispartner ist; der Code zum Dorf-Umbenennen wird sofort erzeugt.
- Unverifizierte Konten (Rolle GUEST) sind komplett gesperrt: alle App-Seiten leiten auf `/claim`; GUEST-Rechte entfernt (Migration löscht sie). „Als Gast weiter“ entfällt.
- Knopf „Verlinkung nachweisen“ (`proveLink`): prüft sofort gegen den letzten Import, lädt sonst map.sql neu (global höchstens alle 5 Minuten) und verifiziert bei Treffer. Travian veröffentlicht map.sql nur etwa einmal täglich – ist die Datei unverändert, meldet die Seite das.

## 2026-10-16 · map.sql-Abruf nach der täglichen Veröffentlichung · Notion-Root 3f912988-7097-813a-be0b-e9ee8831f987
- Worker holt map.sql zusätzlich gezielt um `MAP_RELEASE_TIME` (00:05) +0/+5/+15 Min. in `GAME_TIMEZONE`; Verifizierung per Dorfname greift so direkt nach der Veröffentlichung (23:55–0:05).
- Verifizierungsseite: „Benenne bis 23:55 (Serverzeit) ein Dorf in CODE um“, nächste Veröffentlichung und Zeit der Prüfung werden angezeigt; Zurückbenennen ab 0:05 möglich (`lib/map-release.ts`).

## 2026-10-16 · Vorteile↔Gebäude verknüpft, Registrierungs-Dropdown, Einladung per IGM-Tab · Notion-Root 3f912988-7097-813a-be0b-e9ee8831f987
- Vorteile relational: Tabelle `BuildingLevelEffect` (FK auf `BuildingLevel`, Migration füllt Bestand aus dem JSON); Gebäude-Tabelle und Vorteile-Vergleich lesen dieselben Zeilen und verlinken sich gegenseitig (Spaltenkopf ↗ → Vergleich, Gebäudename ↗ → Gebäude; ausgewählte Spalte/Gebäude hervorgehoben).
- Registrierung/Verifizierung: Dropdown (alphabetisch) mit Spielern der eigenen Gruppe und enger Bündnispartner ohne verifiziertes Konto; bereits verknüpfte Spieler werden auch serverseitig abgelehnt.
- „Einladung erzeugen“ öffnet den Tab mit dem Ingame-Nachrichtenfenster des Spielers (`IGM_WRITE_URL`, Standard `{server}/messages/write?to={id}` (Spieler-ID aus map.sql)) und kopiert den Einladungstext automatisch in die Zwischenablage (Betreff/Text lassen sich nicht per URL vorbelegen); bei Sammelerzeugung je Spieler ein „Ingame-Nachricht öffnen“-Link.
- Mobile Kontoleiste (Sprache, Dateien, Abmelden), da die Sidebar dort ausgeblendet ist.

- Kulturpunkte je Gebäudestufe erscheinen jetzt als Vorteil in der Gebäude-Tabelle und im Vorteile-Vergleich (Migration `culture_points_effect` übernimmt den Bestand).

- Koordinaten `(x|y)` sind überall Direktlinks auf die Travian-Karte (`/karte.php?zoom=1&x=…&y=…`, neuer Tab): in Chat/Calls/Messenger (inkl. Unicode-Minus) sowie in Dorf-, Spieler-, Inaktiven-, Ereignis-, Schedule-, Truppen- und Übersichtsseiten. Angezeigt werden weiter nur die Koordinaten (`lib/coords.ts`, `components/CoordLink.tsx`).

- Vorteile-Tabelle: Änderung je Stufe als „Δ +20 %“ (absolute Differenz) statt „pp“; die KI-Ausgabe nennt weiter explizit „pp“. Koordinaten-Links: E2E angepasst.

## 2026-10-16 · Redesign „Humans“ · Notion-Root 3f912988-7097-813a-be0b-e9ee8831f987
- Komplettes visuelles Redesign nach dem Klick-Mockup (Redesign-Canvas): Pergament-Fläche, Marine-Seitenleiste, Gold-Aktionen, Serifen-Überschriften, Gold-Banner bei Anmeldung/Registrierung, zweigeteilte Auth-Seiten mit Wappen. Alle Farben als Tokens in `app/globals.css`; Klassennamen unverändert, keine Funktionsänderung.
- Wappen als Platzhalter-SVG (`components/Logo.tsx`), bis die echte Logo-Datei vorliegt. Schriften: System-/Georgia-Stack (keine externen Fonts, DSGVO).
- Chat-Persistenz als E2E ergänzt (Nachricht bleibt nach Neuladen).

- Mobil: Burger-Menü (standardmäßig zu) mit der Hauptnavigation, Profilbild-Menü rechts oben (Konto, Dateien, Sprache, Abmelden); untere Tab-Leiste entfällt. Großes Wappen oben links in der Seitenleiste.

- Fix: Konto mit verifiziertem Link, aber Rolle Gast (z. B. von einem Moderator zurückgestuft) landete in einer Weiterleitungsschleife `/` ↔ `/claim` (Login „lädt ewig“). `/claim` leitet nur noch Nicht-Gäste nach `/` weiter und zeigt für verknüpfte, gesperrte Konten einen Hinweis; E2E `04-guest-lock`.

- `scripts/deploy.sh` neu: Backup → Code → Build → Start → 14 Prüfungen mit Haken, am Ende „Deployment erfolgreich/fehlgeschlagen“ inkl. Gründen; läuft im Hintergrund (`--status` zeigt das Ergebnis). Anmelde-Endpunkt-Prüfung fängt hängende Logins ab.

- Koordinaten-Selektor (`components/CoordInput.tsx`): X/Y mit −/+ und ±, Einfügen von „(12|-34)“ (auch Unicode-Minus) füllt beide Felder; in Schedule und Inaktiven-Suche. Hinweis in Admin → Allianzen: enge Bündnispartner registrieren sich wie Mitglieder als Gast und müssen sich verifizieren. Schedule-Seite lokal geprüft: geplante Calls erscheinen unter „Anstehend“.

- Spieldaten/Truppen zweisprachig: Gebäude haben `nameEn` (Migration `building_name_en` füllt den Bestand aus „EN: …“; Import schreibt es künftig direkt), Gebäude-, Völker- und Einheitenlisten folgen der UI-Sprache, ebenso Truppennamen in Dorf- und Truppenansicht (`lib/unit-labels.ts`, Übersetzung über die Einheitennamen-Tabelle). Neu importieren ist nicht nötig.

- Seitenleiste immer über die volle Höhe (sticky, 100vh), auch bei kurzen Seiten.

- Echtes Humans-Logo (aus dem Gemini-Entwurf freigestellt): `public/logo.png` (Anmeldeseiten), `public/logo-small.png` (Seitenleiste, Handy-Kopfzeile), `app/icon.png` (Browser-Tab). Platzhalter-SVG entfällt.

- **Keine Systemadmin-Rolle mehr**: Rollen sind GUEST < MEMBER < MODERATOR < ADMIN. Admins sind gleichberechtigt (immer alle Rechte, ändern jede Rolle und die Rechte-Matrix für Moderator/Mitglied/Gast), kein Schloss im UI. `SYSTEMADMIN_EMAILS` bleibt als Notzugang: diese Konten sind immer Admin und nicht sperr-/löschbar; das eigene Konto kann niemand sperren/löschen.

## 2026-10-16 · travian-ally-tool/schedule/termin-vs-senden
Anker: `travian-ally-tool` · `3f912988-7097-813a-be0b-e9ee8831f987`
Was & Warum: Calls trennen jetzt klar **Termin** (`eventAt`, Angriff/Ereignis, steht als `{zeit}` im Text) und **Sendezeit** (`at`, wann die Nachricht gepostet wird; leer = auf Abruf). Fehler, wenn Sendezeit nach dem Termin liegt. Migration `call_event_at` (Backfill eventAt = at). Standardvorlage „Sonstiges“ plus Fallback auf Standardvorlagen (vorher Fehler „Keine Vorlage“ bei Art Sonstiges, der kaum sichtbar war). Fehler und Erfolg auf der Seite deutlich sichtbar. „Anstehend“ zeigt auch bereits gesendete Calls mit künftigem Termin. Calls bearbeitbar (Ziel, Termin, Sendezeit, Titel, Notiz); Änderung/Absage eines gesendeten Calls meldet sich automatisch im Kanal, optional zusätzlich als Rundmail (nur mit SMTP). Inaktive-Filter: auch „ab 1/2 Tagen“ (Testzwecke, berücksichtigt dann auch noch nicht als inaktiv eingestufte Spieler).

## 2026-10-16 · travian-ally-tool/chat/tags-gruppiert
Anker: `travian-ally-tool` · `3f912988-7097-813a-be0b-e9ee8831f987`
Was & Warum: Tags im Chat werden nach Tag-Typ gruppiert angezeigt (Filterleiste und an der Nachricht, je „Typ: Tag Tag“). `MessageView.tags` enthält dafür `typeId`/`typeName` und ist nach Typ-Reihenfolge sortiert.

## 2026-10-16 · travian-ally-tool/storage/s3-pflicht-quota50
Anker: `travian-ally-tool` · `3f912988-7097-813a-be0b-e9ee8831f987`
Was & Warum: (1) Kontingent je Nutzer 10 → 50 MB (`USER_QUOTA_MB`). (2) **S3 ist im Produktivbetrieb Pflicht**: `parseEnv` bricht bei `NODE_ENV=production` ohne `S3_BUCKET_SCREENSHOTS`/`S3_ACCESS_KEY_ID`/`S3_SECRET_ACCESS_KEY` ab (Ausnahme nur Entwicklung/E2E: `ALLOW_LOCAL_SCREENSHOTS=true`); `scripts/deploy.sh` prüft das vor dem Bauen und danach per HeadBucket, ob der Bucket erreichbar ist. (3) **Bilddatei nach Auswertung nicht mehr nötig**: Das Bild dient nur der Auslese (OCR) und als Lern-Beispiel (max. 30 je Art). Automatisch übernommene Screenshots werden sofort gelöscht, bestätigte nur, sobald sie aus der Beispielauswahl fallen (`releaseScreenshotFiles`, Spalte `Screenshot.removedAt`, Migration `screenshot_removed_at`); Auswertung und Zeile bleiben, Kontingent wird frei.

## 2026-10-16 · travian-ally-tool/chat/erwaehnungen-antworten
Anker: `travian-ally-tool` · `3f912988-7097-813a-be0b-e9ee8831f987`
Was & Warum: @-Erwähnungen (`@Name`, Leerzeichen → `_`, Autovervollständigung im Eingabefeld, Hervorhebung im Text; nur aktive Nicht-Gäste mit Leserecht im Kanal, Neuberechnung beim Bearbeiten) und Antworten eine Ebene tief (Antwort auf Antwort hängt an der Hauptnachricht; Zitatzeile springt zum Original). Neue Seite **Meine Erwähnungen** (`/mentions`, im Profilmenü): Kanal, Zeit, Autor, Text; Klick öffnet `/chat?c=<Kanal>&m=<Nachricht>` und scrollt zur (Unter-)Nachricht (`listMessagesAround`). Migration `replies_mentions` (`Message.replyToId`, Tabelle `Mention`).

## 2026-10-16 · travian-ally-tool/schedule/call-typen-vorlagen
Anker: `travian-ally-tool` · `3f912988-7097-813a-be0b-e9ee8831f987`
Was & Warum: Eigene **Call-Typen** (z. B. „Ressourcen“; Tabelle `CallKindDef`, Schlüssel `custom:<id>`, optional „Koordinaten nötig“, Löschen nur ohne zugehörige Calls). Beim Anlegen einer **Vorlage** ist jetzt der Ziel-Kanal wählbar. Je Vorlage optional **Direktnachricht** beim Senden (`sendDm`): an die verifizierten Nutzer des Zielspielers, sonst an alle aktiven Nicht-Gäste mit Leserecht im Kanal; Absender = Ersteller. Migration `call_kinds_dm`.

## 2026-10-16 · travian-ally-tool/chat/mention-auswahl
Anker: `travian-ally-tool` · `3f912988-7097-813a-be0b-e9ee8831f987`
Was & Warum: Auswahl beim Tippen von `@` als Liste über dem Eingabefeld (alle Namen, Pfeiltasten/Enter/Tab/Esc, Klick). Selbst-Erwähnungen sind erlaubt und erscheinen unter „Meine Erwähnungen“ (vorher wurde der Autor ausgeschlossen, daher fehlte die Test-Erwähnung und der eigene Name in der Auswahl).

## 2026-10-16 · travian-ally-tool/import/taeglich-0-10
Anker: `travian-ally-tool` · `3f912988-7097-813a-be0b-e9ee8831f987`
Was & Warum: map.sql wird nur noch **einmal täglich um 0:10** (`MAP_RELEASE_TIME`, Zeitzone `GAME_TIMEZONE`, Nachversuche +5/+15 Min.) geholt; der stündliche Takt ist aus (`IMPORT_CRON` leer, optional). **Fehler behoben:** Tagesstände wurden unter dem UTC-Tag gespeichert, ein Import nach Mitternacht Serverzeit landete beim Vortag (zwei Importe → ein Tagesstand, daher keine Inaktiven). Jetzt zählt der Tag der Spielserver-Uhr; Migration `fix_daily_stat_date` korrigiert den bestehenden einzelnen Tag einmalig.

Nachtrag: Serverzeit ist fest UTC+1 ohne Sommerzeit, deshalb Standard `GAME_TIMEZONE=Etc/GMT-1` (statt Europe/Berlin). 0:10 Serverzeit = 01:10 Berliner Sommerzeit, im Winter 00:10.

## 2026-10-16 · travian-ally-tool/vision/tabellen-pruefung-gebaeude
Anker: `travian-ally-tool` · `3f912988-7097-813a-be0b-e9ee8831f987`
Was & Warum: (1) **Prüfung als Tabelle statt JSON:** Gebäude (Platz, Name aus den Spieldaten oder frei, Stufe), Rohstofffelder und Zeilen-Tabellen sind direkt editierbar, die Art des Screenshots ist wählbar; JSON nur noch im Expertenmodus. (2) **Gebäude im Dorf von Hand korrigieren** (`saveBuildings`, Dorfseite „Gebäude bearbeiten“). (3) **Namen je Platz bleiben erhalten:** Das Dorfzentrum-Bild liefert kaum Namen; fehlende Namen kommen vom bisherigen Stand (gleicher Platz, sonst gleiche Reihenfolge bei gleicher Anzahl, `inheritNames`). (4) **Bestätigung zurücknehmen** (`VisionPipeline.retract`, Knopf am Screenshot): entfernt das Lern-Beispiel, stellt den Screenshot zur erneuten Prüfung. (5) Dorfseite zeigt Nutzen aktuell, Kosten der nächsten Stufe und Nutzen danach aus den Spieldaten (Zuordnung über den Gebäudenamen, de/en).

## 2026-10-16 · travian-ally-tool/vision/kern-beispiele
Anker: `travian-ally-tool` · `3f912988-7097-813a-be0b-e9ee8831f987`
Was & Warum: (1) **Kern-Beispiel je Prüfung** (Haken, Standard an): Nur Kern-Beispiele bleiben samt Bild als Lernvorlage; ohne Haken wird die Auswertung übernommen und das Bild sofort gelöscht. (2) **Lern-Beispiele verwalten** (Screenshots-Seite): eigene (Admins alle) korrigieren (Tabellen-Editor) oder entfernen; `PATCH/DELETE /api/vision/examples/[id]`. Gelöschte Screenshots zählen nicht mehr als Beispiel (`deleteScreenshotFiles` entfernt auch das Beispiel). (3) **Gebäude-Auswahl nach Volk:** Dropdown mit den Gebäuden des Volkes des Dorfbesitzers (Gebäude ohne Volkbeschränkung + volkseigene), in der Prüfung nach gewähltem Dorf, im Dorf nach Besitzer. (4) **„Fehlende Plätze ergänzen“** für Gebäude (19–40) und Rohstofffelder (1–18).

## 2026-10-18 · travian-ally-tool/vision/marken-auf-bild
Anker: `travian-ally-tool` · `3f912988-7097-813a-be0b-e9ee8831f987`
Was & Warum: Gleiche Stufen sind in der Tabelle nicht unterscheidbar. Deshalb liefert die Erkennung jetzt je Gebäude/Feld die **Position der Marke im Bild** (x/y relativ 0–1; Schema, Prompt, Lern-Beispiele). Die Prüfung zeigt den Screenshot mit nummerierten Marken (`ShotMarkers`): Hover öffnet direkt einen Editor (Platz, Gebäude, Stufe), Klick hält ihn fest; Zeile ↔ Marke werden gegenseitig hervorgehoben. Fehlt eine Position (ältere Lesungen), setzt „⌖“ + Klick aufs Bild sie von Hand, „Position ändern“ verschiebt sie. „Neu auslesen“ liest einen offenen Screenshot erneut aus (z. B. um Positionen nachzuholen). Positionen in Kern-Beispielen trainieren die Erkennung mit.

## 2026-10-18 · travian-ally-tool/vision/upload-art-mobil-produktion
Anker: `travian-ally-tool` · `3f912988-7097-813a-be0b-e9ee8831f987`
Was & Warum: (1) **KI-Advisor ausgeblendet** (`lib/features.ts`, `FEATURES.advisor=false`) bis Tabellen und Erkennung verlässlich sind; danach Ableitung der nächsten Schritte aus Ist-Zustand + Spieldaten für Konto- und Dorfziel. (2) **Upload mit Art-Auswahl:** Dropdown „Art des Screenshots“ (Standard: automatisch) mit Beschreibung des benötigten Ausschnitts und Beispielbild (`public/examples/<ART>.webp`); auf der Dorfseite nur die zum Bereich passenden Arten. Die Wahl geht als Hinweis an die Erkennung (`Screenshot.expectedKind`, Migration `screenshot_expected_kind`); weicht die erkannte Art ab, kommt der Screenshot in die Prüfung (`err.check.kindMismatch`). (3) **Produktion aus der mobilen Kopfleiste:** Rohstofffelder und Dorfansicht lesen bei ausgeklappter Kopfleiste Bestände und Produktion/h mit (`production_net`), die Dorfansicht übernimmt sie jetzt ebenfalls in den Dorfzustand.

## 2026-10-18 · travian-ally-tool/truppen/drei-faelle-unterhalt
Anker: `travian-ally-tool` · `3f912988-7097-813a-be0b-e9ee8831f987`
Was & Warum: (1) **Versammlungsplatz liest drei Fälle:** eigene Truppen im Dorf, fremde Truppen hier („Truppen von X“, je Herkunftsdorf/Spieler, Einheitennamen nach dem Volk des Herkunftsdorfes) und eigene Truppen in anderen Dörfern (Block „Truppen in anderen Dörfern“ → Spalte „Unterstützung“). Neue Spalte `VillageState.troopDetail` (Migration `troop_detail`), Anzeige auf der Dorfseite. Manuelle Eingabe akzeptiert eine 5. Spalte (fremde Truppen). (2) **Getreideverbrauch:** Unterhalt je Einheitenplatz als Konstanten für Römer, Germanen, Gallier, Ägypter, Hunnen (`lib/gamedata/upkeep.ts`; der Help-Center-Artikel liefert nur Namen verlässlich, Spartaner/Wikinger fehlen noch); die Dorfseite zeigt den Verbrauch der eigenen Truppen. (3) Marken auf dem Screenshot kleiner, als Ring mit Nummer daneben; beim Hover fast durchsichtig, damit die Zahl im Bild lesbar bleibt.

## 2026-10-18 · travian-ally-tool/taskforce-datenschutz-deploy
Anker: `travian-ally-tool` · `3f912988-7097-813a-be0b-e9ee8831f987`
Was & Warum: (1) **Task-Force-Gründerwechsel:** Verlässt der Gründer die Task-Force, übernimmt automatisch der dienstälteste Lead (sonst Mitglied, sonst Leser; `TaskforceMember.joinedAt`, Migration `taskforce_joined_at`); ohne Mitglieder wird archiviert. Zusätzlich „Zum Gründer machen“ (`transferFounder`). (2) **Datenschutz-Hinweise:** Seite `/privacy` (Profilmenü) plus Kurzhinweise bei Screenshots und Nachrichten (KI-Auslese bei Anthropic, Kern-Beispiele, keine E2E-Verschlüsselung). (3) **Deploy-Prüfung auf Neustart-Schleifen:** vergleicht die Neustart-Zähler von app/worker nach ≥25 s. (4) Einladungstext für Ingame-Nachrichten immer auf Englisch.

## 2026-10-18 · travian-ally-tool/messenger/anhaenge-format-limit
Anker: `travian-ally-tool` · `3f912988-7097-813a-be0b-e9ee8831f987`
Was & Warum: (1) **Anhänge in Direktnachrichten** (Bilder, PDF, Text wie im Chat; `Attachment.dmMessageId`, Migration `dm_attachments`); Auslieferung nur an die beiden Teilnehmer; Recht `chat.upload`. (2) **Alle Anhänge in S3**, sobald konfiguriert (`storage()` = S3 mit lokalem Fallback für Altbestand; Screenshots im selben privaten Bucket). (3) **Formatierungsleiste** (fett, kursiv, Code, Link) im Chat und in Direktnachrichten – erzeugt das bestehende Markdown. (4) **Obergrenze 10.000 eigene Direktnachrichten je Nutzer** (`DM_MAX_PER_USER`, täglich 3:30 im Worker; älteste samt Anhängen werden gelöscht). Speicherbedarf grob 0,5 KB je Nachricht in Postgres (1.000 Nachrichten ≈ 0,5 MB) – auf dem eigenen Server praktisch kostenlos.

## 2026-10-18 · travian-ally-tool/rollen-gast-spieler
Anker: `travian-ally-tool` · `3f912988-7097-813a-be0b-e9ee8831f987`
Was & Warum: (1) **Gast = verifizierter enger Bündnispartner.** Verifizierte Bündnispartner bleiben Gast (statt Mitglied) und haben eigene Rechte in der Matrix (Standard: Karte, Chat lesen/schreiben, Schedule ansehen, Nachrichten; Migration `guest_close_allies` setzt sie nur, wenn für Gast noch nichts eingetragen ist). Unverifizierte Konten sind keine Rolle mehr, sondern ein Zustand (`UNVERIFIED`, berechnet in `actorRole`): nur die Verifizierungsseite, keine Rechte. Erreichbar für Erwähnungen, Direktnachrichten und Task-Forces sind alle verifizierten Konten (`verifiedUserWhere`). (2) **Rolle je Spieler vorab** (`PlayerRole`, Migration `player_role`, `setPlayerRole`): auch ohne/vor Registrierung; bei der Verifizierung (Einladung, Dorfname, Freigabe) wird sie übernommen, bei verknüpften Konten sofort. (3) **Mitgliederliste:** Spalten „Allianz“ und „Einladung gesendet“, Sortierung per Klick auf die Spaltenköpfe (`SortTable`). (4) **Rohstofffelder mit Ressourcenart** (Holz/Lehm/Eisen/Getreide) in Erkennung, Prüfung (Tabelle + Marke) und Dorfseite. (5) Gebäude-Auswahl alphabetisch (Truppen bleiben in Spielreihenfolge).

## 2026-10-19 · travian-ally-tool/spieldaten/truppenwerte
Anker: `travian-ally-tool` · `3f912988-7097-813a-be0b-e9ee8831f987`
Was & Warum: Truppenwerte aus dem Help-Center-Artikel: Angriff, Verteidigung Infanterie/Kavallerie, Geschwindigkeit, Getreideverbrauch, Gesamtkosten, Ausbildungszeit – als Grundwerte zurückgerechnet aus den dort angegebenen Stufe-20-Werten (Formel stimmt exakt mit dem Spiel überein; zwei Zeilen sind im Artikel vertauscht beschriftet). Neue Spalten in `UnitName` (Migration `unit_stats`), Import über `scripts/import-unit-names.ts` (vorhandene deutsche Namen bleiben ohne DE-Datei erhalten). Spieldaten › Truppen: Werte-Tabelle; Klick auf eine Einheit zeigt Kampfwerte je Schmiede-Stufe 0–20 und Ausbildungszeit je Kaserne/Stall-Stufe 1–20 (inkl. Einheiten pro 24 h, Server-Speed). Getreideverbrauch auf der Dorfseite nutzt jetzt die importierten Werte vor den Konstanten.


## 2026-10-20 · travian-ally-tool/ui/menu-slim + auth/email-verify
Anker: `travian-ally-tool` · `3f912988-7097-813a-be0b-e9ee8831f987`
Was & Warum: **Menü verschlankt** (Wunsch Nutzer): „Meine Dörfer“ entfällt, die Dörfer stehen als goldene Sekundärlinks unter „Übersicht“ (klappt auf Übersicht/Dorfseite auf); „Inaktive“ → „Inaktivensuche“; „Chat“ → „Chats“ mit allen lesbaren Kanälen und Task-Forces als Untermenü (Ungelesen-Zähler); „Task-Forces“ als eigener Punkt entfällt; „Schedule“ und „Truppen“ liegen im Admin-Untermenü (Klick auf Admin öffnet alle Reiter); „Screenshots“ → „OCR-Scans“. Ladeanzeige als Spinner am angeklickten Link und am Dorfwechsel. `useSearchParams` in eigener Suspense-Grenze (sonst blieben Server-Action-Weiterleitungen hängen). **E-Mail-Bestätigung:** sobald `SMTP_HOST` gesetzt ist, verschickt die Registrierung einen Bestätigungslink (24 h); bis zur Bestätigung ist das Konto gesperrt (Verifizierungsseite mit „Link erneut senden“). Ohne SMTP keine Änderung. Bestandskonten gelten per Migration als bestätigt. Konten-Tab: veralteter Hinweis „Gesperrte Admin-Konten (🔒)“ entfernt, Notzugang wird als solcher markiert.
Commits: siehe PR.

## 2026-10-22 · travian-ally-tool/auth/account-page + ops/disk
Anker: `travian-ally-tool` · `3f912988-7097-813a-be0b-e9ee8831f987`
Was & Warum: **Mein Konto** (`/account`, Link im Profilbereich): eigene Adresse mit Bestätigungsstatus, „Link per E-Mail senden“ → einmaliger Reset-Link (1 h) auf die vom App-Layout entkoppelte Seite `/reset-password` (Live-Test des SMTP-Versands; 3×/15 min). Ohne SMTP nur Hinweis. **Betrieb:** Deploy scheiterte an vollem Datenträger. Ursache u. a.: `./backups` (DB-Dumps, `.env`-Kopien) wurde per `COPY . .` ins Image kopiert – jetzt in `.dockerignore` (auch `storage`, Logs, Testberichte); `.next/cache` wird nach dem Build gelöscht; `deploy.sh` räumt vor dem Build Build-Cache und verwaiste Images auf, meldet freien Platz und warnt bei `$` in `.env`-Werten.
Commits: siehe PR.

## 2026-10-25 · travian-ally-tool/ai/advisor-p1
Anker: `travian-ally-tool` · `3f912988-7097-813a-be0b-e9ee8831f987`
Was & Warum: **KI-Vorschläge Phase 1.** Deterministisches Lagebild je Account (`lib/ai/situation.ts`: Dörfer, Rohstoffe, Felder, Gebäude mit Kosten/Nutzen der nächsten Stufe aus der Spieldaten-DB, Truppen + Unterhalt, Datenalter, Instruktionen, neuer **Dorftyp**) → ein Haiku-5.5-Aufruf mit fester JSON-Struktur (max. 8 Vorschläge: Typ, Dorf, Priorität, Titel, Begründung). Kostendeckel: Knopf höchstens 1×/Tag (Spielzeit), kein Lauf bei unverändertem Lagebild (Hash), max. 3 Fehlversuche/Tag, Monatsbudget 15 € (KI + variabler S3-Anteil, Hetzner-Fixum ausgenommen). Jeder Claude-Aufruf (auch Bilderkennung) wird mit Token und Listenpreis protokolliert (`AiUsage`). Vorschläge mit Status (offen/erledigt/verworfen/ersetzt) auf Übersicht und Dorfseite; fremde Dorf-IDs aus der Antwort werden verworfen. Neue Rechte `ai.advice`, `incidents.report` (Mitglied/Moderator), `incidents.view` (nur Admin, freigebbar); ohne `ai.advice` keine Instruktions-/Dorftyp-Felder (auch serverseitig geprüft). Admin-Tab **KI & Kosten**: Monatskosten je Funktion, S3-Anteil, Budget/Kurs/Hetzner-Preise mit Halbjahres-Erinnerung.
Commits: siehe PR.

## 2026-10-25 · travian-ally-tool/ai/incidents-p2
Anker: `travian-ally-tool` · `3f912988-7097-813a-be0b-e9ee8831f987`
Was & Warum: **Incidents.** Eigene Seite mit Erklärung (Incidents gibt es im Spiel nicht). Melden per Kampfbericht-Screenshot (Bilderkennung liest zusätzlich eine `info`-Zeile: Angreifer, Allianz, Zeit, Art) oder von Hand; auch aus der Screenshot-Liste („Als Incident melden“). Folgefragen (weitere Angriffe? laufen Angriffe? Hilfe nötig?), optional eigene Truppen um die Verluste verringern. Angreifer wird über die map.sql zugeordnet (Einwohner, Dörfer, Allianz-Typ, Entfernung). Bedrohungsmodus 3 Tage (1 Tag ohne weitere Angriffe): aktive Incidents stehen im Lagebild, der Advisor zieht Verteidigung vor. Je Incident ein zusätzlicher KI-Lauf „Lage bewerten“ (Budget gilt), „Hilfe im Deff-Call anfragen“ (einmal, englisch), Abschließen. Admins (`incidents.view`) sehen alle offenen Incidents.
Commits: siehe PR.

## 2026-10-25 · travian-ally-tool/ai/memory-fts-p3
Anker: `travian-ally-tool` · `3f912988-7097-813a-be0b-e9ee8831f987`
Was & Warum: **Gedächtnis mit Volltextsuche.** Tabelle `MemoryDoc` (Postgres `tsvector`, Konfiguration `simple` wegen DE/EN-Mix, GIN-Index): Incidents und Rückmeldungen zu Vorschlägen (erledigt/verworfen) werden pro Besitzer abgelegt. Das Lagebild sucht bei aktiven Incidents nach früheren Vorfällen derselben Angreifer/Allianzen; auf der Incidents-Seite gibt es „Verlauf durchsuchen“. Harte Trennung in zwei Schichten: jede Abfrage filtert selbst `("ownerId" = $user OR scope = 'global')` vor `LIMIT`, und Row-Level Security unter eigener Rolle `ally_memory` (die App verbindet sich als Superuser, für den RLS sonst nicht gilt) mit `app.user_id` aus der Sitzung. Tests prüfen Abfragen ohne WHERE, fremde Schreibversuche und dass Rolle/Nutzer nach der Transaktion zurückgesetzt sind.
Commits: siehe PR.

## 2026-10-29 · travian-ally-tool/ui/help
Anker: `travian-ally-tool` · `3f912988-7097-813a-be0b-e9ee8831f987`
Was & Warum: **Öffentliche Hilfeseite `/help`** (ohne Login erreichbar; verlinkt im Profilbereich, Mobilmenü und auf der Anmeldeseite). Vier Bereiche – Chat, OCR-Scans, Inaktivensuche, Admin-Funktionen – mit je einem aufklappbaren Punkt pro Funktion (Anwendersicht, DE/EN) und Quicklinks; ohne Login führen die Quicklinks über `/login?next=…` und danach direkt zum Ziel (nur interne Pfade, `safeNext`). Admin „Leute einladen“ verlinkt beide Listen (Mitglieder laut map.sql, registrierte Konten). Filterfeld, Alle auf/zu, Direktlinks `#id` öffnen den Punkt. Je Bereich ein Kurzvideo (Playwright-Aufnahme mit eingeblendetem Mauszeiger, `npm run help:videos`). Nebenbei: KI-Läufe speichern die übergebene Zeit statt der Datenbankzeit (Tagessperre war sonst in Tests vom echten Datum abhängig); e2e-Setup leert auch Incidents/Gedächtnis/KI-Tabellen.
Commits: siehe PR.

## 2026-10-29 · travian-ally-tool/ui/help-complete
Anker: `travian-ally-tool` · `3f912988-7097-813a-be0b-e9ee8831f987`
Was & Warum: Hilfe deckt jetzt alle Funktionen ab (Wunsch Nutzer): neue Bereiche Erste Schritte & Konto, Übersicht & Dörfer (Dorfseite), KI-Vorschläge, Incidents, Spieldaten; zusätzlich „Calls ansehen“ (Chat) und „Spieler, Allianzen, Ereignisse“ (Inaktivensuche). Englisch als Standard, Deutsch umschaltbar; Bezeichnungen mit der Oberfläche abgeglichen. Kurzvideos je Bereich in beiden Sprachen (12 Clips, zusammen ~2,7 MB). Behoben: Upload-Felder hatten dunkle Schrift auf dunklem Grund.
Commits: siehe PR.

## 2026-10-29 · travian-ally-tool/incidents/one-way + help/tiles-flow
Anker: `travian-ally-tool` · `3f912988-7097-813a-be0b-e9ee8831f987`
Was & Warum: **Ein Weg vom Incident zum Call.** Je Call-Typ legt ein Admin im Schedule fest, ab welcher Rolle er direkt aus einem Incident gesendet werden darf (`Setting incidentCall:<typ>`; ohne Freigabe nur mit `schedule.manage`). Auf der Incident-Seite gibt es einen Knopf: mit Freigabe „Hilfe-Call senden“ (echter Call am angegriffenen Dorf, Kanal und Direktnachricht laut Vorlage, `Incident.callId`), sonst wie bisher eine kurze Deff-Call-Nachricht. **Hilfe:** Bereichs-Kacheln als Buttons (Klick zeigt nur diesen Bereich, „Alle Themen“ wieder alle, Anker `#sec-…`); Einstieg als Weg A (Einladung) / Weg B (Konto + Nachweis); Datenfluss-Skizze in OCR-Scans und KI-Vorschläge (Truppen → Admins/Moderatoren; Ressourcen, Gebäude, Truppen → KI; A Account-Strategie, B1 Dorftyp, B2 Dorf-Strategie; Incident zu A und B → Hilfe-Call).
Commits: siehe PR.

## 2026-10-29 · travian-ally-tool/help/overview-pdf
Was & Warum: (1) Fehler „Bis:“ leer im Call aus einem Incident behoben: `createIncidentCall` bekommt `eventAt = threatUntil`; `renderCall` lässt Zeilen weg, deren Platzhalter alle leer sind (nur die Beschriftung bliebe). (2) 5-seitige Kurzübersicht mit Screenshots und Grafiken als PDF auf Englisch und Deutsch, öffentlich unter `/help/pdf` (`?lang=de|en`, sonst UI-Sprache), Link oben auf der Hilfeseite. Tests: Unit (renderCall), DB (Incident-Call mit Zeit), e2e (/help/pdf ohne Login). Anker: `travian-ally-tool` · `3f912988-7097-813a-be0b-e9ee8831f987`.
Commits: siehe PR.

## 2026-10-29 · travian-ally-tool/schedule/templates-en
Was & Warum: Call-Vorlagen auch auf Englisch. Neues Feld „Englischer Text“ je Vorlage (`CallTemplate.bodyEn`, im Call `templateEn`); Kanal-Nachricht in der Sprache des Absenders, Direktnachrichten und Rundmails je Empfängersprache, Vorschau im Kalender in der UI-Sprache. Standardvorlagen haben englische Texte (Attack / Defence call „Until:“ / Attack day / Other); Migration ergänzt sie bei unveränderten bestehenden Vorlagen. Anker: `travian-ally-tool` · `3f912988-7097-813a-be0b-e9ee8831f987`.
Commits: siehe PR.

## 2026-11-02 · travian-ally-tool/troops/placements + screenshots/clipboard
Was & Warum: (1) „Truppen in Dörfern“ vorerst raus (Wunsch Nutzer): nicht mehr in Upload/Prüfung wählbar, Bestätigen liefert Hinweis, Lern-Beispiele dieser Art werden beim Serverstart entfernt (`dropUnsupportedExamples`); die Art wird weiter erkannt, damit sie nicht als „Eigene Truppen“ verlesen wird (`UNSUPPORTED_KINDS`). (2) Dorfseite: eigene Truppen in anderen Dörfern manuell angeben/entfernen (`TroopPlacement`), sichtbar in Truppenübersicht und KI-Lagebild; KI-Regel: Truppen zählen nur im Heimatdorf. (3) Upload-Feld: Knopf „Aus Zwischenablage einfügen“. (4) OCR-Prüfung: Zeilen per × entfernen. Test-Isolation in `vision.db.test.ts` (Einheitennamen). Anker: `travian-ally-tool` · `3f912988-7097-813a-be0b-e9ee8831f987`.
Commits: siehe PR.

## 2026-11-02 · travian-ally-tool/admin-nav + reminders + fix/buildings-at
Was & Warum: (1) Admin-Menü: Seitenleiste und Reiter oben zeigen dieselben Einträge (`adminNav` in `lib/adminTabs.ts`, Komponente `AdminTabs`), Schedule und Truppen haben die Reiter ebenfalls. (2) Rohstofffelder alle auf 10 (keine Hauptstadt) → keine Erinnerung „Rohstoffe aktualisieren“ (`fieldsMaxed`), Hinweis auf der Dorfseite, KI-Lagebild `resourceFieldsMaxed`. (3) Fehler: Rohstofffeld-Screenshots setzten `buildingsAt` → jetzt `resourcesAt`; Migration `20261102110000_fix_buildings_at` korrigiert vorhandene Daten. Anker: `travian-ally-tool` · `3f912988-7097-813a-be0b-e9ee8831f987`.
Commits: siehe PR.

## 2026-11-02 · travian-ally-tool/backlog-review (Kalender, Incidents, Messenger, Spieldaten)
Was & Warum: Umsetzung der Backlog-Kommentare vom 02.11. (1) Übersicht zeigt Produktion aus Screenshots (statt eigener Produktionsberechnung). (2) Kalender: für alle sichtbar (Migration ergänzt `schedule.view`), Freigabe je Call-Typ gilt auch im Kalender (Mitglieder legen freigegebene Typen an und verwalten eigene Calls), Wiederholung täglich/wöchentlich, Erinnerung vor dem Termin (`sendReminders`). (3) System-Call „Angriff melden“ (`ALERT`) automatisch aus Incidents bei weiteren Angriffen + (laufende Angriffe oder Rammen/Katapulte/Senatoren); neue Folgefrage, aus dem Kampfbericht vorbelegt. (4) Chat: Kanalliste aus dem Hauptmenü entfernt; gelöschte Nachrichten verlieren ihren Text (auch rückwirkend). (5) Messenger: Blockieren, Mail-Hinweis (Opt-in), Aufbewahrungsfrist `DM_RETENTION_DAYS`. (6) Spieldaten-Abgleich halbjährlich (`GAMEDATA_REFRESH_CRON`, aus) als Diff-Bericht. (7) Alte `/api/advisor/*`-Stubs entfernt. (8) Entscheidungsvorlage Betrieb `docs/projectos/entscheidungsvorlage-2026-11-03.md`. Hinweis: Commit `bad17af` enthielt den Code ohne Doku, die Doku folgt hier. Anker: `travian-ally-tool` · `3f912988-7097-813a-be0b-e9ee8831f987`.
Commits: siehe PR.

## 2026-11-11 · travian-ally-tool/help/walkthrough + beta/feedback
Was & Warum: (1) Video-Rundgang (Englisch, KI-Stimme, 8:29 Min., 6,9 MB) oben auf der Hilfeseite. (2) Beta-Feedback für 5–10 Testmitglieder: Admins setzen unter Admin → Konten das Beta-Kennzeichen (`User.betaTester`; Admins mit `roles.assign` immer). Rechtsklick auf ein beliebiges Element zeigt alle Kommentare dazu (Seite + CSS-Pfad + Kurzbeschreibung), mit Unterhaltung, schließen/wieder öffnen und neuem Kommentar; Elemente mit offenen Kommentaren tragen eine Zahl. Panel (Reiter am rechten Rand): Filter offen/geschlossen/alle, diese Seite/alle Seiten, JSON kopieren und exportieren (`/api/feedback?…&download=1`). Umschalt+Rechtsklick öffnet das normale Browsermenü; Rechtsklick-Modus abschaltbar. Tests: DB (Rechte, Threads, Filter), Unit (Seitenpfad), e2e (Freischalten, Rechtsklick, Antwort, Schließen, Export). Anker: `travian-ally-tool` · `3f912988-7097-813a-be0b-e9ee8831f987`.
Commits: siehe PR.

## 2026-11-11 · travian-ally-tool/help/beta-video
Was & Warum: Kurzvideo „Beta feedback“ (Englisch, KI-Stimme, 1:14 Min., 0,9 MB) auf der Hilfeseite unter dem Rundgang: Freischalten unter Admin → Konten, Rechtsklick-Kommentar, Zähl-Marke, Antworten, Schließen/Wieder öffnen, Panel mit Filtern, JSON kopieren/exportieren, Rechtsklick-Schalter. Anker: `travian-ally-tool` · `3f912988-7097-813a-be0b-e9ee8831f987`.
Commits: siehe PR.

## 2026-11-11 · travian-ally-tool/help/invite-video
Was & Warum: Kurzvideo „Admins: inviting members“ (Englisch, KI-Stimme, 1:26 Min., 1 MB) auf der Hilfeseite: Mitglieder-Tabelle, Hinweis „vorher im selben Desktop-Browser in der Spielwelt anmelden, dann öffnet sich das Nachrichtenfenster direkt“, Einladung erstellen (Link 7 Tage, einmalig, Text in der Zwischenablage), Ausweichknöpfe, Sammel-Einladung, Status/Rolle, Selbstregistrierung mit Dorfnamen-Code. Außerdem Beta-Video neu geschnitten (Admin-Teil stand versehentlich am Ende). Anker: `travian-ally-tool` · `3f912988-7097-813a-be0b-e9ee8831f987`.
Commits: siehe PR.

## 2026-11-12 · travian-ally-tool/i18n/fr
Was & Warum: Französisch als dritte Sprache (Wunsch Nutzer). Alle Oberflächentexte übersetzt (`lib/i18n/fr/*`, ~1.640 Schlüssel; Test prüft Schlüssel und Platzhalter gegen Englisch). `LOCALES` = en/de/fr, Browser-Sprache `fr` wird erkannt; Datumsformate per `INTL_TAG`; Gebäude-/Einheitennamen für Französisch aus den englischen Spieldaten; KI antwortet auf Französisch; Call-Vorlagen: Nicht-Deutsche bekommen die englische Fassung; Mails in Nutzersprache. Hilfeseite: gut sichtbarer Sprachumschalter (EN · DE · FR), Videos je Sprache (`<name>.<sprache>.mp4`, sonst Englisch mit Hinweis), drei Erklärvideos zusätzlich auf Französisch (KI-Stimme), PDF-Kurzübersicht auf Französisch (`/help/pdf`, fehlende Sprache → Englisch). Englischer Rundgang: Satz zur Sprachwahl aktualisiert. Einladungstext für Spieler bleibt bewusst Englisch. Anker: `travian-ally-tool` · `3f912988-7097-813a-be0b-e9ee8831f987`.
Commits: siehe PR.

## 2026-11-13 · travian-ally-tool/app/push-pwa-apk
Was & Warum: Umbau 2 „App mit Push-Benachrichtigungen“ (Entscheidung Nutzer: Web-App + Web Push statt Firebase; APK-Download im Tool). PWA: Manifest (`app/manifest.ts`), Icons (normal + maskable), Service Worker `public/sw.js` (Push anzeigen, Klick öffnet die passende Seite, Offline-Hinweis; keine Daten-Caches). Web Push mit VAPID (`web-push`, ENV `VAPID_*`; ohne Schlüssel aus), Abos je Gerät (`PushSubscription`, max. 10, 404/410 → gelöscht). Neue Unterseite `/account/notifications`: Gerät an/aus + Test, Auswahl je Kanal und je Task-Force sowie Direktnachrichten, @-Erwähnungen, Rundnachrichten, „Angriff melden“ (`NotifyPref`; Standard: Allianz-Kanäle aus, Task-Forces und Persönliches an). Push bei Kanalnachrichten, Calls, Call-Erinnerungen/-Änderungen, Direkt- und Rundnachrichten (nur mit Leserecht, nicht an den Autor, Text in der Sprache des Empfängers). Android-App als Trusted Web Activity: `scripts/build-apk.sh` (Bubblewrap im Docker-Container, Schlüssel einmalig erzeugt und wiederverwendet, Versionscode steigt automatisch), Download `/app/download` (nur angemeldet), `/.well-known/assetlinks.json` aus `TWA_PACKAGE`/`TWA_SHA256`. Anker: `travian-ally-tool` · `3f912988-7097-813a-be0b-e9ee8831f987`.
Commits: siehe PR.

## 2026-11-13 · travian-ally-tool/ai/chat-rag-incidents
Was & Warum: Umbau 1 „KI-Analyse & Anpassung“ (Vorgaben Nutzer). Neuer Bereich **KI** (`/ai`) mit drei Reitern: **Chats** (mehrere Chats je Nutzer, Lagebild des Accounts + RAG-Treffer im Prompt, Antworten gespeichert), **Systemprompt** (eigener Prompt nur für den Chat, getrennt von den Advisor-Instruktionen, `User.aiChatPrompt`), **Wissen (RAG)** (alle Gedächtnis-Einträge mit Quelle, Embedding-Status, „Neu einbetten“ einzeln/alle, Löschen). **„/“-Befehle** als Werkzeuge im Chat (Wunsch 13.11.): `/tips` erstellt KI-Vorschläge (Advisor, gleiche Grenzen wie der Knopf) und zeigt sie im Chat, `/open`, `/search <Wörter>`, `/incident`, `/help`; Befehlsliste beim Tippen von „/“. **Incidents verschlankt:** Upload/Beschreibung → Klärungs-Chat (im Chat-Überblick als „Incident-Klärung“ markiert) → fragt die Parameter des **Incident-Typs** ab (Angriff, Ausgespäht, eigener Angriff, Dorf verloren, Oase, Diplomatie, Sonstiges) und speichert die eigene Beschreibung zusätzlich → Abschluss (Bedrohungsmodus nur für Abwehr-Typen, „Angriff melden“ wie bisher) → Eintrag ins Gedächtnis mit **Embedding**. Klärung per KI (strukturierte Ausgabe), ohne KI/Budget regelbasiert. **Embeddings** über Voyage AI (`VOYAGE_API_KEY`, `voyage-3.5-lite`), gespeichert in `MemoryDoc.embedding` (float8[]); Suche hybrid (Volltext + Kosinus, Reciprocal Rank Fusion), RLS-Schutz unverändert; Chats werden ebenfalls eingebettet. Kosten: Chat/Klärung/Embedding im KI-Protokoll, Tageslimit `AI_CHAT_DAILY`. Anker: `travian-ally-tool` · `3f912988-7097-813a-be0b-e9ee8831f987`.
Commits: siehe PR.

## 2026-11-13 · travian-ally-tool/app/install-page
Was & Warum: Eigene Seite **App installieren** (`/install`, nur angemeldet, Wunsch Nutzer): Web-App als empfohlener Weg mit Schritt-für-Schritt für Android (Chrome) und iPhone/iPad (Safari, ab iOS 16.4, Push nur über das Home-Bildschirm-Symbol), Vertrauens-Hinweis (keine fremde Quelle, Browser-Sandbox, nur Benachrichtigungs-Recht, immer aktuell), „Jetzt installieren“-Knopf wenn der Browser es anbietet (`beforeinstallprompt`), APK als Alternative mit Download. Links in Kontomenü (Seitenleiste + mobil) und auf der Benachrichtigungsseite. Anker: `travian-ally-tool` · `3f912988-7097-813a-be0b-e9ee8831f987`.
Commits: siehe PR.

## 2026-11-13 · travian-ally-tool/app/app-page
Was & Warum: Entscheidung Nutzer: APK vorerst weglassen, Web-App (PWA) genügt. Seite `/install` und APK-Download (`/app/download`) entfernt. Neue Seite **App** (`/app`, nur angemeldet, Kontomenü): kurze Einrichtung der Web-App auf Android (Chrome) und iPhone/iPad (Safari, ab iOS 16.4, Push nur über das Home-Bildschirm-Symbol), Push auf diesem Gerät ein/aus + Test, eigene Auswahl je Kanal, Task-Force und Direktnachrichten/Erwähnungen/Rundnachrichten/Alarm. `/account/notifications` leitet auf `/app` weiter. `scripts/build-apk.sh` und `twa/` bleiben für später im Repo (ruhend). Anker: `travian-ally-tool` · `3f912988-7097-813a-be0b-e9ee8831f987`.
Commits: siehe PR.

## 2026-11-13 · travian-ally-tool/ai/streaming-tools-losses
Was & Warum: Wünsche Nutzer. **KI-Chat streamt** (`POST /api/ai/chat`, NDJSON; Antwort erscheint Wort für Wort, kein Neuladen; Befehle/Klärung als ein Stück). **KI-Werkzeuge** (Tool Use, nur lesend, im Namen des Nutzers): `list_buildings`, `get_building` (alle Stufen mit Kosten, Bauzeit bei Server-Speed und Vorteilen), `get_units` (Werte und Gesamtkosten je Volk), `compare_battle_losses`, `search_memory`; höchstens 5 Werkzeug-Runden je Antwort. **Wer hat mehr geopfert?** `lib/gamedata/losses.ts` rechnet Verluste beider Seiten eines Kampfberichts in Rohstoffe (Ausbildungskosten) und Getreide-Unterhalt um – im Incident sichtbar und als Werkzeug im Chat. Docling nicht nötig (Berichte sind Screenshots, Lesen per Claude Vision). Anker: `travian-ally-tool` · `3f912988-7097-813a-be0b-e9ee8831f987`.
Commits: siehe PR.

## 2026-11-14 · travian-ally-tool/ops/costs-mapstatus
Was & Warum: Rückmeldungen Nutzer. **S3-Kosten** je angefangenem TB über dem Inklusiv-Volumen (Hetzner rechnet volle TB ab; bei 0 TB inklusive kosten schon wenige MB 8,70 €), keine Grundgebühr-Zeile. Beschriftungen „KI-Chat“/„Embeddings“ im Kosten-Tab. **Call-Vorlagen:** Variablen-Hinweis auf Englisch/Französisch mit englischen Namen (`{type} {title} {player} {village} {coords} {time} {link} {note}`, funktionieren in jeder Vorlage). **Map-Import:** mehr Nachversuche nach der Release-Zeit (+0/5/15/30/60/120/240 Min., gleiche Datei wird per Hash übersprungen), neues Prüf-Kommando `npm run map:status` (Weltstatus, letzte Importe, `--player`, `--fetch`, `--import`). Anker: `travian-ally-tool` · `3f912988-7097-813a-be0b-e9ee8831f987`.
Commits: siehe PR.

## 2026-11-18 · travian-ally-tool/ai/knowledge-skills-web
Was & Warum: Wünsche Nutzer. **Map-Import stündlich als Standard** (`IMPORT_CRON` = „7 * * * *“, leer = Standard, „off“ = aus). **Wissen** (`/knowledge`, LLM-Wiki statt klassischem RAG): eigene Tabellen wie in Notion – Basis zwei Spalten (Name, Wert), weitere Spalten mit Typ Text, Zahl, Auswahl, Häkchen, Link, Datum, **MD-Seite** (je Zeile eine angeheftete Markdown-Beschreibung); freie Wiki-Seiten in Markdown. Alles wird eingebettet (Zeilen, Tabellenkopf, Seiten) und von KI-Chat und Suche gefunden. Sichtbarkeit privat → **Vorschlag** → **Allianz** (Freigabe durch neues Recht `knowledge.manage`, Moderatoren/Admins; Badge in der Navigation). **KI-Werkzeuge:** Websuche/-abruf (Anthropic-Server-Werkzeuge, `AI_WEB_TOOLS`, 1 Cent je Suche im Kostenprotokoll), `list_knowledge`, `get_knowledge_table`, `read_knowledge_doc`, `create_knowledge_table`, `add_knowledge_columns`, `add_knowledge_rows` (bis 500 Zeilen je Aufruf), `update_knowledge_row`, `write_knowledge_doc`, `propose_for_alliance` (z. B. „Noch keine Allianz-Daten zu Helden-Wiederbelebung“). Die KI legt nur nach Zustimmung an, Einträge sind zunächst privat. **Skills** (Reiter im KI-Bereich): Name, Beschreibung, Anweisungen, bis zu 5 verknüpfte Tabellen; eigene Chats je Skill, Anweisungen und Tabellen gelten dort automatisch; vorschlagbar für die Allianz. Anker: `travian-ally-tool` · `3f912988-7097-813a-be0b-e9ee8831f987`.
Commits: siehe PR.

## 2026-12-10 · travian-ally-tool/ai/haiku-real-check
Was & Warum: Wissen/Skills/Websuche waren nur mit simulierter KI getestet; die Codepfade für echte Haiku-5.5-Aufrufe geprüft und gehärtet. **Fehler behoben:** In der letzten Werkzeug-Runde wurden die Werkzeuge weggelassen, obwohl der Verlauf `tool_use`-Blöcke enthält (→ 400 von der API); jetzt bleiben sie definiert mit `tool_choice: none`. Ein am Ausgabelimit abgeschnittener Werkzeug-Aufruf (z. B. 500 Zeilen) brach den Chat ab; jetzt wird er nicht ausgeführt und die KI teilt auf (einmal, dann Fehler). Werkzeuge laufen nacheinander statt parallel (Schreibwerkzeuge hängen voneinander ab). Lehnt die API die Websuche ab (Konsole, Modell), läuft der Chat ohne Websuche weiter. Websuche auf `web_search_20260318`/`web_fetch_20260318` (dynamische Filterung, laut Doku für Haiku 5.5 unterstützt), Container wird über Runden weitergereicht. Kosten je API-Aufruf protokolliert (Haiku-Preisstufe >100k galt sonst fälschlich für die Summe aller Runden). `max_tokens` 64 000, bis 8 Werkzeug-Runden. **Massenanlage:** `addRows` in einer Transaktion mit Sammel-Insert (keine halben Tabellen/Dubletten bei Fehlern), Rückmeldung an die KI über übersprungene Zeilen, unbekannte Spalten und verworfene Werte; englische Tausender („1,234,567“) werden erkannt. **Smoke-Test** `npm run ai:smoke` für den Server gegen das echte Modell. Anker: `travian-ally-tool` · `3f912988-7097-813a-be0b-e9ee8831f987`.
Commits: siehe PR.
