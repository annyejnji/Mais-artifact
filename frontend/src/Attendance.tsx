// src/Attendance.tsx
import { useEffect, useMemo, useState, useCallback } from "react";
import Card from "./Card";
import Button from "./Button";
import { getCoursesOwnedBy } from "./courseOwnersDB";
import { getStudentsForCourses, onEnrollmentsChange } from "./enrollmentsDB";
import { listProfiles, onProfilesChange } from "./profilesDB"; // ⬅️ zmena na DB
import type { ProfileData } from "./profilesDB";
import {
  AttendanceSession,
  AttendanceMap,
  createSession,
  listSessionsByOwner,
  readAttendance,
  writeAttendance,
  deleteSession,
} from "./attendanceDB";

type Props = { teacherUsername: string };

type RosterItem = {
  username: string;
  fullName: string;
  studentId?: string;
  email?: string;
};

type ProfileRecord = { username: string; profile: ProfileData };

export default function Attendance({ teacherUsername }: Props) {
  /* ---------- roster ---------- */
  // courseIds sa už berú z SQLite (async)
  const [myCourseIds, setMyCourseIds] = useState<number[]>([]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const ids = await getCoursesOwnedBy(teacherUsername);
      if (!cancelled) setMyCourseIds(ids);
    })();
    return () => {
      cancelled = true;
    };
  }, [teacherUsername]);

  const [profiles, setProfiles] = useState<ProfileRecord[]>([]);
  const [rosterUsernames, setRosterUsernames] = useState<string[]>([]);

  const roster: RosterItem[] = useMemo(() => {
    const set = new Set(rosterUsernames);
    return profiles
      .filter((p) => set.has(p.username))
      .map((p) => ({
        username: p.username,
        fullName: p.profile.fullName || p.username,
        studentId: p.profile.studentId,
        email: p.profile.email,
      }))
      .sort((a, b) => a.fullName.localeCompare(b.fullName));
  }, [profiles, rosterUsernames]);

  useEffect(() => {
    const refreshRoster = () => {
      (async () => {
        const profs = await listProfiles();
        const students = await getStudentsForCourses(myCourseIds);
        setProfiles(profs);
        setRosterUsernames(students);
      })();
    };

    const off1 = onProfilesChange(refreshRoster);
    const off2 = onEnrollmentsChange(refreshRoster);
    refreshRoster();
    return () => {
      off1();
      off2();
    };
  }, [myCourseIds]);

  /* ---------- sessions ---------- */
  const [sessions, setSessions] = useState<AttendanceSession[]>([]);

  const reloadSessions = useCallback(async () => {
    const data = await listSessionsByOwner(teacherUsername);
    setSessions(data);
  }, [teacherUsername]);

  useEffect(() => {
    reloadSessions();
  }, [reloadSessions]);

  /* ---------- session stats (badge present/total) ---------- */
  const [sessionStats, setSessionStats] = useState<
    Record<string, { present: number; total: number }>
  >({});

  useEffect(() => {
    if (sessions.length === 0) {
      setSessionStats({});
      return;
    }

    const total = roster.length;

    (async () => {
      const entries = await Promise.all(
        sessions.map(async (s) => {
          const map = await readAttendance(s.id);
          const present = roster.filter((r) => map[r.username]).length;
          return [s.id, { present, total }] as const;
        })
      );

      const obj: Record<string, { present: number; total: number }> = {};
      for (const [id, stat] of entries) obj[id] = stat;
      setSessionStats(obj);
    })();
  }, [sessions, roster]);

  /* ---------- nová hodina ---------- */
  const [showNew, setShowNew] = useState(false);
  const [newDate, setNewDate] = useState(() => toInputDateTime(new Date()));

  async function addSession() {
    await createSession({
      owner: teacherUsername,
      dateISO: newDate,
      topic: "", // téma sa nepoužíva, nechávame prázdne kvôli typu v úložisku
      courseIds: myCourseIds,
    });
    setShowNew(false);
    reloadSessions();
  }

  /* ---------- evidencia ---------- */
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const activeSession = useMemo(
    () => sessions.find((s) => s.id === activeSessionId) || null,
    [sessions, activeSessionId]
  );

  const [attMap, setAttMap] = useState<AttendanceMap>({});

  // načítaj mapu dochádzky pre aktívnu hodinu
  useEffect(() => {
    if (!activeSessionId) {
      setAttMap({});
      return;
    }
    (async () => {
      const map = await readAttendance(activeSessionId);
      setAttMap(map);
    })();
  }, [activeSessionId]);

  const presentCount = useMemo(() => {
    const set = new Set(roster.map((r) => r.username));
    return Object.entries(attMap).reduce(
      (acc, [u, pres]) => acc + (pres && set.has(u) ? 1 : 0),
      0
    );
  }, [attMap, roster]);

  /* ---------- mazanie hodiny ---------- */
  async function removeSession(id: string) {
    const yes = window.confirm(
      "Naozaj chceš zmazať túto hodinu? Zmaže sa aj uložená evidencia. Akcia je nevratná."
    );
    if (!yes) return;

    await deleteSession(id);

    if (activeSessionId === id) {
      setActiveSessionId(null);
      setAttMap({});
    }

    reloadSessions();
  }

  /* ---------- CSV export ---------- */
  async function exportCsv(session: AttendanceSession) {
    const map = await readAttendance(session.id);
    const header = ["username", "fullName", "studentId", "email", "present"];
    const lines = [header.join(",")];
    const set = new Set(roster.map((r) => r.username));
    const rows = roster.map((r) => {
      const present = map[r.username] ? "1" : "0";
      return [
        r.username,
        csvSafe(r.fullName),
        csvSafe(r.studentId || ""),
        csvSafe(r.email || ""),
        present,
      ].join(",");
    });
    for (const u of Object.keys(map)) {
      if (!set.has(u)) rows.push([u, "", "", "", map[u] ? "1" : "0"].join(","));
    }
    lines.push(...rows);
    const blob = new Blob([lines.join("\n")], {
      type: "text/csv;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const niceDate = session.dateISO
      .replace("T", " ")
      .slice(0, 16)
      .replaceAll(":", "-");
    const a = document.createElement("a");
    a.href = url;
    a.download = `dochadzka_${niceDate}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  /* ---------- helpers na zápis dochádzky ---------- */

  async function setAllForActive(present: boolean) {
    if (!activeSessionId) return;
    const usernames = roster.map((r) => r.username);

    const newMap: AttendanceMap = { ...attMap };
    for (const u of usernames) newMap[u] = present;

    setAttMap(newMap);
    await writeAttendance(activeSessionId, newMap);
  }

  async function setOneForActive(username: string, present: boolean) {
    if (!activeSessionId) return;
    const newMap: AttendanceMap = { ...attMap, [username]: present };
    setAttMap(newMap);
    await writeAttendance(activeSessionId, newMap);
  }

  /* =================== RENDER =================== */
  return (
    <div className="stack">
      <div className="row" style={{ justifyContent: "flex-end", gap: 8 }}>
        {!showNew && (
          <Button onClick={() => setShowNew(true)}>+ Nová hodina</Button>
        )}
      </div>

      {showNew && (
        <Card
          title="Nová hodina"
          actions={
            <Button variant="ghost" onClick={() => setShowNew(false)}>
              Zrušiť
            </Button>
          }
        >
          <div
            className="grid"
            style={{ gridTemplateColumns: "1fr auto", gap: 12 }}
          >
            <label className="stack">
              <span className="muted">Dátum a čas</span>
              <input
                type="datetime-local"
                value={newDate}
                onChange={(e) => setNewDate(e.target.value)}
              />
            </label>
            <div className="row" style={{ alignItems: "flex-end" }}>
              <Button onClick={addSession}>Vytvoriť</Button>
            </div>
          </div>
        </Card>
      )}

      <div className="grid2">
        {sessions.map((s) => {
          const stats = sessionStats[s.id];
          const present = stats?.present ?? 0;
          const total = stats?.total ?? roster.length;
          const title = fromISOToHuman(s.dateISO);
          return (
            <Card
              key={s.id}
              title={title}
              actions={<span className="badge">{present}/{total}</span>}
            >
              <div className="actions">
                <Button
                  variant="outline"
                  onClick={() => setActiveSessionId(s.id)}
                >
                  Evidovať dochádzku
                </Button>
                <Button variant="outline" onClick={() => exportCsv(s)}>
                  Export CSV
                </Button>
                <Button variant="ghost" onClick={() => removeSession(s.id)}>
                  Zmazať
                </Button>
              </div>
            </Card>
          );
        })}
        {sessions.length === 0 && (
          <div className="card muted">
            Zatiaľ nemáš žiadne hodiny. Vytvor prvú cez „Nová hodina“.
          </div>
        )}
      </div>

      {activeSession && (
        <Card
          title={`Evidencia: ${fromISOToHuman(activeSession.dateISO)}`}
          actions={
            <div className="row" style={{ gap: 8 }}>
              <span className="badge">
                {presentCount}/{roster.length}
              </span>
              <Button
                variant="ghost"
                onClick={() => removeSession(activeSession.id)}
              >
                Zmazať
              </Button>
              <Button variant="ghost" onClick={() => setActiveSessionId(null)}>
                Zavrieť
              </Button>
            </div>
          }
        >
          <div className="row" style={{ gap: 8, marginBottom: 8 }}>
            <Button
              variant="outline"
              onClick={() => setAllForActive(true)}
            >
              Všetci prítomní
            </Button>
            <Button
              variant="outline"
              onClick={() => setAllForActive(false)}
            >
              Všetci neprítomní
            </Button>
          </div>

          <div className="stack" style={{ gap: 6 }}>
            {roster.map((r) => {
              const present = !!attMap[r.username];
              return (
                <div
                  key={r.username}
                  className="row"
                  style={{
                    alignItems: "center",
                    justifyContent: "space-between",
                  }}
                >
                  <div className="stack">
                    <strong>{r.fullName}</strong>
                    <span className="muted">
                      {r.username}
                      {r.studentId ? ` · ${r.studentId}` : ""}
                    </span>
                  </div>
                  <label
                    className="row"
                    style={{ alignItems: "center", gap: 8 }}
                  >
                    <input
                      type="checkbox"
                      checked={present}
                      onChange={(e) =>
                        setOneForActive(r.username, e.target.checked)
                      }
                    />
                    <span>{present ? "prítomný/á" : "neprítomný/á"}</span>
                  </label>
                </div>
              );
            })}
            {roster.length === 0 && (
              <div className="card muted">
                Pre túto hodinu nemáš žiadnych študentov.
              </div>
            )}
          </div>
        </Card>
      )}
    </div>
  );
}

/* -------- helpers -------- */
function toInputDateTime(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

function fromISOToHuman(iso: string) {
  return iso.replace("T", " ");
}

function csvSafe(s: string) {
  if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}
