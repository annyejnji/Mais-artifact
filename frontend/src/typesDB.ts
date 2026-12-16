// src/scheduleDB.ts
// @ts-ignore
import initSqlJs from "sql.js";
// @ts-ignore
import wasmUrl from "sql.js/dist/sql-wasm.wasm?url";

export type Weekday = "Po" | "Ut" | "St" | "Št" | "Pi";
export type BlockType = "Prednáška" | "Cvičenie" | "Seminár";

export interface ScheduleBlock {
  id: string;          // unikátne ID bloku
  courseId: number;    // ID z COURSES
  courseCode: string;  // MAT101
  courseName: string;  // Matematika 1
  type: BlockType;
  day: Weekday;
  start: string;       // "08:00"
  end: string;         // "09:30"
  room: string;
  group?: string;
}

const DB_NAME = "schedule.sqlite";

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
  const s = Array.from(data as Uint8Array, (b) =>
    String.fromCharCode(b)
  ).join("");
  const base64 = btoa(s);
  localStorage.setItem(DB_NAME, base64);
}

function initTables() {
  db.run(`
    CREATE TABLE IF NOT EXISTS schedule_blocks (
      id TEXT PRIMARY KEY,
      courseId INTEGER NOT NULL,
      courseCode TEXT NOT NULL,
      courseName TEXT NOT NULL,
      type TEXT NOT NULL,
      day TEXT NOT NULL,
      start TEXT NOT NULL,
      "end" TEXT NOT NULL,
      room TEXT NOT NULL,
      groupName TEXT
    );
  `);
}

function rowToBlock(row: any): ScheduleBlock {
  return {
    id: String(row.id),
    courseId: Number(row.courseId),
    courseCode: String(row.courseCode),
    courseName: String(row.courseName),
    type: String(row.type) as BlockType,
    day: String(row.day) as Weekday,
    start: String(row.start),
    end: String(row.end),
    room: String(row.room),
    group: row.groupName != null ? String(row.groupName) : undefined,
  };
}

function emitChange() {
  window.dispatchEvent(new CustomEvent("schedule:changed"));
}

/* ===================== PUBLIC API ===================== */

export async function listAllBlocks(): Promise<ScheduleBlock[]> {
  const db = await loadDB();
  const stmt = db.prepare(
    `SELECT id, courseId, courseCode, courseName, type, day, start, "end", room, groupName
     FROM schedule_blocks
     ORDER BY day, start, courseCode`
  );

  const out: ScheduleBlock[] = [];
  while (stmt.step()) {
    const row = stmt.getAsObject();
    out.push(rowToBlock(row));
  }
  stmt.free();
  return out;
}

export async function listBlocksByDay(day: Weekday): Promise<ScheduleBlock[]> {
  const db = await loadDB();
  const stmt = db.prepare(
    `SELECT id, courseId, courseCode, courseName, type, day, start, "end", room, groupName
     FROM schedule_blocks
     WHERE day = ?
     ORDER BY start, courseCode`,
    [day]
  );

  const out: ScheduleBlock[] = [];
  while (stmt.step()) {
    const row = stmt.getAsObject();
    out.push(rowToBlock(row));
  }
  stmt.free();
  return out;
}

export async function listBlocksByCourse(
  courseId: number
): Promise<ScheduleBlock[]> {
  const db = await loadDB();
  const stmt = db.prepare(
    `SELECT id, courseId, courseCode, courseName, type, day, start, "end", room, groupName
     FROM schedule_blocks
     WHERE courseId = ?
     ORDER BY day, start`,
    [courseId]
  );

  const out: ScheduleBlock[] = [];
  while (stmt.step()) {
    const row = stmt.getAsObject();
    out.push(rowToBlock(row));
  }
  stmt.free();
  return out;
}

export async function upsertBlock(block: ScheduleBlock): Promise<void> {
  const db = await loadDB();
  const stmt = db.prepare(
    `INSERT INTO schedule_blocks (
       id, courseId, courseCode, courseName, type, day, start, "end", room, groupName
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       courseId = excluded.courseId,
       courseCode = excluded.courseCode,
       courseName = excluded.courseName,
       type = excluded.type,
       day = excluded.day,
       start = excluded.start,
       "end" = excluded."end",
       room = excluded.room,
       groupName = excluded.groupName`
  );

  stmt.run([
    block.id,
    block.courseId,
    block.courseCode,
    block.courseName,
    block.type,
    block.day,
    block.start,
    block.end,
    block.room,
    block.group ?? null,
  ]);
  stmt.free();
  saveDB();
  emitChange();
}

export async function deleteBlock(id: string): Promise<void> {
  const db = await loadDB();
  const stmt = db.prepare(`DELETE FROM schedule_blocks WHERE id = ?`, [id]);
  stmt.run();
  stmt.free();
  saveDB();
  emitChange();
}

/**
 * Prepíše celú tabuľku (napr. pri importe alebo seedovaní).
 */
export async function replaceAllBlocks(blocks: ScheduleBlock[]): Promise<void> {
  const db = await loadDB();
  db.run(`DELETE FROM schedule_blocks;`);

  const stmt = db.prepare(
    `INSERT INTO schedule_blocks (
       id, courseId, courseCode, courseName, type, day, start, "end", room, groupName
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );

  try {
    for (const b of blocks) {
      stmt.run([
        b.id,
        b.courseId,
        b.courseCode,
        b.courseName,
        b.type,
        b.day,
        b.start,
        b.end,
        b.room,
        b.group ?? null,
      ]);
    }
  } finally {
    stmt.free();
  }

  saveDB();
  emitChange();
}

/**
 * Event listener – volá sa pri zmene rozvrhu (insert/update/delete).
 */
export function onScheduleChange(cb: () => void) {
  const handler = () => cb();
  window.addEventListener("schedule:changed", handler);
  return () => {
    window.removeEventListener("schedule:changed", handler);
  };
}
