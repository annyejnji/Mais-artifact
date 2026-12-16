import Card from "./Card";
import Button from "./Button";

const TEACHER_COURSES = [
  { id: 2, code: "PROG101", name: "Programovanie 1", students: 92 },
  { id: 3, code: "DB201",  name: "Databázy",        students: 80 },
];

type Props = {
  onOpenGrades:   (courseId: number) => void;
  onOpenExams:    (courseId: number) => void;
  onOpenStudents: (courseId: number) => void;
};

const TeacherCourses = ({ onOpenGrades, onOpenExams, onOpenStudents }: Props) => {
  return (
    <div className="grid2">
      {TEACHER_COURSES.map(c => (
        <Card
          key={c.id}
          title={`${c.code} · ${c.name}`}
          actions={<span className="badge">{c.students} št.</span>}
        >
          <div className="actions">
            <Button variant="outline" onClick={() => onOpenGrades(c.id)}>
              Otvoriť známkovanie
            </Button>
            <Button variant="outline" onClick={() => onOpenExams(c.id)}>
              Správa termínov
            </Button>
            <Button variant="outline" onClick={() => onOpenStudents(c.id)}>
              Zoznam študentov
            </Button>
          </div>
        </Card>
      ))}
    </div>
  );
};

export default TeacherCourses;