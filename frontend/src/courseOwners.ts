// src/courseOwners.ts
// Mapuje courseId -> username učiteľa
export const COURSE_OWNERS: Record<number, string> = {
  // prispôsob si podľa tvojho katalógu
  1: "uteach", // napr. MAT101
  2: "uteach", // napr. PRG102
  // pridaj ďalšie…
};

// pomocná utilita
export function getCoursesOwnedBy(teacherUsername: string): number[] {
  return Object.entries(COURSE_OWNERS)
    .filter(([, owner]) => owner === teacherUsername)
    .map(([cid]) => Number(cid));
}
