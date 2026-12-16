// src/examRegsDB.ts
// @ts-ignore
import initSqlJs from "sql.js";
// @ts-ignore
import wasmUrl from "sql.js/dist/sql-wasm.wasm?url";

const DB_NAME = "examRegs.sqlite";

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
    CREATE TABLE IF NOT EXISTS exam_regs (
      sessionId INTEGER NOT NULL,
      username TEXT NOT NULL,
      PRIMARY KEY (sessionId, username)
    );
  `);
}

/* ============================================================
   API – rovnaké funkcie ako pôvodný store, ale async
   ============================================================ */

type RegMap = Record<number, string[]>;

/**
 * Vypíše všetky prihlásené používateľské mená pre daný sessionId.
 * Pôvodne sync → teraz Promise<string[]>.
 */
export async function getRegisteredUsernames(
  sessionId: number
): Promise<string[]> {
  const db = await loadDB();
  const stmt = db.prepare(
    `SELECT username FROM exam_regs WHERE sessionId = ?`,
    [sessionId]
  );

  const out: string[] = [];
  while (stmt.step()) {
    const row = stmt.getAsObject();
    out.push(String(row.username));
  }
  stmt.free();
  return out;
}

/**
 * Vráti zoznam sessionId, na ktoré je daný používateľ prihlásený.
 * Pôvodne sync → teraz Promise<number[]>.
 */
export async function getUserRegistrations(
  username: string
): Promise<number[]> {
  const db = await loadDB();
  const stmt = db.prepare(
    `SELECT sessionId FROM exam_regs WHERE username = ?`,
    [username]
  );

  const out: number[] = [];
  while (stmt.step()) {
    const row = stmt.getAsObject();
    out.push(Number(row.sessionId));
  }
  stmt.free();
  return out;
}

/**
 * Pomocná funkcia: načíta celé mapovanie sessionId -> [usernames].
 * (Nie je v pôvodnom API, ale môže sa hodiť.)
 */
export async function readAllRegs(): Promise<RegMap> {
  const db = await loadDB();
  const stmt = db.prepare(
    `SELECT sessionId, username FROM exam_regs`
  );

  const map: RegMap = {};
  while (stmt.step()) {
    const row = stmt.getAsObject();
    const sid = Number(row.sessionId);
    const user = String(row.username);
    if (!map[sid]) map[sid] = [];
    map[sid].push(user);
  }
  stmt.free();
  return map;
}

/**
 * Toggle prihlášky: ak je používateľ prihlásený, odhlási, inak prihlási.
 * Pôvodne sync → teraz Promise<void>.
 *
 * Zachováva event: "examregs:changed".
 */
export async function toggleRegistration(
  sessionId: number,
  username: string
): Promise<void> {
  const db = await loadDB();

  // zistím, či záznam existuje
  const check = db.prepare(
    `SELECT 1 FROM exam_regs WHERE sessionId = ? AND username = ?`,
    [sessionId, username]
  );
  const exists = check.step();
  check.free();

  if (exists) {
    const del = db.prepare(
      `DELETE FROM exam_regs WHERE sessionId = ? AND username = ?`
    );
    del.run([sessionId, username]);
    del.free();
  } else {
    const ins = db.prepare(
      `INSERT INTO exam_regs (sessionId, username) VALUES (?, ?)`
    );
    ins.run([sessionId, username]);
    ins.free();
  }

  saveDB();
  window.dispatchEvent(new CustomEvent("examregs:changed"));
}

/**
 * Explicitné nastavenie prihlášky ON/OFF.
 * Pôvodne sync → teraz Promise<void>.
 */
export async function setRegistration(
  sessionId: number,
  username: string,
  isOn: boolean
): Promise<void> {
  const db = await loadDB();

  const check = db.prepare(
    `SELECT 1 FROM exam_regs WHERE sessionId = ? AND username = ?`,
    [sessionId, username]
  );
  const exists = check.step();
  check.free();

  if (isOn) {
    if (!exists) {
      const ins = db.prepare(
        `INSERT INTO exam_regs (sessionId, username) VALUES (?, ?)`
      );
      ins.run([sessionId, username]);
      ins.free();
    }
  } else {
    if (exists) {
      const del = db.prepare(
        `DELETE FROM exam_regs WHERE sessionId = ? AND username = ?`
      );
      del.run([sessionId, username]);
      del.free();
    }
  }

  saveDB();
  window.dispatchEvent(new CustomEvent("examregs:changed"));
}
