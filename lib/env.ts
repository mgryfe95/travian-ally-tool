import { z } from "zod";
import { parseIdList } from "./ids";

const emptyToUndefined = (v: unknown) => (v === "" ? undefined : v);

const schema = z.object({
  DATABASE_URL: z.string().min(1),
  APP_URL: z.string().url().default("http://localhost:3000"),
  AUTH_SECRET: z.string().min(1),
  SYSTEMADMIN_EMAILS: z.string().default(""),
  TRAVIAN_SERVER_URL: z.string().url(),
  /** Eine oder mehrere Allianz-IDs, kommagetrennt (z. B. `36,7`). Alle gelten implizit als „Eigene Allianz“; weitere pflegt der Admin im UI. */
  TRAVIAN_ALLIANCE_ID: z.string().default(""),
  /** Zusätzlicher Abruf-Takt (cron); leer = aus. Standard: nur täglich zur `MAP_RELEASE_TIME`. */
  /** Stündlicher Abruf (Standard „7 * * * *“): Travian aktualisiert map.sql auch tagsüber; unveränderte Dateien werden per Hash übersprungen. „off“ = aus. */
  IMPORT_CRON: z.preprocess(emptyToUndefined, z.string().default("7 * * * *")),
  /** Halbjährlicher Spieldaten-Abgleich (Diff-Bericht, kein Import), z. B. "15 4 1 1,7 *"; leer = aus – erst nach Erlaubnis von Travian Games einschalten */
  GAMEDATA_REFRESH_CRON: z.string().default(""),
  INACTIVE_DAYS: z.coerce.number().int().positive().default(3),
  /** Code, der zum Registrieren eines SYSTEMADMIN_EMAILS-Kontos nötig ist (Default: AUTH_SECRET). Verhindert, dass Fremde die Admin-Adresse vorab belegen. */
  SYSTEMADMIN_SETUP_CODE: z.preprocess(emptyToUndefined, z.string().min(8).optional()),
  /** Better-Auth-Rate-Limit für Sign-in/Sign-up pro Minute und IP (E2E erhöht es). */
  AUTH_RATE_LIMIT_PER_MIN: z.coerce.number().int().positive().default(5),
  /** SMTP für Passwort-Reset; ohne SMTP_HOST ist der Versand aus (die Seite /forgot zeigt dann einen Hinweis). */
  SMTP_HOST: z.preprocess(emptyToUndefined, z.string().optional()),
  SMTP_PORT: z.coerce.number().int().positive().default(587),
  SMTP_SECURE: z.preprocess((v) => v === "true" || v === "1", z.boolean()).default(false),
  SMTP_USER: z.preprocess(emptyToUndefined, z.string().optional()),
  SMTP_PASS: z.preprocess(emptyToUndefined, z.string().optional()),
  SMTP_FROM: z.string().default("Ally Tool <noreply@localhost>"),
  /** Travian veröffentlicht map.sql täglich zwischen 23:55 und 0:05 Serverzeit; der Worker holt sie kurz danach (+5 und +15 Min. als Nachversuch). */
  MAP_RELEASE_TIME: z.string().regex(/^\d{1,2}:\d{2}$/).default("00:10"),
  /** Zeitzone der Spielserver-Uhr (für Release-Zeit und Hinweise). */
  GAME_TIMEZONE: z.string().default("Etc/GMT-1"),
  /** Schreibfenster der Ingame-Nachrichten ({server}, {id}, {name}); Standard siehe lib/igm.ts. */
  IGM_WRITE_URL: z.string().default("{server}/messages/write?to={id}"),
  STORAGE_DIR: z.string().default("./storage"),
  /** Speicherplatz je Nutzer für Screenshots + Chat-Dateien in MB (0 = unbegrenzt). */
  USER_QUOTA_MB: z.coerce.number().min(0).default(50),
  /** Screenshots in einem eigenen S3-Bucket (AWS, MinIO, Hetzner, Backblaze …). Ohne S3_BUCKET_SCREENSHOTS bleibt alles lokal. */
  S3_BUCKET_SCREENSHOTS: z.preprocess(emptyToUndefined, z.string().optional()),
  S3_ENDPOINT: z.preprocess(emptyToUndefined, z.string().url().optional()),
  S3_REGION: z.string().default("us-east-1"),
  /** Nur für Entwicklung/E2E: Screenshots lokal statt in S3 erlauben. Im Produktivbetrieb ist S3 Pflicht. */
  ALLOW_LOCAL_SCREENSHOTS: z.preprocess((v) => v === "true" || v === "1", z.boolean()).default(false),
  S3_ACCESS_KEY_ID: z.preprocess(emptyToUndefined, z.string().optional()),
  S3_SECRET_ACCESS_KEY: z.preprocess(emptyToUndefined, z.string().optional()),
  S3_FORCE_PATH_STYLE: z.preprocess((v) => v === "true" || v === "1", z.boolean()).default(false),
  UPLOAD_MAX_IMAGE_MB: z.coerce.number().positive().default(10),
  UPLOAD_MAX_FILE_MB: z.coerce.number().positive().default(20),
  UPLOAD_MAX_FILES: z.coerce.number().int().positive().default(10),
  /** Obergrenze eigener Direktnachrichten je Nutzer; ältere werden täglich gelöscht (0 = unbegrenzt). */
  DM_MAX_PER_USER: z.coerce.number().int().min(0).default(10000),
  /** Direktnachrichten älter als so viele Tage löschen (0 = aus) */
  DM_RETENTION_DAYS: z.coerce.number().int().min(0).default(0),
  /** Screenshots werden nach so vielen Tagen samt Datei gelöscht (außer als Lern-Beispiel genutzte). 0 = nie. */
  SCREENSHOT_RETENTION_DAYS: z.coerce.number().int().min(0).default(30),
  /** Spielversion der Welt (Spieldaten-Import nur für genau diese Version). */
  GAME_VERSION: z.string().min(2).default("legends"),
  /** Server-Geschwindigkeit; Standard: aus dem Host der TRAVIAN_SERVER_URL (x1, x2 …). */
  GAME_SPEED: z.preprocess(emptyToUndefined, z.coerce.number().int().positive().optional()),
  /** Web-Push (VAPID). Ohne beide Schlüssel ist Push aus. Erzeugen: `npx web-push generate-vapid-keys`. */
  VAPID_PUBLIC_KEY: z.preprocess(emptyToUndefined, z.string().optional()),
  VAPID_PRIVATE_KEY: z.preprocess(emptyToUndefined, z.string().optional()),
  /** Kontakt für Push-Dienste (mailto: oder https:) */
  VAPID_SUBJECT: z.string().default("mailto:admin@localhost"),
  /** Android-App (TWA): Paketname und SHA-256-Fingerabdrücke des Signaturschlüssels (kommagetrennt) für /.well-known/assetlinks.json */
  TWA_PACKAGE: z.string().default("de.ryfe.allytool"),
  TWA_SHA256: z.string().default(""),
  /** Embeddings für die semantische Suche (RAG) über Voyage AI; ohne Schlüssel nur Volltextsuche. */
  VOYAGE_API_KEY: z.preprocess(emptyToUndefined, z.string().optional()),
  EMBED_MODEL: z.string().default("voyage-3.5-lite"),
  /** Websuche/-abruf für den KI-Chat (Anthropic-Server-Werkzeuge, 10 $ je 1000 Suchen; in der Anthropic-Konsole erlaubt sein) */
  AI_WEB_TOOLS: z.preprocess((v) => v === undefined || v === "" ? true : v === "true" || v === "1", z.boolean()),
  /** KI-Chat: Nachrichten je Nutzer und Tag (Kostenbremse; Incident-Klärung zählt mit) */
  AI_CHAT_DAILY: z.coerce.number().int().min(0).default(40),
  ANTHROPIC_API_KEY: z.string().optional(),
  ANTHROPIC_MODEL: z.string().optional(),
  /** Bilderkennung: Anzahl unabhängiger Lesedurchläufe je Screenshot (≥2 = Konsens-Prüfung, höhere Konfidenz, höhere Kosten). */
  VISION_PASSES: z.coerce.number().int().min(1).max(3).default(2),
  /** Ab dieser Konfidenz (und ohne Auffälligkeit) wird automatisch übernommen – sobald der Lernmodus für die Art abgeschlossen ist. */
  VISION_AUTO_ACCEPT: z.coerce.number().min(0).max(1).default(0.97),
  /** Lernmodus: so viele bestätigte Screenshots je Art, bevor automatisch übernommen wird (0 = Lernmodus aus). */
  VISION_LEARNING_MIN: z.coerce.number().int().min(0).default(10),
});

export type Env = Omit<z.infer<typeof schema>, "SYSTEMADMIN_EMAILS" | "TRAVIAN_ALLIANCE_ID"> & { SYSTEMADMIN_EMAILS: string[]; TRAVIAN_ALLIANCE_IDS: number[] };

export function parseEnv(source: Record<string, string | undefined>): Env {
  const parsed = schema.parse(source);
  if (source.NODE_ENV === "production" && !parsed.ALLOW_LOCAL_SCREENSHOTS && !(parsed.S3_BUCKET_SCREENSHOTS && parsed.S3_ACCESS_KEY_ID && parsed.S3_SECRET_ACCESS_KEY)) {
    throw new Error("S3 ist im Produktivbetrieb Pflicht: S3_BUCKET_SCREENSHOTS, S3_ACCESS_KEY_ID und S3_SECRET_ACCESS_KEY in .env setzen (S3_ENDPOINT/S3_REGION nach Anbieter).");
  }
  return {
    ...parsed,
    TRAVIAN_ALLIANCE_IDS: parseIdList(parsed.TRAVIAN_ALLIANCE_ID),
    TRAVIAN_SERVER_URL: parsed.TRAVIAN_SERVER_URL.replace(/\/+$/, ""),
    SYSTEMADMIN_EMAILS: parsed.SYSTEMADMIN_EMAILS.split(",")
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean),
  };
}

let cached: Env | undefined;
export function env(): Env {
  return (cached ??= parseEnv(process.env));
}
