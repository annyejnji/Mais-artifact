export type AttendanceSession = {
  id: string;            // unique
  owner: string;         // username učiteľa
  dateISO: string;       // "2025-10-22T10:00"
  topic: string;
  courseIds: number[];   // ktorých kurzov sa týka (typicky všetky moje)
};

export type AttendanceMap = Record<string, boolean>; // username -> prítomný?

const SESSIONS_KEY = "uis.att.sessions"; // AttendanceSession[]
const ATT_KEY = (sessionId: string) => `uis.att.map.${sessionId}`;

function uid() {
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

/* -------------------- sessions -------------------- */
function readSessionsRaw(): AttendanceSession[] {
  try {
    const raw = localStorage.getItem(SESSIONS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function writeSessionsRaw(arr: AttendanceSession[]) {
  localStorage.setItem(SESSIONS_KEY, JSON.stringify(arr));
  window.dispatchEvent(new CustomEvent("att:sessions:changed"));
}

export function listSessionsByOwner(owner: string): AttendanceSession[] {
  return readSessionsRaw()
    .filter(s => s.owner === owner)
    .sort((a, b) => b.dateISO.localeCompare(a.dateISO)); // najnovšie hore
}

export function createSession(input: Omit<AttendanceSession, "id">): AttendanceSession {
  const s: AttendanceSession = { ...input, id: uid() };
  const all = readSessionsRaw();
  all.push(s);
  writeSessionsRaw(all);
  return s;
}

export function updateSession(session: AttendanceSession) {
  const all = readSessionsRaw();
  const idx = all.findIndex(s => s.id === session.id);
  if (idx !== -1) {
    all[idx] = session;
    writeSessionsRaw(all);
  }
}

export function deleteSession(id: string) {
  const all = readSessionsRaw().filter(s => s.id !== id);
  writeSessionsRaw(all);
  localStorage.removeItem(ATT_KEY(id));
}

/* -------------------- attendance -------------------- */
export function readAttendance(sessionId: string): AttendanceMap {
  try {
    const raw = localStorage.getItem(ATT_KEY(sessionId));
    return raw ? JSON.parse(raw) as AttendanceMap : {};
  } catch {
    return {};
  }
}

export function writeAttendance(sessionId: string, map: AttendanceMap) {
  localStorage.setItem(ATT_KEY(sessionId), JSON.stringify(map));
  window.dispatchEvent(new CustomEvent("att:attendance:changed", { detail: { sessionId } }));
}

export function setStudentPresence(sessionId: string, username: string, present: boolean) {
  const m = readAttendance(sessionId);
  m[username] = present;
  writeAttendance(sessionId, m);
}

export function setBulkPresence(sessionId: string, usernames: string[], present: boolean) {
  const m = readAttendance(sessionId);
  for (const u of usernames) m[u] = present;
  writeAttendance(sessionId, m);
}

/* -------------------- subscriptions -------------------- */
export function onSessionsChange(cb: () => void) {
  const handler = () => cb();
  window.addEventListener("att:sessions:changed", handler);
  window.addEventListener("storage", (e) => { if (e.key === SESSIONS_KEY) cb(); });
  return () => window.removeEventListener("att:sessions:changed", handler);
}

export function onAttendanceChange(cb: (sessionId?: string) => void) {
  const handler = (e: Event) => {
    const ce = e as CustomEvent<{ sessionId?: string }>;
    cb(ce.detail?.sessionId);
  };
  window.addEventListener("att:attendance:changed", handler);
  // reaktívne aj pri otvorení iného tabu
  window.addEventListener("storage", (e) => { if (e.key?.startsWith("uis.att.map.")) cb(); });
  return () => window.removeEventListener("att:attendance:changed", handler);
}

