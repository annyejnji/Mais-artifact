// src/profilesDB.ts
// @ts-ignore
import initSqlJs from "sql.js";
// @ts-ignore
import wasmUrl from "sql.js/dist/sql-wasm.wasm?url";

export type ProfileData = {
  studentId: string;
  program: string;
  degree: string;
  year: number;
  credits: string;

  fullName: string;
  email: string;
  altEmail?: string;
  phone?: string;
  addressStreet?: string;
  addressCity?: string;
  addressZip?: string;
  country?: string;
  allowNotifications?: boolean;
  photoDataUrl?: string;
};

const DB_NAME = "profiles.sqlite";

let SQL: any | null = null;
let db: any | null = null;

/* ============================================================= */
/* ================== DB INIT / LOAD / SAVE ===================== */
/* ============================================================= */

async function loadDB() {
  if (db) return db;

  if (!SQL) {
    SQL = await initSqlJs({
      locateFile: () => wasmUrl as string,
    });
  }

  const stored = localStorage.getItem(DB_NAME);
  if (stored) {
    const buf = Uint8Array.from(atob(stored), (c) => c.charCodeAt(0));
    db = new SQL.Database(buf);
  } else {
    db = new SQL.Database();
    initTables();
    saveDB();
  }

  return db;
}

function saveDB() {
  if (!db) return;
  const data = db.export();
  const s = Array.from(data as Uint8Array, (b) =>
    String.fromCharCode(b)
  ).join("");
  const base64 = btoa(s);
  localStorage.setItem(DB_NAME, base64);
}

function initTables() {
  db.run(`
    CREATE TABLE IF NOT EXISTS profiles (
      username TEXT PRIMARY KEY,
      data TEXT NOT NULL  -- JSON(ProfileData)
    );
  `);
}

/* ============================================================= */
/* ======================== API ================================= */
/* ============================================================= */

export async function readAllProfiles(): Promise<Record<string, ProfileData>> {
  const db = await loadDB();

  const stmt = db.prepare(`SELECT username, data FROM profiles`);
  const out: Record<string, ProfileData> = {};

  while (stmt.step()) {
    const row = stmt.getAsObject();
    out[String(row.username)] = JSON.parse(String(row.data));
  }
  stmt.free();

  return out;
}

export async function listProfiles(): Promise<
  Array<{ username: string; profile: ProfileData }>
> {
  const all = await readAllProfiles();
  return Object.entries(all).map(([username, profile]) => ({
    username,
    profile,
  }));
}

export async function getProfile(
  username: string
): Promise<ProfileData | null> {
  const db = await loadDB();
  const stmt = db.prepare(
    `SELECT data FROM profiles WHERE username = ?`,
    [username]
  );
  if (stmt.step()) {
    const row = stmt.getAsObject();
    stmt.free();
    return JSON.parse(String(row.data));
  }
  stmt.free();
  return null;
}

export async function upsertProfile(
  username: string,
  data: ProfileData
): Promise<void> {
  const db = await loadDB();
  const json = JSON.stringify(data);

  const stmt = db.prepare(`
    INSERT INTO profiles (username, data)
    VALUES (?, ?)
    ON CONFLICT(username) DO UPDATE SET data = excluded.data
  `);
  stmt.bind([username, json]);
  stmt.step();
  stmt.free();

  saveDB();

  window.dispatchEvent(
    new CustomEvent("profiles:changed", { detail: { username } })
  );
}

export function onProfilesChange(cb: () => void) {
  const handler = () => cb();
  window.addEventListener("profiles:changed", handler);

  // pre kompatibilitu s pôvodným store
  window.addEventListener("storage", (e) => {
    if (e.key === DB_NAME) cb();
  });

  return () => {
    window.removeEventListener("profiles:changed", handler);
  };
}
