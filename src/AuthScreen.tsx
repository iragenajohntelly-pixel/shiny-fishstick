import { FormEvent, useState } from "react";
import "./auth-screen.css";

type AuthMode = "login" | "signup";
type GuestLanguage = "en" | "rw";

type StoredAccount = {
  name: string;
  email: string;
  salt: string;
  passwordHash: string;
};

export type AuthProfile = {
  name: string;
  email: string | null;
  type: "account" | "guest";
};

type AuthScreenProps = {
  onAuthenticated: (profile: AuthProfile) => void;
};

const accountsKey = "imboni_demo_accounts";
const sessionKey = "imboni_demo_session";

const copy = {
  en: {
    brand: "Imboni",
    badge: "RWANDA COMMUNITY SUPPORT",
    title: "How would you like to continue?",
    subtitle: "Create a local prototype account, sign in, or explore without an account.",
    login: "Log in",
    signup: "Sign up",
    guest: "Continue as guest",
    name: "Display name",
    namePlaceholder: "Example: Aline",
    email: "Email",
    emailPlaceholder: "name@example.com",
    password: "Password",
    passwordPlaceholder: "At least 8 characters",
    show: "Show",
    hide: "Hide",
    submitLogin: "Log in",
    submitSignup: "Create account",
    busy: "Please wait...",
    consent: "I understand this is a local prototype and not a production account.",
    privacy:
      "This prototype stores only a local profile and a salted password hash in this browser. It does not verify identity or create a secure cloud account.",
    noAccount: "New to Imboni?",
    hasAccount: "Already have an account?",
    switchSignup: "Create an account",
    switchLogin: "Log in instead",
    guestNote: "Guest mode does not require personal details.",
    missingFields: "Complete all required fields.",
    invalidEmail: "Enter a valid email address.",
    weakPassword: "Use at least 8 characters.",
    consentRequired: "Please confirm that you understand the prototype notice.",
    emailExists: "An account with this email already exists in this browser.",
    wrongLogin: "Email or password is incorrect.",
    networkError: "The local account could not be opened. Please try again.",
    accountCreated: "Account created.",
    language: "Language",
  },
  rw: {
    brand: "Imboni",
    badge: "UBUFASHA KU BANYARWANDA",
    title: "Wifuza gukomeza gute?",
    subtitle: "Fungura konti yo kugerageza, winjire, cyangwa ukoreshe nta konti.",
    login: "Injira",
    signup: "Iyandikishe",
    guest: "Komeza uko umushyitsi",
    name: "Izina ryerekana",
    namePlaceholder: "Urugero: Aline",
    email: "Imeli",
    emailPlaceholder: "izina@urugero.com",
    password: "Ijambo ry'ibanga",
    passwordPlaceholder: "Birimenyetso 8 byibura",
    show: "Erekana",
    hide: "Hisha",
    submitLogin: "Injira",
    submitSignup: "Fungura konti",
    busy: "Tegereza...",
    consent: "Nasanze uru ari urugeragezo rw'imbere ku mucukumbuzi, si konti ya serivisi nyayo.",
    privacy:
      "Uru rugeragezo rubika ku mucukumbuzi gusa umwirondoro n'ijambo ry'ibanga ryahinduwe mu buryo bw'umunyu. Ntigenzura umwirondoro cyangwa ntiruhingura konti y'umutekano ku rubuga.",
    noAccount: "Nta konti ufite?",
    hasAccount: "Usanzwe ufite konti?",
    switchSignup: "Fungura konti",
    switchLogin: "Injira aho",
    guestNote: "Umushyitsi ntasabwa amakuru y'umwirondoro.",
    missingFields: "Uzuza byose bisabwa.",
    invalidEmail: "Andika imeli yemewe.",
    weakPassword: "Koresha nibura inyuguti cyangwa ibimenyetso 8.",
    consentRequired: "Emeza ko usobanukiwe ko ari urugeragezo.",
    emailExists: "Konti ifite iyi imeli isanzwe iri muri uyu mucukumbuzi.",
    wrongLogin: "Imeli cyangwa ijambo ry'ibanga ntibikwiye.",
    networkError: "Konti ntiyashobora gufungurwa. Ongera ugerageze.",
    accountCreated: "Konti yafunguwe.",
    language: "Ururimi",
  },
};

function readAccounts(): StoredAccount[] {
  try {
    const value = localStorage.getItem(accountsKey);
    if (!value) return [];
    const parsed: unknown = JSON.parse(value);
    return Array.isArray(parsed) ? parsed as StoredAccount[] : [];
  } catch {
    return [];
  }
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  bytes.forEach((byte) => { binary += String.fromCharCode(byte); });
  return btoa(binary);
}

function base64ToBytes(value: string): Uint8Array {
  const binary = atob(value);
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

async function hashPassword(password: string, saltBase64: string): Promise<string> {
  const encoder = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    encoder.encode(password),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const derived = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      salt: base64ToBytes(saltBase64),
      iterations: 120_000,
      hash: "SHA-256",
    },
    keyMaterial,
    256,
  );
  return bytesToBase64(new Uint8Array(derived));
}

function createSalt(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return bytesToBase64(bytes);
}

export default function AuthScreen({ onAuthenticated }: AuthScreenProps) {
  const [language, setLanguage] = useState<GuestLanguage>("en");
  const [mode, setMode] = useState<AuthMode>("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [consent, setConsent] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const text = copy[language];

  function persistSession(profile: AuthProfile) {
    localStorage.setItem(sessionKey, JSON.stringify(profile));
    onAuthenticated(profile);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");

    const normalizedEmail = email.trim().toLowerCase();
    if (mode === "signup" && (!name.trim() || !normalizedEmail || !password)) {
      setError(text.missingFields);
      return;
    }
    if (mode === "login" && (!normalizedEmail || !password)) {
      setError(text.missingFields);
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      setError(text.invalidEmail);
      return;
    }
    if (password.length < 8) {
      setError(text.weakPassword);
      return;
    }
    if (mode === "signup" && !consent) {
      setError(text.consentRequired);
      return;
    }

    setBusy(true);
    try {
      const accounts = readAccounts();
      if (mode === "signup") {
        if (accounts.some((account) => account.email.toLowerCase() === normalizedEmail)) {
          setError(text.emailExists);
          return;
        }
        const salt = createSalt();
        const passwordHash = await hashPassword(password, salt);
        const account: StoredAccount = {
          name: name.trim(),
          email: normalizedEmail,
          salt,
          passwordHash,
        };
        localStorage.setItem(accountsKey, JSON.stringify([...accounts, account]));
        persistSession({ name: account.name, email: account.email, type: "account" });
      } else {
        const account = accounts.find((item) => item.email.toLowerCase() === normalizedEmail);
        if (!account) {
          setError(text.wrongLogin);
          return;
        }
        const passwordHash = await hashPassword(password, account.salt);
        if (passwordHash !== account.passwordHash) {
          setError(text.wrongLogin);
          return;
        }
        persistSession({ name: account.name, email: account.email, type: "account" });
      }
    } catch {
      setError(text.networkError);
    } finally {
      setBusy(false);
    }
  }

  function continueAsGuest() {
    persistSession({
      name: language === "rw" ? "Umushyitsi" : "Guest",
      email: null,
      type: "guest",
    });
  }

  function switchMode(nextMode: AuthMode) {
    setMode(nextMode);
    setError("");
    setNotice("");
  }

  return (
    <main className="auth-page">
      <section className="auth-shell" aria-labelledby="auth-title">
        <aside className="auth-intro">
          <a className="auth-brand" href="#top" aria-label={`${text.brand} home`}>
            <span aria-hidden="true">I</span>
            <strong>{text.brand}</strong>
          </a>
          <div>
            <span className="auth-eyebrow">{text.badge}</span>
            <h1 id="auth-title">{text.title}</h1>
            <p>{text.subtitle}</p>
          </div>
          <div className="auth-privacy">
            <span aria-hidden="true">◉</span>
            <p>{text.privacy}</p>
          </div>
        </aside>

        <section className="auth-card">
          <div className="auth-card-header">
            <div className="auth-tabs" role="tablist" aria-label="Account access">
              <button
                type="button"
                role="tab"
                aria-selected={mode === "login"}
                className={mode === "login" ? "active" : ""}
                onClick={() => switchMode("login")}
              >
                {text.login}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === "signup"}
                className={mode === "signup" ? "active" : ""}
                onClick={() => switchMode("signup")}
              >
                {text.signup}
              </button>
            </div>
            <label className="auth-language">
              <span>{text.language}</span>
              <select
                value={language}
                onChange={(event) => setLanguage(event.target.value === "rw" ? "rw" : "en")}
                aria-label={text.language}
              >
                <option value="en">English</option>
                <option value="rw">Ikinyarwanda</option>
              </select>
            </label>
          </div>

          <form className="auth-form" onSubmit={handleSubmit}>
            {mode === "signup" && (
              <label>
                <span>{text.name}</span>
                <input
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder={text.namePlaceholder}
                  autoComplete="name"
                  maxLength={80}
                  required
                />
              </label>
            )}
            <label>
              <span>{text.email}</span>
              <input
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder={text.emailPlaceholder}
                autoComplete="email"
                maxLength={254}
                required
              />
            </label>
            <label>
              <span>{text.password}</span>
              <div className="auth-password">
                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder={text.passwordPlaceholder}
                  autoComplete={mode === "signup" ? "new-password" : "current-password"}
                  minLength={8}
                  maxLength={128}
                  required
                />
                <button type="button" onClick={() => setShowPassword((visible) => !visible)}>
                  {showPassword ? text.hide : text.show}
                </button>
              </div>
            </label>
            {mode === "signup" && (
              <label className="auth-consent">
                <input
                  type="checkbox"
                  checked={consent}
                  onChange={(event) => setConsent(event.target.checked)}
                />
                <span>{text.consent}</span>
              </label>
            )}
            {error && <p className="auth-error" role="alert">{error}</p>}
            {notice && <p className="auth-notice" role="status">{notice}</p>}
            <button className="auth-primary" type="submit" disabled={busy}>
              {busy ? text.busy : mode === "login" ? text.submitLogin : text.submitSignup}
            </button>
          </form>

          <div className="auth-switch">
            <span>{mode === "login" ? text.noAccount : text.hasAccount}</span>
            <button type="button" onClick={() => switchMode(mode === "login" ? "signup" : "login")}>
              {mode === "login" ? text.switchSignup : text.switchLogin}
            </button>
          </div>

          <div className="auth-divider"><span>or</span></div>
          <button className="auth-guest" type="button" onClick={continueAsGuest}>
            {text.guest}
          </button>
          <p className="auth-guest-note">{text.guestNote}</p>
        </section>
      </section>
    </main>
  );
}
