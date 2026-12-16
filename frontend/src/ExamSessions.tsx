import { useEffect, useMemo, useState } from "react";
import Card from "./Card";
import Button from "./Button";
import { listSessions, type SessionRec } from "./sessionsDB";
import {
  toggleRegistration,
  getUserRegistrations,
  readAllRegs,
} from "./examRegsDB"; // ⬅️ pôvodne examRegsStore

type Role = "STUDENT" | "TEACHER" | "STUDY" | "ADMIN";

// prepojíme na DB typ
type Session = SessionRec;

const COURSES = [
  { id: 1, code: "MAT101", name: "Matematika 1" },
  { id: 2, code: "PROG101", name: "Programovanie 1" },
  { id: 3, code: "DB201", name: "Databázy" },
];

type Props = {
  /** odovzdaj napr. { username: "jstudent", role: "STUDENT" } */
  currentUser: { username: string; role: Role };
  /** register pre dashboard – bude sa syncovať zo store; môžeš pokojne poslať stav z App */
  examRegs: number[];
  setExamRegs: React.Dispatch<React.SetStateAction<number[]>>;
};

type FilterState = {
  q: string;
  status: "all" | "open" | "registered" | "full";
  sort: "date-asc" | "date-desc";
};

const formatDate = (s: string) => {
  const [d, t] = s.split(" ");
  const [y, m, day] = d.split("-").map(Number);
  return `${y}-${String(m).padStart(2, "0")}-${String(day).padStart(
    2,
    "0"
  )} ${t}`;
};

const parseDate = (s: string) => {
  const [d, t] = s.split(" ");
  return new Date(`${d}T${t}:00`);
};

type RegMap = Record<number, string[]>;

const ExamSessions = ({ currentUser, examRegs, setExamRegs }: Props) => {
  const { username } = currentUser;

  // sessions list (z DB)
  const [sessions, setSessions] = useState<Session[]>([]);

  useEffect(() => {
    let cancelled = false;

    const reload = async () => {
      const data = await listSessions();
      if (!cancelled) {
        setSessions(data);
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

  // mapovanie sessionId -> usernames (pre kapacity, full/voľné atď.)
  const [regMap, setRegMap] = useState<RegMap>({});

  useEffect(() => {
    let cancelled = false;

    const reloadRegs = async () => {
      const all = await readAllRegs();
      if (!cancelled) {
        setRegMap(all);
      }
    };

    void reloadRegs();

    const h = () => {
      void reloadRegs();
    };

    window.addEventListener("examregs:changed", h);
    return () => {
      cancelled = true;
      window.removeEventListener("examregs:changed", h);
    };
  }, []);

  // sync registrácií pre tohto používateľa (kvôli dashboardu)
  useEffect(() => {
    let cancelled = false;

    const syncMine = async () => {
      const ids = await getUserRegistrations(username);
      if (!cancelled) {
        setExamRegs(ids);
      }
    };

    void syncMine();
    const h = () => {
      void syncMine();
    };
    window.addEventListener("examregs:changed", h);
    return () => {
      cancelled = true;
      window.removeEventListener("examregs:changed", h);
      // eslint-disable-next-line react-hooks/exhaustive-deps
    };
  }, [username, setExamRegs]);

  const [f, setF] = useState<FilterState>({
    q: "",
    status: "all",
    sort: "date-asc",
  });

  // na detekciu konfliktov
  const registeredDates = useMemo(() => {
    return sessions
      .filter((s) => examRegs.includes(s.id))
      .map((s) => ({
        id: s.id,
        start: parseDate(s.date),
        end: new Date(parseDate(s.date).getTime() + 2 * 60 * 60 * 1000),
      }));
  }, [examRegs, sessions]);

  const filtered = useMemo(() => {
    const q = f.q.trim().toLowerCase();
    const byText = (s: Session) => {
      const c = COURSES.find((x) => x.id === s.courseId)!;
      return (
        c.code.toLowerCase().includes(q) ||
        c.name.toLowerCase().includes(q) ||
        s.room.toLowerCase().includes(q)
      );
    };

    let list = sessions.filter((s) => (q ? byText(s) : true));

    if (f.status !== "all") {
      list = list.filter((s) => {
        const registered = regMap[s.id]?.length ?? 0;
        const full = registered >= s.capacity;
        const reg = examRegs.includes(s.id);
        if (f.status === "open") return !full;
        if (f.status === "registered") return reg;
        if (f.status === "full") return full && !reg;
        return true;
      });
    }

    list.sort((a, b) =>
      f.sort === "date-asc"
        ? parseDate(a.date).getTime() - parseDate(b.date).getTime()
        : parseDate(b.date).getTime() - parseDate(a.date).getTime()
    );

    return list;
  }, [f, examRegs, sessions, regMap]);

  const toICS = (
    title: string,
    start: Date,
    end: Date,
    location: string
  ) => {
    const pad = (n: number) => String(n).padStart(2, "0");
    const fmt = (dt: Date) =>
      `${dt.getUTCFullYear()}${pad(dt.getUTCMonth() + 1)}${pad(
        dt.getUTCDate()
      )}T${pad(dt.getUTCHours())}${pad(dt.getUTCMinutes())}00Z`;

    const content = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//MAIS Demo//EN",
      "BEGIN:VEVENT",
      `UID:${Date.now()}@mais-demo`,
      `DTSTAMP:${fmt(new Date())}`,
      `DTSTART:${fmt(start)}`,
      `DTEND:${fmt(end)}`,
      `SUMMARY:${title}`,
      `LOCATION:${location}`,
      "END:VEVENT",
      "END:VCALENDAR",
    ].join("\r\n");

    const blob = new Blob([content], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${title.replace(/\s+/g, "_")}.ics`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const hasConflict = (s: Session) => {
    const start = parseDate(s.date);
    const end = new Date(start.getTime() + 2 * 60 * 60 * 1000);
    return registeredDates.some((r) => {
      if (r.id === s.id) return false;
      return start < r.end && end > r.start;
    });
  };

  const toggle = async (s: Session) => {
    const registered = regMap[s.id]?.length ?? 0;
    const full = registered >= s.capacity;
    const reg = examRegs.includes(s.id);
    if (!reg && full) return;
    if (!reg && hasConflict(s)) return;
    await toggleRegistration(s.id, username); // zapíše/odhlási v DB, vyhodí event
  };

  return (
    <div className="stack">
      {/* Filter panel */}
      <Card title="Filter">
        <div className="row">
          <input
            className="form-input"
            placeholder="Hľadať podľa kódu, názvu, miestnosti…"
            value={f.q}
            onChange={(e) =>
              setF((p) => ({ ...p, q: e.target.value }))
            }
            style={{ maxWidth: 360 }}
          />
          <select
            className="form-input"
            value={f.status}
            onChange={(e) =>
              setF((p) => ({
                ...p,
                status: e.target.value as FilterState["status"],
              }))
            }
          >
            <option value="all">Všetky</option>
            <option value="open">Voľné</option>
            <option value="registered">Prihlásené</option>
            <option value="full">Plné</option>
          </select>
          <select
            className="form-input"
            value={f.sort}
            onChange={(e) =>
              setF((p) => ({
                ...p,
                sort: e.target.value as FilterState["sort"],
              }))
            }
          >
            <option value="date-asc">Dátum ↑</option>
            <option value="date-desc">Dátum ↓</option>
          </select>
        </div>
      </Card>

      {/* Zoznam termínov */}
      <div className="grid2">
        {filtered.map((s) => {
          const c = COURSES.find((x) => x.id === s.courseId)!;
          const registered = regMap[s.id]?.length ?? 0;
          const full = registered >= s.capacity;
          const reg = examRegs.includes(s.id);
          const left = Math.max(0, s.capacity - registered);

          const start = parseDate(s.date);
          const end = new Date(start.getTime() + 2 * 60 * 60 * 1000);

          return (
            <Card
              key={s.id}
              title={`${c.code} · ${c.name}`}
              actions={<span className="badge">{s.room}</span>}
            >
              <div className="stack">
                <div className="muted">
                  {formatDate(s.date)} · Kapacita {registered}/{s.capacity}
                </div>

                {/* Stav – žiadny progress bar */}
                <div
                  className="session-cap"
                  style={{
                    display: "flex",
                    gap: 8,
                    alignItems: "center",
                  }}
                >
                  <span
                    className={`chip ${full ? "gray" : "subtle"}`}
                    title="Voľné miesta"
                  >
                    {left} voľných
                  </span>
                  {reg && <span className="chip success">Prihlásený</span>}
                  {full && !reg && (
                    <span className="chip gray">Plné</span>
                  )}
                  {!reg && hasConflict(s) && (
                    <span className="chip warn">Konflikt</span>
                  )}
                </div>

                <div className="row">
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      onClick={() =>
                        toICS(
                          `${c.code} · ${c.name}`,
                          start,
                          end,
                          s.room
                        )
                      }
                    >
                      Pridať do kalendára
                    </Button>
                  </div>

                  <Button
                    onClick={() => void toggle(s)}
                    disabled={
                      (full && !reg) || (!reg && hasConflict(s))
                    }
                  >
                    {reg
                      ? "Odhlásiť"
                      : full
                      ? "Plné"
                      : hasConflict(s)
                      ? "Konflikt"
                      : "Prihlásiť"}
                  </Button>
                </div>
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
};

export default ExamSessions;
