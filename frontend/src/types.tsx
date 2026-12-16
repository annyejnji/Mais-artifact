export type Role = "STUDENT" | "TEACHER" | "STUDY" | "ADMIN";
export type Session = { username: string; role: Role };
export type DemoUser = { username: string; password: string; role: Role };
