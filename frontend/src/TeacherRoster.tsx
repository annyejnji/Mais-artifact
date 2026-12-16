// src/TeacherRoster.tsx
import { useEffect, useMemo, useState } from "react";
import Card from "./Card";
import {
  listProfiles,
  onProfilesChange,
  type ProfileData,
} from "./profilesDB"; // ⬅️ zmena na DB
import {
  getStudentsForCourses,
  onEnrollmentsChange,
} from "./enrollmentsDB"; // už DB
import { getCoursesOwnedBy } from "./courseOwnersDB"; // DB

type Props = { teacherUsername: string };

type ProfileRecord = { username: string; profile: ProfileData };

export default function TeacherRoster({ teacherUsername }: Props) {
  const [profiles, setProfiles] = useState<ProfileRecord[]>([]);
  const [students, setStudents] = useState<string[]>([]);

  // courseIds načítané zo SQLite (async)
  const [myCourseIds, setMyCourseIds] = useState<number[]>([]);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        const ids = await getCoursesOwnedBy(teacherUsername);
        if (!cancelled) setMyCourseIds(ids);
      } catch {
        if (!cancelled) setMyCourseIds([]);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [teacherUsername]);

  useEffect(() => {
    const refresh = () => {
      (async () => {
        const profs = await listProfiles();
        const list = await getStudentsForCourses(myCourseIds);
        setProfiles(profs);
        setStudents(list);
      })();
    };

    const off1 = onProfilesChange(refresh);
    const off2 = onEnrollmentsChange(refresh);
    refresh();

    return () => {
      off1();
      off2();
    };
  }, [myCourseIds]);

  const myProfiles = useMemo(() => {
    const set = new Set(students);
    return profiles.filter((p) => set.has(p.username));
  }, [profiles, students]);

  return (
    <div className="grid">
      {myProfiles.map(({ username, profile }) => (
        <Card
          key={username}
          title={profile.fullName || username}
          actions={
            <span className="badge">
              {profile.program} · ročník {profile.year}
            </span>
          }
        >
          <div className="row" style={{ alignItems: "center", gap: 12 }}>
            <div className="avatar sm">
              {profile.photoDataUrl ? (
                <img src={profile.photoDataUrl} alt="" />
              ) : (
                <span>
                  {(
                    profile.fullName
                      ?.split(" ")
                      .map((s) => s[0])
                      .slice(0, 2)
                      .join("") || "ST"
                  ).toUpperCase()}
                </span>
              )}
            </div>
            <div className="stack">
              <div className="muted">ID: {profile.studentId}</div>
              <div>{profile.email}</div>
              {profile.phone && (
                <div className="muted">{profile.phone}</div>
              )}
            </div>
          </div>
        </Card>
      ))}
      {myProfiles.length === 0 && (
        <div className="card muted">
          Zatiaľ nemáš zapísaných študentov.
        </div>
      )}
    </div>
  );
}
