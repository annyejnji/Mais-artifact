import { useState, useMemo, useEffect } from "react";
import Card from "./Card";
import Button from "./Button";

/* ---------- Typ predmetu ---------- */
export type Course = {
  id: number;
  code: string;
  name: string;
  credits: number;
  capacity: number;
  enrolled: number;
  type: "P" | "PV" | "V";
  desc?: string;
};

/* ---------- Zoznam predmetov (demo dáta) ---------- */
export const COURSES: Course[] = [
  {
    id: 1,
    code: "MAT101",
    name: "Matematika 1",
    credits: 6,
    capacity: 120,
    enrolled: 118,
    type: "P",
    desc: "Základy diferenciálneho a integrálneho počtu.",
  },
  {
    id: 2,
    code: "PROG101",
    name: "Programovanie 1",
    credits: 6,
    capacity: 100,
    enrolled: 92,
    type: "P",
    desc: "Úvod do programovania – premenné, podmienky, cykly, funkcie.",
  },
  {
    id: 3,
    code: "DB201",
    name: "Databázy",
    credits: 5,
    capacity: 80,
    enrolled: 80,
    type: "PV",
    desc: "Relačné modely, SQL, normalizácia a návrh schém.",
  },
  {
    id: 4,
    code: "AI301",
    name: "Úvod do AI",
    credits: 5,
    capacity: 60,
    enrolled: 55,
    type: "V",
    desc: "Prehľad metód umelej inteligencie a ich využitie.",
  },
];

/* ---------- Props ---------- */
type Props = {
  enrollments: number[];
  setEnrollments: React.Dispatch<React.SetStateAction<number[]>>;
};

/* ---------- Lokálny storage kľúč ---------- */
const WATCHLIST_KEY = "mais.watchlist";

/* ---------- Komponent ---------- */
const CourseCatalog = ({ enrollments, setEnrollments }: Props) => {
  const [query, setQuery] = useState("");
  const [watch, setWatch] = useState<number[]>(() => {
    try {
      const raw = localStorage.getItem(WATCHLIST_KEY);
      return raw ? (JSON.parse(raw) as number[]) : [];
    } catch {
      return [];
    }
  });

  // uloženie watchlistu
  useEffect(() => {
    localStorage.setItem(WATCHLIST_KEY, JSON.stringify(watch));
  }, [watch]);

  /* ---------- Funkcie ---------- */

  // Prepína zápis/odhlásenie predmetu
  const toggleEnroll = (id: number, full: boolean, isEnrolled: boolean) => {
    if (!isEnrolled && full) return; // nemôžeš zapísať ak je plné
    setEnrollments((prev) =>
      isEnrolled ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  // Prepína sledovanie predmetu
  const toggleWatch = (id: number) => {
    setWatch((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  // Filtrovanie podľa vyhľadávania
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q
      ? COURSES.filter((c) =>
          `${c.code} ${c.name}`.toLowerCase().includes(q)
        )
      : COURSES;
  }, [query]);

  // Súčet kreditov zapísaných predmetov
  const totalCredits = enrollments.reduce(
    (acc, id) => acc + (COURSES.find((c) => c.id === id)?.credits ?? 0),
    0
  );

  /* ---------- Render ---------- */
  return (
    <div className="stack">
      {/* Filter panel */}
      <Card
        title="Katalóg predmetov"
        actions={
          <span
            className="chip subtle"
            title="Súčet kreditov za zapísané predmety"
          >
            {totalCredits} kr.
          </span>
        }
      >
        <input
          className="form-input"
          placeholder="Hľadaj kód/názov…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <div className="muted" style={{ marginTop: "6px" }}>
          {filtered.length} výsledkov
        </div>
      </Card>

      {/* Zoznam predmetov */}
      <div className="grid2">
        {filtered.map((c: Course) => {
          const full = c.enrolled >= c.capacity;
          const isEnrolled = enrollments.includes(c.id);
          const isWatched = watch.includes(c.id);
          const left = Math.max(0, c.capacity - c.enrolled);

          return (
            <Card
              key={c.id}
              title={`${c.code} · ${c.name}`}
              actions={
                <span className="chip subtle">
                  {c.credits} kr. · {c.type}
                </span>
              }
            >
              <div className="stack">
                {/* META (bez progress baru) */}
                <div className="meta" style={{ display: "flex", gap: 8, alignItems: "center" }}>
                  {isEnrolled ? (
                    <span className="chip success">Zapísané</span>
                  ) : full ? (
                    <span className="chip gray">Plné</span>
                  ) : (
                    <span className="chip subtle">{left} voľných</span>
                  )}
                  {isWatched && !full && !isEnrolled && (
                    <span className="chip info">Uvoľnené (sledované)</span>
                  )}
                </div>

                {/* POPIS */}
                {c.desc && <p className="desc clamp-2">{c.desc}</p>}

                {/* TLAČIDLÁ */}
                <div className="row">
                  <Button
                    variant="ghost"
                    onClick={() => toggleWatch(c.id)}
                    title={
                      isWatched
                        ? "Prestať sledovať tento predmet"
                        : "Sledovať voľné miesta"
                    }
                  >
                    {isWatched ? "Sledované" : "Sledovať"}
                  </Button>

                  <Button
                    onClick={() => toggleEnroll(c.id, full, isEnrolled)}
                    disabled={full && !isEnrolled}
                  >
                    {isEnrolled ? "Odhlásiť" : full ? "Plné" : "Zapísať"}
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

export default CourseCatalog;
