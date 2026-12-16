// src/enrollmentsStore.ts
const KEY = "uis.enrollments"; // Record<username, number[]>

function readAll(): Record<string, number[]> {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function saveAll(obj: Record<string, number[]>) {
  localStorage.setItem(KEY, JSON.stringify(obj));
  window.dispatchEvent(new CustomEvent("enrollments:changed"));
}

export function saveStudentEnrollments(username: string, courseIds: number[]) {
  const all = readAll();
  all[username] = Array.from(new Set(courseIds)).sort((a, b) => a - b);
  saveAll(all);
}

export function listAllEnrollments(): Array<{ username: string; courseIds: number[] }> {
  const all = readAll();
  return Object.entries(all).map(([username, ids]) => ({ username, courseIds: ids }));
}

export function getStudentsForCourses(courseIds: number[]): string[] {
  const wanted = new Set(courseIds);
  const res: string[] = [];
  for (const [username, ids] of Object.entries(readAll())) {
    if (ids.some((id) => wanted.has(id))) res.push(username);
  }
  return res.sort();
}

export function onEnrollmentsChange(cb: () => void) {
  const handler = () => cb();
  window.addEventListener("enrollments:changed", handler);
  window.addEventListener("storage", (e) => {
    if (e.key === KEY) cb();
  });
  return () => window.removeEventListener("enrollments:changed", handler);
}
