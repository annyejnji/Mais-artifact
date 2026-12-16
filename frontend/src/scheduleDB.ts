// src/scheduleDB.ts
// @ts-ignore
import initSqlJs from "sql.js";
// @ts-ignore
import wasmUrl from "sql.js/dist/sql-wasm.wasm?url";

import type { ScheduleBlock } from "./types";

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
  db!.run(`
    CREATE TABLE IF NOT EXISTS schedule_global (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      blocks TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS student_schedule (
      username TEXT PRIMARY KEY,
      selectedBlockIds TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS teacher_assignments (
      blockId TEXT PRIMARY KEY,
      teacher TEXT NOT NULL
    );
  `);
}

/* ===========================================
   ŠTUDIJNÉ ODD. – globálny rozvrh
   =========================================== */

export async function loadGlobalSchedule(): Promise<ScheduleBlock[]> {
  try {
    const db = await loadDB();
    const stmt = db.prepare(
      `SELECT blocks FROM schedule_global WHERE id = 1`
    );

    let out: ScheduleBlock[] = [];
    if (stmt.step()) {
      const row = stmt.getAsObject();
      const raw = String(row.blocks);
      out = raw ? (JSON.parse(raw) as ScheduleBlock[]) : [];
    }
    stmt.free();
    return out;
  } catch (e) {
    console.error("Nepodarilo sa načítať globalSchedule z DB", e);
    return [];
  }
}

export async function saveGlobalSchedule(
  blocks: ScheduleBlock[]
): Promise<void> {
  try {
    const db = await loadDB();

    db.run(`DELETE FROM schedule_global WHERE id = 1`);
    const json = JSON.stringify(blocks);
    const stmt = db.prepare(
      `INSERT INTO schedule_global (id, blocks) VALUES (1, ?)`
    );
    stmt.run([json]);
    stmt.free();

    saveDB();
  } catch (e) {
    console.error("Nepodarilo sa uložiť globalSchedule do DB", e);
  }
}

export async function clearGlobalSchedule(): Promise<void> {
  try {
    const db = await loadDB();
    db.run(`DELETE FROM schedule_global WHERE id = 1`);
    saveDB();
  } catch (e) {
    console.error("Nepodarilo sa vymazať globalSchedule v DB", e);
  }
}

/* ===========================================
   ŠTUDENT – osobné výbery blokov
   =========================================== */

export async function loadStudentSchedule(
  username: string
): Promise<string[]> {
  try {
    const db = await loadDB();
    const stmt = db.prepare(
      `SELECT selectedBlockIds FROM student_schedule WHERE username = ?`,
      [username]
    );

    let out: string[] = [];
    if (stmt.step()) {
      const row = stmt.getAsObject();
      const raw = String(row.selectedBlockIds);
      out = raw ? (JSON.parse(raw) as string[]) : [];
    }
    stmt.free();
    return out;
  } catch (e) {
    console.error("Nepodarilo sa načítať študentský rozvrh z DB", e);
    return [];
  }
}

export async function saveStudentSchedule(
  username: string,
  selectedBlockIds: string[]
): Promise<void> {
  try {
    const db = await loadDB();
    const json = JSON.stringify(selectedBlockIds);

    const del = db.prepare(
      `DELETE FROM student_schedule WHERE username = ?`
    );
    del.run([username]);
    del.free();

    const ins = db.prepare(
      `INSERT INTO student_schedule (username, selectedBlockIds) VALUES (?, ?)`
    );
    ins.run([username, json]);
    ins.free();

    saveDB();
  } catch (e) {
    console.error("Nepodarilo sa uložiť študentský rozvrh do DB", e);
  }
}

export async function clearStudentSchedule(
  username: string
): Promise<void> {
  try {
    const db = await loadDB();
    const stmt = db.prepare(
      `DELETE FROM student_schedule WHERE username = ?`
    );
    stmt.run([username]);
    stmt.free();
    saveDB();
  } catch (e) {
    console.error("Nepodarilo sa vymazať študentský rozvrh v DB", e);
  }
}

/* ===========================================
   UČITEĽ – priradenie blokov učiteľom
   =========================================== */

export type TeacherAssignments = Record<string, string>;

/**
 * Načíta mapu priradení: blockId -> username učiteľa.
 */
export async function loadTeacherAssignments(): Promise<TeacherAssignments> {
  const db = await loadDB();
  const stmt = db.prepare(
    `SELECT blockId, teacher FROM teacher_assignments`
  );

  const map: TeacherAssignments = {};
  while (stmt.step()) {
    const row = stmt.getAsObject();
    const blockId = String(row.blockId);
    const teacher = String(row.teacher);
    map[blockId] = teacher;
  }
  stmt.free();
  return map;
}

/**
 * Uloží celú mapu priradení (overwrite, podobne ako pôvodný localStorage).
 */
export async function saveTeacherAssignments(
  map: TeacherAssignments
): Promise<void> {
  const db = await loadDB();

  db.run(`DELETE FROM teacher_assignments`);

  const insert = db.prepare(
    `INSERT INTO teacher_assignments (blockId, teacher) VALUES (?, ?)`
  );

  for (const [blockId, teacher] of Object.entries(map)) {
    insert.run([blockId, teacher]);
  }

  insert.free();
  saveDB();
}
