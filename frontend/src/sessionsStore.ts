export type SessionRec = {
  id: number;
  courseId: number;
  date: string;   // "YYYY-MM-DD HH:mm"
  room: string;
  capacity: number;
};

const KEY = "uis.sessions";

// demo seed (iba ak ešte nič nie je uložené)
const SEED: SessionRec[] = [
  { id: 11, courseId: 1, date: "2025-01-20 09:00", room: "A-101", capacity: 30 },
  { id: 12, courseId: 2, date: "2025-01-22 13:00", room: "B-203", capacity: 25 },
  { id: 13, courseId: 3, date: "2025-01-25 10:00", room: "C-010", capacity: 20 },
];

function readAll(): SessionRec[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) {
      localStorage.setItem(KEY, JSON.stringify(SEED));
      return SEED;
    }
    return JSON.parse(raw) as SessionRec[];
  } catch {
    return SEED;
  }
}

function saveAll(list: SessionRec[]) {
  localStorage.setItem(KEY, JSON.stringify(list));
  window.dispatchEvent(new CustomEvent("sessions:changed"));
}

export function listSessions(): SessionRec[] {
  return readAll();
}

let _idCursor = Math.max(...SEED.map(s => s.id), 100);
function nextId() {
  _idCursor += 1;
  return _idCursor;
}

export function addSession(rec: Omit<SessionRec, "id">): SessionRec {
  const all = readAll();
  const created: SessionRec = { ...rec, id: nextId() };
  saveAll([...all, created]);
  return created;
}

export function updateSession(id: number, patch: Partial<Omit<SessionRec, "id">>) {
  const all = readAll();
  const idx = all.findIndex(s => s.id === id);
  if (idx === -1) return;
  all[idx] = { ...all[idx], ...patch };
  saveAll(all);
}

export function removeSession(id: number) {
  const all = readAll().filter(s => s.id !== id);
  saveAll(all);
}
