export type Weekday = "Po" | "Ut" | "St" | "Št" | "Pi";
export type BlockType = "Prednáška" | "Cvičenie" | "Seminár";

export interface ScheduleBlock {
  id: string;          // unikátne ID bloku
  courseId: number;    // ID z COURSES
  courseCode: string;  // MAT101
  courseName: string;  // Matematika 1
  type: BlockType;
  day: Weekday;
  start: string;       // "08:00"
  end: string;         // "09:30"
  room: string;
  group?: string;
}
