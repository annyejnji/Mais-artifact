// SQLite verzia "gradesStore" – používa sql.js podobne ako attendanceDB

export type Grade = "A" | "B" | "C" | "D" | "E" | "F";

export type PartialAssessment = {
  id: string;
  label: string;
  points: number;
  maxPoints: number;
  comment?: string;
  createdAt: string;
};

export type NewPartialAssessment = {
  label: string;
  points: number;
  maxPoints: number;
  comment?: string;
};

const DB_NAME = "grades.sqlite";

// sql.js init (rovnaké ako v attendanceDB)
import initSqlJs from "sql.js";
// @ts-ignore – Vite nám dá URL na wasm súbor
import wasmUrl from "sql.js/dist/sql-wasm.wasm?url";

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
    saveDB();
  }

  return db;
}

function saveDB() {
  if (!db) return;
  const data = db.export();
  const binaryString = Array.from(data as Uint8Array, (b) =>
    String.fromCharCode(b)
  ).join("");
  const base64 = btoa(binaryString);
  localStorage.setItem(DB_NAME, base64);
  // nech sa zmeny prejavia všade (rovnako ako v pôvodnom gradesStore)
  window.dispatchEvent(new Event("grades:changed"));
}

function initTables() {
  db.run(`
    CREATE TABLE IF NOT EXISTS grades_points (
      username TEXT NOT NULL,
      courseId INTEGER NOT NULL,
      points REAL NOT NULL,
      PRIMARY KEY (username, courseId)
    );
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS grades_breakdowns (
      id TEXT PRIMARY KEY,
      username TEXT NOT NULL,
      courseId INTEGER NOT NULL,
      label TEXT NOT NULL,
      points REAL NOT NULL,
      maxPoints REAL NOT NULL,
      comment TEXT,
      createdAt TEXT NOT NULL
    );
  `);
}

/* ===================== BODY A FINÁLNA ZNÁMKA ===================== */

export const setStudentPoints = async (
  username: string,
  courseId: number,
  points: number
) => {
  const db = await loadDB();

  // jednoduchý upsert: zmaž + vlož
  db.run(
    `DELETE FROM grades_points WHERE username = ? AND courseId = ?`,
    [username, courseId]
  );

  db.run(
    `INSERT INTO grades_points (username, courseId, points)
     VALUES (?, ?, ?)`,
    [username, courseId, points]
  );

  saveDB();
};

export const getStudentPoints = async (
  username: string
): Promise<Record<number, number>> => {
  const db = await loadDB();

  const stmt = db.prepare(
    `SELECT courseId, points FROM grades_points WHERE username = ?`,
    [username]
  );

  const result: Record<number, number> = {};
  while (stmt.step()) {
    const row = stmt.getAsObject();
    const cid = row.courseId as number;
    const pts = row.points as number;
    result[cid] = pts;
  }
  stmt.free();

  return result;
};

export const pointsToGrade = (points: number): Grade => {
  if (points >= 90) return "A";
  if (points >= 80) return "B";
  if (points >= 70) return "C";
  if (points >= 60) return "D";
  if (points >= 50) return "E";
  return "F";
};

export const gradeToNumeric = (g: Grade): number => {
  switch (g) {
    case "A":
      return 1;
    case "B":
      return 1.5;
    case "C":
      return 2;
    case "D":
      return 2.5;
    case "E":
      return 3;
    case "F":
    default:
      return 4;
  }
};

/* ===================== ČIASTKOVÉ HODNOTENIA ===================== */

export const getStudentBreakdown = async (
  username: string,
  courseId: number
): Promise<PartialAssessment[]> => {
  const db = await loadDB();

  const stmt = db.prepare(
    `SELECT * FROM grades_breakdowns
     WHERE username = ? AND courseId = ?
     ORDER BY createdAt ASC`,
    [username, courseId]
  );

  const list: PartialAssessment[] = [];
  while (stmt.step()) {
    const row = stmt.getAsObject();
    list.push({
      id: row.id as string,
      label: row.label as string,
      points: row.points as number,
      maxPoints: row.maxPoints as number,
      comment: (row.comment as string) ?? undefined,
      createdAt: row.createdAt as string,
    });
  }
  stmt.free();

  return list;
};

export const addStudentBreakdownItem = async (
  username: string,
  courseId: number,
  item: NewPartialAssessment
) => {
  const db = await loadDB();

  const fullItem: PartialAssessment = {
    id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
    label: item.label,
    points: item.points,
    maxPoints: item.maxPoints,
    comment: item.comment,
    createdAt: new Date().toISOString(),
  };

  db.run(
    `INSERT INTO grades_breakdowns
     (id, username, courseId, label, points, maxPoints, comment, createdAt)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      fullItem.id,
      username,
      courseId,
      fullItem.label,
      fullItem.points,
      fullItem.maxPoints,
      fullItem.comment ?? null,
      fullItem.createdAt,
    ]
  );

  saveDB();
};

export const removeStudentBreakdownItem = async (
  username: string,
  courseId: number,
  itemId: string
) => {
  const db = await loadDB();

  db.run(
    `DELETE FROM grades_breakdowns
     WHERE id = ? AND username = ? AND courseId = ?`,
    [itemId, username, courseId]
  );

  saveDB();
};
