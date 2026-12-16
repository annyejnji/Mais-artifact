import { useState, type FormEvent, useEffect } from "react";
import type { Session, DemoUser } from "./types";

type Props = {
  onLogin: (s: Session, remember: boolean) => void;
  demoUsers: DemoUser[];
};

const BLOCK_KEY = "uis.login.block";

// Load block state
function readBlockState(): Record<
  string,
  { attempts: number; blockedUntil: number }
> {
  try {
    const raw = localStorage.getItem(BLOCK_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function writeBlockState(obj: any) {
  localStorage.setItem(BLOCK_KEY, JSON.stringify(obj));
}

const Login = ({ onLogin, demoUsers }: Props) => {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPwd, setShowPwd] = useState(false);
  const [remember, setRemember] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [blockState, setBlockState] = useState(() => readBlockState());
  const [now, setNow] = useState(Date.now());

  // Update every second → live countdown
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const u = username.trim();
  const blockInfo = blockState[u];

  const isBlocked = blockInfo && blockInfo.blockedUntil > now;
  const remainingSeconds = isBlocked
    ? Math.ceil((blockInfo.blockedUntil - now) / 1000)
    : 0;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!u) return;

    // If blocked
    if (isBlocked) {
      setError(`Účet je dočasne zablokovaný. Zostáva ${remainingSeconds}s.`);
      return;
    }

    const user = demoUsers.find((x) => x.username === u);
    if (!user) {
      return setError("Používateľ neexistuje.");
    }

    // Wrong password
    if (user.password !== password) {
      const next = {
        ...blockState,
        [u]: {
          attempts: (blockInfo?.attempts || 0) + 1,
          blockedUntil:
            (blockInfo?.attempts || 0) + 1 >= 3
              ? Date.now() + 60_000
              : blockInfo?.blockedUntil || 0,
        },
      };
      writeBlockState(next);
      setBlockState(next);

      if (next[u].attempts >= 3) {
        setError("3× zlé heslo. Účet je zablokovaný na 60 sekúnd.");
      } else {
        setError("Nesprávne heslo.");
      }
      return;
    }

    // Successful login → reset attempts
    const next = { ...blockState };
    delete next[u];
    writeBlockState(next);
    setBlockState(next);

    onLogin({ username: user.username, role: user.role }, remember);
  };

  return (
    <div className="auth">
      <form className="auth-card" onSubmit={submit}>
        <h1 className="auth-title">Univerzitný informačný systém</h1>
        <p className="auth-subtitle">Prihlásenie do demo rozhrania</p>

        {error && <div className="alert error">{error}</div>}

        <label className="form-row">
          <span className="form-label">Meno (login)</span>
          <input
            className="form-input"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="napr. jstudent"
            autoComplete="username"
            required
          />
        </label>

        <label className="form-row">
          <span className="form-label">Heslo</span>
          <div className="form-input with-addon">
            <input
              type={showPwd ? "text" : "password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              autoComplete="current-password"
              required
              disabled={isBlocked}
            />
            <button
              type="button"
              className="input-addon"
              aria-label={showPwd ? "Skryť heslo" : "Zobraziť heslo"}
              onClick={() => setShowPwd((v) => !v)}
              disabled={isBlocked}
            >
              {showPwd ? "Skryť" : "Zobraziť"}
            </button>
          </div>
        </label>

        <label className="checkbox-row">
          <input
            type="checkbox"
            checked={remember}
            onChange={(e) => setRemember(e.target.checked)}
            disabled={isBlocked}
          />
          <span>Zostať prihlásený</span>
        </label>

        <button
          type="submit"
          className="btn solid btn-full"
          disabled={isBlocked}
        >
          {isBlocked ? `Zablokované (${remainingSeconds}s)` : "Prihlásiť sa"}
        </button>

        {isBlocked && (
          <div className="muted" style={{ marginTop: 8, textAlign: "center" }}>
            Príliš veľa pokusov. Skús to znova o {remainingSeconds} sekúnd.
          </div>
        )}

        <div className="tips">
          <span className="muted">Tipy na prihlásenie:</span>
          <div className="tips-grid">
            <code>jstudent / student123</code>
            <code>uteach / teacher123</code>
            <code>studak / study123</code>
            <code>admin / admin123</code>
          </div>
        </div>
      </form>
    </div>
  );
};

export default Login;
