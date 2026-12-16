// SQLite verzia announcements úložiska – rovnaká funkcionalita, iný storage

export type Announcement = {
  id: number;
  courseId: number;             // ID predmetu, ku ktorému oznam patrí
  title: string;
  body: string;
  author: string;               // username učiteľa
  createdAt: string;            // ISO string
};

const EVT = "announcements:changed";

// vlastná SQLite DB pre oznamy
const DB_NAME = "announcements.sqlite";

// sql.js init – používaš to už v attendanceDB / gradesDB
// @ts-ignore
import initSqlJs from "sql.js";
// @ts-ignore
import wasmUrl from "sql.js/dist/sql-wasm.wasm?url";

let SQL: any | null = null;
let db: any | null = null;
let cursor = 1000; // pre nextId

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

  // aktualizuj cursor podľa existujúcich id
  try {
    const stmt = db.prepare(`SELECT MAX(id) as maxId FROM announcements`);
    if (stmt.step()) {
      const row = stmt.getAsObject();
      const maxId = (row.maxId as number) ?? 0;
      if (typeof maxId === "number" && maxId > cursor) {
        cursor = maxId;
      }
    }
    stmt.free();
  } catch {
    // nič, ak tabuľka ešte neexistuje
  }

  return db;
}

function initTables() {
  db.run(`
    CREATE TABLE IF NOT EXISTS announcements (
      id INTEGER PRIMARY KEY,
      courseId INTEGER NOT NULL,
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      author TEXT NOT NULL,
      createdAt TEXT NOT NULL
    );
  `);
}

function saveDB() {
  if (!db) return;
  const data = db.export();
  const binaryString = Array.from(data as Uint8Array, (b) =>
    String.fromCharCode(b)
  ).join("");
  const base64 = btoa(binaryString);
  localStorage.setItem(DB_NAME, base64);
  window.dispatchEvent(new CustomEvent(EVT));
}

function nextId() {
  cursor += 1;
  return cursor;
}

/* ----------------- READ HELPERS ----------------- */

async function readAllAnnouncements(): Promise<Announcement[]> {
  const db = await loadDB();
  const stmt = db.prepare(
    `SELECT id, courseId, title, body, author, createdAt
     FROM announcements
     ORDER BY datetime(createdAt) DESC`
  );

  const list: Announcement[] = [];
  while (stmt.step()) {
    const row = stmt.getAsObject();
    list.push({
      id: row.id as number,
      courseId: row.courseId as number,
      title: row.title as string,
      body: row.body as string,
      author: row.author as string,
      createdAt: row.createdAt as string,
    });
  }
  stmt.free();
  return list;
}

/* ----------------- PUBLIC API (rovnaké názvy) ----------------- */

export async function listAnnouncements(): Promise<Announcement[]> {
  return readAllAnnouncements();
}

export async function listByCourse(
  courseId: number
): Promise<Announcement[]> {
  const db = await loadDB();
  const stmt = db.prepare(
    `SELECT id, courseId, title, body, author, createdAt
     FROM announcements
     WHERE courseId = ?
     ORDER BY datetime(createdAt) DESC`,
    [courseId]
  );

  const list: Announcement[] = [];
  while (stmt.step()) {
    const row = stmt.getAsObject();
    list.push({
      id: row.id as number,
      courseId: row.courseId as number,
      title: row.title as string,
      body: row.body as string,
      author: row.author as string,
      createdAt: row.createdAt as string,
    });
  }
  stmt.free();
  return list;
}

export async function listByCourses(
  courseIds: number[]
): Promise<Announcement[]> {
  if (courseIds.length === 0) return [];
  const set = new Set(courseIds);
  const all = await readAllAnnouncements();
  return all.filter((a) => set.has(a.courseId));
}

export async function addAnnouncement(
  a: Omit<Announcement, "id" | "createdAt">
): Promise<void> {
  const db = await loadDB();
  const id = nextId();
  const createdAt = new Date().toISOString();

  db.run(
    `INSERT INTO announcements (id, courseId, title, body, author, createdAt)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [id, a.courseId, a.title, a.body, a.author, createdAt]
  );

  saveDB();
}

export async function updateAnnouncement(
  id: number,
  patch: Partial<Omit<Announcement, "id">>
): Promise<void> {
  const db = await loadDB();

  // načítaj existujúci záznam
  const stmt = db.prepare(
    `SELECT id, courseId, title, body, author, createdAt
     FROM announcements WHERE id = ?`,
    [id]
  );
  if (!stmt.step()) {
    stmt.free();
    return;
  }
  const row = stmt.getAsObject();
  stmt.free();

  const current: Announcement = {
    id: row.id as number,
    courseId: row.courseId as number,
    title: row.title as string,
    body: row.body as string,
    author: row.author as string,
    createdAt: row.createdAt as string,
  };

  const merged: Announcement = { ...current, ...patch };

  db.run(
    `UPDATE announcements
     SET courseId = ?, title = ?, body = ?, author = ?, createdAt = ?
     WHERE id = ?`,
    [
      merged.courseId,
      merged.title,
      merged.body,
      merged.author,
      merged.createdAt,
      merged.id,
    ]
  );

  saveDB();
}

export async function removeAnnouncement(id: number): Promise<void> {
  const db = await loadDB();
  db.run(`DELETE FROM announcements WHERE id = ?`, [id]);
  saveDB();
}

/* ----------------- zvyšok nechávame tak ako bol ----------------- */

// Pomôcka: bezpečne získať zápisy študenta aj bez importu, ak by chýbal
export function tryGetStudentEnrollments(username: string): number[] {
  try {
    const raw = localStorage.getItem("uis.enrollments"); // ak používaš iný KEY, uprav
    if (!raw) return [];
    const map = JSON.parse(raw) as Record<string, number[]>;
    return map[username] ?? [];
  } catch {
    return [];
  }
}
