# Entwickler-Doku

- `app/` Next.js App Router · `server.ts` Custom Node Server (Next + Socket.IO) · `worker/` Cron-Worker (eigener Container, gleiches Image)
- `lib/env.ts` validiert ENV (zod); `SYSTEMADMIN_EMAILS` wird zu Liste normalisiert.
- `prisma/` Schema, Migrationen, Seed (idempotent). `Setting` hält Admin-UI-Overrides der ENV-Defaults.
- Lokal: Postgres 16 starten, `.env` aus `.env.example` (IMPORT_CRON in Anführungszeichen, wenn per Shell gesourct), `npx prisma migrate dev`, `npm run dev`.
- Tests: `npm run ci`. DB-Integrationstests (Test-DB via Docker) folgen mit M2/M3.
- Offen: M2 ist blockiert, bis das echte map.sql-Spaltenformat verifiziert ist (Sandbox-Netz blockiert den Travian-Host).
- Produktiv-Domain: `humans-travian.com` (APP_URL=https://humans-travian.com; Reverse-Proxy/TLS auf dem VPS vor `app:3000`, WebSocket-Upgrade für `/socket.io` durchreichen).

## M2 — map.sql (Format verifiziert an echter Datei)
- 16 Spalten: `fieldId,x,y,tribe,villageId,villageName,playerId,playerName,allianceId,allianceName,population` + `region,isCapital,isCity,hasHarbor,victoryPoints` (Zusatzspalten landen in `extra` jsonb; unbekannte weitere als `colN`). `isCapital` ist plausibel (13 684 TRUE = 13 684 Spieler), `region/isCity/hasHarbor/victoryPoints` sind auf diesem Server durchgehend NULL.
- Keine Escapes in den echten Daten (Apostrophe werden vom Server ersetzt, z. B. `´`/Backtick); der Parser kann trotzdem `''` und `\'`.
- Völker auf dem Server: 1 Römer, 2 Germanen, 3 Gallier, 5 Natars (6/7/8 vorgesehen).
- Karte: -200..200, Wrap-Größe 401 (`lib/geo.ts`). `fieldId = (200-y)*401 + (x+200) + 1`.
- Allianz „Human“ hat `allianceId=36` (180 Dörfer) → empfohlen `TRAVIAN_ALLIANCE_ID=36`.
- Status (`lib/analytics.ts`): inactive ≥ INACTIVE_DAYS Snapshots ohne Zuwachs · declining bei Rückgang · stagnant 1..N-1 Tage · active sonst. Snapshot = Tagesaggregat (`PlayerDailyStat`); mehrere Importe am selben Tag überschreiben den Tageswert.
- Erstimport erzeugt keine Events. Erste „Inaktive“ gibt es frühestens nach INACTIVE_DAYS+1 Tagesständen.
- Manuell importieren: `npx tsx scripts/import-file.ts <map.sql>` (Dauer real ≈ 6 s).
- Integrationstests nutzen `TEST_DATABASE_URL` (Default `postgresql://ally:ally@localhost:5432/ally_test`, wird per `prisma migrate deploy` angelegt).
- Offen für M3: Ursprung per Dropdown aus „Meine Dörfer“ und „zuletzt gewählten Ursprung merken“ (braucht Login/PlayerLink).

## Allianz-Gruppe (eigene Gruppe)
- Tabelle `AllianceClassification(allianceId, relation, note, updatedBy)` — bewusst ohne FK, weil `Alliance` bei jedem Import neu aufgebaut wird.
- Typen: `OWN` (Eigene Allianz), `ALLIED` (Allianz), `NAP`, `NEUTRAL`, `ENEMY`. **Eigene Gruppe = OWN ∪ ALLIED** (`lib/alliance-group.ts`). Die konfigurierte `TRAVIAN_ALLIANCE_ID` / Setting `allianceId` ist implizit OWN; ein expliziter Eintrag überschreibt das.
- Überall, wo „eigene Allianz“ gemeint ist (Einladungsliste, Dorf-Umbenennungs-Beweis „Spieler ist in der eigenen Allianz“, Austritts-Markierung, Mitgliederabgleich), gilt die Gruppe, nie nur die Einzel-ID.
- Abgleich `compareMembers(groupPlayers, links)`: Mitglieder mit/ohne verifizierten Account, ausstehende Links, verifizierte Accounts außerhalb der Gruppe (`orphanLinks`, nur Markierung).
- Setzen bis zum Admin-UI: `npx tsx scripts/set-alliance-relation.ts 36 OWN` bzw. `... 7 ALLIED`.

## M3 — Auth, Rollen, Verifizierung
- **Auth:** Better Auth 1.7 (`lib/auth.ts`), Prisma-Adapter, DB-Sessions, argon2id (`@node-rs/argon2`). `.npmrc` setzt `legacy-peer-deps` (optionale Peers von better-auth kollidieren mit vite 5 aus vitest 2).
- **Registrierung nur über `/api/register`** (`lib/services/register.ts`): Better Auth `/sign-up/email` ist per Hook ohne internen Header gesperrt; Rolle/`banned` sind `input:false`. Rate-Limit: 5 pro 10 min und IP (in-memory), Better Auth selbst 5/min für Sign-in/up.
- **SYSTEMADMIN** wird bei jedem Request aus `SYSTEMADMIN_EMAILS` abgeleitet (`lib/session.ts`, `effectiveRole`); DB-Wert `SYSTEMADMIN` wird ignoriert. Weil es keinen E-Mail-Versand gibt, ließe sich die Admin-Adresse sonst vorab registrieren → **Setup-Code** (ENV `SYSTEMADMIN_SETUP_CODE`, Default `AUTH_SECRET`) ist für diese Adressen Pflicht.
- **Regeln** (`lib/permissions.ts`, getestet in `lib/permissions.test.ts` + `tests/admin.db.test.ts`): es gibt nur GUEST < MEMBER < MODERATOR < ADMIN; ADMIN hat implizit alle Rechte (keine Admin-Spalte in der Matrix) und darf jede Rolle vergeben/ändern; Nicht-Admins nur Rollen unterhalb ihres Rangs; Konten aus `SYSTEMADMIN_EMAILS` (Notzugang) sind immer ADMIN und nicht sperr-/löschbar/umstufbar; niemand sperrt/löscht sich selbst. Verstoß → `ForbiddenError` (HTTP 403-Semantik).
- **Service-Schicht** `lib/services/*`: jede Schreiboperation prüft Recht + Regel und schreibt `AuditLog`. UI-Actions (`app/admin/actions.ts`) sind dünn.
- **Verifizierung** (`lib/services/verification.ts`): Einladung (Token 24 Byte base64url, nur SHA-256 gespeichert, 7 Tage, atomar einmalig), Umbenennungs-Code `ALLY-XXXX` (Prüfung nach jedem Import im Worker/Skript), manuelle Freigabe (`members.approve`). Alle verlangen, dass der Spieler **in der eigenen Allianz-Gruppe** ist.
- **Tests:** `npm run ci` (Unit + DB-Integration); E2E: `npm run e2e` (baut, startet Server auf :3100, DB `ally_e2e`, Chromium aus `PLAYWRIGHT_BROWSERS_PATH`).
- Offen: Ursprung der Inaktiven-Suche aus „Meine Dörfer“ (M5) und „letzten Ursprung merken“; Discord-OAuth (später); Rate-Limit auf Message-Post (M4).

## UI (nach `docs/ui/screenflow.html`)
- Route-Gruppen: `app/(app)` = Sidebar-Shell (verlangt Login, Navigation nach Rechten), `app/(auth)` = zentrierte Karte (Login, Register, Invite, Claim, Forgot). Bausteine (`.card`, `.btn`, `.field`, `.pill`, `.tabs`, …) und Tokens stehen in `app/globals.css` 1:1 aus dem Screenflow; Schriften: Systemstack (Arial / Georgia für das Logo / Courier für Zahlen), keine externen Fonts (DSGVO).
- Admin: eine Seite `/admin?tab=…` (`members | rights | channels | alliances | users | audit`), sichtbare Tabs nach Recht. Server-Actions in `app/(app)/admin/actions.ts`; Zeilenaufbau des Mitglieder-Tabs in `lib/admin-members.ts` (getestet).
- Inaktive: Ursprung `?origin=village:<id>` oder `(x|y)`; zuletzt gewählter Ursprung in `User.lastOrigin`. „Eigene Dörfer“ = Dörfer der Spieler mit verifiziertem `PlayerLink`.
- E2E-Selektoren nutzen Labels/Rollen (`npm run e2e`).

## M4 — Chat
- **Zugriff** (`lib/chat/access.ts`, rein): ALLY → `chat.read` + `minReadRole`; TASKFORCE → Mitgliedschaft (ADMIN sieht alle). Schreiben zusätzlich `chat.write` (+ `minWriteRole`). Unbekannte Mindestrolle = ADMIN (fail closed). Archivierte Kanäle sind unsichtbar. Dieselbe Prüfung gilt für Seiten, API, Socket-Join und Anhangs-Auslieferung.
- **Services** `lib/services/chat.ts` (Nachrichten, Kanäle, Tags, Task-Forces), HTTP-Schicht `app/api/chat/*` + `app/api/attachments/[id]` (Fehler → 403/4xx über `lib/http.ts`). UI: `components/chat/*`, Seiten `app/(app)/chat/*`.
- **Markdown** (`lib/chat/markdown.ts`): Body bleibt Quelltext; Rendern erzeugt React-Knoten (`components/Md.tsx`), nie HTML. Nur http(s)-Links, `rel=noopener noreferrer nofollow ugc`. Koordinaten `(x|y)` (−200…200) → `/inactive?origin=…`.
- **Realtime:** `server.ts` (Socket.IO, Session-Cookie im Handshake, Join prüft Recht frisch aus der DB); Services veröffentlichen über `lib/realtime.ts` (`globalThis.__io`, weil Next-Bundle und tsx-Prozess dieselbe Instanz teilen müssen). Räume `channel:<id>`; der Client tritt allen lesbaren Kanälen bei (für Live-Zähler).
- **Suche:** GIN-Ausdrucksindex `to_tsvector('german', body)` (Migration `m4_chat_search`); Abfragen müssen denselben Ausdruck verwenden. Bewusst keine generierte Spalte (Prisma-Drift).
- **Anhänge:** `lib/chat/attachments.ts` (file-type-Sniffing, sharp, pdftoppm → Docker-Image installiert `poppler-utils`), `lib/storage.ts` (`StorageAdapter`, lokal unter `STORAGE_DIR`), Limits per ENV. Originalbilder werden ohne Metadaten neu kodiert; Thumbnail/Web als WebP. Auslieferung: `Content-Type` aus dem gespeicherten Typ, `nosniff`, `CSP: default-src 'none'; sandbox`, Text immer als Download. Orphans: Cron `40 * * * *` im Worker.
- **Rate-Limits:** Nachrichten 30/min, Uploads 20/min je Nutzer (`lib/chat/limits.ts`, in-memory).
- E2E laufen sequenziell (`01-invite` legt boss/member an, `02-chat` nutzt sie).

## M5 / Phase 2 (Gerüst)
- **Eigene Dörfer** (`lib/services/villages.ts`): Dörfer der Spieler mit verifiziertem `PlayerLink`; jede Dorf-Route/-API prüft `getOwnVillage` (fremd → 404/403).
- **Erinnerungen** (`lib/reminders.ts`): pur, läuft auch auf Leerdaten; Schwelle aus Setting `staleDays` (Default 2). „Nie aktualisiert“ zählt als veraltet.
- **KI-Schnittstellen** (`lib/ai/`): `AiClient` (classify/extract/advise), `StubAiClient`, `ScreenshotPipeline` (klassifizieren → extrahieren → gegen Spieldaten validieren → `VillageState`; niedrige Konfidenz → `needs_review`) mit Stub. `setAiClient()` tauscht die Implementierung. Cache-Idee für Empfehlungen: Hash aus Instruktionen + VillageState-Zeitstempeln.
- **Screenshot-Upload** (`/api/screenshots`): ein Weg für alle Arten, Gerät wird erkannt (keine Auswahl); gleiche Bildprüfung wie im Chat (`processUpload`), Ablage über `StorageAdapter` unter `shots/<user>/…`.
- **Spieldaten:** Schema ist versioniert (`GameDataVersion`); Import erst nach Freigabe. **Schritt 1 (Analyse der Knowledge Base) konnte nicht laufen:** `knowledgebase.legends.travian.com` und `support.travian.com` sind aus der Sandbox nicht erreichbar (CONNECT 403). Bitte Netzfreigabe oder einen Export der Seiten/Netzwerkaufrufe (HAR) liefern, dann folgt der Bericht zu Format, Abdeckung und Aktualität.

## Screenshot-Erkennung (Phase 2)
- `lib/ai/reading.ts`: einheitliches Lesungsformat (`kind`, `rows` mit `cells`/`texts`, `totals`, `fields`, `buildings`, `topBar`) + JSON-Schema für Structured Outputs; `lib/ai/prompt.ts`: Abbildung je Art; `lib/ai/claude.ts`: SDK-Aufruf (Few-Shot-Beispiele mit Prompt-Caching, `refusal`/`max_tokens` → Fehler).
- `lib/ai/validate.ts`: `assess()` = Konfidenz. Harte Prüfung ×0,45, weiche ×0,9, Unsicherheitsmeldungen ×0,93, Konsens (`agreementOf`, Felder/Gebäude als Multimenge), Deckel durch `selfRating`. Summenzeilen sind das stärkste Signal; Lagerbestände mit 1 % Toleranz.
- `lib/ai/pipeline.ts` (`VisionPipeline.process/confirm`), `lib/ai/apply.ts` (Lesung → `VillageState`, nur Dörfer des Kontos; Zuordnung per Koordinaten oder Dorfname). `VILLAGE_TROOPS_PRESENT` und `BATTLE_REPORT` werden gelesen und gespeichert, aber noch nicht in den Dorfzustand übernommen.
- Lernmodus: `VisionExample` (Bild + Gold-Lesung, je Art max. 30), `VisionAlias` (Emojis/Kürzel → Bedeutung, `scripts/vision-alias.ts`). ENV: `VISION_PASSES`, `VISION_AUTO_ACCEPT`, `VISION_LEARNING_MIN`, `ANTHROPIC_MODEL`.
- Muster: `tests/fixtures/screenshots/*.png` + `.gold.json`; `npx tsx scripts/eval-vision.ts` misst die Trefferquote (API-Key nötig). Neue Art/Layout: Muster + Gold ablegen, Prompt-Abschnitt und ggf. Prüfung ergänzen.
- Beobachtungen: Desktop-Produktionstabelle zeigt Getreide brutto, Seitenleiste/Mobil netto; Schmiede „-“ = nicht verfügbar (null), in Truppen-/Hospitaltabellen = 0; Koordinaten teils mit Unicode-Minus.

## Tag-Typen
`TagType` (multi, required, forTaskforces, sortOrder) ↔ `ChannelTagType` (n:m zu Allianz-Kanälen); `Tag.tagTypeId` (Name nur je Typ eindeutig, Löschen des Typs mit Tags per `Restrict` gesperrt). `postMessage` validiert über `validateTags`: Tag bekannt, Typ im Kanal angeboten (`offeredTagTypes`; Task-Force-Kanäle zusätzlich alle Typen mit `forTaskforces`), Einzelauswahl max. ein Tag, Pflicht-Typen belegt. Migration `tag_types` überführt bestehende Tags in den Typ „Kategorie“ und weist ihn allen Allianz-Kanälen zu. Recht: `tags.manage`.

## Allianz-Schedule
`CallTemplate` (Art, Text, Standardkanal) und `AllianceCall` (Ziel aus `Village`/`Player` per Koordinate, `template` als Snapshot, Status draft|scheduled|sending|sent|cancelled). `lib/services/schedule.ts`: `createCall`, `sendCall`, `dispatchDueCalls` (von `server.ts` alle 30 s; Claim per `updateMany status→sending` verhindert Doppelversand), `renderCall` (Platzhalter, Link = `APP_URL/players/<id>`), `berlinToDate` (Eingabe Europe/Berlin → UTC). Posten geschieht im Server-Prozess, damit Socket.IO live zustellt. Rechte `schedule.view` (Member+), `schedule.manage` (Admin), Migration `schedule`. Der Autor der Kanalnachricht ist der Ersteller des Calls.

## Task-Force-Rollen und Einladungen
`TaskforceMember.role` = founder | lead | member | reader (Migration setzt den Ersteller auf founder); `TaskforceInvite` (pending|accepted|declined|revoked) – `createTaskforce(memberIds)` erzeugt Einladungen statt Mitgliedschaften. `ChatCtx.taskforceRoles` steuert `canWriteChannel` (Leser schreiben nicht; Admins immer). Services: `inviteToTaskforce`, `respondTaskforceInvite`, `revokeTaskforceInvite`, `setTaskforceRole` (nur Gründer/Admin), `removeTaskforceMember` (Lead entfernt keine Leads, Gründer nie, Selbst-Verlassen erlaubt), `archiveTaskforce` (nur Gründer/Admin). `addTaskforceMember` bleibt als Direktzuweisung für Verwalter/Tests.

## Messenger
Tabellen `DmThread` (ein Thread je Paar via `pairKey`), `DmMessage`, `DmRead`, `Broadcast`, `BroadcastRecipient`; Service `lib/services/messenger.ts` (`getOrCreateThread`, `sendDm`, `listThreads`, `readThread`, `sendBroadcast`, `listInbox`, `listSent`, `unreadCounts`). Erreichbar = aktives Konto, kein Gast. Rechte `messenger.use` (Member+), `messenger.broadcast` (Moderator+). Live über persönlichen Socket-Raum `user:<id>` (`publishUser("messenger:new")`, Beitritt beim Verbinden in `server.ts`); der Client (`MessengerLive`) lädt die Seite neu. DMs sind Klartext (kein Markdown, keine Anhänge) und liegen unverschlüsselt in der DB – Admins mit DB-Zugriff können sie technisch lesen (im Onboarding erwähnen). Migration `messenger`.

## Dateiablage
`StorageAdapter` (`lib/storage.ts`): lokal unter `STORAGE_DIR` (Docker-Volume `/app/storage`, im Backup enthalten), austauschbar gegen S3/MinIO. Screenshots: nur WebP (q88, max. 2600 px, ohne Metadaten) + 400-px-Vorschau, das Original wird nicht gespeichert (`lib/screenshots.ts`); Auslieferung über `/api/screenshots/<id>/file` nur an Uploader/Admin. Aufbewahrung: Worker-Cron 03:20 `purgeOldScreenshots` (`SCREENSHOT_RETENTION_DAYS`, Lern-Beispiele bleiben). Seite `/files` = „Meine Bilder & Dateien“ (löschen inkl. Beispiele). Vision-API: Structured-Output-Schema ohne Union-Typen (Limit 16) – Wire-Format `apiSchema`/`readingJsonSchema`, Umwandlung `apiToReading`/`readingToApi` in `lib/ai/reading.ts`.

## Spieldaten aus der Legends-Wissensdatenbank
Die Seite `knowledgebase.legends.travian.com` ist eine React-SPA; ihre Daten stecken als Literale in `main.js` (Routen: nur `buildings`, `buildings/:gid`, `items` – **keine Truppen**). `lib/gamedata/kb.ts` liest sie mit einem eigenen strikten Literal-Parser (nichts wird ausgeführt) und wandelt: 49 Gebäude (gid), Stufen (Kosten r1–r4, Bauzeit, Kulturpunkte, Einwohner/Versorgung, Effekte), Voraussetzungen (inkl. `Tribe`-Beschränkung), Namen (DE/EN) und Völker-IDs (1 Römer, 2 Germanen, 3 Gallier, 4 Natur, 5 Natars, 6 Ägypter, 7 Hunnen, 8 Spartaner, 9 Wikinger – wie in map.sql). Bauzeiten sind in der Quelle Basiswerte (Hauptgebäude Stufe 1, Speed 1); die Umrechnung auf die Welt-Geschwindigkeit nutzt die Formel der Quelle `10·round(t/speed/10)`, der Hauptgebäude-Faktor (0,964^(Stufe−1)) kommt bei der Anzeige je Dorf. Import: `npx tsx scripts/import-kb.ts <main.js> [--dry-run]` mit Welt-Prüfung (`lib/world-profile.ts`). Ändert sich die Seitenstruktur, bricht der Parser mit klarer Meldung ab.

## Einheitennamen (Support-Artikel)
Quelle: Help Center „Infantry and Cavalry Units comparison table“ (`support.travian.com/en/articles/187-…`, serverseitig gerendert, 7 Tabellen = Völker in map.sql-ID-Reihenfolge-unabhängig über die Überschrift erkannt). `lib/gamedata/units.ts` liest **nur die Namen** (Spaltenköpfe = Einheitenplatz 1…6 in Spielreihenfolge; Spalten mit Klammerzusatz wie „Legionnaire (Northern Legends)“ sind Varianten ohne Platz). Seit 2026-10-19 werden auch die **Werte** gelesen (`parseUnitStats`): Der Artikel nennt sie für Schmiede/Kaserne/Stall Stufe 20; Grundwerte werden zurückgerechnet (Schmiede `v(l)=b+(b+300u/7)(1.007^l−1)`, Ausbildung `t(l)=t1·0.9^(l−1)`, Zeiten auf 10 s gerundet). Achtung: Zeile „Crop upkeep“ = Geschwindigkeit, „Capacity“ = Getreideverbrauch (im Artikel vertauscht beschriftet). Verifiziert am Legionär (40/35/50, 1600 s). Plätze 7–10 (Belagerung, Häuptling, Siedler) stehen nicht im Artikel → bleiben „Einheit N“. Tabelle `UnitName(tribeVid, slot, nameEn, nameDe)`; `nameUnits()` in `lib/ai/apply.ts` setzt Namen über das Volk des Dorfbesitzers (`Player.tribe` = Volk-ID, Annahme: gleiche IDs wie in der Wissensdatenbank – beim ersten Import prüfen). Import: `npx tsx scripts/import-unit-names.ts <en.html> [de.html] [--dry-run]`.
Deutsche Namen und Plätze 7–10 pflegt man händisch: `--template namen.json` erzeugt eine Vorlage (Vorlage mit den bekannten Namen: `docs/unit-names.template.json`; verifiziert aus eigenen Spiel-Screenshots: Römer 1/2, Gallier 1/3/5), ausgefüllt wieder einlesen mit `--overrides namen.json`. Englische Namen dürfen der Quelle nicht widersprechen; neue Plätze brauchen `en`.

## i18n
- Quelle: `lib/i18n/en/<ns>.ts`; `lib/i18n/de/<ns>.ts` ist mit `Record<keyof typeof en, string>` typgleich. Neuer Text = Schlüssel `<ns>.<bereich>.<name>` in beiden Dateien. Platzhalter `{name}`; Plural über getrennte Schlüssel.
- Server: `const {{ t, locale }} = await getT()`; Client: `useT()`/`useLocale()` (Provider im Root-Layout). Fehler: `throw new XError("err.…", params)`, Anzeige `localizeError(e, locale)`.
- Neue Sprache: Ordner `lib/i18n/<code>/` kopieren, in `LOCALES`/`INTL_TAG`/`LOCALE_NAMES` (lib/i18n/index.ts) eintragen.

## Vorteile je Stufe und Speicher
- `BuildingLevel.effects` (JSON) enthält die Quell-Schlüssel (z. B. `production1`, `productionBoost1`, `storageWarehouse`, `trainingTimeStable`, `traps`). `lib/gamedata/effects.ts` ordnet jedem Schlüssel Art (rate/capacity/count/seconds/bonus/timeFactor), Gruppe und Richtung zu; Anzeige und KI-Kontext nutzen dieselben Formatierer. Neuer Schlüssel in der Quelle: dort eintragen + `overview.fx.<id>` in en/de (unbekannte Schlüssel erscheinen sonst als Zahl).
- Speicher: `storage()` (lokal) für Chat-Dateien, `screenshotStorage()` für Screenshots (S3 + lokaler Fallback beim Lesen/Löschen). Kontingent in `lib/quota.ts` (zählt `sizeBytes` ohne Thumbnails von Chat-Dateien).

## Screenshot-Dateien: Lebenszyklus
Upload (WebP, S3 Pflicht in Produktion) → Auslese → bei Auto-Übernahme sofort löschen; bei manueller Bestätigung bleibt das Bild als `VisionExample` (max. 30 je Art, `KEEP_EXAMPLES_PER_KIND`) und wird freigegeben, sobald es herausfällt. `removedAt` markiert gelöschte Dateien; die 30-Tage-Aufbewahrung (`purgeOldScreenshots`) löscht weiterhin alles Übrige.

## Erwähnungen & Antworten
`lib/chat/mentions.ts` (Regex/Handle) wird von Markdown (Hervorhebung), Client (Autovervollständigung) und Server (`syncMentions`) genutzt. Handle = Name klein, Leerzeichen → `_`. `Mention` ist pro Nachricht eindeutig je Nutzer. Antworten: `Message.replyToId`, Flattening auf die Hauptnachricht in `postMessage`.


## Navigation (Seitenleiste)
`app/(app)/layout.tsx` baut die Punkte serverseitig (`NavItem.children` = Untermenü, `group` = Zwischenüberschrift). `components/SideNav.tsx` (`NavList`, auch im Mobilmenü) klappt ein Untermenü auf, wenn der Punkt oder ein Kind aktiv ist (`activeChild`: Query-Kinder exakt, sonst erstes Kind als Standard). `useSearchParams` steht in einer eigenen Suspense-Grenze – ohne sie blieben Weiterleitungen von Server-Actions auf derselben Seite hängen. Kein `loading.tsx` unter `/villages/[id]` (gleicher Effekt + 404 käme als 200); Ladeanzeige über `useLinkStatus`. Admin-Reiter zentral in `lib/adminTabs.ts`.

## E-Mail-Bestätigung
Better Auth `emailVerification` (sendOnSignUp, 24 h, Auto-Login nach Bestätigung). Der Versand und das Kriterium hängen an `mailEnabled()` (SMTP_HOST gesetzt): `actorRole(..., requireEmail)` liefert `UNVERIFIED` für unbestätigte Konten (Notzugang ausgenommen) → Layout leitet auf `/claim` (Karte „E-Mail-Adresse bestätigen“ + erneut senden, 3×/15 min). Migration `email_verified_existing` markiert Bestandskonten als bestätigt.

## Image-Größe und Geheimnisse
`.dockerignore` schließt `backups/`, `storage/`, `.env*` (außer `.env.example`), Logs und Testberichte aus – vorher landeten DB-Dumps und `.env`-Kopien im Image. Nach `next build` wird `.next/cache` entfernt. `deploy.sh` führt vor dem Build `docker builder prune -af` und `docker image prune -f` aus (nächster Build lädt npm-Pakete neu, dafür kein Platzproblem) und nach erfolgreichem Start `docker image prune -af` – betrifft alle ungenutzten Images des Servers, laufende Container nie.

## KI-Vorschläge (Advisor)
- `lib/ai/situation.ts` baut das Lagebild nur aus eigenen Daten (alle Abfragen mit `userId` der Sitzung); `situationHash` ohne Datenalter und frühere Vorschläge.
- `lib/ai/advice.ts`: fester englischer System-Prompt (gecacht), Ausgabesprache im Nutzer-Teil, Structured Outputs + zod-Prüfung. Modell `ANTHROPIC_MODEL` oder Haiku 5.5, `effort: medium`.
- `lib/services/advice.ts`: Freigabe (`gate`): Recht, API-Key, Budget, 1×/Tag (GAME_TIMEZONE), Hash, Fehlerlimit; Sperre gegen Doppelklick (In-Memory, synchron gesetzt). Neuer Lauf ersetzt offene Vorschläge (`replaced`).
- `lib/ai/usage.ts`: Listenpreise (Stand 2026-10-25, platform.claude.com/docs/en/about-claude/pricing; Haiku 5.5 zweistufig > 100k Prompt), unbekanntes Modell = Opus-Preise. `monthSpend` = KI × Kurs + S3 über Inklusiv-Volumen. Einstellungen in `Setting` (`aiBudgetEur`, `usdEur`, `s3IncludedTb`, `s3ExtraPerTbEur`, `costPricesCheckedAt`).
- Bilderkennung zählt ins Budget, wird bei erreichtem Budget aber nicht gesperrt.

## Incidents
`lib/incidents.ts` (rein: Kampfbericht-Lesung → Entwurf, Spalten → Einheiten, Eingaben), `lib/services/incidents.ts` (Anlegen nur für eigene Dörfer mit `incidents.report`, Sicht fremder nur mit `incidents.view`, Aktionen nur Besitzer per `WHERE id AND userId`). Truppenkorrektur über Einheitenplatz (DE/EN-Namen aus `UnitName`). Lagebewertung = `runAdvice(..., incidentId)`: eigener Trigger, einmal je Incident, ohne Tages-/Hash-Sperre; Tageslauf prüft nur Läufe mit `trigger = daily`.

## Gedächtnis (Volltextsuche, `lib/services/memory.ts`)
- Zugriff auf `MemoryDoc` **nur** über `withUserScope(db, userId, fn)`: Transaktion mit `SET LOCAL ROLE ally_memory` + `set_config('app.user_id', …, true)`. Policies: lesen eigene oder `scope = 'global'`, schreiben/ändern/löschen nur eigene `scope = 'user'`. CHECK-Constraint koppelt `scope` und `ownerId`.
- Zusätzlich filtert jede Abfrage selbst, geklammert und vor `LIMIT`: `WHERE ("ownerId" = $1 OR "scope" = 'global') AND tsv @@ q`.
- Globale Einträge (Wissen) nur über einen Wartungspfad ohne Nutzer-Scope (Superuser) anlegen – bisher keine.
- `orQuery` baut aus Begriffen eine `websearch_to_tsquery`-ODER-Suche ohne Sonderzeichen.

## Hilfeseite
`app/help/page.tsx` (außerhalb der Route-Gruppen, kein Login), Inhalt `lib/help.ts` (Bereiche, Punkte, Quicklinks) + `lib/i18n/*/help.ts` (`help.<id mit _>.t/.b`; Zeilen mit „• “ = Liste, Leerzeile = Absatz). Interaktiv: `components/HelpBrowser.tsx`. Login-Rücksprung: `/login?next=` → `safeNext` erlaubt nur interne Pfade.
PDF-Übersicht: `app/help/pdf/route.ts` liefert `public/help/overview.<de|en>.pdf` (inline, ohne Login; `?lang=` oder UI-Sprache). Quelle (HTML + Screenshots) liegt nicht im Repo; neu erzeugen = HTML mit Playwright `page.pdf` drucken.
Videos: erst `npm run e2e` (setzt Testdaten zurück), dann `npm run help:videos` (`playwright.help.config.ts`, `e2e-help/record.spec.ts`, schreibt `public/help/<bereich>.<de|en>.webm` – je Sprache eine Aufnahme, die Seite wählt nach UI-Sprache, sonst Englisch), danach verkleinern: `ffmpeg -i x.webm -c:v libvpx-vp9 -crf 40 -b:v 0 -an y.webm`. Im Cloud-Container braucht die Aufnahme ein Browser-Verzeichnis mit `ffmpeg-1013/ffmpeg-linux` → System-ffmpeg (`PLAYWRIGHT_BROWSERS_PATH`).

## Calls aus Incidents
`lib/services/schedule.ts`: `incidentCallRoles`/`setIncidentCallRole` (Setting `incidentCall:<kind>` = GUEST|MEMBER|MODERATOR), `allowedIncidentKinds(actor)` (mit `schedule.manage` alle), `createIncidentCall` → `createCallUnchecked` (gemeinsamer Kern mit `createCall`, Audit mit `source: incident`, sofort gesendet). `requestHelp(…, kind)` in `lib/services/incidents.ts` wählt Call oder Nachricht.

## Call-Vorlagen zweisprachig
`CallTemplate.body` (Haupttext) + `bodyEn` (englisch, leer = Haupttext); beim Anlegen kopiert in `AllianceCall.template`/`templateEn`. `renderCall(c, url, locale)` nimmt bei `en` die englische Fassung. Kanal-Nachricht: Sprache des Absenders; Direktnachrichten und Rundmails: Sprache des Empfängers. Migration `20261029120000_call_template_en` ergänzt die englischen Texte der Standardvorlagen nur, wenn deren Text unverändert ist.

## Truppen: Heimatdorf-Regel und manuelle Angaben
Jede Einheit zählt nur in ihrem Heimatdorf (`VillageState.troops`: inVillage/away/support). Fremde Unterstützung steht nur in `troopDetail.foreign` und geht in keine Summe ein; die Einheiten-Box der Rohstofffeld-Ansicht (`unit:`-Zeilen) wird nicht übernommen. Manuelle Angaben „eigene Truppen in Dorf X“: `TroopPlacement` (`lib/services/troopPlacements.ts`), unabhängig von Screenshots, Info zum Standort (nicht zusätzlich gezählt). Nicht unterstützte Screenshot-Arten: `UNSUPPORTED_KINDS` in `lib/ai/reading.ts` (erkennen, nicht übernehmen, keine Lern-Beispiele).

## Admin-Navigation und Datenstand
`adminNav(can)` liefert die Einträge für Seitenleiste und Reiter (eine Quelle). Zeitstempel: `resourcesAt` = Rohstoffe inkl. Rohstofffelder, `buildingsAt` = nur Dorfzentrum/manuelle Gebäude, `troopsAt` = Truppen. `fieldsMaxed(fields, extra)`: 18 Felder ≥ 10 und `extra.isCapital` nicht wahr → Rohstoff-Erinnerung entfällt.

## Kalender, System-Call, Messenger, Spieldaten-Abgleich (02.11.)
- Calls: `createCall` erlaubt ohne `schedule.manage` die per Setting `incidentCall:<typ>` freigegebenen Typen (Kanal laut Vorlage); `requireControl` = Verwalter oder Ersteller. `repeat`/`repeatUntil`: nach dem Senden legt `scheduleNext` den nächsten Termin an. `remindMin`: `sendReminders` (läuft mit `dispatchDueCalls`) postet einmal „⏰ in X Min.“.
- `ALERT` = System-Call „Angriff melden“, gesendet von `createIncident` über `sendIncidentAlert`, wenn `alertWorthy(answers)`; `Incident.alertCallId`. Belagerung = Plätze 7–9 (`hasSiege`).
- Messenger: `DmBlock` (Empfänger blockiert Absender), `User.dmMail` + `DmRead.mailedAt` (Mail-Hinweis ≤ 1×/h je Thread, ohne Inhalt), `pruneOldDirectMessages` (Worker 03:35, `DM_RETENTION_DAYS`).
- `lib/gamedata/refresh.ts`: robots.txt → Startseite → main.js; Hash gleich = „unchanged“, sonst Datei nach `storage/gamedata/kb-<hash>.js`, Diff gegen `kb-latest.json`, Bericht im Setting `gamedata:refresh`. Kein Import.
- Chat-Löschen leert `Message.body`.

## Beta-Feedback
`FeedbackThread` (path, selector, label, status) + `FeedbackComment`; Service `lib/services/feedback.ts` (`canFeedback` = `User.betaTester` oder `roles.assign`), API `app/api/feedback` (GET Liste/Export, POST neu) und `app/api/feedback/[id]` (POST Antwort, PATCH Status). Client `components/BetaFeedback.tsx` (im App-Layout nur für Berechtigte), Ziel-Berechnung `lib/feedback-target.ts`: Seite = Pfad + seitenbestimmende Parameter (`tab`, `c`, `t` …), Element = CSS-Pfad bis zur nächsten stabilen, eindeutigen id (React-ids mit `:` werden übersprungen). Ändert sich das Layout, findet der Pfad das Element evtl. nicht mehr – das `label` (Tag + Text) bleibt zur Orientierung im Export.

## Sprachen (en/de/fr)
Neue Sprache: Ordner `lib/i18n/<code>/` mit denselben Dateien wie `en` (`Record<keyof typeof en, string>`), in `lib/i18n/index.ts` (`LOCALES`, `LOCALE_NAMES`, `INTL_TAG`, `DICTS`) eintragen; `i18n.test.ts` prüft Schlüssel und Platzhalter. Stellen mit Sonderlogik: Spieldaten-Namen (`lib/gamedata/names.ts`, `unit-labels.ts`: alles außer `de` → englische Namen), KI-Ausgabesprache (`lib/ai/advice.ts`), Call-Vorlagen (`renderCall`: außer `de` → `templateEn`). Hilfe-Videos: `public/help/<name>.<code>.mp4`, Fallback Englisch.

## Push-Benachrichtigungen, PWA, Android-App
- Versand: `lib/notify/push.ts` (`pushToUsers`, VAPID aus ENV; Tests setzen mit `setPushSender` einen eigenen Versand). Einstellungen/Standards: `lib/notify/prefs.ts` (Schlüssel `dm`, `mention`, `broadcast`, `alert`, `ch:<channelId>`). Empfänger-Logik: `lib/services/notify.ts` – `notifyChannelMessage` prüft Leserecht (`canReadChannel`), Reihenfolge Alarm > Erwähnung > Kanal; `notifyUsers` für Persönliches. Aufrufe immer per `fireAndForget` – Push darf Senden nie blockieren oder scheitern lassen.
- Service Worker `public/sw.js` wird im Root-Layout registriert (`SwRegister`, nur https). Kein Caching von Inhalten (personenbezogen, live).
- Seite `/app` (Einrichtung PWA + Push + Auswahl), `/account/notifications` leitet dorthin. Android-APK (TWA) ruht (Entscheidung 13.11.): `scripts/build-apk.sh`, `twa/` und `/.well-known/assetlinks.json` bleiben; für einen Download müsste wieder eine Route ergänzt werden. Signaturschlüssel dann nie wechseln.

## KI-Chat, Incident-Klärung, RAG (13.11.)
- Modell-Schicht `lib/ai/chat.ts`: `ChatLlm` (Claude über SDK, Haiku 5.5 bzw. `ANTHROPIC_MODEL`; Tests: `setChatLlm`), feste Prompts `CHAT_SYSTEM` (gecacht) und `CLARIFY_SYSTEM` (strukturierte Ausgabe `clarifyJsonSchema`). Nutzer-Systemprompt als zweiter System-Block, ausdrücklich „als Daten“.
- Dienst `lib/services/aichat.ts`: Chats (`AiChat`, `AiChatMessage`), `sendChatMessage` (Lagebild `buildSituation` + `searchMemoryHybrid` in der letzten Nutzernachricht, Verlauf 20), `/`-Befehle (`parseSlash`, keine freie KI-Antwort), `startIncident`/`clarify`/`finishClarification`. Gates: Recht `ai.advice` (Klärung: `incidents.report`), `chatGate` (Schlüssel, Monatsbudget, `AI_CHAT_DAILY`); die Klärung fällt bei Sperre auf Regeln zurück (`missingParams`, `normalizeParam`).
- Incident-Typen und Parameter: `INCIDENT_TYPES` in `lib/incidents.ts` (Reihenfolge = Fragen). Neuer Typ = Eintrag dort + `incidents.type.*` und `aichat.q.*` in en/de/fr + Bedeutung in `PARAM_HELP`. `finalizeIncident` (`lib/services/incidents.ts`) leitet `answers` ab, setzt den Bedrohungsmodus (nur defense/scouted/village_lost/oasis), indexiert und löst ggf. „Angriff melden“ aus. Das alte Formular ist entfallen; `createIncident` bleibt als API.
- Gedächtnis: `upsertMemory` bettet nach jedem Schreiben ein (`lib/ai/embed.ts`, Voyage; Tests: `setEmbedder`), Änderung setzt das Embedding zurück. `searchMemoryHybrid`: Volltext (OR über Wörter) + Vektor (Kosinus in Node über ≤ 2000 eigene/globale Einträge desselben Modells, Schwelle 0,3), RRF. Kein pgvector nötig; bei sehr vielen Einträgen später pgvector (`pgvector/pgvector:pg16`) erwägen.

## Chat-Streaming und Werkzeuge
- `ClaudeChatLlm.complete` streamt (`messages.stream`, `onText`) und führt eine Werkzeug-Schleife: Antwort samt Thinking-Blöcken unverändert zurück, alle `tool_result` in einer Nutzer-Nachricht, max. `MAX_TOOL_ROUNDS`. Werkzeuge: `lib/ai/tools.ts` (`CHAT_TOOLS`, `runChatTool`, Eingaben per zod geprüft, Fehler als `is_error`).
- Route `app/api/ai/chat/route.ts` liefert NDJSON (`text`/`tool`/`done`/`error`), Header `x-accel-buffering: no` (nginx/Plesk puffert sonst). Client `components/AiChat.tsx` liest den Stream und lädt danach per `router.refresh()` den gespeicherten Stand.
- Verlustwert: `UnitName.costTotal` × Anzahl (Held/fehlende Kosten → `unknown`). Volk des Angreifers aus `Player.tribe` (map.sql).

## Wissen (LLM-Wiki) und Skills (18.11.)
- Modelle `KnowledgeTable` / `KnowledgeColumn` / `KnowledgeRow` (Zellen als JSON je Spalten-id) / `KnowledgeDoc` (frei oder an Zeile+MD-Spalte, eindeutig je `rowId, columnId`) / `AiSkill` (`tableIds`), `AiChat.skillId`. Dienst `lib/services/knowledge.ts` (Rechte: Besitzer bei privat/vorgeschlagen, `knowledge.manage` bei Allianz; Limits in `LIMITS`), `lib/services/skills.ts` (`skillContext` → zweiter System-Block).
- Gedächtnis: `kb_table`, `kb_row`, `kb_doc` in `MemoryDoc`. Wissen schreibt direkt (ohne RLS-Rolle, App-Verbindung ist Superuser): privat → `ownerId` = Besitzer, Allianz → `scope = global`. Gelesen wird weiter nur über die RLS-geschützte Suche.
- KI-Werkzeuge in `lib/ai/tools.ts` (Fachfehler → `is_error`-Ergebnis statt Abbruch), Websuche über `webTools()` (`web_search_20260318`, `web_fetch_20260318`, dynamische Filterung); `ClaudeChatLlm` setzt bei `pause_turn` fort und zählt `server_tool_use.web_search_requests` (`TokenUsage.web_searches`, 0,01 $ je Suche).
- Werkzeug-Schleife (`ClaudeChatLlm.complete`, Stand 10.12.): bis `MAX_TOOL_ROUNDS` (8) Runden; in der letzten bleiben die Werkzeuge definiert mit `tool_choice: none` (sonst 400, weil der Verlauf `tool_use` enthält). Aufrufe einer Antwort laufen **nacheinander**. `stop_reason: max_tokens` mit Werkzeug-Aufruf → nicht ausführen, `is_error`-Ergebnis `TRUNCATED_TOOL_CALL` (KI teilt auf), beim zweiten Mal `err.aichat.truncated`. 400 in Runde 0 mit Server-Werkzeugen → einmal ohne Websuche (Log `[ai] Server-Werkzeuge abgelehnt`). `res.container.id` wird in Folgerunden mitgegeben (Code-Container der dynamischen Filterung). `LlmResult.rounds` = Verbrauch je Aufruf → `recordUsage` je Runde (Haiku-Preisstufe hängt an der Prompt-Länge des einzelnen Aufrufs). Chat-`max_tokens` 64 000 (Streaming; Massen-Zeilen inkl. Thinking).
- `addRows`: eine Transaktion, `createManyAndReturn` + `createMany` (MD-Seiten), dann Einbetten außerhalb. Optionaler `AddRowsReport` (übersprungene Zeilen, unbekannte Spalten, verworfene Werte) → Text für die KI (`describeAddRows`).
- Smoke-Test gegen das echte Modell: `scripts/ai-smoke.ts` (`npm run ai:smoke`), Wegwerf-Nutzer `ai-smoke-…`, Schritte web/table/read/update/doc/skill, prüft das Ergebnis in der DB, räumt auf; Exit-Code 1 bei Fehlern. Nicht Teil von `npm run ci` (kostet Geld, braucht Key).
