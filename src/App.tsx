import { useEffect, useMemo, useState, type FormEvent } from "react";

type IconName = "grid" | "wallet" | "chart" | "activity" | "users" | "compass" | "settings" | "search" | "bell" | "arrow" | "download" | "clock" | "menu" | "close" | "clipboard" | "plus" | "trash";
type AuthUser = { id: number; name: string; email: string; preferred_language: "kin" | "en"; masterClassAdmin: boolean };
type MasterClassRegistration = {
  id: number;
  fullName: string;
  email: string;
  phone: string;
  experienceLevel: "beginner" | "intermediate" | "advanced";
  learningInterests: string;
  learningGoals: string;
  submittedAt: string;
};
type BusinessSection = "financial" | "sales" | "operations" | "team" | "growth";
type FinancialRecord = { id: number; entryDate: string; revenue: number; expenses: number; notes: string };
type SalesRecord = { id: number; title: string; value: number; stage: string; expectedCloseDate: string | null };
type OperationsRecord = { id: number; title: string; status: string; dueDate: string | null };
type TeamRecord = { id: number; role: string; progress: number; periodStart: string; notes: string };
type GrowthRecord = { id: number; title: string; targetRevenue: number | null; progress: number; dueDate: string | null };
type BusinessData = {
  financial: FinancialRecord[];
  sales: SalesRecord[];
  operations: OperationsRecord[];
  team: TeamRecord[];
  growth: GrowthRecord[];
};

async function requestJson<T>(path: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(path, {
    ...options,
    credentials: "same-origin",
    headers: { "Content-Type": "application/json", ...options.headers },
  });
  const result: unknown = await response.json();
  if (!response.ok) {
    const message = result && typeof result === "object" && "error" in result && typeof result.error === "string"
      ? result.error
      : "The request could not be completed.";
    throw new Error(message);
  }
  return result as T;
}

function getInitials(name: string) {
  return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase() || "").join("");
}

function dateForInput() {
  const date = new Date();
  const localOffset = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - localOffset).toISOString().slice(0, 10);
}

function Icon({ name, size = 18 }: { name: IconName; size?: number }) {
  const paths: Record<IconName, React.ReactNode> = {
    grid: <><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /></>,
    wallet: <><rect x="3" y="5" width="18" height="15" rx="2" /><path d="M3 9h18M16 15h2" /><path d="M6 5V4a2 2 0 0 1 2-2h10" /></>,
    chart: <><path d="M3 3v18h18" /><path d="m7 14 4-4 3 3 6-7" /><path d="M16 6h4v4" /></>,
    activity: <><path d="M3 12h4l3-8 4 16 3-8h4" /></>,
    users: <><path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="10" cy="7" r="4" /><path d="M20 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" /></>,
    compass: <><circle cx="12" cy="12" r="10" /><path d="m16.2 7.8-2.1 6.3-6.3 2.1 2.1-6.3 6.3-2.1Z" /></>,
    settings: <><circle cx="12" cy="12" r="3" /><path d="m19.4 15 .1.1 1.4 1.1-1.4 2.4-1.7-.6a8 8 0 0 1-1.7 1l-.3 1.8h-2.8l-.3-1.8a8 8 0 0 1-1.7-1l-1.7.6-1.4-2.4 1.4-1.1a7 7 0 0 1 0-2l-1.4-1.1 1.4-2.4 1.7.6a8 8 0 0 1 1.7-1l.3-1.8h2.8l.3 1.8a8 8 0 0 1 1.7 1l1.7-.6 1.4 2.4-1.4 1.1a7 7 0 0 1 0 2Z" transform="translate(-1 -1) scale(1.08)" /></>,
    search: <><circle cx="10.8" cy="10.8" r="6.8" /><path d="m16 16 4 4" /></>,
    bell: <><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" /><path d="M10 21h4" /></>,
    arrow: <><path d="M7 17 17 7M7 7h10v10" /></>,
    download: <><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><path d="m7 10 5 5 5-5M12 15V3" /></>,
    clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
    menu: <><path d="M4 6h16M4 12h16M4 18h16" /></>,
    close: <><path d="m18 6-12 12M6 6l12 12" /></>,
    clipboard: <><rect x="5" y="4" width="14" height="17" rx="2" /><path d="M9 4.5V3h6v1.5M9 10h6M9 14h6M9 18h3" /></>,
    plus: <><path d="M12 5v14M5 12h14" /></>,
    trash: <><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v5M14 11v5" /></>,
  };
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">{paths[name]}</svg>;
}

const navigation: { name: string; icon: IconName; href: string }[] = [
  { name: "Overview", icon: "grid", href: "#overview" },
  { name: "My business data", icon: "wallet", href: "#business-data" },
  { name: "Financials", icon: "wallet", href: "#financials" },
  { name: "Sales & marketing", icon: "chart", href: "#sales" },
  { name: "Operations", icon: "activity", href: "#operations" },
  { name: "Team", icon: "users", href: "#team" },
  { name: "Strategic growth", icon: "compass", href: "#growth" },
  { name: "Digital Master Class", icon: "chart", href: "#digital-master-class" },
  { name: "Controller qualification", icon: "clipboard", href: "#controller-qualification" },
];

const controllerFormUrl = "https://docs.google.com/forms/d/e/1FAIpQLScZhQTxM6HmBGVNx_v2qxPEGf_qrOYPs6IJcrkPbRo9jHUg4A/viewform";
const masterClassFormUrl = "https://docs.google.com/forms/d/e/1FAIpQLSeqSzczIqWCxlorTTvpHzhGS-oOr5fbY0Q1hxxIzLGiKhd16Q/viewform";
const masterClassEditorUrl = "https://docs.google.com/forms/d/1gTMI84bOcm_pClmxu2SAu0ttBZQ7qIWejSCi1HJihOc/edit";

const qualificationSections = [
  {
    number: "01",
    title: "Business profile",
    detail: "Business name, industry, years operating, and location.",
    note: "Add the requested details in the order shown on the form.",
  },
  {
    number: "02",
    title: "Financial snapshot",
    detail: "Last month’s revenue and net profit, plus your 12-month revenue target.",
    note: "The form requests RWF ranges for monthly figures and an exact RWF growth target.",
  },
  {
    number: "03",
    title: "Your operating rhythm",
    detail: "Daily hours in the business, active staff count, and whether it can operate without you for a full day.",
    note: "Choose the closest answer in the original form.",
  },
  {
    number: "04",
    title: "Financial habits",
    detail: "Whether you track revenue daily and keep personal and business money separate.",
    note: "The form includes space to explain an answer where needed.",
  },
  {
    number: "05",
    title: "Owner-independent systems",
    detail: "Your biggest current financial mistake and three tasks that depend on you.",
    note: "The form asks for honest, specific written answers and is reviewed manually.",
  },
  {
    number: "06",
    title: "Accountability & investment",
    detail: "Readiness to report revenue, expenses, and profit weekly, and willingness to invest RWF 150,000 per month.",
    note: "Review these commitments carefully before answering yes or no.",
  },
  {
    number: "07",
    title: "Business evidence",
    detail: "Two recent photos showing your business location and work activity.",
    note: "The Google Form lists file upload requirements. Check its current instructions before submitting.",
  },
  {
    number: "08",
    title: "Declaration & contact",
    detail: "Why you are ready to move from operator to controller, plus your name and phone number.",
    note: "The Google Form may record account details and email a copy of your response to its owner.",
  },
];

const kpis = [
  { label: "Total revenue", value: "RWF 48.2M", change: "+12.8%", note: "vs. previous period", icon: "wallet" as const, tone: "green" },
  { label: "Sales pipeline", value: "RWF 126.4M", change: "+8.4%", note: "24 active opportunities", icon: "chart" as const, tone: "blue" },
  { label: "Operating margin", value: "24.6%", change: "+2.1 pts", note: "vs. previous period", icon: "activity" as const, tone: "violet" },
  { label: "Customer satisfaction", value: "92.4%", change: "+3.6%", note: "from 386 responses", icon: "users" as const, tone: "orange" },
];

const trendValues: Record<string, number[]> = {
  "7 days": [34, 41, 38, 53, 48, 65, 59, 71, 66, 78, 70, 88],
  "30 days": [32, 38, 35, 49, 45, 59, 54, 68, 61, 75, 69, 84],
  "90 days": [27, 35, 31, 42, 40, 54, 50, 61, 58, 68, 64, 78],
};

const activities = [
  { initials: "MK", title: "Marketing campaign launched", detail: "Brand awareness · Kigali", time: "12 min ago", color: "lavender" },
  { initials: "JN", title: "Quarterly forecast updated", detail: "Finance · Q4 outlook", time: "48 min ago", color: "mint" },
  { initials: "AK", title: "New opportunity added", detail: "Sales · Inyange Partners", time: "2 hours ago", color: "peach" },
];

const team = [
  { initials: "UW", name: "Umutoni W.", role: "Sales lead", progress: 84, color: "mint" },
  { initials: "DK", name: "Diane K.", role: "Marketing", progress: 72, color: "lavender" },
  { initials: "PN", name: "Patrick N.", role: "Operations", progress: 91, color: "peach" },
];

const masterClassTopics = [
  "AI fundamentals and responsible use",
  "Prompt writing and generative AI",
  "AI for work and business productivity",
  "Data analysis and automation",
  "Cybersecurity and digital safety",
  "Advanced digital tools",
];

function DigitalMasterClassRegistrationLink() {
  return <section className="panel master-class-form-panel" aria-labelledby="master-class-form-heading">
    <div className="panel-header"><div><div className="panel-kicker">ENROLLMENT FORM</div><h2 id="master-class-form-heading">Register your interest</h2></div><span className="entry-icon"><Icon name="plus" size={17} /></span></div>
    <p className="master-class-privacy">Registration is handled by Google Forms. Your response is sent to the organizer’s Google account and is not stored in Kora’s MySQL database.</p>
    <a className="button button-primary qualification-cta" href={masterClassFormUrl} target="_blank" rel="noreferrer">
      Open registration form <Icon name="arrow" size={15} />
    </a>
  </section>;
}

function App() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState("");
  const [showPublicMasterClass, setShowPublicMasterClass] = useState(window.location.hash === "#digital-master-class");
  const [accountNotice, setAccountNotice] = useState("");
  const [period, setPeriod] = useState("30 days");
  const [activeNav, setActiveNav] = useState("Overview");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [noticeOpen, setNoticeOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [businessSection, setBusinessSection] = useState<BusinessSection>("financial");
  const [businessData, setBusinessData] = useState<BusinessData>({
    financial: [], sales: [], operations: [], team: [], growth: [],
  });
  const [businessLoading, setBusinessLoading] = useState(false);
  const [businessError, setBusinessError] = useState("");
  const [recordBusy, setRecordBusy] = useState(false);
  const [recordNotice, setRecordNotice] = useState("");
  const [classRegistrations, setClassRegistrations] = useState<MasterClassRegistration[]>([]);
  const [classRegistrationsLoading, setClassRegistrationsLoading] = useState(false);
  const [classRegistrationsError, setClassRegistrationsError] = useState("");
  const [classDeleteBusy, setClassDeleteBusy] = useState(false);

  useEffect(() => {
    const updatePublicMasterClass = () => setShowPublicMasterClass(window.location.hash === "#digital-master-class");
    window.addEventListener("hashchange", updatePublicMasterClass);
    return () => window.removeEventListener("hashchange", updatePublicMasterClass);
  }, []);

  async function loadBusinessData() {
    setBusinessLoading(true);
    setBusinessError("");
    try {
      const data = await requestJson<BusinessData>("/api/business");
      setBusinessData(data);
    } catch (error) {
      setBusinessError(error instanceof Error ? error.message : "Business data could not be loaded.");
    } finally {
      setBusinessLoading(false);
    }
  }

  async function loadClassRegistrations() {
    setClassRegistrationsLoading(true);
    setClassRegistrationsError("");
    try {
      const registrations = await requestJson<MasterClassRegistration[]>("/api/master-class/registrations");
      setClassRegistrations(registrations);
    } catch (error) {
      setClassRegistrationsError(error instanceof Error ? error.message : "Class applications could not be loaded.");
    } finally {
      setClassRegistrationsLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    requestJson<{ user: AuthUser | null }>("/api/auth/me")
      .then(({ user: currentUser }) => {
        if (active) setUser(currentUser);
      })
      .catch((error: unknown) => {
        if (active) setAuthError(error instanceof Error ? error.message : "Could not check your sign-in status.");
      })
      .finally(() => {
        if (active) setAuthLoading(false);
      });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (user) void loadBusinessData();
  }, [user]);

  const chartPoints = useMemo(() => {
    const values = trendValues[period];
    return values.map((value, index) => `${24 + index * 55},${176 - value * 1.48}`).join(" ");
  }, [period]);

  function exportReport() {
    const rows = [
      ["Metric", "Synthetic value", "Change"],
      ["Total revenue", "RWF 48.2M", "+12.8%"],
      ["Sales pipeline", "RWF 126.4M", "+8.4%"],
      ["Operating margin", "24.6%", "+2.1 pts"],
      ["Customer satisfaction", "92.4%", "+3.6%"],
    ];
    const csv = rows.map((row) => row.map((cell) => `"${cell.replaceAll('"', '""')}"`).join(",")).join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "control-room-synthetic-report.csv";
    link.click();
    URL.revokeObjectURL(url);
  }

  function selectNavigation(name: string) {
    setActiveNav(name);
    setMobileNavOpen(false);
    if (name === "My business data") {
      void loadBusinessData();
    }
    if (name === "Digital Master Class" && user?.masterClassAdmin) {
      void loadClassRegistrations();
    }
  }

  async function deleteClassRegistration(id: number) {
    if (classDeleteBusy || !window.confirm("Delete this class application? This cannot be undone.")) return;
    setClassDeleteBusy(true);
    setClassRegistrationsError("");
    try {
      await requestJson(`/api/master-class/registrations/${id}`, { method: "DELETE" });
      setClassRegistrations((current) => current.filter((registration) => registration.id !== id));
    } catch (error) {
      setClassRegistrationsError(error instanceof Error ? error.message : "The application could not be deleted.");
    } finally {
      setClassDeleteBusy(false);
    }
  }

  async function submitBusinessRecord(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (recordBusy) return;
    setRecordBusy(true);
    setRecordNotice("");
    setBusinessError("");
    const form = event.currentTarget;
    const formData = new FormData(form);
    let record: Record<string, string | number>;
    if (businessSection === "financial") {
      record = { entryDate: String(formData.get("entryDate") || ""), revenue: String(formData.get("revenue") || ""), expenses: String(formData.get("expenses") || ""), notes: String(formData.get("notes") || "") };
    } else if (businessSection === "sales") {
      record = { title: String(formData.get("title") || ""), value: String(formData.get("value") || ""), stage: String(formData.get("stage") || ""), expectedCloseDate: String(formData.get("expectedCloseDate") || "") };
    } else if (businessSection === "operations") {
      record = { title: String(formData.get("title") || ""), status: String(formData.get("status") || ""), dueDate: String(formData.get("dueDate") || "") };
    } else if (businessSection === "team") {
      record = { role: String(formData.get("role") || ""), progress: String(formData.get("progress") || ""), periodStart: String(formData.get("periodStart") || ""), notes: String(formData.get("notes") || "") };
    } else {
      record = { title: String(formData.get("title") || ""), targetRevenue: String(formData.get("targetRevenue") || ""), progress: String(formData.get("progress") || ""), dueDate: String(formData.get("dueDate") || "") };
    }
    try {
      await requestJson(`/api/business/${businessSection}`, { method: "POST", body: JSON.stringify(record) });
      form.reset();
      await loadBusinessData();
      setRecordNotice("Record saved to your private MySQL workspace.");
    } catch (error) {
      setBusinessError(error instanceof Error ? error.message : "The record could not be saved.");
    } finally {
      setRecordBusy(false);
    }
  }

  async function deleteBusinessRecord(id: number) {
    if (recordBusy) return;
    setRecordBusy(true);
    setBusinessError("");
    setRecordNotice("");
    try {
      await requestJson(`/api/business/${businessSection}/${id}`, { method: "DELETE" });
      await loadBusinessData();
      setRecordNotice("Record deleted.");
    } catch (error) {
      setBusinessError(error instanceof Error ? error.message : "The record could not be deleted.");
    } finally {
      setRecordBusy(false);
    }
  }

  async function submitAuth(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (authBusy) return;
    setAuthBusy(true);
    setAuthError("");
    const formData = new FormData(event.currentTarget);
    const password = String(formData.get("password") || "");
    if (authMode === "register" && password !== String(formData.get("confirmPassword") || "")) {
      setAuthError("The passwords do not match.");
      setAuthBusy(false);
      return;
    }

    try {
      const body = {
        email: String(formData.get("email") || ""),
        password,
        ...(authMode === "register" ? {
          name: String(formData.get("name") || ""),
          adminBootstrapToken: String(formData.get("adminBootstrapToken") || ""),
        } : {}),
      };
      const result = await requestJson<{ user: AuthUser }>(`/api/auth/${authMode}`, {
        method: "POST",
        body: JSON.stringify(body),
      });
      setUser(result.user);
      setAuthError("");
      if (authMode === "register") {
        const status = "notificationStatus" in result ? result.notificationStatus : "not_configured";
        setAccountNotice(status === "sent"
          ? "Your account is ready. A notification was sent to the configured email address."
          : status === "failed"
            ? "Your account is ready, but the Gmail notification could not be sent. Check the server logs and mail settings."
            : "Your account is ready. Gmail notifications are not configured yet.");
      }
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : "The account request could not be completed.");
    } finally {
      setAuthBusy(false);
    }
  }

  async function signOut() {
    try {
      await requestJson<{ user: null }>("/api/auth/logout", { method: "POST" });
      setUser(null);
      setAuthMode("login");
      setAuthError("");
      setBusinessData({ financial: [], sales: [], operations: [], team: [], growth: [] });
      setAccountNotice("");
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : "Could not sign out.");
    }
  }

  if (authLoading) {
    return <main className="auth-page"><div className="auth-loading" role="status">Checking your sign-in…</div></main>;
  }

  if (!user) {
    if (showPublicMasterClass) {
      return <main className="master-class-public-page">
        <a className="brand master-class-public-brand" href="#overview" onClick={() => setShowPublicMasterClass(false)} aria-label="Return to Kora sign in">
          <span className="brand-symbol">k<span>.</span></span><span className="brand-name">kora<small>BUSINESS CONTROL ROOM</small></span>
        </a>
        <section className="master-class-hero master-class-public-hero">
          <div className="master-class-hero-copy">
            <span className="qualification-eyebrow"><Icon name="chart" size={14} /> PRACTICAL DIGITAL SKILLS</span>
            <h1>Digital Master Class: <em>AI and advanced technology.</em></h1>
            <p>Explore practical ways to use AI responsibly, improve everyday work, understand data and automation, and build confidence with modern digital tools.</p>
            <span className="qualification-external-note">Register securely through Google Forms. The organizer will follow up with schedule and fee details.</span>
          </div>
          <div className="master-class-hero-art" aria-hidden="true"><span>AI</span><i>01</i><i>02</i><i>03</i></div>
        </section>
        <section className="master-class-public-topics" aria-labelledby="master-class-topics-heading">
          <h2 id="master-class-topics-heading">Topics you can explore</h2>
          <div>{masterClassTopics.map((topic) => <span key={topic}>{topic}</span>)}</div>
        </section>
        <DigitalMasterClassRegistrationLink />
        <a className="master-class-back-link" href="#overview" onClick={() => setShowPublicMasterClass(false)}>Back to sign in</a>
      </main>;
    }
    const isRegister = authMode === "register";
    return <main className="auth-page">
      <section className="auth-card" aria-labelledby="auth-title">
        <a className="brand auth-brand" href="#overview" aria-label="Kora business control room">
          <span className="brand-symbol">k<span>.</span></span>
          <span className="brand-name">kora<small>BUSINESS CONTROL ROOM</small></span>
        </a>
        <div className="auth-intro">
          <span className="auth-eyebrow">YOUR BUSINESS, IN ONE VIEW</span>
          <h1 id="auth-title">{isRegister ? "Create your account" : "Welcome back"}</h1>
          <p>{isRegister ? "Set up an account to access your control room." : "Sign in to continue to your business control room."}</p>
        </div>
        <form className="auth-form" onSubmit={submitAuth}>
          {isRegister && <label>Full name<input name="name" type="text" autoComplete="name" maxLength={80} required /></label>}
          <label>Email address<input name="email" type="email" autoComplete="email" maxLength={254} required /></label>
          <label>Password<input name="password" type="password" autoComplete={isRegister ? "new-password" : "current-password"} minLength={12} maxLength={128} required /><small>Use 12–128 characters.</small></label>
          {isRegister && <label>Confirm password<input name="confirmPassword" type="password" autoComplete="new-password" minLength={12} maxLength={128} required /></label>}
          {isRegister && <label>Organizer setup code <span>(organizer accounts only)</span><input name="adminBootstrapToken" type="password" autoComplete="off" maxLength={256} /><small>Enter the one-time setup code provided by the organizer, if you are creating the organizer account.</small></label>}
          {authError && <p className="auth-error" role="alert">{authError}</p>}
          <button className="button button-primary auth-submit" type="submit" disabled={authBusy}>
            {authBusy ? "Please wait…" : isRegister ? "Create account" : "Sign in"}
          </button>
        </form>
        <p className="auth-switch">{isRegister ? "Already have an account?" : "New to Kora?"}{" "}
          <button type="button" onClick={() => { setAuthMode(isRegister ? "login" : "register"); setAuthError(""); }}>
            {isRegister ? "Sign in" : "Create account"}
          </button>
        </p>
        <p className="auth-switch master-class-auth-link"><a href="#digital-master-class" onClick={() => setShowPublicMasterClass(true)}>Explore the Digital Master Class</a></p>
        <p className="auth-data-note"><strong>Data notice</strong> Dashboard overview figures are synthetic examples. Business records you add are stored in the local MySQL database and visible only to your account. Do not enter customer or staff personal details.</p>
      </section>
    </main>;
  }

  return <div className="control-room">
    <aside className={`sidebar ${mobileNavOpen ? "sidebar-open" : ""}`}>
      <a className="brand" href="#overview" onClick={() => selectNavigation("Overview")} aria-label="Kora control room home">
        <span className="brand-symbol">k<span>.</span></span>
        <span className="brand-name">kora<small>BUSINESS CONTROL ROOM</small></span>
      </a>
      <div className="workspace-switcher">
        <span className="workspace-avatar">K</span>
        <span className="workspace-copy"><strong>Kora Collective</strong><small>Business workspace</small></span>
        <span className="workspace-chevron" aria-hidden="true">⌄</span>
      </div>
      <div className="nav-heading">WORKSPACE</div>
      <nav className="side-nav" aria-label="Control room sections">
        {navigation.map((item) => <a key={item.name} href={item.href} className={activeNav === item.name ? "nav-link nav-link-active" : "nav-link"} onClick={() => selectNavigation(item.name)}>
          <Icon name={item.icon} size={17} /><span>{item.name}</span>
          {item.name === "Operations" && <span className="nav-count">3</span>}
        </a>)}
      </nav>
      <div className="sidebar-bottom">
        <div className="help-card"><span className="help-spark">✳</span><strong>Need a hand?</strong><p>Your workspace guide is here whenever you need it.</p><button type="button" onClick={() => setNoticeOpen(true)}>Open help center <span aria-hidden="true">→</span></button></div>
        <a className="nav-link settings-link" href="#settings" onClick={() => selectNavigation("Settings")}><Icon name="settings" size={17} /><span>Settings</span></a>
        <div className="profile"><span className="profile-avatar">{getInitials(user.name)}</span><span className="profile-copy"><strong>{user.name}</strong><small>{user.email}</small></span><button className="profile-menu" type="button" onClick={signOut}>Sign out</button></div>
      </div>
    </aside>

    {mobileNavOpen && <button className="sidebar-scrim" type="button" aria-label="Close navigation" onClick={() => setMobileNavOpen(false)} />}
    <main className="main-panel" id="overview">
      <header className="topbar">
        <button className="mobile-menu" type="button" aria-label={mobileNavOpen ? "Close menu" : "Open menu"} onClick={() => setMobileNavOpen(!mobileNavOpen)}><Icon name={mobileNavOpen ? "close" : "menu"} /></button>
        <div className="breadcrumb"><span>Workspace</span><span className="crumb-slash">/</span><strong>{activeNav}</strong></div>
        <div className="topbar-actions">
          <label className="search-box"><Icon name="search" size={16} /><span className="sr-only">Search workspace</span><input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search anything..." /><kbd>⌘ K</kbd></label>
          <div className="notice-wrap"><button className="icon-button notification-button" type="button" aria-label="Notifications" aria-expanded={noticeOpen} onClick={() => setNoticeOpen(!noticeOpen)}><Icon name="bell" size={18} /><i /></button>
            {noticeOpen && <div className="notification-popover"><strong>You're all caught up</strong><p>New updates will appear here.</p><button type="button" onClick={() => setNoticeOpen(false)}>Dismiss</button></div>}
          </div>
          <span className="topbar-divider" />
          <button className="topbar-user topbar-signout" type="button" aria-label="Sign out" onClick={signOut}>{getInitials(user.name)}</button>
        </div>
      </header>

      <div className="dashboard-content">
        {accountNotice && <div className="account-notice" role="status"><span>{accountNotice}</span><button type="button" aria-label="Dismiss account notice" onClick={() => setAccountNotice("")}>×</button></div>}
        {activeNav === "Digital Master Class" ? <section className="master-class-page" id="digital-master-class">
          <div className="qualification-breadcrumb"><button type="button" onClick={() => selectNavigation("Overview")}>Workspace</button><span>/</span><strong>Digital Master Class</strong></div>
          <div className="master-class-hero">
            <div className="master-class-hero-copy">
              <span className="qualification-eyebrow"><Icon name="chart" size={14} /> PRACTICAL DIGITAL SKILLS</span>
              <h1>Build confidence with <em>AI and advanced technology.</em></h1>
              <p>A practical learning experience for using AI tools thoughtfully, working more efficiently, and understanding the digital skills behind modern technology.</p>
              <a className="button button-primary qualification-cta" href="#master-class-enrollment">Register your interest <Icon name="arrow" size={15} /></a>
              <span className="qualification-external-note">Schedule and fee details will be shared by the organizer.</span>
            </div>
            <div className="master-class-hero-art" aria-hidden="true"><span>AI</span><i>01</i><i>02</i><i>03</i></div>
          </div>
          <div className="master-class-overview">
            <section className="master-class-topics">
              <span className="panel-kicker">LEARNING PATH</span><h2>What you can explore</h2>
              <div className="master-class-topic-grid">
                {masterClassTopics.map((topic, index) => <article className="master-class-topic" key={topic}><span>{String(index + 1).padStart(2, "0")}</span><strong>{topic}</strong></article>)}
              </div>
              <p className="master-class-advisory">The class is educational. AI tools can make mistakes; learners should protect private information and verify important outputs.</p>
            </section>
            <div id="master-class-enrollment">
              <DigitalMasterClassRegistrationLink />
            </div>
          </div>
          {user.masterClassAdmin && <section className="panel master-class-applicants" aria-labelledby="master-class-applicants-heading">
            <div className="panel-header"><div><div className="panel-kicker">ORGANIZER ONLY</div><h2 id="master-class-applicants-heading">Earlier Kora applications</h2></div><span className="record-count">{classRegistrations.length} applications</span></div>
            <p className="master-class-privacy">New registrations are collected in Google Forms, not this earlier Kora list. Open the form using the owner’s Google account to review responses and email notifications.</p>
            <a className="button button-primary qualification-cta" href={masterClassEditorUrl} target="_blank" rel="noreferrer">
              Open Google Form responses <Icon name="arrow" size={15} />
            </a>
            {classRegistrationsLoading ? <div className="business-empty" role="status">Loading applications…</div>
              : classRegistrationsError && !classRegistrations.length ? <div className="business-empty business-empty-error" role="alert">{classRegistrationsError}</div>
                : classRegistrations.length === 0 ? <div className="business-empty">No applications have been submitted yet.</div>
                  : classRegistrationsError ? <p className="business-error" role="alert">{classRegistrationsError}</p>
                    : <div className="master-class-applicant-list">{classRegistrations.map((registration) => <article className="master-class-applicant" key={registration.id}>
                      <div><strong>{registration.fullName}</strong><p><a href={`mailto:${registration.email}`}>{registration.email}</a>{registration.phone ? ` · ${registration.phone}` : ""}</p>
                        <small>{registration.experienceLevel} · {registration.learningInterests}</small>{registration.learningGoals && <p className="master-class-applicant-goals">{registration.learningGoals}</p>}
                        <small>Submitted {registration.submittedAt}</small></div>
                      <button type="button" className="delete-record" aria-label={`Delete application from ${registration.fullName}`} disabled={classDeleteBusy} onClick={() => void deleteClassRegistration(registration.id)}><Icon name="trash" size={15} /></button>
                    </article>)}</div>}
            <p className="business-retention-note">Applications are kept until the organizer deletes them. Access is limited to the email address configured in MASTER_CLASS_ADMIN_EMAILS.</p>
          </section>}
        </section> : activeNav === "Controller qualification" ? <section className="qualification-page" id="controller-qualification">
          <div className="qualification-breadcrumb"><button type="button" onClick={() => selectNavigation("Overview")}>Workspace</button><span>/</span><strong>Controller qualification</strong></div>
          <div className="qualification-hero">
            <div className="qualification-hero-copy">
              <span className="qualification-eyebrow"><Icon name="clipboard" size={14} /> APPLICATION OVERVIEW</span>
              <h1>Step into the role of <em>Controller.</em></h1>
              <p>Review the qualification form before applying. It helps you reflect on your business, financial habits, and readiness to build systems that work beyond you.</p>
              <a className="button button-primary qualification-cta" href={controllerFormUrl} target="_blank" rel="noreferrer">
                Open qualification form <Icon name="arrow" size={15} />
              </a>
              <span className="qualification-external-note">Opens the original Google Form in a new tab.</span>
            </div>
            <div className="qualification-hero-art" aria-hidden="true">
              <span className="qualification-art-circle circle-one" /><span className="qualification-art-circle circle-two" />
              <span className="qualification-art-icon"><Icon name="compass" size={30} /></span>
              <span className="qualification-art-caption">OWNER → LEADER → CONTROLLER</span>
            </div>
          </div>

          <div className="qualification-section-heading">
            <div><span className="panel-kicker">WHAT TO EXPECT</span><h2>What the application covers</h2><p>The form has 16 required questions across these eight areas.</p></div>
            <span className="qualification-time"><Icon name="clock" size={14} /> Have your business details ready</span>
          </div>
          <div className="qualification-section-grid">
            {qualificationSections.map((section) => <article className="qualification-section-card" key={section.number}>
              <span className="qualification-section-number">{section.number}</span>
              <div><h3>{section.title}</h3><p>{section.detail}</p><small>{section.note}</small></div>
            </article>)}
          </div>

          <div className="qualification-notice">
            <span className="qualification-notice-icon">!</span>
            <div><strong>Review the form’s data notice before submitting</strong>
              <p>The original form describes responses as confidential. It also says Google account details may be recorded when you upload a file and submit, and that a copy of your responses will be emailed to the form owner. Kora does not receive, submit, or store your answers or uploaded files.</p>
            </div>
          </div>
          <div className="qualification-bottom-cta">
            <div><strong>Ready to review the questions?</strong><span>Open the original form when you’re comfortable sharing the requested information.</span></div>
            <a className="button button-primary" href={controllerFormUrl} target="_blank" rel="noreferrer">Continue to Google Form <Icon name="arrow" size={14} /></a>
          </div>
        </section> : activeNav === "My business data" ? <section className="business-data-page" id="business-data">
          <div className="qualification-breadcrumb"><button type="button" onClick={() => selectNavigation("Overview")}>Workspace</button><span>/</span><strong>My business data</strong></div>
          <div className="business-data-heading">
            <div><span className="panel-kicker">PRIVATE BUSINESS RECORDS</span><h1>My business data</h1><p>Add and review the records that belong to your account.</p></div>
            <span className="database-status"><i /> Local MySQL · account private</span>
          </div>
          <div className="business-data-warning" role="note"><strong>What is saved here</strong><span>Records are saved to your local XAMPP MySQL database and are only returned for your signed-in account. Do not enter customer or staff personal information. The dashboard overview and its CSV export remain labeled synthetic sample data.</span></div>
          <div className="business-tabs" role="tablist" aria-label="Business record categories">
            {([
              ["financial", "Financials"],
              ["sales", "Sales & marketing"],
              ["operations", "Operations"],
              ["team", "Team"],
              ["growth", "Strategic growth"],
            ] as const).map(([section, title]) => <button key={section} className={businessSection === section ? "business-tab business-tab-active" : "business-tab"} type="button" role="tab" aria-selected={businessSection === section} onClick={() => { setBusinessSection(section); setRecordNotice(""); setBusinessError(""); }}>{title}</button>)}
          </div>
          <div className="business-data-layout">
            <section className="panel business-entry-panel" aria-labelledby="record-form-heading">
              <div className="panel-header"><div><div className="panel-kicker">ADD A RECORD</div><h2 id="record-form-heading">{businessSection === "financial" ? "Financial entry" : businessSection === "sales" ? "Sales opportunity" : businessSection === "operations" ? "Operations task" : businessSection === "team" ? "Team workstream" : "Growth objective"}</h2></div><span className="entry-icon"><Icon name="plus" size={17} /></span></div>
              <form className="business-entry-form" onSubmit={submitBusinessRecord}>
                {businessSection === "financial" && <>
                  <label>Reporting date<input name="entryDate" type="date" defaultValue={dateForInput()} required /></label>
                  <div className="business-form-row"><label>Revenue (RWF)<input name="revenue" type="number" min="0" max="9999999999999.99" step="0.01" required /></label><label>Expenses (RWF)<input name="expenses" type="number" min="0" max="9999999999999.99" step="0.01" required /></label></div>
                  <label>Notes (optional)<textarea name="notes" maxLength={500} rows={3} /></label>
                </>}
                {businessSection === "sales" && <>
                  <label>Opportunity or organization name<input name="title" type="text" maxLength={160} required /><small>Do not enter an individual’s contact or private details.</small></label>
                  <label>Estimated value (RWF)<input name="value" type="number" min="0" max="9999999999999.99" step="0.01" required /></label>
                  <label>Sales stage<select name="stage" defaultValue="lead"><option value="lead">Lead</option><option value="qualified">Qualified</option><option value="proposal">Proposal</option><option value="won">Won</option><option value="lost">Lost</option></select></label>
                  <label>Expected close date (optional)<input name="expectedCloseDate" type="date" /></label>
                </>}
                {businessSection === "operations" && <>
                  <label>Task or process name<input name="title" type="text" maxLength={160} required /></label>
                  <label>Status<select name="status" defaultValue="planned"><option value="planned">Planned</option><option value="in_progress">In progress</option><option value="done">Done</option></select></label>
                  <label>Due date (optional)<input name="dueDate" type="date" /></label>
                </>}
                {businessSection === "team" && <>
                  <label>Role or workstream<input name="role" type="text" maxLength={100} required /><small>Use a role, not an employee’s name.</small></label>
                  <label>Progress (%)<input name="progress" type="number" min="0" max="100" step="1" required /></label>
                  <label>Reporting period starts<input name="periodStart" type="date" defaultValue={dateForInput()} required /></label>
                  <label>Notes (optional)<textarea name="notes" maxLength={500} rows={3} /></label>
                </>}
                {businessSection === "growth" && <>
                  <label>Goal or milestone<input name="title" type="text" maxLength={160} required /></label>
                  <label>Target revenue (RWF, optional)<input name="targetRevenue" type="number" min="0" max="9999999999999.99" step="0.01" /></label>
                  <label>Progress (%)<input name="progress" type="number" min="0" max="100" step="1" required /></label>
                  <label>Target date (optional)<input name="dueDate" type="date" /></label>
                </>}
                {businessError && <p className="business-error" role="alert">{businessError}</p>}
                {recordNotice && <p className="business-success" role="status">{recordNotice}</p>}
                <button className="button button-primary business-save" type="submit" disabled={recordBusy}><Icon name="plus" size={15} />{recordBusy ? "Saving…" : "Save record"}</button>
              </form>
            </section>
            <section className="panel business-records-panel" aria-labelledby="saved-records-heading">
              <div className="panel-header"><div><div className="panel-kicker">YOUR ACCOUNT ONLY</div><h2 id="saved-records-heading">Saved records</h2></div><span className="record-count">{businessData[businessSection].length} records</span></div>
              {businessLoading ? <div className="business-empty" role="status">Loading your saved records…</div>
                : businessError && !businessData[businessSection].length ? <div className="business-empty business-empty-error" role="alert">{businessError}</div>
                  : businessData[businessSection].length === 0 ? <div className="business-empty"><span className="empty-record-icon"><Icon name="clipboard" size={20} /></span><strong>No records yet</strong><p>Use the form to add the first {businessSection === "financial" ? "financial entry" : businessSection === "sales" ? "sales opportunity" : businessSection === "operations" ? "operations task" : businessSection === "team" ? "team workstream" : "growth objective"} for your account.</p></div>
                    : <div className="business-record-list">
                      {businessSection === "financial" && businessData.financial.map((record) => <article className="business-record" key={record.id}><div><strong>{record.entryDate}</strong><p>Revenue {`RWF ${Number(record.revenue).toLocaleString("en-RW")}`} · Expenses {`RWF ${Number(record.expenses).toLocaleString("en-RW")}`}</p>{record.notes && <small>{record.notes}</small>}</div><button type="button" className="delete-record" aria-label={`Delete financial record ${record.entryDate}`} disabled={recordBusy} onClick={() => deleteBusinessRecord(record.id)}><Icon name="trash" size={15} /></button></article>)}
                      {businessSection === "sales" && businessData.sales.map((record) => <article className="business-record" key={record.id}><div><strong>{record.title}</strong><p>{`RWF ${Number(record.value).toLocaleString("en-RW")}`} · {record.stage.replace("_", " ")}{record.expectedCloseDate ? ` · Due ${record.expectedCloseDate}` : ""}</p></div><button type="button" className="delete-record" aria-label={`Delete sales opportunity ${record.title}`} disabled={recordBusy} onClick={() => deleteBusinessRecord(record.id)}><Icon name="trash" size={15} /></button></article>)}
                      {businessSection === "operations" && businessData.operations.map((record) => <article className="business-record" key={record.id}><div><strong>{record.title}</strong><p>{record.status.replace("_", " ")}{record.dueDate ? ` · Due ${record.dueDate}` : ""}</p></div><button type="button" className="delete-record" aria-label={`Delete operations task ${record.title}`} disabled={recordBusy} onClick={() => deleteBusinessRecord(record.id)}><Icon name="trash" size={15} /></button></article>)}
                      {businessSection === "team" && businessData.team.map((record) => <article className="business-record" key={record.id}><div><strong>{record.role}</strong><p>{record.progress}% progress · Period from {record.periodStart}</p>{record.notes && <small>{record.notes}</small>}</div><button type="button" className="delete-record" aria-label={`Delete team workstream ${record.role}`} disabled={recordBusy} onClick={() => deleteBusinessRecord(record.id)}><Icon name="trash" size={15} /></button></article>)}
                      {businessSection === "growth" && businessData.growth.map((record) => <article className="business-record" key={record.id}><div><strong>{record.title}</strong><p>{record.progress}% progress{record.targetRevenue !== null ? ` · Target RWF ${Number(record.targetRevenue).toLocaleString("en-RW")}` : ""}{record.dueDate ? ` · Due ${record.dueDate}` : ""}</p></div><button type="button" className="delete-record" aria-label={`Delete growth objective ${record.title}`} disabled={recordBusy} onClick={() => deleteBusinessRecord(record.id)}><Icon name="trash" size={15} /></button></article>)}
                    </div>}
            </section>
          </div>
          <p className="business-retention-note">Records are retained until you delete them. Signing out does not delete your records. Qualification submissions and photo uploads stay in Google Forms and are not saved here.</p>
        </section> : <>
        <div className="page-heading">
          <div><div className="date-line"><span className="live-dot" /> SATURDAY, OCTOBER 31, 2026 <span className="sample-pill">SAMPLE DATA</span></div>
            <h1>Good morning, {user.name.split(/\s+/)[0]} <span aria-hidden="true">✦</span></h1>
            <p>Here’s what’s happening across your business today.</p></div>
          <div className="heading-actions"><button type="button" className="button button-secondary period-button"><Icon name="clock" size={15} /><select aria-label="Dashboard time period" value={period} onChange={(event) => setPeriod(event.target.value)}><option>7 days</option><option>30 days</option><option>90 days</option></select><span className="select-chevron">⌄</span></button><button type="button" className="button button-primary" onClick={exportReport}><Icon name="download" size={15} /> Export report</button></div>
        </div>

        <section className="kpi-grid" aria-label="Business performance summary">
          {kpis.map((item) => <article className="kpi-card" key={item.label}>
            <div className="kpi-card-top"><span>{item.label}</span><span className={`kpi-icon ${item.tone}`}><Icon name={item.icon} size={17} /></span></div>
            <div className="kpi-value">{item.value}</div><div className="kpi-foot"><span className="positive-change">↗ {item.change}</span><span>{item.note}</span></div>
          </article>)}
        </section>

        <section className="primary-grid" aria-label="Financial and sales overview">
          <article className="panel revenue-panel" id="financials">
            <div className="panel-header"><div><div className="panel-kicker">FINANCIAL OVERVIEW</div><h2>Revenue performance</h2></div><button className="more-button" type="button" aria-label="More revenue options">•••</button></div>
            <div className="revenue-summary"><strong>RWF 48,240,000</strong><span className="positive-change">↗ 12.8%</span><small>vs. previous {period}</small></div>
            <div className="chart-legend"><span><i className="legend-current" /> This period</span><span><i className="legend-previous" /> Previous period</span></div>
            <div className="chart-container" role="img" aria-label={`Revenue trend over the last ${period}; values generally rise through the period.`}>
              <div className="chart-y-labels"><span>RWF 60M</span><span>RWF 40M</span><span>RWF 20M</span><span>RWF 0</span></div>
              <svg className="revenue-chart" viewBox="0 0 640 200" preserveAspectRatio="none" aria-hidden="true">
                <defs><linearGradient id="revenue-fill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#2b8a69" stopOpacity=".17" /><stop offset="100%" stopColor="#2b8a69" stopOpacity="0" /></linearGradient></defs>
                <path className="chart-gridline" d="M24 42H622M24 86H622M24 130H622M24 176H622" />
                <path className="previous-line" d="M24 145 79 141 134 153 189 132 244 140 299 117 354 130 409 108 464 115 519 94 574 103 622 83" />
                <polygon points={`24,176 ${chartPoints} 629,176`} fill="url(#revenue-fill)" />
                <polyline className="current-line" points={chartPoints} />
                <circle className="chart-point" cx="629" cy={176 - trendValues[period].at(-1)! * 1.48} r="4" />
              </svg>
              <div className="chart-x-labels"><span>Oct 01</span><span>Oct 07</span><span>Oct 13</span><span>Oct 19</span><span>Oct 25</span><span>Oct 31</span></div>
            </div>
          </article>
          <article className="panel sales-panel" id="sales">
            <div className="panel-header"><div><div className="panel-kicker">SALES &amp; MARKETING</div><h2>Revenue by channel</h2></div><button className="more-button" type="button" aria-label="More channel options">•••</button></div>
            <div className="channel-total"><strong>RWF 48.2M</strong><span>total revenue</span></div>
            <div className="channel-chart" role="img" aria-label="Revenue channels: Direct sales 42 percent, Partnerships 28 percent, Digital 19 percent, and Other 11 percent.">
              <div className="donut-chart"><div className="donut-hole"><strong>42%</strong><span>Direct</span></div></div>
              <ul className="channel-legend">
                <li><i className="channel-dot direct" /><span>Direct sales</span><strong>42%</strong></li>
                <li><i className="channel-dot partner" /><span>Partnerships</span><strong>28%</strong></li>
                <li><i className="channel-dot digital" /><span>Digital</span><strong>19%</strong></li>
                <li><i className="channel-dot other" /><span>Other</span><strong>11%</strong></li>
              </ul>
            </div>
            <a className="panel-link" href="#sales" onClick={() => selectNavigation("Sales & marketing")}>View sales report <Icon name="arrow" size={14} /></a>
          </article>
        </section>

        <section className="lower-grid" aria-label="Operations, team, and growth">
          <article className="panel operations-panel" id="operations">
            <div className="panel-header"><div><div className="panel-kicker">BUSINESS OPERATIONS</div><h2>Operational pulse</h2></div><span className="status-tag"><i /> On track</span></div>
            <div className="operation-list">
              <div className="operation-row"><span className="operation-symbol ops-green">✓</span><span className="operation-copy"><strong>Service delivery</strong><small>On-time completion</small></span><strong className="operation-value">96.8%</strong></div>
              <div className="operation-row"><span className="operation-symbol ops-blue">↗</span><span className="operation-copy"><strong>Open opportunities</strong><small>Across active pipeline</small></span><strong className="operation-value">24</strong></div>
              <div className="operation-row"><span className="operation-symbol ops-gold">◷</span><span className="operation-copy"><strong>Pending decisions</strong><small>Items need your review</small></span><strong className="operation-value attention">3</strong></div>
            </div>
            <a className="panel-link" href="#operations" onClick={() => selectNavigation("Operations")}>View operations <Icon name="arrow" size={14} /></a>
          </article>
          <article className="panel team-panel" id="team">
            <div className="panel-header"><div><div className="panel-kicker">PEOPLE &amp; DELIVERY</div><h2>Team priorities</h2></div><button className="more-button" type="button" aria-label="More team options">•••</button></div>
            <div className="team-list">{team.map((member) => <div className="team-row" key={member.name}>
              <span className={`team-avatar ${member.color}`}>{member.initials}</span><span className="team-copy"><strong>{member.name}</strong><small>{member.role}</small></span><span className="team-progress"><span><i style={{ width: `${member.progress}%` }} /></span><small>{member.progress}%</small></span>
            </div>)}</div>
            <a className="panel-link" href="#team" onClick={() => selectNavigation("Team")}>View team overview <Icon name="arrow" size={14} /></a>
          </article>
          <article className="panel growth-panel" id="growth">
            <div className="panel-header"><div><div className="panel-kicker">STRATEGIC GROWTH</div><h2>Growth objective</h2></div><span className="growth-icon"><Icon name="compass" size={17} /></span></div>
            <div className="growth-title"><strong>Expand regional reach</strong><span>Q4 priority</span></div>
            <p className="growth-description">Build new partnerships and strengthen customer reach across priority markets.</p>
            <div className="growth-progress-label"><span>Quarterly progress</span><strong>68%</strong></div>
            <div className="growth-progress"><span /></div>
            <div className="growth-footer"><span>3 of 5 milestones complete</span><a href="#growth" onClick={() => selectNavigation("Strategic growth")}>Review <span aria-hidden="true">→</span></a></div>
          </article>
        </section>

        <section className="panel activity-panel" aria-label="Recent business activity">
          <div className="panel-header"><div><div className="panel-kicker">WORKSPACE UPDATES</div><h2>Recent activity</h2></div><button className="text-button" type="button" onClick={() => setNoticeOpen(true)}>See all activity <Icon name="arrow" size={14} /></button></div>
          <div className="activity-list">{activities.filter((item) => !search || `${item.title} ${item.detail}`.toLowerCase().includes(search.toLowerCase())).map((item) => <div className="activity-row" key={item.title}>
            <span className={`activity-avatar ${item.color}`}>{item.initials}</span><span className="activity-copy"><strong>{item.title}</strong><small>{item.detail}</small></span><span className="activity-time">{item.time}</span>
          </div>)}
            {search && !activities.some((item) => `${item.title} ${item.detail}`.toLowerCase().includes(search.toLowerCase())) && <p className="empty-search">No recent activity matches “{search}”.</p>}
          </div>
        </section>
        <footer className="dashboard-footer"><span>© 2026 Kora Collective</span><span><i /> All figures are illustrative sample data and are not connected to live systems.</span><a href="#settings">Privacy &amp; data</a></footer>
        </>}
      </div>
    </main>
  </div>;
}

export default App;
