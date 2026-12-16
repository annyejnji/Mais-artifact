// src/sessionsDB.ts
// @ts-ignore
import initSqlJs from "sql.js";
// @ts-ignore
import wasmUrl from "sql.js/dist/sql-wasm.wasm?url";

export type SessionRec = {
  id: number;
  courseId: number;
  date: string;   // "YYYY-MM-DD HH:mm"
  room: string;
  capacity: number;
};

const DB_NAME = "sessions.sqlite";

// demo seed (iba ak ešte nič nie je uložené)
const SEED: Omit<SessionRec, "id">[] = [
  { courseId: 1, date: "2025-01-20 09:00", room: "A-101", capacity: 30 },
  { courseId: 2, date: "2025-01-22 13:00", room: "B-203", capacity: 25 },
  { courseId: 3, date: "2025-01-25 10:00", room: "C-010", capacity: 20 },
];

let SQL: any | null = null;
let db: any | null = null;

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
    await seedIfEmpty();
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
  db!.run(`
    CREATE TABLE IF NOT EXISTS sessions (
      id INTEGER PRIMARY KEY,
      courseId INTEGER NOT NULL,
      date TEXT NOT NULL,
      room TEXT NOT NULL,
      capacity INTEGER NOT NULL
    );
  `);
}

// vloží seedované dáta, ak je tabuľka prázdna
async function seedIfEmpty() {
  const stmt = db!.prepare(`SELECT COUNT(*) as cnt FROM sessions`);
  let count = 0;
  if (stmt.step()) {
    const row = stmt.getAsObject();
    count = Number(row.cnt ?? 0);
  }
  stmt.free();

  if (count > 0) return;

  const insert = db!.prepare(
    `INSERT INTO sessions (courseId, date, room, capacity) VALUES (?, ?, ?, ?)`
  );
  for (const s of SEED) {
    insert.run([s.courseId, s.date, s.room, s.capacity]);
  }
  insert.free();
}

/* ===========================================
   API – rovnaké pojmovo ako pôvodný store
   =========================================== */

/**
 * Načíta všetky session z DB.
 * Pôvodne: SessionRec[] (sync)
 * Teraz: Promise<SessionRec[]>
 */
export async function listSessions(): Promise<SessionRec[]> {
  const db = await loadDB();
  const stmt = db.prepare(
    `SELECT id, courseId, date, room, capacity FROM sessions ORDER BY id ASC`
  );

  const out: SessionRec[] = [];
  while (stmt.step()) {
    const row = stmt.getAsObject();
    out.push({
      id: Number(row.id),
      courseId: Number(row.courseId),
      date: String(row.date),
      room: String(row.room),
      capacity: Number(row.capacity),
    });
  }
  stmt.free();
  return out;
}

/**
 * Vytvorí novú session. Id generuje DB (PRIMARY KEY).
 * Pôvodne sync -> teraz async Promise<SessionRec>.
 */
export async function addSession(
  rec: Omit<SessionRec, "id">
): Promise<SessionRec> {
  const db = await loadDB();

  const insert = db.prepare(
    `INSERT INTO sessions (courseId, date, room, capacity) VALUES (?, ?, ?, ?)`
  );
  insert.run([rec.courseId, rec.date, rec.room, rec.capacity]);
  insert.free();

  const idStmt = db.prepare(`SELECT last_insert_rowid() as id`);
  let newId = 0;
  if (idStmt.step()) {
    const row = idStmt.getAsObject();
    newId = Number(row.id);
  }
  idStmt.free();

  saveDB();
  window.dispatchEvent(new CustomEvent("sessions:changed"));

  return { ...rec, id: newId };
}

/**
 * Čiastočný update session.
 * Pôvodne sync -> teraz async Promise<void>.
 */
export async function updateSession(
  id: number,
  patch: Partial<Omit<SessionRec, "id">>
): Promise<void> {
  const db = await loadDB();

  // načítaj aktuálny záznam
  const stmt = db.prepare(
    `SELECT id, courseId, date, room, capacity FROM sessions WHERE id = ?`,
    [id]
  );

  if (!stmt.step()) {
    stmt.free();
    return;
  }

  const row = stmt.getAsObject();
  stmt.free();

  const current: SessionRec = {
    id: Number(row.id),
    courseId: Number(row.courseId),
    date: String(row.date),
    room: String(row.room),
    capacity: Number(row.capacity),
  };

  const updated: SessionRec = {
    ...current,
    ...patch,
  };

  const upd = db.prepare(
    `UPDATE sessions SET courseId = ?, date = ?, room = ?, capacity = ? WHERE id = ?`
  );
  upd.run([
    updated.courseId,
    updated.date,
    updated.room,
    updated.capacity,
    updated.id,
  ]);
  upd.free();

  saveDB();
  window.dispatchEvent(new CustomEvent("sessions:changed"));
}

/**
 * Odstráni session podľa id.
 * Pôvodne sync -> teraz async Promise<void>.
 */
export async function removeSession(id: number): Promise<void> {
  const db = await loadDB();
  const del = db.prepare(`DELETE FROM sessions WHERE id = ?`);
  del.run([id]);
  del.free();

  saveDB();
  window.dispatchEvent(new CustomEvent("sessions:changed"));
}
