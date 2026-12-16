// src/StudentSchedule.tsx
import { useEffect, useState } from "react";
import Card from "./Card";
import Button from "./Button";
import { COURSES } from "./CourseCatalog";
import {
  loadGlobalSchedule,
  loadStudentSchedule,
  saveStudentSchedule,
} from "./scheduleDB";
import type { ScheduleBlock } from "./types";

const DAYS = ["Po", "Ut", "St", "Št", "Pi"] as const;
type DayName = (typeof DAYS)[number];

type Props = {
  enrollments: number[]; // id predmetov, ktoré má študent zapísané
  username: string; // login študenta – na oddelenie jeho výberu v DB
};

export default function StudentSchedule({ enrollments, username }: Props) {
  // všetky bloky, ktoré definovalo študijné oddelenie
  const [allSlots, setAllSlots] = useState<ScheduleBlock[]>([]);

  // ID blokov, ktoré má tento študent aktuálne vybraté
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  // načítanie dát z DB po mount-e / zmene používateľa
  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        const [globalBlocks, studentBlocks] = await Promise.all([
          loadGlobalSchedule(),
          loadStudentSchedule(username),
        ]);

        if (!cancelled) {
          setAllSlots(globalBlocks);
          setSelectedIds(studentBlocks);
        }
      } catch (e) {
        console.error("Chyba pri načítaní rozvrhu z DB", e);
        if (!cancelled) {
          setAllSlots([]);
          setSelectedIds([]);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [username]);

  // bloky len pre predmety, ktoré má študent zapísané
  const availableSlots = allSlots.filter((slot) =>
    enrollments.includes(slot.courseId)
  );

  const isSelected = (slot: ScheduleBlock) => selectedIds.includes(slot.id);

  // label predmetu z COURSES
  const courseLabel = (courseId: number) => {
    const found = COURSES.find((c) => c.id === courseId);
    if (!found) return "Neznámy predmet";
    return `${found.code} · ${found.name}`;
  };

  // všetky unikátne časové okná pre moje predmety
  const uniqueTimeBlocks = Array.from(
    new Set(availableSlots.map((s) => `${s.start}-${s.end}`))
  ).sort();

  // sloty v konkrétnom dni a čase
  const getCellSlots = (day: DayName, timeRange: string) => {
    return availableSlots.filter(
      (slot) => slot.day === day && `${slot.start}-${slot.end}` === timeRange
    );
  };

  /**
   * toggleSlot:
   * - ak je slot už vybratý → odhlásime (odstránime)
   * - ak nie je, ale už existuje iný slot s rovnakým (courseId + type),
   *   tak nový NEpridáme (študent si musí najprv odhlásiť pôvodný blok
   *   pre daný predmet a typ – napr. Cvičenie).
   *
   * Teda: môže mať naraz napr. MAT101 Prednáška + MAT101 Cvičenie,
   * ale NIE dve rôzne MAT101 Prednáška.
   */
  const toggleSlot = (slot: ScheduleBlock) => {
    setSelectedIds((prev) => {
      // 1️⃣ už je vybraný → odober
      if (prev.includes(slot.id)) {
        const updated = prev.filter((id) => id !== slot.id);
        void saveStudentSchedule(username, updated);
        return updated;
      }

      // 2️⃣ kontrola – mám už nejaký blok z rovnakého predmetu a rovnakého typu?
      const hasSameCourseAndType = prev.some((id) => {
        const s = availableSlots.find((sl) => sl.id === id);
        return (
          s &&
          s.courseId === slot.courseId &&
          s.type === slot.type &&
          s.id !== slot.id
        );
      });

      // ak áno → nič nemeníme
      if (hasSameCourseAndType) {
        // sem vieš neskôr pridať toast „Pre tento predmet a typ už máš blok vybraný“
        return prev;
      }

      // 3️⃣ pridáme nový blok
      const updated = [...prev, slot.id];
      void saveStudentSchedule(username, updated);
      return updated;
    });
  };

  // vybraté bloky v peknom poradí
  const selectedSlots = availableSlots
    .filter((slot) => isSelected(slot))
    .sort((a, b) => {
      const da = DAYS.indexOf(a.day as DayName);
      const db = DAYS.indexOf(b.day as DayName);
      if (da !== db) return da - db;
      if (a.start < b.start) return -1;
      if (a.start > b.start) return 1;
      return 0;
    });

  return (
    <div className="stack">
      {/* Info karta */}
      <Card
        title="Rozvrh predmetov"
        actions={
          <span className="chip subtle">
            {selectedSlots.length === 0
              ? "nič nevybraté"
              : `${selectedSlots.length} blok${
                  selectedSlots.length === 1
                    ? ""
                    : selectedSlots.length >= 2 &&
                      selectedSlots.length <= 4
                    ? "y"
                    : "ov"
                }`}
          </span>
        }
      >
        <p className="muted">
          Klikni na blok v mriežke. Vybraté bloky sú orámované a zvýraznené.
          Z každého predmetu a typu (Prednáška, Cvičenie, Seminár) môžeš mať
          naraz len <strong>jeden</strong> blok. Ak chceš prejsť na iný čas
          alebo skupinu, najprv klikni na aktuálny blok a tým sa z neho
          odhlásiš, až potom si vyber nový.
        </p>
      </Card>

      {/* Mriežka rozvrhu */}
      <Card title="Týždenný rozvrh – výber blokov">
        {enrollments.length === 0 ? (
          <p className="muted">
            Nemáš zapísané žiadne predmety. Najprv si niečo zapíš v „Moje
            predmety“ / „Katalóg predmetov“.
          </p>
        ) : allSlots.length === 0 ? (
          <p className="muted">
            Pre tvoje predmety zatiaľ nie sú nadefinované žiadne časové bloky –
            študijné oddelenie ešte nevytvorilo rozvrh.
          </p>
        ) : availableSlots.length === 0 ? (
          <p className="muted">
            V globálnom rozvrhu síce sú bloky, ale žiadny nepatrí k predmetom,
            ktoré máš zapísané.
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
                              const selected = isSelected(slot);
                              return (
                                <button
                                  key={slot.id}
                                  type="button"
                                  onClick={() => toggleSlot(slot)}
                                  className={`schedule-block ${slot.type.toLowerCase()} ${
                                    selected ? "selected" : ""
                                  }`}
                                >
                                  <span className="block-title">
                                    {selected && <span aria-hidden>✓</span>}
                                    {courseLabel(slot.courseId)}
                                  </span>
                                  <span className="block-meta">
                                    {slot.type}
                                    {slot.group ? ` · ${slot.group}` : ""} ·{" "}
                                    {slot.room}
                                  </span>
                                  <span className="block-hint">
                                    {selected
                                      ? "Vybrané · kliknutím sa odhlásiš"
                                      : "Kliknutím pridáš do rozvrhu"}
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

      {/* Prehľad vybratých blokov */}
      <Card title="Moje vybrané bloky">
        {selectedSlots.length === 0 ? (
          <p className="muted">
            Zatiaľ si si nevybral/la žiadne bloky. Klikaj v mriežke hore.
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
              {selectedSlots.map((slot) => (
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
