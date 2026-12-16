// src/App.tsx
import { useState, useEffect } from "react";
import "./App.css";

import Login from "./Login";
import Dashboard from "./Dashboard";
import CourseCatalog from "./CourseCatalog";
import ExamSessions from "./ExamSessions";
import Grades from "./Grades";
import Button from "./Button";
import type { Role, Session, DemoUser } from "./types";
import Profile from "./Profile";
import TeacherCourses from "./TeacherCourses";
import TeacherGradebook from "./TeacherGradebook";
import TeacherExams from "./TeacherExams";
import Attendance from "./Attendance";
import Announcements from "./Announcements";
import StudentAnnouncements from "./StudentAnnouncements";
import StudentMyCourses from "./StudentMyCourses";
import StudentCourseMaterials from "./StudentCourseMaterials";
import TeacherRoster from "./TeacherRoster";
import { saveStudentEnrollments } from "./enrollmentsDB"; // ⬅️ už DB verzia
import StudyOverview from "./StudyOverview";
import StudentSchedule from "./StudentSchedule";
import StudentPrintReports from "./StudentPrintReports";
import StudySchedule from "./StudySchedule";
import TeacherSchedule from "./TeacherSchedule";

/* ---------- Typ pre názvy kariet ---------- */
type TabKey =
  | "dashboard"
  // študent
  | "my-courses"
  | "catalog"
  | "exams"
  | "grades"
  | "materials"
  | "announcements"
  | "schedule"
  | "profile"
  | "print-reports"
  // učiteľ
  | "teacher-courses"
  | "teacher-grades"
  | "teacher-exams"
  | "attendance"
  | "teacher-students"
  | "teacher-schedule"
  // študijné
  | "study-requests"
  | "study-schedule";

/* ---------- Auth: pevné demo účty + session ---------- */
const DEMO_USERS: DemoUser[] = [
  { username: "jstudent", password: "student123", role: "STUDENT" },
  { username: "uteach", password: "teacher123", role: "TEACHER" },
  { username: "studak", password: "study123", role: "STUDY" },
  { username: "admin", password: "admin123", role: "ADMIN" },
];

const SESSION_KEY = "uis.session";

/* ---------- Funkcia: výpočet akademického roka a semestra ---------- */
type SemesterInfo = {
  academicYear: string;
  semesterLabel: string;
  week: number; // 0 = mimo semestra
};

const getAcademicInfo = (date: Date): SemesterInfo => {
  const month = date.getMonth(); // 0–11
  const year = date.getFullYear();

  // akademický rok: začína v septembri
  const academicStartYear = month >= 8 ? year : year - 1; // 8 = september
  const academicYear = `${academicStartYear}/${academicStartYear + 1}`;

  // tu si vieš upraviť reálne dátumy semestrov
  const semesters = [
    {
      key: "ZS",
      label: "Zimný semester",
      start: new Date(academicStartYear, 8, 16), // 16.9.
      weeks: 13,
    },
    {
      key: "LS",
      label: "Letný semester",
      start: new Date(academicStartYear + 1, 1, 10), // 10.2.
      weeks: 13,
    },
  ];

  for (const sem of semesters) {
    const diffMs = date.getTime() - sem.start.getTime();
    const diffDays = diffMs / (1000 * 60 * 60 * 24);
    if (diffDays >= 0 && diffDays < sem.weeks * 7) {
      const week = Math.floor(diffDays / 7) + 1;
      return { academicYear, semesterLabel: sem.label, week };
    }
  }

  // mimo vyučovacieho obdobia
  return {
    academicYear,
    semesterLabel: "Mimo semestra",
    week: 0,
  };
};

/* ---------- Session manipulácia ---------- */
const readSession = (): Session | null => {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as Session) : null;
  } catch {
    return null;
  }
};

const writeSession = (s: Session | null) => {
  if (s) localStorage.setItem(SESSION_KEY, JSON.stringify(s));
  else localStorage.removeItem(SESSION_KEY);
};

/* ---------- Hlavná aplikácia ---------- */
const App = () => {
  const [session, setSession] = useState<Session | null>(() => readSession());
  const [tab, setTab] = useState<TabKey>("dashboard");
  const [enrollments, setEnrollments] = useState<number[]>([1, 2]);
  const [examRegs, setExamRegs] = useState<number[]>([11]);
  const [selectedCourseId, setSelectedCourseId] = useState<number | null>(null);

  const academicInfo = getAcademicInfo(new Date());

  // Synchronizácia zápisov do centrálneho úložiska (len pre študenta) → SQLite enrollmentsDB
  useEffect(() => {
    if (!session || session.role !== "STUDENT") return;

    (async () => {
      try {
        await saveStudentEnrollments(session.username, enrollments);
      } catch {
        // tu nechávame ticho, aby UI nespadlo kvôli chybe perzistencie
      }
    })();
  }, [session, enrollments]);

  if (!session) {
    return (
      <Login
        demoUsers={DEMO_USERS}
        onLogin={(s, remember) => {
          setSession(s);
          if (remember) writeSession(s);
          const nextTab: TabKey =
            s.role === "STUDY"
              ? "study-requests"
              : s.role === "TEACHER"
              ? "teacher-courses"
              : "dashboard";
          setTab(nextTab);
        }}
      />
    );
  }

  const { role } = session;

  /* ---------- Navigácia podľa roly ---------- */
  let navItems: [TabKey, string][] = [];

  if (role === "STUDENT") {
    navItems = [
      ["dashboard", "Prehľad"],
      ["my-courses", "Moje predmety"],
      ["catalog", "Katalóg predmetov"],
      ["exams", "Termíny skúšok"],
      ["grades", "Výsledky"],
      ["schedule", "Rozvrh"],
      ["print-reports", "Tlačové zostavy"],
      ["announcements", "Oznamy"],
      ["profile", "Profil"],
    ];
  } else if (role === "TEACHER") {
    navItems = [
      ["dashboard", "Prehľad"],
      ["teacher-courses", "Moje predmety"],
      ["teacher-schedule", "Rozvrh"],
      ["teacher-grades", "Známkovanie"],
      ["teacher-exams", "Termíny"],
      ["attendance", "Dochádzka"],
      ["teacher-students", "Študenti"],
      ["announcements", "Oznamy"],
    ];
  } else if (role === "STUDY" || role === "ADMIN") {
    navItems = [
      ["study-requests", "Žiadosti študijného oddelenia"],
      ["study-schedule", "Rozvrh predmetov"],
    ];
  }

  /* ---------- Funkcie ---------- */
  const logout = () => {
    writeSession(null);
    setSession(null);
  };

  const goToAnnouncements = (courseId?: number) => {
    if (courseId) setSelectedCourseId(courseId);
    setTab("announcements");
  };

  const openMaterials = (courseId: number) => {
    setSelectedCourseId(courseId);
    setTab("materials");
  };

  const backToMyCourses = () => setTab("my-courses");

  /* ---------- Render ---------- */
  return (
    <div className="app">
      <header className="header">
        <div className="wrap">
          <div className="title-row">
            <h1 className="brand-title">
              <span className="brand-long">Univerzitný informačný systém</span>
              <span className="brand-mark">MAIS</span>
            </h1>
          </div>

          <div className="actions-row">
            <div className="actions-meta">
              <div className="muted" style={{ fontSize: 12 }}>
                {session.username} · role: {role}
              </div>
              <div className="chip chip-semester">
                {academicInfo.academicYear} · {academicInfo.semesterLabel}
                {academicInfo.week > 0 && ` · týždeň ${academicInfo.week}`}
              </div>
            </div>

            <Button variant="ghost" onClick={logout}>
              Odhlásiť
            </Button>
          </div>
        </div>

        <div className="wrap">
          <nav className="tabs">
            {navItems.map(([key, label]) => (
              <Button
                key={key}
                variant={tab === key ? "solid" : "outline"}
                onClick={() => setTab(key)}
              >
                {label}
              </Button>
            ))}
          </nav>
        </div>
      </header>

      <main className="container">
        {/* ---------- Dashboard ---------- */}
        {tab === "dashboard" && role === "STUDENT" && (
          <Dashboard
            role={role as Role}
            enrollments={enrollments}
            examRegs={examRegs}
            currentUserUsername={session.username}
            goTo={(t) => setTab(t)}
          />
        )}

        {/* ---------- Študent ---------- */}
        {tab === "my-courses" && role === "STUDENT" && (
          <StudentMyCourses
            enrollments={enrollments}
            setEnrollments={setEnrollments}
            onOpenAnnouncements={(cid) => goToAnnouncements(cid)}
            onOpenMaterials={(cid) => openMaterials(cid)}
            onGoToCatalog={() => setTab("catalog")}
          />
        )}

        {tab === "materials" && role === "STUDENT" && (
          <StudentCourseMaterials
            courseId={selectedCourseId}
            onBack={backToMyCourses}
          />
        )}

        {tab === "catalog" && role === "STUDENT" && (
          <CourseCatalog
            enrollments={enrollments}
            setEnrollments={setEnrollments}
          />
        )}

        {tab === "exams" && role === "STUDENT" && (
          <ExamSessions
            currentUser={session}
            examRegs={examRegs}
            setExamRegs={setExamRegs}
          />
        )}

        {tab === "grades" && role === "STUDENT" && (
          <Grades username={session.username} />
        )}

        {tab === "schedule" && role === "STUDENT" && (
          <StudentSchedule
            enrollments={enrollments}
            username={session.username}
          />
        )}

        {tab === "print-reports" && role === "STUDENT" && (
          <StudentPrintReports username={session.username} />
        )}

        {tab === "announcements" && role === "STUDENT" && (
          <StudentAnnouncements
            username={session.username}
            courseId={selectedCourseId ?? undefined}
          />
        )}

        {tab === "profile" && role === "STUDENT" && <Profile />}

        {/* ---------- Učiteľ ---------- */}
        {tab === "dashboard" && role === "TEACHER" && (
          <Dashboard
            role={role as Role}
            enrollments={enrollments}
            examRegs={examRegs}
            currentUserUsername={session.username}
            goTo={(t) => setTab(t)}
          />
        )}

        {tab === "teacher-courses" && role === "TEACHER" && (
          <TeacherCourses
            onOpenGrades={(cid) => {
              setSelectedCourseId(cid);
              setTab("teacher-grades");
            }}
            onOpenExams={(cid) => {
              setSelectedCourseId(cid);
              setTab("teacher-exams");
            }}
            onOpenStudents={(cid) => {
              setSelectedCourseId(cid);
              setTab("teacher-students");
            }}
          />
        )}

        {tab === "teacher-schedule" && role === "TEACHER" && (
          <TeacherSchedule username={session.username} />
        )}

        {tab === "teacher-grades" && role === "TEACHER" && (
          <TeacherGradebook teacherUsername={session.username} />
        )}

        {tab === "teacher-exams" && role === "TEACHER" && (
          <TeacherExams />
        )}

        {tab === "attendance" && role === "TEACHER" && (
          <Attendance teacherUsername={session.username} />
        )}

        {tab === "teacher-students" && role === "TEACHER" && (
          <TeacherRoster teacherUsername={session.username} />
        )}

        {tab === "announcements" && role === "TEACHER" && (
          <Announcements teacherUsername={session.username} />
        )}

        {/* ---------- Študijné oddelenie ---------- */}
        {tab === "study-requests" && (role === "STUDY" || role === "ADMIN") && (
          <StudyOverview />
        )}

        {tab === "study-schedule" && (role === "STUDY" || role === "ADMIN") && (
          <StudySchedule />
        )}
      </main>

      <footer className="footer muted">
        <small>Demo UIS · pevné účty · voliteľná session v prehliadači</small>
      </footer>
    </div>
  );
};

export default App;
