// src/gradesStore.ts
export type Grade = "A" | "B" | "C" | "D" | "E" | "F";

export type PartialAssessment = {
  id: string;
  label: string;
  points: number;
  maxPoints: number;
  comment?: string;
  createdAt: string;
};

type StudentRecord = {
  pointsByCourse: Record<number, number>;
  breakdownByCourse: Record<number, PartialAssessment[]>;
};

type Store = Record<string, StudentRecord>;

const STORAGE_KEY = "demo.grades";

const readStore = (): Store => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Store;
  } catch {
    return {};
  }
};

const writeStore = (store: Store) => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  // nech sa zmeny prejavia všade
  window.dispatchEvent(new Event("grades:changed"));
};

// helper – zaistí, že študent vždy existuje v store
const ensureStudent = (store: Store, username: string): StudentRecord => {
  if (!store[username]) {
    store[username] = {
      pointsByCourse: {},
      breakdownByCourse: {},
    };
  }
  return store[username];
};

/* ===================== BODY A FINÁLNA ZNÁMKA ===================== */

export const setStudentPoints = (
  username: string,
  courseId: number,
  points: number
) => {
  const store = readStore();
  const student = ensureStudent(store, username);
  student.pointsByCourse[courseId] = points;
  writeStore(store);
};

export const getStudentPoints = (
  username: string
): Record<number, number> => {
  const store = readStore();
  const student = store[username];
  return student?.pointsByCourse ?? {};
};

export const pointsToGrade = (points: number): Grade => {
  if (points >= 90) return "A";
  if (points >= 80) return "B";
  if (points >= 70) return "C";
  if (points >= 60) return "D";
  if (points >= 50) return "E";
  return "F";
};

export const gradeToNumeric = (g: Grade): number => {
  switch (g) {
    case "A":
      return 1;
    case "B":
      return 1.5;
    case "C":
      return 2;
    case "D":
      return 2.5;
    case "E":
      return 3;
    case "F":
    default:
      return 4;
  }
};

/* ===================== ČIASTKOVÉ HODNOTENIA ===================== */

export const getStudentBreakdown = (
  username: string,
  courseId: number
): PartialAssessment[] => {
  const store = readStore();
  const student = store[username];
  if (!student) return [];
  return student.breakdownByCourse[courseId] ?? [];
};

type NewPartialAssessment = {
  label: string;
  points: number;
  maxPoints: number;
  comment?: string;
};

export const addStudentBreakdownItem = (
  username: string,
  courseId: number,
  item: NewPartialAssessment
) => {
  const store = readStore();
  const student = ensureStudent(store, username);

  if (!student.breakdownByCourse[courseId]) {
    student.breakdownByCourse[courseId] = [];
  }

  const fullItem: PartialAssessment = {
    id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
    label: item.label,
    points: item.points,
    maxPoints: item.maxPoints,
    comment: item.comment,
    createdAt: new Date().toISOString(),
  };

  student.breakdownByCourse[courseId].push(fullItem);
  writeStore(store);
};

export const removeStudentBreakdownItem = (
  username: string,
  courseId: number,
  itemId: string
) => {
  const store = readStore();
  const student = store[username];
  if (!student) return;

  const list = student.breakdownByCourse[courseId];
  if (!list) return;

  student.breakdownByCourse[courseId] = list.filter(
    (item) => item.id !== itemId
  );
  writeStore(store);
};
