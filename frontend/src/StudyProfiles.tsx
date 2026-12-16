// src/StudyProfiles.tsx
import { useEffect, useState } from "react";
import Card from "./Card";
import { listProfiles, onProfilesChange, type ProfileData } from "./profilesDB";

type Row = { username: string; profile: ProfileData };

export default function StudyProfiles() {
  const [rows, setRows] = useState<Row[]>([]);

  useEffect(() => {
    const refresh = () => {
      (async () => {
        const data = await listProfiles();
        setRows(data);
      })();
    };

    const off = onProfilesChange(refresh);

    // init refresh (ak by otvorili okno neskôr)
    refresh();

    return off;
  }, []);

  return (
    <div className="grid">
      {rows.map(({ username, profile }: Row) => (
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
              {profile.phone && <div className="muted">{profile.phone}</div>}
            </div>
          </div>
        </Card>
      ))}
      {rows.length === 0 && (
        <div className="card muted">
          Zatiaľ nie sú uložené žiadne profily.
        </div>
      )}
    </div>
  );
}
