// src/Profile.tsx
import { useEffect, useRef, useState } from "react";
import Card from "./Card";
import { getProfile, upsertProfile, type ProfileData } from "./profilesDB";

/* ----- Session (kto je prihlásený) ----- */
const SESSION_KEY = "uis.session";
type Session = { username: string; role: string };

function getUsername(): string {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as Session).username : "unknown";
  } catch {
    return "unknown";
  }
}

/* ----- Default profil pre nové účty ----- */
const DEFAULT_PROFILE: ProfileData = {
  studentId: "123456",
  program: "Informatika",
  degree: "Mgr.",
  year: 2,
  credits: "96 / 120",

  fullName: "Jana Studentová",
  email: "jana.studentova@tuke.sk",
  altEmail: "",
  phone: "",
  addressStreet: "",
  addressCity: "",
  addressZip: "",
  country: "Slovensko",
  allowNotifications: true,
  photoDataUrl: "",
};

/* =================== KOMPONENT =================== */
export default function Profile() {
  const username = getUsername();

  // inicialne hodnoty = DEFAULT_PROFILE, potom sa prebijú tým, čo príde z DB
  const [profile, setProfile] = useState<ProfileData>(DEFAULT_PROFILE);
  const [draft, setDraft] = useState<ProfileData>(DEFAULT_PROFILE);
  const [edit, setEdit] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const fileRef = useRef<HTMLInputElement | null>(null);

  // načítanie profilu z SQLite
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const p = await getProfile(username);
        const merged = p ? { ...DEFAULT_PROFILE, ...p } : DEFAULT_PROFILE;
        if (!cancelled) {
          setProfile(merged);
          setDraft(merged);
        }
      } catch {
        if (!cancelled) {
          setProfile(DEFAULT_PROFILE);
          setDraft(DEFAULT_PROFILE);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [username]);

  /* keď sa zapne edit, prenes aktuálny profil do draftu */
  useEffect(() => {
    if (edit) setDraft(profile);
  }, [edit, profile]);

  /* ----- Validácia ----- */
  const validate = (p: ProfileData) => {
    const e: Record<string, string> = {};
    const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!p.fullName.trim()) e.fullName = "Zadaj celé meno.";
    if (!emailRe.test(p.email)) e.email = "Neplatný e-mail.";
    if (p.altEmail && !emailRe.test(p.altEmail)) e.altEmail = "Neplatný e-mail.";
    if (p.phone && !/^[+0-9\s()-]{6,}$/.test(p.phone)) e.phone = "Neplatné telefónne číslo.";
    if (p.addressZip && !/^[0-9]{3}\s?[0-9]{2}$/.test(p.addressZip)) e.addressZip = "PSČ napr. 040 01.";

    return e;
  };

  /* ----- Uložiť / Zrušiť ----- */
  const onSave = async () => {
    const e = validate(draft);
    setErrors(e);
    if (Object.keys(e).length) return;

    // systémové (zamknuté) polia ostávajú z profilu
    const next: ProfileData = {
      ...draft,
      studentId: profile.studentId,
      program: profile.program,
      degree: profile.degree,
      year: profile.year,
      credits: profile.credits,
    };

    setProfile(next);
    await upsertProfile(username, next); // centrálne uloženie (SQLite + event)
    setEdit(false);
  };

  const onCancel = () => {
    setErrors({});
    setDraft(profile);
    setEdit(false);
  };

  /* ----- Avatar ----- */
  const onPickPhoto = () => fileRef.current?.click();

  const onPhotoSelected: React.ChangeEventHandler<HTMLInputElement> = (ev) => {
    const file = ev.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setErrors((p) => ({ ...p, photo: "Podporované sú len obrázky." }));
      return;
    }
    const reader = new FileReader();
    reader.onload = () =>
      setDraft((p) => ({ ...p, photoDataUrl: String(reader.result) }));
    reader.readAsDataURL(file);
  };

  const removePhoto = () =>
    setDraft((p) => ({ ...p, photoDataUrl: "" }));

  /* ----- Helper: iniciály do avataru ----- */
  const initials = (name: string) =>
    (name
      .split(" ")
      .map((s) => s[0])
      .filter(Boolean)
      .slice(0, 2)
      .join("") || "ST"
    ).toUpperCase();

  const view = edit ? draft : profile;

  return (
    <div className="grid">
      <Card
        title="Osobné údaje"
        actions={
          edit ? (
            <>
              <button className="btn solid" onClick={onSave}>Uložiť</button>
              <button className="btn ghost" onClick={onCancel}>Zrušiť</button>
            </>
          ) : (
            <button className="btn solid" onClick={() => setEdit(true)}>Upraviť</button>
          )
        }
      >
        {/* Avatar */}
        <div className="flex items-center gap-2 mb-3">
          <div className="avatar" aria-label="Profilová fotografia">
            {view.photoDataUrl ? (
              <img src={view.photoDataUrl} alt="Profilová fotografia" />
            ) : (
              <span>{initials(view.fullName)}</span>
            )}
          </div>

          {edit && (
            <div className="flex gap-2">
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                onChange={onPhotoSelected}
                style={{ display: "none" }}
              />
              <button className="btn outline" onClick={onPickPhoto}>Nahrať fotku</button>
              <button className="btn ghost" onClick={removePhoto}>Odstrániť</button>
              {errors.photo && <div className="form-error">{errors.photo}</div>}
            </div>
          )}
        </div>

        {/* Formulár */}
        <table className="table compact">
          <tbody>
            {/* Upraviteľné polia: rovnaký <input>, len disabled podľa edit */}
            <tr>
              <th>Meno</th>
              <td>
                <input
                  className="input"
                  value={draft.fullName}
                  disabled={!edit}
                  onChange={(e) => setDraft((p) => ({ ...p, fullName: e.target.value }))}
                />
                {errors.fullName && <div className="form-error">{errors.fullName}</div>}
              </td>
            </tr>

            {/* Zamknuté systémové polia */}
            <tr>
              <th>ID študenta</th>
              <td><input className="input ro" value={profile.studentId} disabled readOnly /></td>
            </tr>
            <tr>
              <th>Študijný program</th>
              <td><input className="input ro" value={profile.program} disabled readOnly /></td>
            </tr>
            <tr>
              <th>Titul</th>
              <td><input className="input ro" value={profile.degree} disabled readOnly /></td>
            </tr>
            <tr>
              <th>Ročník</th>
              <td><input className="input ro" value={String(profile.year)} disabled readOnly /></td>
            </tr>
            <tr>
              <th>Kredity</th>
              <td><input className="input ro" value={profile.credits} disabled readOnly /></td>
            </tr>

            {/* Kontaktné údaje */}
            <tr>
              <th>Univerzitný e-mail</th>
              <td>
                <input
                  className="input"
                  type="email"
                  value={draft.email}
                  disabled={!edit}
                  onChange={(e) => setDraft((p) => ({ ...p, email: e.target.value }))}
                />
                {errors.email && <div className="form-error">{errors.email}</div>}
              </td>
            </tr>

            <tr>
              <th>Alternatívny e-mail</th>
              <td>
                <input
                  className="input"
                  type="email"
                  placeholder="súkromný e-mail (voliteľné)"
                  value={draft.altEmail || ""}
                  disabled={!edit}
                  onChange={(e) => setDraft((p) => ({ ...p, altEmail: e.target.value }))}
                />
                {errors.altEmail && <div className="form-error">{errors.altEmail}</div>}
              </td>
            </tr>

            <tr>
              <th>Telefón</th>
              <td>
                <input
                  className="input"
                  placeholder="+421 …"
                  value={draft.phone || ""}
                  disabled={!edit}
                  onChange={(e) => setDraft((p) => ({ ...p, phone: e.target.value }))}
                />
                {errors.phone && <div className="form-error">{errors.phone}</div>}
              </td>
            </tr>

            {/* Adresa */}
            <tr>
              <th>Adresa – ulica</th>
              <td>
                <input
                  className="input"
                  placeholder="Ulica a číslo"
                  value={draft.addressStreet || ""}
                  disabled={!edit}
                  onChange={(e) => setDraft((p) => ({ ...p, addressStreet: e.target.value }))}
                />
              </td>
            </tr>

            <tr>
              <th>Mesto</th>
              <td>
                <input
                  className="input"
                  value={draft.addressCity || ""}
                  disabled={!edit}
                  onChange={(e) => setDraft((p) => ({ ...p, addressCity: e.target.value }))}
                />
              </td>
            </tr>

            <tr>
              <th>PSČ</th>
              <td>
                <input
                  className="input"
                  placeholder="040 01"
                  value={draft.addressZip || ""}
                  disabled={!edit}
                  onChange={(e) => setDraft((p) => ({ ...p, addressZip: e.target.value }))}
                />
                {errors.addressZip && <div className="form-error">{errors.addressZip}</div>}
              </td>
            </tr>

            <tr>
              <th>Krajina</th>
              <td>
                <input
                  className="input"
                  value={draft.country || ""}
                  disabled={!edit}
                  onChange={(e) => setDraft((p) => ({ ...p, country: e.target.value }))}
                />
              </td>
            </tr>

            {/* Preferencie */}
            <tr>
              <th>Notifikácie</th>
              <td>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={!!draft.allowNotifications}
                    disabled={!edit}
                    onChange={(e) => setDraft((p) => ({ ...p, allowNotifications: e.target.checked }))}
                  />
                  <span className="muted">Posielať e-mailové upozornenia (termíny, zmeny)</span>
                </label>
              </td>
            </tr>
          </tbody>
        </table>
      </Card>
    </div>
  );
}
