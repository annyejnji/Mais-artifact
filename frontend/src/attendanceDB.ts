// SQLite-based dochádzkové úložisko cez sql.js (v prehliadači)

// typy
export type AttendanceSession = {
  id: string;
  owner: string;
  dateISO: string;
  topic: string;
  courseIds: number[];
};

export type AttendanceMap = Record<string, boolean>;

// názov kľúča v localStorage
const DB_NAME = "attendance.sqlite";

// @ts-ignore – sql.js nemá pekné typy, riešime deklaráciou v sqljs.d.ts
import initSqlJs from "sql.js";
// @ts-ignore – Vite nám dá URL na wasm súbor
import wasmUrl from "sql.js/dist/sql-wasm.wasm?url";

let SQL: any | null = null;
let db: any | null = null;

function uid() {
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

async function loadDB() {
  if (db) return db;

  console.log("[attendanceDB] initSqlJs...");
  if (!SQL) {
    SQL = await initSqlJs({
      locateFile: () => wasmUrl as string,
    });
  }

  const stored = localStorage.getItem(DB_NAME);
  if (stored) {
    console.log("[attendanceDB] loading existing DB from localStorage");
    const buf = Uint8Array.from(atob(stored), (c) => c.charCodeAt(0));
    db = new SQL.Database(buf);
  } else {
    console.log("[attendanceDB] creating new DB");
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
  console.log("[attendanceDB] DB saved, size:", base64.length);
}

function initTables() {
  db.run(`
    CREATE TABLE IF NOT EXISTS attendance_sessions (
      id TEXT PRIMARY KEY,
      owner TEXT NOT NULL,
      dateISO TEXT NOT NULL,
      topic TEXT NOT NULL,
      courseIds TEXT NOT NULL
    );
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS attendance_entries (
      sessionId TEXT NOT NULL,
      username TEXT NOT NULL,
      present INTEGER NOT NULL,
      PRIMARY KEY (sessionId, username)
    );
  `);
  console.log("[attendanceDB] tables initialized");
}

/* ---------- sessions ---------- */

export async function listSessionsByOwner(
  owner: string
): Promise<AttendanceSession[]> {
  const db = await loadDB();
  const stmt = db.prepare(
    `SELECT * FROM attendance_sessions WHERE owner = ? ORDER BY dateISO DESC`,
    [owner]
  );

  const result: AttendanceSession[] = [];
  while (stmt.step()) {
    const row = stmt.getAsObject();
    result.push({
      id: row.id as string,
      owner: row.owner as string,
      dateISO: row.dateISO as string,
      topic: row.topic as string,
      courseIds: JSON.parse(row.courseIds as string),
    });
  }
  stmt.free();

  console.log("[attendanceDB] listSessionsByOwner", owner, "=>", result.length);
  return result;
}

export async function createSession(
  input: Omit<AttendanceSession, "id">
): Promise<AttendanceSession> {
  const db = await loadDB();
  const id = uid();

  db.run(
    `INSERT INTO attendance_sessions (id, owner, dateISO, topic, courseIds)
     VALUES (?, ?, ?, ?, ?)`,
    [id, input.owner, input.dateISO, input.topic, JSON.stringify(input.courseIds)]
  );

  saveDB();
  const session: AttendanceSession = { id, ...input };
  console.log("[attendanceDB] createSession", session);
  return session;
}

export async function updateSession(
  session: AttendanceSession
): Promise<void> {
  const db = await loadDB();
  db.run(
    `UPDATE attendance_sessions
     SET owner = ?, dateISO = ?, topic = ?, courseIds = ?
     WHERE id = ?`,
    [
      session.owner,
      session.dateISO,
      session.topic,
      JSON.stringify(session.courseIds),
      session.id,
    ]
  );
  saveDB();
  console.log("[attendanceDB] updateSession", session.id);
}

export async function deleteSession(id: string): Promise<void> {
  const db = await loadDB();
  db.run(`DELETE FROM attendance_sessions WHERE id = ?`, [id]);
  db.run(`DELETE FROM attendance_entries WHERE sessionId = ?`, [id]);
  saveDB();
  console.log("[attendanceDB] deleteSession", id);
}

/* ---------- attendance ---------- */

export async function readAttendance(
  sessionId: string
): Promise<AttendanceMap> {
  const db = await loadDB();
  const stmt = db.prepare(
    `SELECT username, present FROM attendance_entries WHERE sessionId = ?`,
    [sessionId]
  );

  const map: AttendanceMap = {};
  while (stmt.step()) {
    const row = stmt.getAsObject();
    map[row.username as string] = (row.present as number) === 1;
  }
  stmt.free();

  console.log(
    "[attendanceDB] readAttendance",
    sessionId,
    "=>",
    Object.keys(map).length,
    "rows"
  );
  return map;
}

export async function writeAttendance(
  sessionId: string,
  map: AttendanceMap
): Promise<void> {
  const db = await loadDB();

  db.run(`DELETE FROM attendance_entries WHERE sessionId = ?`, [sessionId]);

  for (const [username, present] of Object.entries(map)) {
    db.run(
      `INSERT INTO attendance_entries (sessionId, username, present)
       VALUES (?, ?, ?)`,
      [sessionId, username, present ? 1 : 0]
    );
  }

  saveDB();
  console.log(
    "[attendanceDB] writeAttendance",
    sessionId,
    "rows:",
    Object.keys(map).length
  );
}

export async function setStudentPresence(
  sessionId: string,
  username: string,
  present: boolean
): Promise<void> {
  const map = await readAttendance(sessionId);
  map[username] = present;
  await writeAttendance(sessionId, map);
}

export async function setBulkPresence(
  sessionId: string,
  usernames: string[],
  present: boolean
): Promise<void> {
  const map = await readAttendance(sessionId);
  for (const u of usernames) map[u] = present;
  await writeAttendance(sessionId, map);
}
