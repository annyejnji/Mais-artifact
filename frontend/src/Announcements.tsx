// src/Announcements.tsx
import { useEffect, useMemo, useState } from "react";
import Card from "./Card";
import Button from "./Button";
import {
  addAnnouncement,
  listAnnouncements,
  removeAnnouncement,
  updateAnnouncement,
  type Announcement,
} from "./announcementsDB"; // ⬅️ PREPÍSANÝ IMPORT

/* Zdieľané demo kurzy (zlaď s projektom) */
const COURSES = [
  { id: 1, code: "MAT101", name: "Matematika 1" },
  { id: 2, code: "PROG101", name: "Programovanie 1" },
  { id: 3, code: "DB201", name: "Databázy" },
];

/* Jemné predvoľby štítkov – vkladajú sa ako #hashtagy do textu */
const QUICK_TAGS = [
  "skuska",
  "deadline",
  "cvicenie",
  "prednaska",
  "domacauloha",
  "zmenaterminu",
  "odpadaprednaska",
];

type Props = { teacherUsername?: string };

const Announcements = ({ teacherUsername = "uteach" }: Props) => {
  /* ---------- Data ---------- */
  const [list, setList] = useState<Announcement[]>([]);

  useEffect(() => {
    const reload = () => {
      // async load, ale listener nemusí byť async
      listAnnouncements().then(setList).catch(console.error);
    };

    reload(); // inicialne načítanie

    window.addEventListener("announcements:changed", reload);
    return () => window.removeEventListener("announcements:changed", reload);
  }, []);

  /* ---------- Form state ---------- */
  const [courseId, setCourseId] = useState<number>(COURSES[0].id);
  const [editId, setEditId] = useState<number | null>(null);
  const [form, setForm] = useState<{ title: string; body: string }>({
    title: "",
    body: "",
  });
  const [important, setImportant] = useState(false);
  const [freeTags, setFreeTags] = useState(""); // voliteľné vlastné štítky (oddelené čiarkou)

  /* ---------- Filter panel ---------- */
  const [q, setQ] = useState("");

  /* ---------- Helpers ---------- */
  const extractTags = (title: string, body: string) => {
    const re =
      /#([a-zA-Z0-9_ľščťžýáíéôäňĽŠČŤŽÝÁÍÉÔÄŇ]+)/g;
    const out = new Set<string>();
    let m: RegExpExecArray | null;
    const s = `${title}\n${body}`;
    while ((m = re.exec(s))) out.add(m[1].toLowerCase());
    return Array.from(out);
  };

  const addQuickTag = (slug: string) => {
    const tag = `#${slug}`;
    const txt = form.body;
    if (new RegExp(`(^|\\s)${tag}(\\s|$)`).test(txt)) return; // už je
    setForm((p) => ({ ...p, body: p.body ? `${p.body}\n${tag}` : tag }));
  };

  const composeBodyWithFreeTags = (body: string) => {
    const typed = freeTags
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean)
      .map((t) => (t.startsWith("#") ? t : `#${t}`));
    if (!typed.length) return body;

    const existing = new Set(extractTags(form.title, body));
    const toAdd = typed
      .map((h) => h.replace(/^#/, ""))
      .filter((t) => !existing.has(t))
      .map((t) => `#${t}`);

    return toAdd.length ? `${body}\n\n${toAdd.join(" ")}` : body;
  };

  /* ---------- Submit ---------- */
  const submit = async () => {
    let title = form.title.trim();
    let body = form.body.trim();
    if (!title || !body) return;

    if (important && !title.startsWith("⚠️")) title = `⚠️ ${title}`;
    body = composeBodyWithFreeTags(body);

    if (editId) {
      await updateAnnouncement(editId, { title, body, courseId });
      setEditId(null);
    } else {
      await addAnnouncement({
        title,
        body,
        courseId,
        author: teacherUsername,
      });
    }

    // reset
    setForm({ title: "", body: "" });
    setImportant(false);
    setFreeTags("");
  };

  const startEdit = (a: Announcement) => {
    setEditId(a.id);
    setCourseId(a.courseId);
    setImportant(a.title.startsWith("⚠️"));
    setForm({ title: a.title.replace(/^⚠️\s*/, ""), body: a.body });
    setFreeTags("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const del = async (id: number) => {
    await removeAnnouncement(id);
  };

  /* ---------- Derived lists ---------- */
  const filtered = useMemo(() => {
    const text = q.trim().toLowerCase();
    return list
      .filter((a) => (courseId ? a.courseId === courseId : true))
      .filter((a) =>
        text
          ? `${a.title} ${a.body}`.toLowerCase().includes(text)
          : true
      )
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [list, courseId, q]);

  const previewTags = extractTags(form.title, form.body);

  /* ============================================================= */
  /* =========================== RENDER ========================== */
  /* ============================================================= */
  return (
    <div className="stack">
      {/* HLAVIČKA */}
      <div
        className="row"
        style={{ justifyContent: "space-between", alignItems: "center" }}
      >
        <h2 style={{ margin: 0 }}>Oznamy</h2>
      </div>

      {/* FORM – jednoduchý, jednokolónkový layout */}
      <Card title={editId ? "Upraviť oznam" : "Vytvoriť oznam"}>
        {/* Predmet */}
        <label className="stack">
          <span className="muted">Predmet</span>
          <select
            value={courseId}
            onChange={(e) => setCourseId(Number(e.target.value))}
          >
            {COURSES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.code} – {c.name}
              </option>
            ))}
          </select>
        </label>

        {/* Názov */}
        <label className="stack" style={{ marginTop: 12 }}>
          <div
            className="row"
            style={{
              justifyContent: "space-between",
              width: "100%",
            }}
          >
            <span className="muted">Názov</span>
            <small className="muted">{form.title.length}/120</small>
          </div>
          <input
            value={form.title}
            onChange={(e) =>
              setForm((p) => ({ ...p, title: e.target.value }))
            }
            maxLength={120}
            placeholder="Krátky názov oznamu"
          />
        </label>

        {/* Text */}
        <label className="stack" style={{ marginTop: 12 }}>
          <div
            className="row"
            style={{
              justifyContent: "space-between",
              width: "100%",
            }}
          >
            <span className="muted">Text</span>
            <small className="muted">{form.body.length} znakov</small>
          </div>
        <textarea
          rows={6}
          value={form.body}
          onChange={(e) =>
            setForm((p) => ({ ...p, body: e.target.value }))
          }
          placeholder="Detailný text oznamu…"
        />
        </label>

        {/* Dôležité + štítky – kompaktný panel */}
        <div className="stack" style={{ marginTop: 12 }}>
          <div className="row" style={{ alignItems: "center", gap: 12 }}>
            <label
              className="row"
              style={{ gap: 8, alignItems: "center" }}
            >
              <input
                type="checkbox"
                checked={important}
                onChange={(e) => setImportant(e.target.checked)}
              />
              <span className="muted">Zvýrazniť (⚠️)</span>
            </label>
          </div>

          <div className="stack" style={{ marginTop: 8 }}>
            <span className="muted">Rýchle štítky</span>
            <div
              className="row"
              style={{ flexWrap: "wrap", gap: 6 }}
            >
              {QUICK_TAGS.map((t) => (
                <button
                  key={t}
                  type="button"
                  className="chip subtle"
                  onClick={() => addQuickTag(t)}
                  title={`Pridať #${t}`}
                >
                  #{t}
                </button>
              ))}
            </div>

            <label className="stack" style={{ marginTop: 8 }}>
              <span className="muted">
                Vlastné štítky (oddelené čiarkou)
              </span>
              <input
                value={freeTags}
                onChange={(e) => setFreeTags(e.target.value)}
                placeholder="napr. konzultacie, materialy"
              />
              <small className="muted">
                Pri uložení sa pridajú do textu ako #hashtagy.
              </small>
            </label>
          </div>
        </div>

        {/* Náhľad – jednoduchý, rovnaká karta ako študent uvidí */}
        <div className="stack" style={{ marginTop: 16 }}>
          <span className="muted">
            Náhľad (ako to uvidí študent)
          </span>
          <Card
            title={`${
              COURSES.find((c) => c.id === courseId)?.code ?? ""
            } · ${(important ? "⚠️ " : "") +
              (form.title || "Bez názvu")}`}
            actions={
              <div className="row" style={{ gap: 6 }}>
                {previewTags.map((t) => (
                  <span key={t} className="chip info">
                    #{t}
                  </span>
                ))}
              </div>
            }
          >
            <p
              style={{
                whiteSpace: "pre-wrap",
                marginTop: 4,
              }}
            >
              {form.body || "Text oznamu…"}
            </p>
          </Card>
        </div>

        {/* Akcie */}
        <div className="row" style={{ marginTop: 12 }}>
          <Button onClick={submit}>
            {editId ? "Uložiť zmeny" : "Vytvoriť oznam"}
          </Button>
          {editId && (
            <Button
              variant="ghost"
              onClick={() => {
                setEditId(null);
                setForm({ title: "", body: "" });
                setImportant(false);
                setFreeTags("");
              }}
            >
              Zrušiť úpravu
            </Button>
          )}
        </div>
      </Card>

      {/* Zoznam oznamov – čisté karty */}
      <Card title="Moje oznamy">
        <div className="row" style={{ gap: 8 }}>
          <input
            className="form-input"
            placeholder="Filtrovať podľa textu alebo #hashtagu…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>

        <div
          className="stack"
          style={{ marginTop: 12, gap: 12 }}
        >
          {filtered.length === 0 ? (
            <div className="muted">Žiadne oznamy.</div>
          ) : (
            filtered.map((a) => {
              const c = COURSES.find(
                (x) => x.id === a.courseId
              )!;
              const date = new Date(a.createdAt);
              const when = `${date.toLocaleDateString()} ${date
                .toLocaleTimeString()
                .slice(0, 5)}`;
              const tags = extractTags(a.title, a.body);

              return (
                <Card
                  key={a.id}
                  title={`${c.code} · ${a.title}`}
                  actions={
                    <div
                      className="row"
                      style={{
                        gap: 6,
                        alignItems: "center",
                      }}
                    >
                      {tags.map((t) => (
                        <span
                          key={t}
                          className="chip info"
                        >
                          #{t}
                        </span>
                      ))}
                      <span className="badge">{when}</span>
                    </div>
                  }
                >
                  <p
                    style={{
                      whiteSpace: "pre-wrap",
                      marginTop: 4,
                    }}
                  >
                    {a.body}
                  </p>
                  <div className="row" style={{ gap: 8 }}>
                    <Button
                      variant="outline"
                      onClick={() => startEdit(a)}
                    >
                      Upraviť
                    </Button>
                    <Button
                      variant="outline"
                      onClick={() => del(a.id)}
                    >
                      Zmazať
                    </Button>
                  </div>
                </Card>
              );
            })
          )}
        </div>
      </Card>
    </div>
  );
};

export default Announcements;
