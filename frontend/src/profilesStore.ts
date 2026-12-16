// src/profilesStore.ts
export type ProfileData = {
  studentId: string;
  program: string;
  degree: string;
  year: number;
  credits: string;

  fullName: string;
  email: string;
  altEmail?: string;
  phone?: string;
  addressStreet?: string;
  addressCity?: string;
  addressZip?: string;
  country?: string;
  allowNotifications?: boolean;
  photoDataUrl?: string;
};

const KEY = "uis.profiles"; // Record<username, ProfileData>

function clone<T>(x: T): T {
  return JSON.parse(JSON.stringify(x));
}

export function readAllProfiles(): Record<string, ProfileData> {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? JSON.parse(raw) as Record<string, ProfileData> : {};
  } catch {
    return {};
  }
}

export function listProfiles(): Array<{ username: string; profile: ProfileData }> {
  const obj = readAllProfiles();
  return Object.entries(obj).map(([username, profile]) => ({ username, profile }));
}

export function getProfile(username: string): ProfileData | null {
  const all = readAllProfiles();
  return all[username] ? clone(all[username]) : null;
}

export function upsertProfile(username: string, data: ProfileData) {
  const all = readAllProfiles();
  all[username] = clone(data);
  localStorage.setItem(KEY, JSON.stringify(all));
  window.dispatchEvent(new CustomEvent("profiles:changed", { detail: { username } }));
}

export function onProfilesChange(cb: () => void) {
  const handler = () => cb();
  window.addEventListener("profiles:changed", handler);
  window.addEventListener("storage", (e) => {
    if (e.key === KEY) cb();
  });
  return () => {
    window.removeEventListener("profiles:changed", handler);
  };
}
