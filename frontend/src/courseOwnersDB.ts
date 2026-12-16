// src/courseOwnersDB.ts
// SQLite verzia courseOwners – mapuje courseId -> teacherUsername

// @ts-ignore
import initSqlJs from "sql.js";
// @ts-ignore
import wasmUrl from "sql.js/dist/sql-wasm.wasm?url";

const DB_NAME = "courseOwners.sqlite";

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
    const buf = Uint8Array.from(atob(stored), c => c.charCodeAt(0));
    db = new SQL.Database(buf);
  } else {
    db = new SQL.Database();
    initTables();
    seedDefaults();   // ⬅️ prekopírujeme tvoju pôvodnú mapu
    saveDB();
  }

  return db;
}

function saveDB() {
  if (!db) return;
  const data = db.export();
  const s = Array.from(data as Uint8Array, b => String.fromCharCode(b)).join("");
  const base64 = btoa(s);
  localStorage.setItem(DB_NAME, base64);
}

function initTables() {
  db.run(`
    CREATE TABLE IF NOT EXISTS courseOwners (
      courseId INTEGER PRIMARY KEY,
      teacher TEXT NOT NULL
    );
  `);
}

// tvoje pôvodné nastavenie:
const DEFAULT_COURSE_OWNERS: Record<number, string> = {
  1: "uteach",
  2: "uteach",
};

function seedDefaults() {
  const stmt = db.prepare(`
    INSERT OR REPLACE INTO courseOwners (courseId, teacher)
    VALUES (?, ?)
  `);
  for (const [cid, teacher] of Object.entries(DEFAULT_COURSE_OWNERS)) {
    stmt.run([Number(cid), teacher]);
  }
  stmt.free();
}

/* ===================================================== */
/* ================= PUBLIC API ======================== */
/* ===================================================== */

export async function getCoursesOwnedBy(
  teacherUsername: string
): Promise<number[]> {
  const db = await loadDB();
  const stmt = db.prepare(
    `
      SELECT courseId FROM courseOwners
      WHERE teacher = ?
    `,
    [teacherUsername]
  );

  const ids: number[] = [];
  while (stmt.step()) {
    const row = stmt.getAsObject();
    ids.push(row.courseId as number);
  }
  stmt.free();
  return ids;
}

// ak by si neskôr chcela aj update, doplníme sem
