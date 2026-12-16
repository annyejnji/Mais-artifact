// src/StudentAnnouncements.tsx
import { useEffect, useMemo, useState } from "react";
import Card from "./Card";
import {
  listByCourse,
  listByCourses,
  tryGetStudentEnrollments,
  type Announcement,
} from "./announcementsDB"; // ⬅️ PREPÍSANÝ IMPORT

// ak máš inde definované, zdieľaj rovnaké pole
const COURSES = [
  { id: 1, code: "MAT101", name: "Matematika 1" },
  { id: 2, code: "PROG101", name: "Programovanie 1" },
  { id: 3, code: "DB201", name: "Databázy" },
];

type Props = {
  username: string;
  courseId?: number | null; // voliteľný filter na konkrétny predmet
};

const StudentAnnouncements = ({ username, courseId = null }: Props) => {
  const [ann, setAnn] = useState<Announcement[]>([]);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      if (courseId) {
        const data = await listByCourse(courseId);
        if (!cancelled) setAnn(data);
      } else {
        const my = tryGetStudentEnrollments(username);
        if (!my.length) {
          if (!cancelled) setAnn([]);
          return;
        }
        const data = await listByCourses(my);
        if (!cancelled) setAnn(data);
      }
    };

    load();

    const h = () => {
      load();
    };

    window.addEventListener("announcements:changed", h);
    return () => {
      cancelled = true;
      window.removeEventListener("announcements:changed", h);
    };
  }, [username, courseId]);

  const items = useMemo(
    () => [...ann].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [ann]
  );

  const subtitle = useMemo(() => {
    if (courseId) {
      const c = COURSES.find((x) => x.id === courseId);
      return c ? `${c.code} · ${c.name}` : "Predmet";
    }
    return "Pre tvoje zapísané predmety";
  }, [courseId]);

  return (
    <div className="stack">
      <Card
        title="Oznamy pre študenta"
        actions={<span className="badge">{subtitle}</span>}
      >
        {items.length === 0 ? (
          <div className="muted">Žiadne oznamy.</div>
        ) : (
          <div className="stack" style={{ gap: 12 }}>
            {items.map((a) => {
              const c = COURSES.find((x) => x.id === a.courseId)!;
              const dt = new Date(a.createdAt);
              const when = `${dt.toLocaleDateString()} ${dt
                .toLocaleTimeString()
                .slice(0, 5)}`;

              return (
                <Card
                  key={a.id}
                  title={`${c.code} · ${a.title}`}
                  actions={<span className="badge">{when}</span>}
                >
                  <p style={{ whiteSpace: "pre-wrap" }}>{a.body}</p>
                  <div className="muted" style={{ fontSize: 12 }}>
                    Autor: {a.author}
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
};

export default StudentAnnouncements;
