// src/StudySchedule.tsx
import { useEffect, useState } from "react";
import Card from "./Card";
import Button from "./Button";
import { COURSES } from "./CourseCatalog";
import {
  loadGlobalSchedule,
  saveGlobalSchedule,
  clearGlobalSchedule,
} from "./scheduleDB";
import type { ScheduleBlock, BlockType, Weekday } from "./types";

const DAYS: Weekday[] = ["Po", "Ut", "St", "Št", "Pi"];
const TYPES: BlockType[] = ["Prednáška", "Cvičenie", "Seminár"];

// stav pre nový blok – len polia, ktoré reálne vypĺňa formulár
type NewBlockState = {
  courseId?: number;
  type?: BlockType;
  day?: Weekday;
  start?: string;
  end?: string;
  room?: string;
  group?: string;
};

export default function StudySchedule() {
  const [blocks, setBlocks] = useState<ScheduleBlock[]>([]);
  const [newBlock, setNewBlock] = useState<NewBlockState>({});

  // načítaj uložené bloky pri mountnutí (z DB)
  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        const stored = await loadGlobalSchedule();
        if (!cancelled) {
          setBlocks(stored);
        }
      } catch (e) {
        console.error("Chyba pri načítaní global schedule z DB", e);
        if (!cancelled) {
          setBlocks([]);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  // pri každej zmene blokov ich ulož do DB
  useEffect(() => {
    (async () => {
      try {
        await saveGlobalSchedule(blocks);
      } catch (e) {
        console.error("Chyba pri ukladaní global schedule do DB", e);
      }
    })();
  }, [blocks]);

  const addBlock = () => {
    if (
      !newBlock.courseId ||
      !newBlock.day ||
      !newBlock.start ||
      !newBlock.end ||
      !newBlock.type
      // room už nie je povinná
    ) {
      return;
    }

    const course = COURSES.find((c) => c.id === newBlock.courseId);
    if (!course) return;

    const room = (newBlock.room || "").trim() || "TBA";
    const group = (newBlock.group || "").trim() || "";

    const block: ScheduleBlock = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      courseId: course.id,
      courseCode: course.code,
      courseName: course.name,
      type: newBlock.type,
      day: newBlock.day,
      start: newBlock.start,
      end: newBlock.end,
      room,
      group,
    };

    setBlocks((prev) => [...prev, block]);
    setNewBlock({});
  };

  const removeBlock = (id: string) => {
    setBlocks((prev) => prev.filter((b) => b.id !== id));
  };

  const handleClearAll = () => {
    void clearGlobalSchedule();
    setBlocks([]);
  };

  return (
    <div className="schedule-page">
      {/* Info karta */}
      <Card
        title="Správa rozvrhu"
        actions={
          <Button variant="outline" onClick={handleClearAll}>
            Vymazať všetko
          </Button>
        }
      >
        <p className="muted">
          Tu môže študijné oddelenie pridávať bloky (prednášky, cvičenia,
          semináre). Študenti tieto bloky uvidia vo svojom rozvrhu a môžu si
          z každého predmetu vybrať jeden blok.
        </p>
      </Card>

      {/* Formulár na nový blok */}
      <Card title="Pridať nový blok">
        <div className="study-form">
          <select
            value={newBlock.courseId ?? ""}
            onChange={(e) =>
              setNewBlock({
                ...newBlock,
                courseId: e.target.value ? Number(e.target.value) : undefined,
              })
            }
          >
            <option value="">Predmet</option>
            {COURSES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.code} · {c.name}
              </option>
            ))}
          </select>

          <select
            value={newBlock.type ?? ""}
            onChange={(e) =>
              setNewBlock({
                ...newBlock,
                type: e.target.value ? (e.target.value as BlockType) : undefined,
              })
            }
          >
            <option value="">Typ</option>
            {TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>

          <select
            value={newBlock.day ?? ""}
            onChange={(e) =>
              setNewBlock({
                ...newBlock,
                day: e.target.value ? (e.target.value as Weekday) : undefined,
              })
            }
          >
            <option value="">Deň</option>
            {DAYS.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>

          <input
            type="time"
            placeholder="Začiatok"
            value={newBlock.start ?? ""}
            onChange={(e) =>
              setNewBlock({ ...newBlock, start: e.target.value || undefined })
            }
          />

          <input
            type="time"
            placeholder="Koniec"
            value={newBlock.end ?? ""}
            onChange={(e) =>
              setNewBlock({ ...newBlock, end: e.target.value || undefined })
            }
          />

          <input
            type="text"
            placeholder="Miestnosť"
            value={newBlock.room ?? ""}
            onChange={(e) =>
              setNewBlock({ ...newBlock, room: e.target.value || undefined })
            }
          />

          <input
            type="text"
            placeholder="Skupina (voliteľné)"
            value={newBlock.group ?? ""}
            onChange={(e) =>
              setNewBlock({ ...newBlock, group: e.target.value || undefined })
            }
          />

          <Button variant="solid" onClick={addBlock}>
            Pridať
          </Button>
        </div>
      </Card>

      {/* Zoznam existujúcich blokov */}
      <Card title="Zoznam blokov">
        {blocks.length === 0 ? (
          <p className="muted">Zatiaľ neboli pridané žiadne bloky.</p>
        ) : (
          <div className="schedule-grid">
            {blocks.map((b) => (
              <div key={b.id} className="schedule-item">
                <div className="si-header">
                  <span className="si-title">
                    {b.courseCode} · {b.courseName}
                  </span>
                  <span className="si-type">{b.type}</span>
                </div>
                <div className="si-meta">
                  {b.day} · {b.start}–{b.end}
                </div>
                <div className="si-meta">
                  {b.room}
                  {b.group ? ` · ${b.group}` : ""}
                </div>
                <Button variant="ghost" onClick={() => removeBlock(b.id)}>
                  Odstrániť
                </Button>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
