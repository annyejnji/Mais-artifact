import { useEffect, useMemo, useState } from "react";
import Card from "./Card";
import Button from "./Button";
import { listSessions, type SessionRec } from "./sessionsDB"; 

/* ===== Typy ===== */
type Role = "STUDENT" | "TEACHER" | "STUDY" | "ADMIN";
type TabKey =
  | "dashboard"
  | "catalog"
  | "exams"
  | "grades"
  | "profile"
  | "teacher-courses"
  | "teacher-grades"
  | "teacher-exams"
  | "attendance"
  | "announcements"
  | "teacher-students";

type Course = {
  id: number;
  code: string;
  name: string;
  credits: number;
  capacity: number;
  enrolled: number;
  type: "P" | "PV" | "V";
};
type ExamSession = {
  id: number;
  courseId: number;
  date: string; // "YYYY-MM-DD HH:mm"
  room: string;
  capacity: number;
  registered: number;
};

const parseDate = (s: string) => {
  const [d, t] = s.split(" ");
  return new Date(`${d}T${t}:00`);
};

/* ===== Demo dáta (ponechané) ===== */
const COURSES: Course[] = [
  {
    id: 1,
    code: "MAT101",
    name: "Matematika 1",
    credits: 6,
    capacity: 120,
    enrolled: 118,
    type: "P",
  },
  {
    id: 2,
    code: "PROG101",
    name: "Programovanie 1",
    credits: 6,
    capacity: 100,
    enrolled: 92,
    type: "P",
  },
  {
    id: 3,
    code: "DB201",
    name: "Databázy",
    credits: 5,
    capacity: 80,
    enrolled: 80,
    type: "PV",
  },
  {
    id: 4,
    code: "AI301",
    name: "Úvod do AI",
    credits: 5,
    capacity: 60,
    enrolled: 55,
    type: "V",
  },
];
const SESSIONS: ExamSession[] = [
  {
    id: 11,
    courseId: 1,
    date: "2025-01-20 09:00",
    room: "A-101",
    capacity: 30,
    registered: 28,
  },
  {
    id: 12,
    courseId: 2,
    date: "2025-01-22 13:00",
    room: "B-203",
    capacity: 25,
    registered: 25,
  },
  {
    id: 13,
    courseId: 3,
    date: "2025-01-25 10:00",
    room: "C-010",
    capacity: 20,
    registered: 12,
  },
];

/* ===== Pomocné utily ===== */
const toDate = (s: string) => new Date(s.replace(" ", "T"));
const fmt = (d: Date) =>
  d.toLocaleString("sk-SK", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
const isSoon = (d: Date, days = 3) => {
  const diff = (d.getTime() - Date.now()) / (1000 * 60 * 60 * 24);
  return diff >= 0 && diff <= days;
};
const withinNextDays = (d: Date, days = 7) => {
  const diff = (d.getTime() - Date.now()) / (1000 * 60 * 60 * 24);
  return diff >= 0 && diff <= days;
};

/* ===== props ===== */
type DashboardProps = {
  role: Role;
  enrollments: number[]; // používa len študent
  examRegs: number[]; // používa len študent
  currentUserUsername?: string; // kvôli učiteľovi
  goTo: (tab: TabKey) => void;
};

/* ===== importy pre učiteľa ===== */
import { getCoursesOwnedBy } from "./courseOwnersDB"; // ⬅️ SQL verzia
import {
  getStudentsForCourses,
  onEnrollmentsChange,
} from "./enrollmentsDB"; // ⬅️ PREPIS NA DB
import { listProfiles, onProfilesChange } from "./profilesDB"; // ⬅️ tu DB
import type { ProfileData } from "./profilesDB";
import { listSessionsByOwner, type AttendanceSession } from "./attendanceDB"; // ⬅️ SQL verzia

type ProfileRecord = { username: string; profile: ProfileData };

/* ===================================================================== */
/* ============================ Dashboard =============================== */
/* ===================================================================== */

const Dashboard = (props: DashboardProps) => {
  const { role } = props;
  if (role === "TEACHER") {
    return <TeacherDashboard {...props} />;
  }
  return <StudentDashboard {...props} />;
};

export default Dashboard;

/* ===================================================================== */
/* ========================= ŠTUDENTSKÝ VIEW ============================ */
/* ===================================================================== */

const NOTIF_KEY = "mais.notifications.dismissed";

function StudentDashboard({
  enrollments,
  examRegs,
  goTo,
  role,
}: DashboardProps) {
  const myCourses = useMemo(
    () => COURSES.filter((c) => enrollments.includes(c.id)),
    [enrollments]
  );
  const myCredits = useMemo(
    () => myCourses.reduce((sum, c) => sum + c.credits, 0),
    [myCourses]
  );
  const CREDIT_TARGET = 60;
  const creditsPct = Math.max(
    0,
    Math.min(100, Math.round((myCredits / CREDIT_TARGET) * 100))
  );

  type Notif = {
    id: string;
    text: string;
    kind: "info" | "warn" | "ok";
    goto?: TabKey;
  };
  const generatedNotifs: Notif[] = useMemo(() => {
    const items: Notif[] = [];
    for (const s of SESSIONS) {
      const d = toDate(s.date);
      const course = COURSES.find((c) => c.id === s.courseId);
      if (course && examRegs.includes(s.id) && isSoon(d, 3)) {
        items.push({
          id: `soon-${s.id}`,
          kind: "info",
          text: `Už o chvíľu: ${course.name} – ${fmt(d)} (${s.room}).`,
          goto: "exams",
        });
      }
    }
    for (const s of SESSIONS) {
      const d = toDate(s.date);
      const course = COURSES.find((c) => c.id === s.courseId);
      const isMine = !!course && enrollments.includes(course.id);
      const isFull = s.registered >= s.capacity;
      if (
        course &&
        isMine &&
        withinNextDays(d, 7) &&
        !examRegs.includes(s.id) &&
        isFull
      ) {
        items.push({
          id: `full-${s.id}`,
          kind: "warn",
          text: `Termín je plný: ${course.code} – ${fmt(d)}. Skús iný termín.`,
          goto: "exams",
        });
      }
    }
    if (myCredits < 20) {
      items.push({
        id: `credits-low`,
        kind: "warn",
        text: `Zatiaľ máš ${myCredits} kr. – zváž zápis ďalších predmetov.`,
        goto: "catalog",
      });
    }
    return items;
  }, [enrollments, examRegs, myCredits]);

  const [dismissed, setDismissed] = useState<string[]>([]);
  useEffect(() => {
    try {
      const raw = localStorage.getItem(NOTIF_KEY);
      if (raw) setDismissed(JSON.parse(raw));
    } catch {}
  }, []);
  const dismiss = (id: string) => {
    const next = Array.from(new Set([...dismissed, id]));
    setDismissed(next);
    try {
      localStorage.setItem(NOTIF_KEY, JSON.stringify(next));
    } catch {}
  };
  const activeNotifs = generatedNotifs.filter((n) => !dismissed.includes(n.id));

  const timeline = useMemo(() => {
    return SESSIONS.map((s) => {
      const c = COURSES.find((x) => x.id === s.courseId);
      return {
        ...s,
        course: c,
        dt: toDate(s.date),
        isReg: examRegs.includes(s.id),
      };
    })
      .filter((r) => r.course)
      .sort((a, b) => a.dt.getTime() - b.dt.getTime())
      .slice(0, 5);
  }, [examRegs]);

  const week = useMemo(() => {
    const days: {
      d: Date;
      sessions: (ExamSession & { course?: Course })[];
    }[] = [];
    const today = new Date();
    for (let i = 0; i < 7; i++) {
      const d = new Date(today);
      d.setDate(today.getDate() + i);
      const sessions = SESSIONS.filter((s) => {
        const sd = toDate(s.date);
        return (
          sd.getFullYear() === d.getFullYear() &&
          sd.getMonth() === d.getMonth() &&
          sd.getDate() === d.getDate()
        );
      }).map((s) => ({
        ...s,
        course: COURSES.find((c) => c.id === s.courseId),
      }));
      days.push({ d, sessions });
    }
    return days;
  }, []);

  return (
    <div className="grid2">
      <Card
        title={
          <div className="row">
            <span>Notifikácie</span>
            <span className="badge">{activeNotifs.length}</span>
          </div>
        }
      >
        {activeNotifs.length === 0 ? (
          <div className="muted">Žiadne nové upozornenia.</div>
        ) : (
          <ul className="notif-list">
            {activeNotifs.map((n) => (
              <li key={n.id} className={`notif ${n.kind}`}>
                <span className="notif-dot" />
                <span className="notif-text">{n.text}</span>
                <div className="flex items-center gap-2">
                  {n.goto && (
                    <Button
                      variant="outline"
                      onClick={() => {
                        goTo(n.goto!);
                        window.scrollTo({ top: 0, behavior: "smooth" });
                      }}
                    >
                      Otvoriť
                    </Button>
                  )}
                  <Button variant="ghost" onClick={() => dismiss(n.id)}>
                    Skryť
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card title="Kredity (cieľ 60)">
        <StudentCredits myCredits={myCredits} goTo={goTo} target={60} />
      </Card>

      <Card title="Najbližšie termíny">
        <ul className="timeline">
          {timeline.map((r) => (
            <li key={r.id} className="timeline-row">
              <div className="t-dot" />
              <div className="t-main">
                <div className="bold">{r.course!.name}</div>
                <div className="muted">
                  {fmt(r.dt)} · {r.room}
                </div>
              </div>
              <span className={`chip ${r.isReg ? "success" : "gray"}`}>
                {r.isReg
                  ? "Prihlásený"
                  : r.registered >= r.capacity
                  ? "Plné"
                  : "Voľné"}
              </span>
            </li>
          ))}
          {timeline.length === 0 && (
            <div className="muted">Zatiaľ žiadne termíny.</div>
          )}
        </ul>
      </Card>

      <Card title="Moje predmety">
        <ul className="list">
          {myCourses.map((c) => (
            <li key={c.id} className="row">
              <span className="bold">
                {c.code} · {c.name}
              </span>
              <span className="badge" title="Kredity">
                {c.credits} kr.
              </span>
            </li>
          ))}
          {myCourses.length === 0 && (
            <div className="muted">Zatiaľ nemáš zapísané predmety.</div>
          )}
        </ul>
      </Card>

      <Card title="Najbližší týždeň">
        <StudentWeekStrip week={week} goTo={goTo} role={role} />
      </Card>
    </div>
  );
}

function StudentCredits({
  myCredits,
  target,
  goTo,
}: {
  myCredits: number;
  target: number;
  goTo: (t: TabKey) => void;
}) {
  const pct = Math.max(
    0,
    Math.min(100, Math.round((myCredits / target) * 100))
  );
  return (
    <div className="credits-wrap">
      <div className="ring" aria-label={`Splnené ${pct}%`}>
        <svg viewBox="0 0 120 120">
          <circle className="ring-bg" cx="60" cy="60" r="52" />
          <circle
            className="ring-fg"
            cx="60"
            cy="60"
            r="52"
            style={{
              strokeDasharray: 2 * Math.PI * 52,
              strokeDashoffset:
                (1 - pct / 100) * 2 * Math.PI * 52,
            }}
          />
          <text
            x="60"
            y="60"
            dominantBaseline="central"
            textAnchor="middle"
            className="ring-text"
          >
            {myCredits} kr.
          </text>
        </svg>
      </div>
      <div className="stack">
        <div className="bold">
          Splnené: {myCredits} / {target} kr.
        </div>
        <div className="muted">~ {pct}% cieľa pre tento rok</div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            onClick={() => {
              goTo("catalog");
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
          >
            Pridať predmet
          </Button>
          <Button
            variant="outline"
            onClick={() => {
              goTo("grades");
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
          >
            Pozrieť výsledky
          </Button>
        </div>
      </div>
    </div>
  );
}

function StudentWeekStrip({
  week,
  goTo,
  role,
}: {
  week: {
    d: Date;
    sessions: (ExamSession & { course?: Course })[];
  }[];
  goTo: (t: TabKey) => void;
  role: Role;
}) {
  return (
    <div>
      <div className="weekstrip">
        {week.map(({ d, sessions }) => {
          const isToday = new Date().toDateString() === d.toDateString();
          return (
            <div
              key={d.toISOString()}
              className={`day ${isToday ? "today" : ""}`}
            >
              <div className="day-head">
                <div className="dow">
                  {d.toLocaleDateString("sk-SK", {
                    weekday: "short",
                  })}
                </div>
                <div className="dom">{d.getDate()}</div>
              </div>
              <div className="day-body">
                {sessions.slice(0, 3).map((s) => (
                  <div
                    key={s.id}
                    className="pill"
                    title={`${s.course?.name} – ${fmt(toDate(s.date))}`}
                  >
                    {s.course?.code}
                  </div>
                ))}
                {sessions.length === 0 && (
                  <div className="muted small">–</div>
                )}
              </div>
            </div>
          );
        })}
      </div>
      <div className="actions" style={{ marginTop: 10 }}>
        <Button
          variant="outline"
          onClick={() => {
            goTo("exams");
            window.scrollTo({ top: 0, behavior: "smooth" });
          }}
        >
          Prehľad termínov
        </Button>
        <Button
          variant="outline"
          onClick={() => {
            goTo("catalog");
            window.scrollTo({ top: 0, behavior: "smooth" });
          }}
        >
          Hľadať predmet
        </Button>
        {role === "TEACHER" && (
          <Button
            variant="outline"
            onClick={() => {
              goTo("teacher-grades");
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
          >
            Zadať známky
          </Button>
        )}
      </div>
    </div>
  );
}

/* ===================================================================== */
/* =========================== UČITEĽSKÝ VIEW =========================== */
/* ===================================================================== */

function TeacherDashboard({
  currentUserUsername = "",
  goTo,
}: DashboardProps) {
  // courseIds z SQLite (async)
  const [myCourseIds, setMyCourseIds] = useState<number[]>([]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const ids = await getCoursesOwnedBy(currentUserUsername);
      if (!cancelled) setMyCourseIds(ids);
    })();
    return () => {
      cancelled = true;
    };
  }, [currentUserUsername]);

  const myCourses = useMemo(
    () => COURSES.filter((c) => myCourseIds.includes(c.id)),
    [myCourseIds]
  );

  // roster -> len kvôli počtu študentov
  const [profiles, setProfiles] = useState<ProfileRecord[]>([]);
  const [rosterUsernames, setRosterUsernames] = useState<string[]>([]);

  useEffect(() => {
    const refresh = () => {
      (async () => {
        const profs = await listProfiles();
        const students = await getStudentsForCourses(myCourseIds);
        setProfiles(profs);
        setRosterUsernames(students);
      })();
    };
    const off1 = onProfilesChange(refresh);
    const off2 = onEnrollmentsChange(refresh);
    refresh();
    return () => {
      off1();
      off2();
    };
  }, [myCourseIds]);

  const studentsCount = useMemo(
    () => new Set(rosterUsernames).size,
    [rosterUsernames]
  );

  // === NAPOJENIE NA TERMÍNY Z DB (sessionsDB) ===
  const [allSessions, setAllSessions] = useState<SessionRec[]>([]);

  useEffect(() => {
    let cancelled = false;

    const reload = async () => {
      const data = await listSessions();
      if (!cancelled) {
        setAllSessions(data);
      }
    };

    void reload();

    const handler = () => {
      void reload();
    };

    window.addEventListener("sessions:changed", handler);
    return () => {
      cancelled = true;
      window.removeEventListener("sessions:changed", handler);
    };
  }, []);

  // iba moje predmety
  const teacherExamSessions = useMemo(() => {
    return allSessions
      .filter((s) => myCourseIds.includes(s.courseId))
      .map((s) => ({
        ...s,
        course: COURSES.find((c) => c.id === s.courseId)!,
        dt: parseDate(s.date),
      }))
      .sort((a, b) => a.dt.getTime() - b.dt.getTime());
  }, [allSessions, myCourseIds]);

  // dochádzka (kvôli KPI + “dnes & zajtra”) z SQLite
  const [attendanceSessions, setAttendanceSessions] = useState<
    AttendanceSession[]
  >([]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const data = await listSessionsByOwner(currentUserUsername);
      if (!cancelled) setAttendanceSessions(data);
    })();
    return () => {
      cancelled = true;
    };
  }, [currentUserUsername]);

  const myAttendance = useMemo(
    () =>
      attendanceSessions
        .map((s) => ({
          id: s.id,
          dt: new Date(s.dateISO),
          label: s.dateISO.replace("T", " "),
        }))
        .sort((a, b) => a.dt.getTime() - b.dt.getTime()),
    [attendanceSessions]
  );

  // KPI počty
  const upcomingExams14d = useMemo(
    () =>
      teacherExamSessions.filter((s) => {
        const diff =
          (s.dt.getTime() - Date.now()) / (1000 * 60 * 60 * 24);
        return diff >= 0 && diff <= 14;
      }),
    [teacherExamSessions]
  );
  const upcomingHours7d = useMemo(
    () =>
      myAttendance.filter(
        (a) =>
          a.dt.getTime() >= Date.now() &&
          a.dt.getTime() <= Date.now() + 7 * 24 * 3600 * 1000
      ),
    [myAttendance]
  );

  // Dnes & zajtra
  const todayTomorrowExams = useMemo(
    () =>
      teacherExamSessions
        .filter((s) => {
          const diffDays = Math.floor(
            (s.dt.getTime() - Date.now()) / (24 * 3600 * 1000)
          );
          return diffDays >= 0 && diffDays <= 1;
        })
        .slice(0, 4),
    [teacherExamSessions]
  );
  const todayTomorrowHours = useMemo(
    () =>
      myAttendance
        .filter((a) => {
          const diffDays = Math.floor(
            (a.dt.getTime() - Date.now()) / (24 * 3600 * 1000)
          );
          return diffDays >= 0 && diffDays <= 1;
        })
        .slice(0, 4),
    [myAttendance]
  );

  // Upozornenia
  const alerts = useMemo(() => {
    const arr: { id: string; text: string; action?: () => void }[] = [];
    for (const e of teacherExamSessions) {
      const diff =
        (e.dt.getTime() - Date.now()) / (1000 * 60 * 60 * 24);
      if (diff >= 0 && diff <= 3) {
        arr.push({
          id: `exam-${e.id}`,
          text: `Blíži sa termín: ${e.course.code} – ${e.date} (${e.room}).`,
          action: () => goTo("teacher-exams"),
        });
      }
    }
    for (const h of todayTomorrowHours) {
      arr.push({
        id: `hour-${h.id}`,
        text: `Naplánovaná hodina: ${h.label}.`,
        action: () => goTo("attendance"),
      });
    }
    if (arr.length === 0)
      arr.push({ id: "empty", text: "Žiadne urgentné upozornenia." });
    return arr;
  }, [teacherExamSessions, todayTomorrowHours, goTo]);

  return (
    <div className="grid2">
      {/* KPI dlaždice */}
      <Card title="Prehľad">
        <div
          className="kpis"
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(4, minmax(0,1fr))",
            gap: 12,
          }}
        >
          <div className="kpi">
            <div className="kpi-num">{myCourses.length}</div>
            <div className="kpi-label">Predmety</div>
          </div>
          <div className="kpi">
            <div className="kpi-num">{studentsCount}</div>
            <div className="kpi-label">Študenti</div>
          </div>
          <div className="kpi">
            <div className="kpi-num">
              {upcomingExams14d.length}
            </div>
            <div className="kpi-label">Skúšky (14 dní)</div>
          </div>
          <div className="kpi">
            <div className="kpi-num">
              {upcomingHours7d.length}
            </div>
            <div className="kpi-label">Hodiny (7 dní)</div>
          </div>
        </div>
      </Card>

      {/* Dnes & zajtra */}
      <Card title="Dnes & zajtra">
        <ul className="list">
          {todayTomorrowExams.map((e) => (
            <li key={`e-${e.id}`} className="row">
              <span>
                <strong>Skúška</strong> · {e.course.code} · {e.date} ·{" "}
                {e.room}
              </span>
              <Button
                variant="outline"
                onClick={() => goTo("teacher-exams")}
              >
                Otvoriť
              </Button>
            </li>
          ))}
          {todayTomorrowHours.map((h) => (
            <li key={`h-${h.id}`} className="row">
              <span>
                <strong>Hodina</strong> · {h.label}
              </span>
              <Button
                variant="outline"
                onClick={() => goTo("attendance")}
              >
                Dochádzka
              </Button>
            </li>
          ))}
          {todayTomorrowExams.length + todayTomorrowHours.length === 0 && (
            <div className="muted">
              Na najbližších 48 hodín nič naplánované.
            </div>
          )}
        </ul>
      </Card>

      {/* Upozornenia */}
      <Card title="Upozornenia">
        <ul className="notif-list">
          {alerts.map((a) => (
            <li key={a.id} className="notif info">
              <span className="notif-dot" />
              <span className="notif-text">{a.text}</span>
              {a.action && (
                <Button variant="outline" onClick={a.action}>
                  Otvoriť
                </Button>
              )}
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
