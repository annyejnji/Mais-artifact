// src/StudentMyCourses.tsx
import Card from "./Card";
import Button from "./Button";
import { COURSES } from "./CourseCatalog";

type Props = {
  enrollments: number[];
  setEnrollments: React.Dispatch<React.SetStateAction<number[]>>;
  onOpenAnnouncements?: (courseId: number) => void;
  onGoToCatalog?: () => void;
  onOpenMaterials?: (courseId: number) => void;  // 👈 NOVÉ
};

const StudentMyCourses = ({
  enrollments,
  setEnrollments,
  onOpenAnnouncements,
  onGoToCatalog,
  onOpenMaterials,
}: Props) => {
  const myCourses = COURSES.filter((c) => enrollments.includes(c.id));
  const totalCredits = myCourses.reduce((a, c) => a + c.credits, 0);

  const drop = (id: number) => {
    setEnrollments((prev) => prev.filter((x) => x !== id));
  };

  if (myCourses.length === 0) {
    return (
      <Card title="Moje predmety">
        <p className="muted">Zatiaľ nemáš žiadne zapísané predmety.</p>
        <Button onClick={onGoToCatalog}>Prejsť do katalógu</Button>
      </Card>
    );
  }

  return (
    <div className="stack">
      <Card title="Moje predmety" actions={<span className="chip subtle">{totalCredits} kr.</span>}>
        <p className="muted">Zoznam zapísaných predmetov s rýchlym prístupom na oznamy.</p>
      </Card>

      <div className="grid2">
        {myCourses.map((c) => (
          <Card key={c.id} title={`${c.code} · ${c.name}`} actions={<span className="chip subtle">{c.credits} kr.</span>}>
            <div className="stack">
              {c.desc && <p className="desc clamp-2">{c.desc}</p>}
              <div className="row">
                <Button variant="ghost" onClick={() => onOpenAnnouncements?.(c.id)}>
                 Oznamy
                </Button>
                <Button variant="ghost" onClick={() => onOpenMaterials?.(c.id)}>
                 Materiály
                </Button>
              </div>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
};

export default StudentMyCourses;
