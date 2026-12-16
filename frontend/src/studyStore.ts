export type StudyRequestType = "EXEMPT_ENROLL" | "RECOGNITION" | "GRADE_FIX";
export type StudyRequestStatus = "NEW" | "IN_PROGRESS" | "APPROVED" | "REJECTED";

export type StudyRequest = {
  id: string;
  studentUsername: string;
  type: StudyRequestType;
  payload: any;
  createdAt: string; // ISO
  status: StudyRequestStatus;
};

const REQ_KEY = "uis.study.requests";

function uid() {
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

function readAll(): StudyRequest[] {
  try {
    const raw = localStorage.getItem(REQ_KEY);
    return raw ? (JSON.parse(raw) as StudyRequest[]) : [];
  } catch {
    return [];
  }
}

function saveAll(items: StudyRequest[]) {
  localStorage.setItem(REQ_KEY, JSON.stringify(items));
  window.dispatchEvent(new CustomEvent("study:reqs"));
}

export function listRequests(): StudyRequest[] {
  return readAll().sort(
    (a, b) =>
      new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

export function addRequest(
  partial: Omit<StudyRequest, "id" | "createdAt" | "status"> &
    Partial<Pick<StudyRequest, "status">>
) {
  const all = readAll();
  const rec: StudyRequest = {
    id: uid(),
    createdAt: new Date().toISOString(),
    status: partial.status ?? "NEW",
    ...partial,
  } as StudyRequest;
  all.push(rec);
  saveAll(all);
  return rec.id;
}

export function updateRequest(id: string, patch: Partial<StudyRequest>) {
  const all = readAll();
  const idx = all.findIndex((r) => r.id === id);
  if (idx >= 0) {
    all[idx] = { ...all[idx], ...patch };
    saveAll(all);
  }
}

export function seedRequestsIfEmpty() {
  const all = readAll();
  if (all.length > 0) return;
  const seed: StudyRequest[] = [
    {
      id: uid(),
      studentUsername: "jstudent",
      type: "EXEMPT_ENROLL",
      payload: { courseId: 2, reason: "Limit naplnený, potrebujem tretí zápis." },
      createdAt: new Date(Date.now() - 3600_000).toISOString(),
      status: "NEW",
    },
    {
      id: uid(),
      studentUsername: "jstudent",
      type: "RECOGNITION",
      payload: { courseCode: "MAT101", from: "ERASMUS", grade: "B" },
      createdAt: new Date(Date.now() - 7200_000).toISOString(),
      status: "IN_PROGRESS",
    },
  ];
  saveAll(seed);
}