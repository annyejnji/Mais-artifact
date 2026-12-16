// Ukladá prihlášky: Record<sessionId, string[]> (zoznam usernames)
const KEY = "uis.examRegs";

type RegMap = Record<number, string[]>;

function readAll(): RegMap {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as RegMap) : {};
  } catch {
    return {};
  }
}

function saveAll(map: RegMap) {
  localStorage.setItem(KEY, JSON.stringify(map));
  window.dispatchEvent(new CustomEvent("examregs:changed"));
}

export function getRegisteredUsernames(sessionId: number): string[] {
  const all = readAll();
  return all[sessionId] ?? [];
}

export function getUserRegistrations(username: string): number[] {
  const all = readAll();
  const result: number[] = [];
  for (const [sidStr, users] of Object.entries(all)) {
    if (users.includes(username)) result.push(Number(sidStr));
  }
  return result;
}

export function toggleRegistration(sessionId: number, username: string) {
  const all = readAll();
  const list = new Set(all[sessionId] ?? []);
  if (list.has(username)) list.delete(username);
  else list.add(username);
  all[sessionId] = Array.from(list);
  saveAll(all);
}

export function setRegistration(sessionId: number, username: string, isOn: boolean) {
  const all = readAll();
  const list = new Set(all[sessionId] ?? []);
  if (isOn) list.add(username);
  else list.delete(username);
  all[sessionId] = Array.from(list);
  saveAll(all);
}
