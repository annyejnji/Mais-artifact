// src/Grades.tsx – ŠTUDENTSKÝ read-only pohľad na známky, so starým vzhľadom

import { useEffect, useMemo, useState } from "react";
import Card from "./Card";
import {
  getStudentPoints,
  getStudentBreakdown,
  pointsToGrade,
  type PartialAssessment,
} from "./gradesDB";

const COURSES = [
  { id: 1, code: "MAT101", name: "Matematika 1", credits: 6 },
  { id: 2, code: "PROG101", name: "Programovanie 1", credits: 6 },
  { id: 3, code: "DB201", name: "Databázy", credits: 5 },
];

type Props = {
  username: string;
};

type Row = {
  course: (typeof COURSES)[number];
  points: number;
  grade: string;
  breakdown: PartialAssessment[];
};

export default function Grades({ username }: Props) {
  const [pointsByCourse, setPointsByCourse] = useState<Record<number, number>>(
    {}
  );
  const [breakdownsByCourse, setBreakdownsByCourse] = useState<
    Record<number, PartialAssessment[]>
  >({});

  // načítanie známok + breakdownov zo SQLite
  useEffect(() => {
    let cancelled = false;

    const loadAll = async () => {
      const pts = await getStudentPoints(username);
      if (cancelled) return;
      setPointsByCourse(pts);

      const entries = await Promise.all(
        Object.keys(pts).map(async (cidStr) => {
          const cid = Number(cidStr);
          const list = await getStudentBreakdown(username, cid);
          return [cid, list] as const;
        })
      );
      if (cancelled) return;

      const obj: Record<number, PartialAssessment[]> = {};
      for (const [cid, list] of entries) obj[cid] = list;
      setBreakdownsByCourse(obj);
    };

    loadAll();

    const handler = () => loadAll();
    window.addEventListener("grades:changed", handler);
    return () => {
      cancelled = true;
      window.removeEventListener("grades:changed", handler);
    };
  }, [username]);

  const rows: Row[] = useMemo(() => {
    return COURSES.map((c) => {
      const pts = pointsByCourse[c.id];
      if (pts == null) return null;
      const grade = pointsToGrade(pts);
      const breakdown = breakdownsByCourse[c.id] ?? [];
      return { course: c, points: pts, grade, breakdown };
    }).filter(Boolean) as Row[];
  }, [pointsByCourse, breakdownsByCourse]);

  if (rows.length === 0) {
    return (
      <Card title="Výsledky">
        <div className="muted">
          Zatiaľ nemáš zadané žiadne body. Keď učiteľ zadá hodnotenie, uvidíš
          ho tu.
        </div>
      </Card>
    );
  }

  return (
    <div className="stack" style={{ gap: 16 }}>
      {rows.map((row) => {
        const { course, points, grade, breakdown } = row;
        const pct = Math.max(0, Math.min(100, points));

        return (
          <Card
            key={course.id}
            title={`${course.code} – ${course.name}`}
            actions={
              <span className="badge">
                {points} bodov · známka {grade}
              </span>
            }
          >
            <div className="stack" style={{ gap: 12 }}>
              {/* --- TOTO je starý vzhľad progress baru + farebnej známky --- */}
              <div className="row" style={{ alignItems: "center", gap: 16 }}>
                <div
                  className="points"
                  aria-label={`Body: ${points} zo 100`}
                  style={{ flex: 1 }}
                >
                  <div className="bar">
                    <span
                      className={`fill grade-${grade}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <span className="points-value">
                    {points} / 100 bodov
                  </span>
                </div>
                <span className={`chip grade grade-${grade}`}>
                  {grade}
                </span>
              </div>

              {/* --- Čiastkové hodnotenia (len na čítanie) --- */}
              <div className="stack" style={{ gap: 4 }}>
                <strong>Čiastkové hodnotenia</strong>
                {breakdown.length === 0 ? (
                  <span className="muted">
                    Učiteľ zatiaľ nezadal žiadne čiastkové hodnotenia.
                  </span>
                ) : (
                  <ul className="stack" style={{ gap: 4, paddingLeft: 16 }}>
                    {breakdown.map((item) => (
                      <li key={item.id}>
                        <strong>
                          {item.label} ({item.points}/{item.maxPoints} b.)
                        </strong>
                        {item.comment && (
                          <>
                            {" – "}
                            <span className="muted">{item.comment}</span>
                          </>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </Card>
        );
      })}
    </div>
  );
}
