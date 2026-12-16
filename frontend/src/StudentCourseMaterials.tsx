import Card from "./Card";
import Button from "./Button";
import { COURSES } from "./CourseCatalog";

type Props = {
  courseId: number | null;
  onBack: () => void;
};

// Demo materiály (naozajstné URL neskôr doplníš)
const MATERIALS: Record<
  number,
  { title: string; type: "pdf" | "slide" | "link"; url?: string; note?: string }[]
> = {
  1: [
    { title: "Sylabus – Matematika 1", type: "pdf", url: "#" },
    { title: "Prednáška 1 – Limity", type: "slide", url: "#" },
    { title: "Cvičenie 1 – Derivácie (PDF)", type: "pdf", url: "#" },
  ],
  2: [
    { title: "Sylabus – Programovanie 1", type: "pdf", url: "#" },
    { title: "Prednáška 1 – Premenné a typy", type: "slide", url: "#" },
    { title: "Úloha 1 – Podmienky (zadanie)", type: "pdf", url: "#" },
    { title: "Repozitár ukážok (Git)", type: "link", url: "#" },
  ],
  3: [
    { title: "Sylabus – Databázy", type: "pdf", url: "#" },
    { title: "Prednáška 1 – Relačný model", type: "slide", url: "#" },
  ],
  4: [
    { title: "Sylabus – Úvod do AI", type: "pdf", url: "#" },
    { title: "Prednáška 1 – História AI", type: "slide", url: "#" },
    { title: "Zdroje – curated links", type: "link", url: "#" },
  ],
};

const StudentCourseMaterials = ({ courseId, onBack }: Props) => {
  const course = COURSES.find((c) => c.id === courseId);

  if (!course) {
    return (
      <Card title="Materiály">
        <p className="muted">Predmet nebol nájdený.</p>
        <Button onClick={onBack}>Späť na Moje predmety</Button>
      </Card>
    );
  }

  const items = MATERIALS[course.id] ?? [];

  return (
    <div className="stack">
      <div className="row" style={{ justifyContent: "space-between" }}>
        <h2 className="h2">{course.code} · {course.name}</h2>
        <Button variant="ghost" onClick={onBack}>← Späť na Moje predmety</Button>
      </div>

      <Card title="Popis predmetu">
        <p className="desc">{course.desc ?? "Popis nie je k dispozícii."}</p>
        <div className="meta" style={{ marginTop: 8 }}>
          <span className="chip subtle">{course.credits} kr.</span>
          <span className="chip subtle">Typ: {course.type}</span>
        </div>
      </Card>

      <Card title="Materiály">
        {items.length === 0 ? (
          <p className="muted">Zatiaľ nie sú pridané žiadne materiály.</p>
        ) : (
          <ul className="list">
            {items.map((m, i) => (
              <li key={i} className="list-item">
                <div className="row" style={{ justifyContent: "space-between" }}>
                  <div>
                    <strong>{m.title}</strong>{" "}
                    <span className="chip subtle">{m.type.toUpperCase()}</span>
                    {m.note ? <span className="muted"> · {m.note}</span> : null}
                  </div>
                  {m.url ? (
                    <a className="link" href={m.url} target="_blank" rel="noreferrer">
                      Otvoriť
                    </a>
                  ) : (
                    <span className="muted">N/A</span>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
};

export default StudentCourseMaterials;
