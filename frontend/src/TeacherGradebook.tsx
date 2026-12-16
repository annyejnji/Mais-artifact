// src/TeacherGradebook.tsx
import { useEffect, useMemo, useState } from "react";
import Card from "./Card";
import Button from "./Button";
import {
  setStudentPoints,
  getStudentPoints,
  pointsToGrade,
  getStudentBreakdown,
  addStudentBreakdownItem,
  removeStudentBreakdownItem,
  type PartialAssessment,
} from "./gradesDB";
import { getCoursesOwnedBy } from "./courseOwnersDB"; // ⬅️ zmena: DB verzia

const ALL_COURSES = [
  { id: 1, code: "MAT101", name: "Matematika 1", credits: 6 },
  { id: 2, code: "PROG101", name: "Programovanie 1", credits: 6 },
];

type Props = {
  teacherUsername?: string;
};

const TeacherGradebook = ({ teacherUsername }: Props) => {
  // ktoré predmety patria učiteľovi (už async z DB)
  const [ownedCourseIds, setOwnedCourseIds] = useState<number[]>(
    ALL_COURSES.map((c) => c.id)
  );

  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        if (!teacherUsername) {
          if (!cancelled) {
            setOwnedCourseIds(ALL_COURSES.map((c) => c.id));
          }
          return;
        }
        const ids = await getCoursesOwnedBy(teacherUsername);
        if (!cancelled) {
          setOwnedCourseIds(ids.length ? ids : ALL_COURSES.map((c) => c.id));
        }
      } catch {
        if (!cancelled) {
          setOwnedCourseIds(ALL_COURSES.map((c) => c.id));
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [teacherUsername]);

  const courses = useMemo(
    () => ALL_COURSES.filter((c) => ownedCourseIds.includes(c.id)),
    [ownedCourseIds]
  );

  // form – výsledné body
  const [courseId, setCourseId] = useState<number>(
    ALL_COURSES[0].id
  );
  const [student, setStudent] = useState<string>("jstudent");
  const [points, setPointsVal] = useState<number>(90);
  const [savedForUser, setSavedForUser] = useState<string>("jstudent");

  // keď sa zmení zoznam kurzov a aktuálny courseId tam nie je, prepneme na prvý
  useEffect(() => {
    if (!courses.find((c) => c.id === courseId)) {
      if (courses[0]) {
        setCourseId(courses[0].id);
      }
    }
  }, [courses, courseId]);

  // refreshKey – zvýši sa pri "grades:changed"
  const [refreshKey, setRefreshKey] = useState(0);

  // form – čiastkové hodnotenie
  const [partLabel, setPartLabel] = useState("");
  const [partPoints, setPartPoints] = useState<string>("0");
  const [partMaxPoints, setPartMaxPoints] = useState<string>("0");
  const [partComment, setPartComment] = useState("");

  // mapa výsledných bodov pre aktuálneho savedForUser
  const [studentPointsMap, setStudentPointsMap] = useState<
    Record<number, number>
  >({});

  // zoznam čiastkových hodnotení pre vybraný predmet & savedForUser
  const [breakdown, setBreakdown] = useState<PartialAssessment[]>([]);

  /* ---------- načítanie bodov (async) ---------- */
  useEffect(() => {
    let cancelled = false;
    const target = savedForUser.trim();
    if (!target) {
      setStudentPointsMap({});
      return;
    }

    (async () => {
      const pts = await getStudentPoints(target);
      if (!cancelled) setStudentPointsMap(pts);
    })();

    return () => {
      cancelled = true;
    };
  }, [savedForUser, refreshKey]);

  /* ---------- načítanie breakdownu (async) ---------- */
  useEffect(() => {
    let cancelled = false;
    const target = savedForUser.trim();
    if (!target) {
      setBreakdown([]);
      return;
    }

    (async () => {
      const list = await getStudentBreakdown(target, courseId);
      if (!cancelled) setBreakdown(list);
    })();

    return () => {
      cancelled = true;
    };
  }, [savedForUser, courseId, refreshKey]);

  /* ---------- listener na "grades:changed" (kvôli iným kartám / oknám) ---------- */
  useEffect(() => {
    const h = () => setRefreshKey((k) => k + 1);
    window.addEventListener("grades:changed", h);
    return () => window.removeEventListener("grades:changed", h);
  }, []);

  /* ---------- handlery ---------- */

  const onSaveFinal = async () => {
    const target = student.trim();
    if (!target) return;
    await setStudentPoints(target, courseId, points);
    setSavedForUser(target);
    // refreshKey sa zvýši cez "grades:changed" v gradesDB
  };

  const onAddPartial = async () => {
    const target = student.trim();
    if (!target || !partLabel.trim()) return;

    const pts = Number(partPoints) || 0;
    const max = Number(partMaxPoints) || 0;

    await addStudentBreakdownItem(target, courseId, {
      label: partLabel.trim(),
      points: pts,
      maxPoints: max,
      comment: partComment.trim() || undefined,
    });

    setSavedForUser(target);

    // aktualizuj breakdown pre daného študenta a predmet
    const list = await getStudentBreakdown(target, courseId);
    setBreakdown(list);

    setPartLabel("");
    setPartPoints("0");
    setPartMaxPoints("0");
    setPartComment("");
  };

  const onRemovePartial = async (id: string) => {
    const target = savedForUser.trim();
    if (!target) return;

    await removeStudentBreakdownItem(target, courseId, id);
    const list = await getStudentBreakdown(target, courseId);
    setBreakdown(list);
  };

  const totalFromBreakdown = breakdown.reduce(
    (acc, item) => acc + item.points,
    0
  );

  /* =================== RENDER =================== */
  return (
    <Card title="Známkovanie (body a čiastkové hodnotenie)">
      <div className="gradebook">
        {/* ==== 1) VÝSLEDNÉ BODY ==== */}
        <section className="gradebook-section">
          <div className="gradebook-section-header">
            <h3 className="gradebook-section-title">Výsledné body</h3>
          </div>

          <div className="gradebook-final-form">
            <label className="stack">
              <span className="muted">Predmet</span>
              <select
                value={courseId}
                onChange={(e) => setCourseId(Number(e.target.value))}
              >
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.code} – {c.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="stack">
              <span className="muted">Študent (username)</span>
              <input
                value={student}
                onChange={(e) => setStudent(e.target.value)}
                placeholder="napr. jstudent"
              />
            </label>

            <label className="stack">
              <span className="muted">Body (0–100)</span>
              <input
                type="number"
                min={0}
                max={100}
                value={points}
                onChange={(e) => setPointsVal(Number(e.target.value))}
              />
            </label>

            <div className="stack gradebook-final-button">
              <span className="muted" aria-hidden="true">
                &nbsp;
              </span>
              <Button onClick={onSaveFinal}>Uložiť výsledné body</Button>
            </div>
          </div>

          {/* tabuľka výsledných bodov */}
          <div className="gradebook-table-wrapper">
            <h4 className="muted gradebook-subtitle">
              Zadané body pre: <strong>{savedForUser}</strong>
            </h4>

            <table className="table table-modern">
              <thead>
                <tr>
                  <th>Predmet</th>
                  <th className="right">Body</th>
                  <th className="center">Známka</th>
                </tr>
              </thead>
              <tbody>
                {Object.keys(studentPointsMap).length === 0 ? (
                  <tr>
                    <td colSpan={3} className="muted center">
                      Zatiaľ nič nezadané.
                    </td>
                  </tr>
                ) : (
                  Object.entries(studentPointsMap).map(
                    ([cidStr, pts]) => {
                      const cid = Number(cidStr);
                      const c = ALL_COURSES.find((x) => x.id === cid);
                      if (!c) return null;
                      const grade = pointsToGrade(pts);
                      const pct = Math.max(0, Math.min(100, pts));
                      return (
                        <tr key={cid}>
                          <td>
                            <div className="course-cell">
                              <span className="chip code">
                                {c.code}
                              </span>
                              <span className="course-name">
                                {c.name}
                              </span>
                            </div>
                          </td>
                          <td className="right mono">
                            <div
                              className="points"
                              aria-label={`Body: ${pts} zo 100`}
                            >
                              <div className="bar">
                                <span
                                  className={`fill grade-${grade}`}
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                              <span className="points-value">
                                {pts}
                              </span>
                            </div>
                          </td>
                          <td className="center">
                            <span
                              className={`chip grade grade-${grade}`}
                            >
                              {grade}
                            </span>
                          </td>
                        </tr>
                      );
                    }
                  )
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* ==== 2) ČIASTKOVÉ HODNOTENIE ==== */}
        <section className="gradebook-section gradebook-section--secondary">
          <div className="gradebook-section-header">
            <h3 className="gradebook-section-title">
              Čiastkové hodnotenie pre predmet a študenta
            </h3>
            <p className="muted gradebook-section-description">
              Sem môžeš zapísať, za čo má študent body (projekt, test,
              účasť) – spolu s krátkym komentárom. Študent tieto položky
              uvidí v prehľade výsledkov.
            </p>
          </div>

          {/* FORM – rozbitý do dvoch riadkov */}
          <div className="gradebook-partial-form">
            {/* prvý riadok: názov, body, max body */}
            <div className="gradebook-partial-row gradebook-partial-row--top">
              <label className="stack">
                <span className="muted">Názov časti</span>
                <input
                  value={partLabel}
                  onChange={(e) => setPartLabel(e.target.value)}
                  placeholder="napr. Projekt 1"
                />
              </label>

              <label className="stack">
                <span className="muted">Body</span>
                <input
                  type="number"
                  value={partPoints}
                  onChange={(e) => setPartPoints(e.target.value)}
                />
              </label>

              <label className="stack">
                <span className="muted">Max. body</span>
                <input
                  type="number"
                  value={partMaxPoints}
                  onChange={(e) => setPartMaxPoints(e.target.value)}
                />
              </label>
            </div>

            {/* druhý riadok: komentár + tlačidlo */}
            <div className="gradebook-partial-row gradebook-partial-row--bottom">
              <label className="stack gradebook-partial-comment">
                <span className="muted">Komentár (voliteľné)</span>
                <textarea
                  value={partComment}
                  onChange={(e) =>
                    setPartComment(e.target.value)
                  }
                  placeholder="napr. veľmi dobre spracoval"
                  rows={3}
                  className="gradebook-textarea"
                />
              </label>

              <div className="stack gradebook-partial-button">
                <span className="muted" aria-hidden="true">
                  &nbsp;
                </span>
                <Button variant="outline" onClick={onAddPartial}>
                  Pridať položku
                </Button>
              </div>
            </div>
          </div>

          <p className="muted gradebook-total">
            Súčet bodov z čiastkových hodnotení pre aktuálny predmet:{" "}
            <strong>{totalFromBreakdown} b</strong>
          </p>

          <div className="gradebook-table-wrapper">
            <table className="table table-modern">
              <thead>
                <tr>
                  <th>Názov časti</th>
                  <th className="right">Body</th>
                  <th className="right">Max.</th>
                  <th>Komentár</th>
                  <th className="right"></th>
                </tr>
              </thead>
              <tbody>
                {breakdown.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="muted center">
                      Zatiaľ žiadne čiastkové hodnotenia pre tento
                      predmet.
                    </td>
                  </tr>
                ) : (
                  breakdown.map((item) => (
                    <tr key={item.id} className="row-hover">
                      <td>{item.label}</td>
                      <td className="right mono">
                        {item.points}
                      </td>
                      <td className="right mono">
                        {item.maxPoints}
                      </td>
                      <td className="muted">
                        {item.comment ?? (
                          <span className="muted">–</span>
                        )}
                      </td>
                      <td className="right">
                        <Button
                          variant="ghost"
                          onClick={() => onRemovePartial(item.id)}
                        >
                          Odstrániť
                        </Button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </Card>
  );
};

export default TeacherGradebook;
