// Jednoduché úložisko oznamov v localStorage + live event
export type Announcement = {
  id: number;
  courseId: number;             // ID predmetu, ku ktorému oznam patrí
  title: string;
  body: string;
  author: string;               // username učiteľa
  createdAt: string;            // ISO string
};

const KEY = "uis.announcements";
const EVT = "announcements:changed";

function readAll(): Announcement[] {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Announcement[]) : [];
  } catch {
    return [];
  }
}
function saveAll(list: Announcement[]) {
  localStorage.setItem(KEY, JSON.stringify(list));
  window.dispatchEvent(new CustomEvent(EVT));
}

let cursor = 1000;
function nextId() {
  cursor += 1;
  return cursor;
}

export function listAnnouncements(): Announcement[] {
  return readAll();
}

export function listByCourse(courseId: number): Announcement[] {
  return readAll().filter(a => a.courseId === courseId);
}

export function listByCourses(courseIds: number[]): Announcement[] {
  const set = new Set(courseIds);
  return readAll().filter(a => set.has(a.courseId));
}

export function addAnnouncement(a: Omit<Announcement, "id" | "createdAt">) {
  const all = readAll();
  const rec: Announcement = {
    ...a,
    id: nextId(),
    createdAt: new Date().toISOString(),
  };
  saveAll([rec, ...all]); // najnovší navrch
}

export function updateAnnouncement(id: number, patch: Partial<Omit<Announcement, "id">>) {
  const all = readAll();
  const i = all.findIndex(x => x.id === id);
  if (i === -1) return;
  all[i] = { ...all[i], ...patch };
  saveAll(all);
}

export function removeAnnouncement(id: number) {
  saveAll(readAll().filter(a => a.id !== id));
}

// Pomôcka: bezpečne získať zápisy študenta aj bez importu, ak by chýbal
export function tryGetStudentEnrollments(username: string): number[] {
  try {
    const raw = localStorage.getItem("uis.enrollments"); // ak používaš iný KEY, uprav
    if (!raw) return [];
    const map = JSON.parse(raw) as Record<string, number[]>;
    return map[username] ?? [];
  } catch {
    return [];
  }
}
