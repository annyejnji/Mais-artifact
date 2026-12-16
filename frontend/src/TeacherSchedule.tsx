// src/TeacherSchedule.tsx
import { useEffect, useState } from "react";
import Card from "./Card";
import Button from "./Button";
import { COURSES } from "./CourseCatalog";
import { loadGlobalSchedule } from "./scheduleDB";
import type { ScheduleBlock } from "./types";
import {
  loadTeacherAssignments,
  saveTeacherAssignments,
  type TeacherAssignments,
} from "./scheduleDB";

const DAYS = ["Po", "Ut", "St", "Št", "Pi"] as const;
type DayName = (typeof DAYS)[number];

type Props = {
  username: string; // login učiteľa – kto si bloky "berie"
};

/* ===== Helpery ===== */

const timeToMinutes = (t: string) => {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
};

const courseLabel = (courseId: number) => {
  const found = COURSES.find((c) => c.id === courseId);
  if (!found) return "Neznámy predmet";
  return `${found.code} · ${found.name}`;
};

export default function TeacherSchedule({ username }: Props) {
  const [allSlots, setAllSlots] = useState<ScheduleBlock[]>([]);
  const [assignments, setAssignments] = useState<TeacherAssignments>({});

  // načítaj globálny rozvrh + existujúce priradenia učiteľov (z DB)
  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        const [slots, map] = await Promise.all([
          loadGlobalSchedule(),
          loadTeacherAssignments(),
        ]);

        if (!cancelled) {
          setAllSlots(slots);
          setAssignments(map);
        }
      } catch (e) {
        console.error("Chyba pri načítaní TeacherSchedule z DB", e);
        if (!cancelled) {
          setAllSlots([]);
          setAssignments({});
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  // ulož priradenia pri zmene (do DB)
  useEffect(() => {
    (async () => {
      try {
        await saveTeacherAssignments(assignments);
      } catch (e) {
        console.error("Chyba pri ukladaní TeacherSchedule priradení do DB", e);
      }
    })();
  }, [assignments]);

  const isMine = (slot: ScheduleBlock) => assignments[slot.id] === username;
  const takenByOther = (slot: ScheduleBlock) =>
    assignments[slot.id] && assignments[slot.id] !== username;

  // všetky unikátne časové okná
  const uniqueTimeBlocks = Array.from(
    new Set(allSlots.map((s) => `${s.start}-${s.end}`))
  ).sort();

  const getCellSlots = (day: DayName, timeRange: string) => {
    return allSlots.filter(
      (slot) => slot.day === day && `${slot.start}-${slot.end}` === timeRange
    );
  };

  // moje bloky – pre prehľad v spodnej tabuľke aj na kontrolu konfliktov
  const mySlots = allSlots
    .filter((slot) => isMine(slot))
    .sort((a, b) => {
      const da = DAYS.indexOf(a.day as DayName);
      const db = DAYS.indexOf(b.day as DayName);
      if (da !== db) return da - db;
      if (a.start < b.start) return -1;
      if (a.start > b.start) return 1;
      return 0;
    });

  /**
   * toggleSlot – učiteľ si zoberie / pustí blok
   *
   * Pravidlá:
   *  - ak blok už mám → odoberiem si ho
   *  - ak blok má iný učiteľ → nič
   *  - ak blok koliduje v čase s mojím iným blokom (rovnaký deň + overlapping),
   *    tiež nič
   *  - inak si blok priradím
   */
  const toggleSlot = (slot: ScheduleBlock) => {
    setAssignments((prev) => {
      const currentOwner = prev[slot.id];

      // 1) už patrí mne → odober
      if (currentOwner === username) {
        const copy = { ...prev };
        delete copy[slot.id];
        return copy;
      }

      // 2) patrí niekomu inému → nič
      if (currentOwner && currentOwner !== username) {
        return prev;
      }

      // 3) kontrola časového konfliktu s mojimi blokmi
      const sStart = timeToMinutes(slot.start);
      const sEnd = timeToMinutes(slot.end);

      const myPrevSlots = allSlots.filter(
        (s) => prev[s.id] === username && s.day === slot.day
      );

      const hasConflict = myPrevSlots.some((s) => {
        const aStart = timeToMinutes(s.start);
        const aEnd = timeToMinutes(s.end);
        // overlapping intervaly
        return sStart < aEnd && aStart < sEnd;
      });

      if (hasConflict) {
        // neskôr sem vieš pridať toast "Máš v tom čase iný blok"
        return prev;
      }

      // 4) všetko OK → priradím si blok
      return {
        ...prev,
        [slot.id]: username,
      };
    });
  };

  return (
    <div className="stack">
      {/* Info karta */}
      <Card title="Rozvrh učiteľa">
        <p className="muted">
          Tu si môžeš priradiť bloky z globálneho rozvrhu (prednášky, cvičenia,
          semináre), ktoré budeš učiť. Môžeš mať viac blokov z toho istého
          predmetu, pokiaľ:
        </p>
        <ul className="muted" style={{ marginTop: 4, paddingLeft: 18 }}>
          <li>nie sú v rovnakom alebo prekrývajúcom sa čase,</li>
          <li>blok už nie je obsadený iným učiteľom.</li>
        </ul>
      </Card>

      {/* Mriežka rozvrhu */}
      <Card title="Výber blokov z rozvrhu">
        {allSlots.length === 0 ? (
          <p className="muted">
            Študijné oddelenie zatiaľ nevytvorilo žiadne bloky v globálnom
            rozvrhu.
          </p>
        ) : (
          <div className="table-wrapper" style={{ overflowX: "auto" }}>
            <table
              className="table table-modern"
              style={{ minWidth: 600, tableLayout: "fixed" }}
            >
              <thead>
                <tr>
                  <th style={{ width: 100 }}>Čas</th>
                  {DAYS.map((d) => (
                    <th key={d} className="center">
                      {d}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {uniqueTimeBlocks.map((timeRange) => (
                  <tr key={timeRange} className="row-hover">
                    <td className="mono">{timeRange}</td>
                    {DAYS.map((d) => {
                      const cellSlots = getCellSlots(d, timeRange);

                      if (cellSlots.length === 0) {
                        return (
                          <td
                            key={d}
                            className="center"
                            style={{ fontSize: 12, color: "#9ca3af" }}
                          >
                            –
                          </td>
                        );
                      }

                      return (
                        <td key={d} style={{ verticalAlign: "top" }}>
                          <div className="stack-xxs">
                            {cellSlots.map((slot) => {
                              const mine = isMine(slot);
                              const blocked = takenByOther(slot);

                              return (
                                <button
                                  key={slot.id}
                                  type="button"
                                  onClick={() =>
                                    blocked ? undefined : toggleSlot(slot)
                                  }
                                  style={{
                                    width: "100%",
                                    textAlign: "left",
                                    borderRadius: 4,
                                    padding: "6px 8px",
                                    marginBottom: 4,
                                    border: mine
                                      ? "2px solid var(--color-primary)"
                                      : "1px solid var(--border)",
                                    background: blocked
                                      ? "#f3f4f6"
                                      : mine
                                      ? "var(--accent-50, #fff7ed)"
                                      : "#fff",
                                    cursor: blocked ? "not-allowed" : "pointer",
                                    opacity: blocked ? 0.6 : 1,
                                    display: "grid",
                                    gap: 3,
                                  }}
                                >
                                  <span
                                    style={{
                                      fontWeight: 600,
                                      fontSize: 13,
                                      lineHeight: 1.2,
                                      display: "flex",
                                      alignItems: "center",
                                      gap: 6,
                                    }}
                                  >
                                    {mine && (
                                      <span
                                        aria-hidden
                                        style={{ fontSize: 12 }}
                                      >
                                        ✓
                                      </span>
                                    )}
                                    {courseLabel(slot.courseId)}
                                  </span>
                                  <span
                                    style={{
                                      fontSize: 12,
                                      lineHeight: 1.3,
                                    }}
                                  >
                                    {slot.type}
                                    {slot.group ? ` · ${slot.group}` : ""} ·{" "}
                                    {slot.room}
                                  </span>
                                  <span
                                    style={{
                                      fontSize: 11,
                                      opacity: 0.7,
                                    }}
                                  >
                                    {blocked
                                      ? "Obsadené iným učiteľom"
                                      : mine
                                      ? "Vybrané · kliknutím odoberieš"
                                      : "Kliknutím si priradíš tento blok"}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Prehľad mojich blokov */}
      <Card title="Moje bloky v rozvrhu">
        {mySlots.length === 0 ? (
          <p className="muted">
            Zatiaľ nemáš priradené žiadne bloky. Vyber si niečo v mriežke
            vyššie.
          </p>
        ) : (
          <table className="table table-modern">
            <thead>
              <tr>
                <th>Predmet</th>
                <th>Typ</th>
                <th>Deň</th>
                <th>Čas</th>
                <th>Miestnosť</th>
                <th>Skupina</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {mySlots.map((slot) => (
                <tr key={slot.id} className="row-hover">
                  <td>{courseLabel(slot.courseId)}</td>
                  <td>{slot.type}</td>
                  <td>{slot.day}</td>
                  <td className="mono">
                    {slot.start} – {slot.end}
                  </td>
                  <td>{slot.room}</td>
                  <td>{slot.group ?? "–"}</td>
                  <td className="right">
                    <Button variant="ghost" onClick={() => toggleSlot(slot)}>
                      Odstrániť
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </div>
  );
}
