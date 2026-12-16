// src/enrollmentsDB.ts
// @ts-ignore
import initSqlJs from "sql.js";
// @ts-ignore
import wasmUrl from "sql.js/dist/sql-wasm.wasm?url";

const DB_NAME = "enrollments.sqlite";

let SQL: any | null = null;
let db: any | null = null;

const loadDB = async () => {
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
};

const saveDB = () => {
  if (!db) return;
  const data = db.export();
  const s = Array.from(data as Uint8Array, (b) =>
    String.fromCharCode(b)
  ).join("");
  const base64 = btoa(s);
  localStorage.setItem(DB_NAME, base64);
};

const initTables = () => {
  db!.run(`
    CREATE TABLE IF NOT EXISTS enrollments (
      username TEXT NOT NULL,
      courseId INTEGER NOT NULL,
      PRIMARY KEY (username, courseId)
    );
  `);
};

/* ---------- API, ktoré napodobňuje pôvodný enrollmentsStore.ts ---------- */

export const saveStudentEnrollments = async (
  username: string,
  courseIds: number[]
): Promise<void> => {
  const db = await loadDB();

  // deduplikácia + sort ako predtým
  const uniqueSorted = Array.from(new Set(courseIds)).sort((a, b) => a - b);

  db.run("BEGIN");
  try {
    db.run("DELETE FROM enrollments WHERE username = ?", [username]);

    if (uniqueSorted.length > 0) {
      const stmt = db.prepare(
        "INSERT INTO enrollments (username, courseId) VALUES (?, ?)"
      );
      for (const id of uniqueSorted) {
        stmt.run([username, id]);
      }
      stmt.free();
    }

    db.run("COMMIT");
    saveDB();
    window.dispatchEvent(new CustomEvent("enrollments:changed"));
  } catch (e) {
    db.run("ROLLBACK");
    throw e;
  }
};

export const listAllEnrollments = async (): Promise<
  Array<{ username: string; courseIds: number[] }>
> => {
  const db = await loadDB();

  const stmt = db.prepare(
    "SELECT username, courseId FROM enrollments ORDER BY username ASC, courseId ASC"
  );

  const map = new Map<string, number[]>();

  while (stmt.step()) {
    const row = stmt.getAsObject() as { username: string; courseId: number };
    const u = String(row.username);
    const id = Number(row.courseId);

    if (!map.has(u)) {
      map.set(u, []);
    }
    map.get(u)!.push(id);
  }

  stmt.free();

  return Array.from(map.entries()).map(([username, ids]) => ({
    username,
    courseIds: ids,
  }));
};

export const getStudentsForCourses = async (
  courseIds: number[]
): Promise<string[]> => {
  if (courseIds.length === 0) return [];

  const db = await loadDB();

  const placeholders = courseIds.map(() => "?").join(", ");
  const stmt = db.prepare(
    `SELECT DISTINCT username FROM enrollments WHERE courseId IN (${placeholders})`,
    courseIds
  );

  const res: string[] = [];
  while (stmt.step()) {
    const row = stmt.getAsObject() as { username: string };
    res.push(String(row.username));
  }
  stmt.free();

  res.sort();
  return res;
};

export const onEnrollmentsChange = (cb: () => void): (() => void) => {
  const handler = () => cb();
  const storageHandler = (e: StorageEvent) => {
    // sync medzi tabmi – teraz na key s DB binárkou
    if (e.key === DB_NAME) cb();
  };

  window.addEventListener("enrollments:changed", handler);
  window.addEventListener("storage", storageHandler);

  return () => {
    window.removeEventListener("enrollments:changed", handler);
    window.removeEventListener("storage", storageHandler);
  };
};
