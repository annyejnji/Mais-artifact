import { useEffect, useMemo, useRef, useState } from "react";
import Card from "./Card";
import Button from "./Button";
import {
  listSessions,
  addSession,
  updateSession,
  removeSession,
  type SessionRec,
} from "./sessionsDB";

type Session = SessionRec;

const COURSES = [
  { id: 1, code: "MAT101", name: "Matematika 1" },
  { id: 2, code: "PROG101", name: "Programovanie 1" },
  { id: 3, code: "DB201", name: "Databázy" },
];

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

const TeacherExams = () => {
  // zoznam termínov z DB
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

  // toggle formulára
  const formWrapRef = useRef<HTMLDivElement | null>(null);
  const [showForm, setShowForm] = useState(false);

  // edit / create form
  const [editId, setEditId] = useState<number | null>(null);
  const [form, setForm] = useState<{
    courseId: number;
    date: string;
    time: string;
    room: string;
    capacity: number;
  }>({
    courseId: 1,
    date: "2025-01-20",
    time: "09:00",
    room: "A-101",
    capacity: 30,
  });

  const openCreate = () => {
    setEditId(null);
    setForm({
      courseId: 1,
      date: "2025-01-20",
      time: "09:00",
      room: "A-101",
      capacity: 30,
    });
    setShowForm(true);
    setTimeout(
      () => formWrapRef.current?.scrollIntoView({ behavior: "smooth" }),
      0
    );
  };

  const submit = async () => {
    const dateTime = `${form.date} ${form.time}`;
    if (editId) {
      await updateSession(editId, {
        courseId: form.courseId,
        date: dateTime,
        room: form.room.trim(),
        capacity: Math.max(1, Math.floor(form.capacity)),
      });
      setEditId(null);
    } else {
      await addSession({
        courseId: form.courseId,
        date: dateTime,
        room: form.room.trim(),
        capacity: Math.max(1, Math.floor(form.capacity)),
      });
    }
    setShowForm(false);
  };

  const startEdit = (s: Session) => {
    setEditId(s.id);
    const [d, t] = s.date.split(" ");
    setForm({
      courseId: s.courseId,
      date: d,
      time: t,
      room: s.room,
      capacity: s.capacity,
    });
    setShowForm(true);
    setTimeout(
      () => formWrapRef.current?.scrollIntoView({ behavior: "smooth" }),
      0
    );
  };

  const del = async (id: number) => {
    await removeSession(id);
  };

  // jednoduché triedenie podľa dátumu (vzostupne)
  const sorted = useMemo(
    () =>
      [...sessions].sort(
        (a, b) => parseDate(a.date).getTime() - parseDate(b.date).getTime()
      ),
    [sessions]
  );

  return (
    <div className="stack">
      <div className="row" style={{ justifyContent: "flex-end" }}>
        <Button onClick={openCreate}>+ Vytvoriť termín</Button>
      </div>

      {/* Formulár (vypínateľný) */}
      {showForm && (
        <div ref={formWrapRef}>
          <Card
            title={
              editId ? "Upraviť termín skúšky" : "Vytvoriť termín skúšky"
            }
          >
            <div
              className="grid"
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr 1fr 1fr 1fr auto",
                gap: 12,
              }}
            >
              <label className="stack">
                <span className="muted">Predmet</span>
                <select
                  value={form.courseId}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      courseId: Number(e.target.value),
                    }))
                  }
                >
                  {COURSES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.code} – {c.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="stack">
                <span className="muted">Dátum</span>
                <input
                  type="date"
                  value={form.date}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, date: e.target.value }))
                  }
                />
              </label>

              <label className="stack">
                <span className="muted">Čas</span>
                <input
                  type="time"
                  value={form.time}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, time: e.target.value }))
                  }
                />
              </label>

              <label className="stack">
                <span className="muted">Miestnosť</span>
                <input
                  value={form.room}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, room: e.target.value }))
                  }
                  placeholder="A-101"
                />
              </label>

              <label className="stack">
                <span className="muted">Kapacita</span>
                <input
                  type="number"
                  min={1}
                  value={form.capacity}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      capacity: Number(e.target.value),
                    }))
                  }
                />
              </label>

              <div className="stack" style={{ alignSelf: "end" }}>
                <Button onClick={submit}>
                  {editId ? "Uložiť zmeny" : "Vytvoriť"}
                </Button>
                <Button
                  variant="ghost"
                  onClick={() => setShowForm(false)}
                >
                  Zrušiť
                </Button>
              </div>
            </div>
          </Card>
        </div>
      )}

      {/* Zoznam termínov (bez progress barov) */}
      <div className="grid2">
        {sorted.map((s) => {
          const c = COURSES.find((x) => x.id === s.courseId)!;
          return (
            <Card
              key={s.id}
              title={`${c.code} · ${formatDate(s.date)}`}
              actions={<span className="badge">{s.room}</span>}
            >
              <div
                className="row"
                style={{ alignItems: "center", gap: 12 }}
              >
                <div className="muted">Kapacita {s.capacity}</div>
                <div
                  style={{
                    marginLeft: "auto",
                    display: "flex",
                    gap: 8,
                  }}
                >
                  <Button
                    variant="outline"
                    onClick={() => startEdit(s)}
                  >
                    Upraviť
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => del(s.id)}
                  >
                    Zmazať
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

export default TeacherExams;
