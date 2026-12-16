// src/studyRequestsDB.ts
// @ts-ignore
import initSqlJs from "sql.js";
// @ts-ignore
import wasmUrl from "sql.js/dist/sql-wasm.wasm?url";

export type StudyRequestType = "EXEMPT_ENROLL" | "RECOGNITION" | "GRADE_FIX";
export type StudyRequestStatus = "NEW" | "IN_PROGRESS" | "APPROVED" | "REJECTED";

export type StudyRequest = {
  id: string;
  studentUsername: string;
  type: StudyRequestType;
  payload: any;
  createdAt: string; // ISO
  status: StudyRequestStatus;
};

const DB_NAME = "study_requests.sqlite";

let SQL: any | null = null;
let db: any | null = null;

/* ----------------- interné helpery ----------------- */

function uid() {
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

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
    CREATE TABLE IF NOT EXISTS study_requests (
      id TEXT PRIMARY KEY,
      studentUsername TEXT NOT NULL,
      type TEXT NOT NULL,
      payload TEXT NOT NULL,
      createdAt TEXT NOT NULL,
      status TEXT NOT NULL
    );
  `);
}

function emitChange() {
  window.dispatchEvent(new CustomEvent("study:reqs"));
}

function rowToRequest(row: any): StudyRequest {
  let payload: any = null;
  try {
    payload = JSON.parse(String(row.payload));
  } catch {
    payload = null;
  }

  return {
    id: String(row.id),
    studentUsername: String(row.studentUsername),
    type: String(row.type) as StudyRequestType,
    payload,
    createdAt: String(row.createdAt),
    status: String(row.status) as StudyRequestStatus,
  };
}

/* ===================== PUBLIC API ===================== */

export async function listRequests(): Promise<StudyRequest[]> {
  const db = await loadDB();

  const stmt = db.prepare(
    `SELECT id, studentUsername, type, payload, createdAt, status
     FROM study_requests
     ORDER BY datetime(createdAt) DESC`
  );

  const out: StudyRequest[] = [];
  while (stmt.step()) {
    const row = stmt.getAsObject();
    out.push(rowToRequest(row));
  }
  stmt.free();

  return out;
}

export async function addRequest(
  partial: Omit<StudyRequest, "id" | "createdAt" | "status"> &
    Partial<Pick<StudyRequest, "status">>
): Promise<string> {
  const db = await loadDB();

  const id = uid();
  const createdAt = new Date().toISOString();
  const status: StudyRequestStatus = (partial.status ?? "NEW") as StudyRequestStatus;

  const payloadStr = JSON.stringify(partial.payload ?? null);

  const stmt = db.prepare(
    `INSERT INTO study_requests (
       id, studentUsername, type, payload, createdAt, status
     ) VALUES (?, ?, ?, ?, ?, ?)`
  );

  stmt.run([
    id,
    partial.studentUsername,
    partial.type,
    payloadStr,
    createdAt,
    status,
  ]);
  stmt.free();

  saveDB();
  emitChange();

  return id;
}

export async function updateRequest(
  id: string,
  patch: Partial<StudyRequest>
): Promise<void> {
  const db = await loadDB();

  // Najprv načítame existujúci záznam
  const selectStmt = db.prepare(
    `SELECT id, studentUsername, type, payload, createdAt, status
     FROM study_requests
     WHERE id = ?`,
    [id]
  );

  if (!selectStmt.step()) {
    selectStmt.free();
    return; // neexistuje, ticho skončíme (rovnako ako pôvodný store nič nevracal)
  }

  const row = selectStmt.getAsObject();
  selectStmt.free();

  const existing = rowToRequest(row);
  const merged: StudyRequest = {
    ...existing,
    ...patch,
    payload: patch.payload !== undefined ? patch.payload : existing.payload,
  };

  const payloadStr = JSON.stringify(merged.payload ?? null);

  const updateStmt = db.prepare(
    `UPDATE study_requests
     SET studentUsername = ?, type = ?, payload = ?, createdAt = ?, status = ?
     WHERE id = ?`
  );

  updateStmt.run([
    merged.studentUsername,
    merged.type,
    payloadStr,
    merged.createdAt,
    merged.status,
    merged.id,
  ]);
  updateStmt.free();

  saveDB();
  emitChange();
}

export async function seedRequestsIfEmpty(): Promise<void> {
  const db = await loadDB();

  const checkStmt = db.prepare(
    `SELECT COUNT(*) as cnt FROM study_requests`
  );
  let hasAny = false;
  if (checkStmt.step()) {
    const row = checkStmt.getAsObject();
    hasAny = Number(row.cnt) > 0;
  }
  checkStmt.free();

  if (hasAny) return;

  const now = Date.now();
  const seed: StudyRequest[] = [
    {
      id: uid(),
      studentUsername: "jstudent",
      type: "EXEMPT_ENROLL",
      payload: { courseId: 2, reason: "Limit naplnený, potrebujem tretí zápis." },
      createdAt: new Date(now - 3600_000).toISOString(),
      status: "NEW",
    },
    {
      id: uid(),
      studentUsername: "jstudent",
      type: "RECOGNITION",
      payload: { courseCode: "MAT101", from: "ERASMUS", grade: "B" },
      createdAt: new Date(now - 7200_000).toISOString(),
      status: "IN_PROGRESS",
    },
  ];

  const insertStmt = db.prepare(
    `INSERT INTO study_requests (
       id, studentUsername, type, payload, createdAt, status
     ) VALUES (?, ?, ?, ?, ?, ?)`
  );

  try {
    for (const r of seed) {
      insertStmt.run([
        r.id,
        r.studentUsername,
        r.type,
        JSON.stringify(r.payload ?? null),
        r.createdAt,
        r.status,
      ]);
    }
  } finally {
    insertStmt.free();
  }

  saveDB();
  emitChange();
}

/**
 * Event listener – zachováva pôvodné správanie na "study:reqs".
 */
export function onStudyRequestsChange(cb: () => void) {
  const handler = () => cb();
  window.addEventListener("study:reqs", handler);
  return () => {
    window.removeEventListener("study:reqs", handler);
  };
}
