// src/StudentPrintReports.tsx
import { useMemo, useState } from "react";
import Card from "./Card";

type Props = {
  username: string;
};

type Report = {
  id: string;
  label: string;
  description: string;
};

type ReportGroup = {
  id: string;
  title: string;
  subtitle?: string;
  reports: Report[];
};

// helper na výpočet aktuálneho akademického roka
const getCurrentAcademicYear = () => {
  const now = new Date();
  const month = now.getMonth(); // 0–11
  const year = now.getFullYear();
  const startYear = month >= 8 ? year : year - 1; // od septembra
  return `${startYear}/${startYear + 1}`;
};

// čo všetko môže študent potrebovať
const REPORT_GROUPS: ReportGroup[] = [
  {
    id: "study",
    title: "Tlačové zostavy štúdia",
    subtitle: "Potvrdenia, ktoré najčastejšie nosíš na úrady a do škôl.",
    reports: [
      {
        id: "attendance",
        label: "Potvrdenie o návšteve školy",
        description: "Všeobecné potvrdenie o tom, že si študentom tejto školy.",
      },
      {
        id: "attendance-upsvar",
        label: "Potvrdenie o návšteve školy pre ÚPSVR",
        description: "Špeciálne potvrdenie pre úrad práce, sociálnych vecí a rodiny.",
      },
      {
        id: "enrolment",
        label: "Imatrikulačný list",
        description: "Doklad o prijatí a zápise na štúdium.",
      },
      {
        id: "overview",
        label: "Prehľad štúdií",
        description: "Zoznam všetkých tvojich štúdií a zápisov na tejto škole.",
      },
      {
        id: "study-en",
        label: "Confirmation of Study (EN)",
        description: "Potvrdenie o štúdiu v anglickom jazyku, vhodné do zahraničia.",
      },
      {
        id: "transcript",
        label: "Výpis absolvovaných predmetov",
        description: "Neoficiálny prehľad absolvovaných predmetov a známok.",
      },
      {
        id: "status",
        label: "Potvrdenie o štatúte študenta",
        description: "Denno/externá forma štúdia, stupeň a plánovaný rok ukončenia.",
      },
    ],
  },
  {
    id: "finance",
    title: "Financie a štipendiá",
    subtitle: "Doklady pre štipendiá, príspevky a platby.",
    reports: [
      {
        id: "gpa-scholarship",
        label: "Potvrdenie o študijnom priemere",
        description: "Priemer za zvolené obdobie – na účely štipendií a súťaží.",
      },
      {
        id: "social-scholarship",
        label: "Potvrdenie o priznaní sociálneho štipendia",
        description: "Doklad o priznanom sociálnom štipendiu.",
      },
      {
        id: "merit-scholarship",
        label: "Potvrdenie o priznaní prospechového štipendia",
        description: "Doklad o prospechovom (motivačnom) štipendiu.",
      },
      {
        id: "tuition-paid",
        label: "Potvrdenie o zaplatení školného",
        description: "Pre potreby účtovníctva alebo zamestnávateľa.",
      },
    ],
  },
  {
    id: "housing",
    title: "Tlačové zostavy ubytovania",
    subtitle: "Doklady k internátu a príspevkom na ubytovanie.",
    reports: [
      {
        id: "housing-contract",
        label: "Zmluva o ubytovaní",
        description: "Aktuálna zmluva k pridelenému ubytovaniu.",
      },
      {
        id: "housing-addendum",
        label: "Dodatok k zmluve o ubytovaní",
        description: "Dodatky k zmluve – zmeny izby, obdobia a pod.",
      },
      {
        id: "housing-confirmation",
        label: "Potvrdenie o ubytovaní",
        description: "Potvrdenie pre príspevok na bývanie alebo pre obecný úrad.",
      },
    ],
  },
  {
    id: "other",
    title: "Ostatné potvrdenia",
    subtitle: "Rôzne potvrdenia, ktoré môžeš potrebovať výnimočne.",
    reports: [
      {
        id: "employer",
        label: "Potvrdenie pre zamestnávateľa",
        description: "Štatút študenta pre brigádu alebo pracovný pomer.",
      },
      {
        id: "interruption",
        label: "Potvrdenie o prerušení štúdia",
        description: "Doklad o tom, že máš aktuálne štúdium prerušené.",
      },
      {
        id: "completion",
        label: "Potvrdenie o ukončení štúdia",
        description: "Potvrdenie po úspešnom ukončení štúdia (pred vydaním diplomu).",
      },
    ],
  },
];

export default function StudentPrintReports({ username }: Props) {
  const currentYear = getCurrentAcademicYear();

  // ponúkneme 3 roky okolo aktuálneho (napr. 2024/2025, 2025/2026, 2026/2027)
  const yearOptions = useMemo(() => {
    const [startStr] = currentYear.split("/");
    const start = Number(startStr);
    return [start - 1, start, start + 1].map((y) => `${y}/${y + 1}`);
  }, [currentYear]);

  const [year, setYear] = useState<string>(currentYear);

  const handleGenerate = (reportId: string, label: string) => {
    // v deme len info – tu by bol reálny request na backend / PDF download
    alert(
      `Vygenerovať tlačovú zostavu:\n${label}\npre akademický rok ${year}`,
    );
  };

  return (
    <div className="stack">
      <Card title="Tlačové zostavy">
        <p className="muted" style={{ marginBottom: 10 }}>
          Tu si vieš vygenerovať potvrdenia o štúdiu, financiách a ubytovaní
          pre zvolený akademický rok. V reálnom systéme by sa dokument otvoril
          ako PDF, v deme zobrazíme len informačné hlásenie.
        </p>

        <p className="muted" style={{ marginBottom: 8 }}>
          Prihlásený študent: <strong>{username}</strong>
        </p>

        <div className="print-toolbar">
          <label className="print-year">
            <span>Akademický rok:</span>
            <select
              value={year}
              onChange={(e) => setYear(e.target.value)}
            >
              {yearOptions.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </label>
        </div>
      </Card>

      {REPORT_GROUPS.map((group) => (
        <Card key={group.id} title={group.title}>
          {group.subtitle && (
            <p className="muted" style={{ marginTop: 0, marginBottom: 8 }}>
              {group.subtitle}
            </p>
          )}

          <div className="print-list">
            {group.reports.map((r) => (
              <div key={r.id} className="print-row">
                <button
                  type="button"
                  className="print-btn"
                  onClick={() => handleGenerate(r.id, r.label)}
                >
                  <span className="print-btn-icon" aria-hidden>
                    🖨
                  </span>
                  <span className="print-btn-label">{r.label}</span>
                </button>
                <span className="print-row-desc">{r.description}</span>
              </div>
            ))}
          </div>
        </Card>
      ))}
    </div>
  );
}
