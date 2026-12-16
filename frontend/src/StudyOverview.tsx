// src/StudyOverview.tsx
import { useEffect, useMemo, useState } from "react";
import Card from "./Card";
import Button from "./Button";
import {
  listRequests,
  updateRequest,
  seedRequestsIfEmpty,
  onStudyRequestsChange,
  type StudyRequest,
  type StudyRequestStatus,
} from "./studyRequestsDB";

export default function StudyOverview() {
  const [reqs, setReqs] = useState<StudyRequest[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    const refresh = async () => {
      const data = await listRequests();
      if (!cancelled) setReqs(data);
    };

    (async () => {
      try {
        await seedRequestsIfEmpty();
      } catch {
        // seed je len demo; chybu môžeme ticho ignorovať
      }
      await refresh();
    })();

    const off = onStudyRequestsChange(() => {
      void refresh();
    });

    return () => {
      cancelled = true;
      off();
    };
  }, []);

  const active = useMemo(
    () => reqs.find((r) => r.id === activeId) ?? null,
    [reqs, activeId]
  );

  const move = async (status: StudyRequestStatus) => {
    if (!active) return;
    await updateRequest(active.id, { status });
    setActiveId(null);
  };

  const columns: Array<{ key: StudyRequestStatus; title: string }> = [
    { key: "NEW", title: "Nové" },
    { key: "IN_PROGRESS", title: "Rozpracované" },
    { key: "APPROVED", title: "Schválené" },
    { key: "REJECTED", title: "Zamietnuté" },
  ];

  return (
    <div className="stack gap-4">
      <h2 className="h2">Front-desk študijného – žiadosti</h2>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "2fr 3fr",
          gap: 16,
        }}
      >
        {/* ĽAVO: stĺpce so žiadosťami */}
        <div>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "1fr 1fr",
              gap: 12,
            }}
          >
            {columns.map((col) => (
              <Card key={col.key} title={col.title}>
                <ul className="list">
                  {reqs
                    .filter((r) => r.status === col.key)
                    .map((r) => (
                      <li
                        key={r.id}
                        className={`item clickable ${
                          activeId === r.id ? "active" : ""
                        }`}
                        onClick={() => setActiveId(r.id)}
                      >
                        <div>
                          <b>{labelForType(r.type)}</b>
                        </div>
                        <small className="muted">
                          {r.studentUsername} ·{" "}
                          {new Date(r.createdAt).toLocaleString()}
                        </small>
                      </li>
                    ))}
                  {reqs.filter((r) => r.status === col.key).length === 0 && (
                    <li className="item muted">Žiadne položky</li>
                  )}
                </ul>
              </Card>
            ))}
          </div>
        </div>

        {/* PRAVO: detail */}
        <Card title="Detail žiadosti">
          {!active && <p className="muted">Vyber žiadosť vľavo.</p>}
          {active && (
            <div className="stack gap-2">
              <p>
                <b>Študent:</b> {active.studentUsername}
              </p>
              <p>
                <b>Typ:</b> {labelForType(active.type)}
              </p>
              <pre className="code" style={{ whiteSpace: "pre-wrap" }}>
                {JSON.stringify(active.payload, null, 2)}
              </pre>
              <div className="row gap-2">
                <Button variant="solid" onClick={() => move("APPROVED")}>
                  Schváliť
                </Button>
                <Button variant="outline" onClick={() => move("REJECTED")}>
                  Zamietnuť
                </Button>
                <Button variant="ghost" onClick={() => move("IN_PROGRESS")}>
                  Rozpracovať
                </Button>
              </div>
            </div>
          )}
        </Card>
      </div>

      <Card title="Rýchle akcie">
        <div className="row gap-2 wrap">
          <Button
            onClick={() =>
              alert("(demo) Vygenerované potvrdenie o návšteve – PDF mock.")
            }
          >
            Potvrdenie o návšteve
          </Button>
          <Button
            onClick={() => alert("(demo) Výpis hodnotení – PDF mock.")}
          >
            Výpis hodnotení
          </Button>
          <Button
            onClick={() => alert("(demo) Nová žiadosť bola vložená (fake).")}
          >
            Vložiť testovaciu žiadosť
          </Button>
        </div>
      </Card>
    </div>
  );
}

function labelForType(t: StudyRequest["type"]): string {
  switch (t) {
    case "EXEMPT_ENROLL":
      return "Zápis – výnimka";
    case "RECOGNITION":
      return "Uznanie predmetu";
    case "GRADE_FIX":
      return "Oprava známky";
    default:
      return t;
  }
}
