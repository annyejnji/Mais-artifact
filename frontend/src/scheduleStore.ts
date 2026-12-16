// src/scheduleStore.ts
import type { ScheduleBlock } from "./types";

/* ===========================================
   KĽÚČE PRE LOCALSTORAGE
   =========================================== */
const GLOBAL_SCHEDULE_KEY = "globalScheduleBlocks"; // všetky bloky rozvrhu (študijné oddelenie)
const STUDENT_SCHEDULE_PREFIX = "studentSchedule_"; // + meno študenta (napr. studentSchedule_jstudent)

/* ===========================================
   ŠTUDIJNÉ ODD. – správa hlavného rozvrhu
   =========================================== */

/**
 * Načíta globálny rozvrh (bloky, ktoré vytvorilo študijné oddelenie).
 */
export function loadGlobalSchedule(): ScheduleBlock[] {
  try {
    const raw = localStorage.getItem(GLOBAL_SCHEDULE_KEY);
    return raw ? (JSON.parse(raw) as ScheduleBlock[]) : [];
  } catch (e) {
    console.error("Nepodarilo sa načítať globalSchedule", e);
    return [];
  }
}

/**
 * Uloží globálny rozvrh (používa študijné oddelenie).
 */
export function saveGlobalSchedule(blocks: ScheduleBlock[]): void {
  try {
    localStorage.setItem(GLOBAL_SCHEDULE_KEY, JSON.stringify(blocks));
  } catch (e) {
    console.error("Nepodarilo sa uložiť globalSchedule", e);
  }
}

/**
 * Vymaže celý globálny rozvrh.
 */
export function clearGlobalSchedule(): void {
  localStorage.removeItem(GLOBAL_SCHEDULE_KEY);
}

/* ===========================================
   ŠTUDENT – správa osobného výberu blokov
   =========================================== */

/**
 * Načíta výber blokov jedného študenta.
 * @returns pole ID blokov (string[])
 */
export function loadStudentSchedule(username: string): string[] {
  try {
    const raw = localStorage.getItem(STUDENT_SCHEDULE_PREFIX + username);
    return raw ? (JSON.parse(raw) as string[]) : [];
  } catch (e) {
    console.error("Nepodarilo sa načítať študentský rozvrh", e);
    return [];
  }
}

/**
 * Uloží výber blokov jedného študenta.
 * @param username - prihlasovacie meno
 * @param selectedBlockIds - ID blokov, ktoré si študent vybral
 */
export function saveStudentSchedule(
  username: string,
  selectedBlockIds: string[]
): void {
  try {
    localStorage.setItem(
      STUDENT_SCHEDULE_PREFIX + username,
      JSON.stringify(selectedBlockIds)
    );
  } catch (e) {
    console.error("Nepodarilo sa uložiť študentský rozvrh", e);
  }
}

/**
 * Vymaže študentov osobný rozvrh (všetky vybrané bloky).
 */
export function clearStudentSchedule(username: string): void {
  localStorage.removeItem(STUDENT_SCHEDULE_PREFIX + username);
}
