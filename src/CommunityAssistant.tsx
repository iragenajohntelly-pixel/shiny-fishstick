import { useEffect, useState, type FormEvent } from "react";
import "./community-assistant.css";

type Language = "en" | "rw";
type Sector = "agriculture" | "health" | "education" | "jobs" | "business" | "services" | "general";
type Guidance = { title: string; summary: string; steps: string[]; caution: string };
type Message = { id: number; role: "assistant" | "user"; text?: string; guidance?: Guidance };

const sectors: { id: Exclude<Sector, "general">; icon: string }[] = [
  { id: "agriculture", icon: "Ag" },
  { id: "health", icon: "+" },
  { id: "education", icon: "Ed" },
  { id: "jobs", icon: "↗" },
  { id: "business", icon: "Bu" },
  { id: "services", icon: "Rw" },
];

const copy = {
  en: {
    brand: "Rwanda Community Guide",
    brandNote: "COMMUNITY SUPPORT",
    breadcrumb: "Community support",
    languageGroupLabel: "Choose language",
    navTitle: "EXPLORE SUPPORT",
    navHint: "Choose a topic to see practical first steps.",
    sectorNames: {
      agriculture: "Agriculture",
      health: "Health",
      education: "Education",
      jobs: "Jobs & skills",
      business: "Small business",
      services: "Public services",
    },
    sectorDescriptions: {
      agriculture: "Farming, livestock & local advice",
      health: "How to find qualified care",
      education: "Learning, schools & training",
      jobs: "Work search & skills",
      business: "Planning & everyday finances",
      services: "Finding the right public office",
    },
    sidebarFooter: "Built for clearer next steps",
    sidebarFooterText: "Local context matters. Confirm important details with a qualified person or official source.",
    eyebrow: "COMMUNITY SUPPORT · RWANDA",
    title: "A clearer next step,",
    titleAccent: "wherever you start.",
    intro: "Explore practical guidance for everyday questions across Rwanda. Choose a topic or ask in your own words.",
    assistantLabel: "YOUR COMMUNITY GUIDE",
    demoLabel: "INTERACTIVE PROTOTYPE",
    chatTitle: "How can I help you today?",
    chatSubtitle: "Start with a topic or write a question below.",
    welcome: "Welcome. I can help you think through a useful first step in agriculture, health, education, jobs, small business, or public services. I offer general guidance only—not official advice.",
    demoNotice: "Demo responses only",
    demoNoticeText: "This prototype uses prepared examples. It is not connected to a live AI model, official services, or current government information.",
    promptsLabel: "CHOOSE A TOPIC",
    guideKicker: "HOW IT WORKS",
    guideTitle: "Simple, safe support",
    guideIntro: "A guide to help you organize a next step—not make decisions for you.",
    guideSteps: [
      { title: "Choose a topic", detail: "Pick the area that best fits your question." },
      { title: "Review general steps", detail: "Use examples to organize what to ask or check." },
      { title: "Verify important details", detail: "Confirm current information with a qualified person or official source." },
    ],
    prompts: {
      agriculture: "Where can I start with a farming question?",
      health: "How can I find reliable health support?",
      education: "What should I check before choosing a course?",
      jobs: "How can I make a safe plan to look for work?",
      business: "What is a good first step for my small business?",
      services: "How do I find the right public-service office?",
    },
    inputLabel: "Your question",
    inputPlaceholder: "Ask a question—please leave out private details",
    send: "Send",
    clear: "Clear chat",
    clearAria: "Clear conversation",
    noPersonal: "Please don’t share names, phone numbers, national ID numbers, passwords, or other private details.",
    replyLabel: "GENERAL NEXT STEPS",
    sourceNote: "No live source checked",
    footerTitle: "Important to know",
    footerText: "This guide is a learning prototype, not a government service or a substitute for professional advice. Check current requirements directly with the relevant local office, qualified provider, or official source. For urgent health or safety concerns, seek in-person help.",
    greeting: "Welcome. What would you like help with?",
    generalPrompt: "Could you share which area this is about—agriculture, health, education, jobs, small business, or a public service? Please keep out personal or sensitive details.",
    urgentSafety: "If someone may be in immediate danger, seek urgent in-person help or contact local emergency services now. This demo cannot assess the situation or dispatch help.",
    guidance: {
      agriculture: {
        title: "Agriculture & livestock",
        summary: "A useful first step is to describe the issue in local context before acting.",
        steps: [
          "Note the crop or animal, what changed, and when you first noticed it.",
          "Ask a local agriculture extension worker or cooperative for advice relevant to your area.",
          "Before buying inputs, check the product label, seller, total cost, and whether the advice fits your situation.",
        ],
        caution: "This demo has no current weather, market-price, disease, or subsidy information. It cannot verify farming advice.",
      },
      health: {
        title: "Finding health support",
        summary: "For a health concern, speak directly with a qualified healthcare worker.",
        steps: [
          "Contact a nearby health facility or a qualified healthcare provider for guidance.",
          "Ask them what care is appropriate and what information or documents to bring.",
          "For an urgent or worsening situation, seek in-person help promptly rather than relying on this chat.",
        ],
        caution: "This assistant cannot diagnose, recommend treatment, or assess symptoms. Do not share medical or identifying details here.",
      },
      education: {
        title: "Education & training",
        summary: "Compare options using current information from the school or training provider.",
        steps: [
          "Write down the subject, level, location, and the kind of learning you are looking for.",
          "Ask the school or training provider directly about entry requirements, dates, fees, and support.",
          "Confirm any important requirement with the relevant education office or an official published source.",
        ],
        caution: "This demo does not have current school listings, admission dates, scholarships, or fee information.",
      },
      jobs: {
        title: "Jobs & skills",
        summary: "A small, verifiable plan can make a job search clearer and safer.",
        steps: [
          "List the skills and experience you want to highlight, then prepare a simple, accurate CV.",
          "Check that a vacancy appears on the employer’s own verified channel before applying.",
          "Be cautious if someone asks for money, passwords, or sensitive documents before you can verify the opportunity.",
        ],
        caution: "No job or income is guaranteed. This demo cannot verify vacancies, employers, or training programmes.",
      },
      business: {
        title: "Small business",
        summary: "Start with a clear picture of the business activity you want to improve.",
        steps: [
          "Write down regular sales, costs, and the next business goal using records you already trust.",
          "Choose one practical change to test and review the result before committing more money.",
          "Before taking a loan or paying for a service, compare the full terms and confirm the provider is legitimate.",
        ],
        caution: "This is general learning guidance, not financial or legal advice. This demo has no live market or financing information.",
      },
      services: {
        title: "Public services",
        summary: "Identify the service first, then confirm the current process with the responsible office.",
        steps: [
          "Write down the service you need and the general area where you will apply.",
          "Contact the relevant sector or district office, or check an official government source, for current steps and requirements.",
          "Confirm any fees and required documents directly before sharing information or making a payment.",
        ],
        caution: "This demo is not an official government channel and has no live directory, forms, fees, or service-status data.",
      },
      general: {
        title: "Let’s find the right starting point",
        summary: "Community questions can involve different services, so a little context helps.",
        steps: [
          "Choose the closest area: agriculture, health, education, jobs, small business, or public services.",
          "Share only general context, such as the type of help you need—not names or private identifiers.",
          "For current rules or requirements, confirm directly with a qualified provider or official source.",
        ],
        caution: "This prototype provides prepared general examples and does not check live or official information.",
      },
    } satisfies Record<Sector, Guidance>,
  },
  rw: {
    brand: "Umufasha w'Abaturage",
    brandNote: "UBUFASHA MU BINTU BITANDUKANYE",
    breadcrumb: "Ubufasha ku baturage",
    languageGroupLabel: "Hitamo ururimi",
    navTitle: "IBYO WAKENERA",
    navHint: "Hitamo icyiciro urebe aho wahera.",
    sectorNames: {
      agriculture: "Ubuhinzi",
      health: "Ubuzima",
      education: "Uburezi",
      jobs: "Akazi n'ubumenyi",
      business: "Ubucuruzi buciriritse",
      services: "Serivisi za Leta",
    },
    sectorDescriptions: {
      agriculture: "Ubuhinzi, amatungo n'inama",
      health: "Uko wabona inzobere mu buvuzi",
      education: "Amashuri n'amahugurwa",
      jobs: "Gushaka akazi n'ubumenyi",
      business: "Igenamigambi n'imari",
      services: "Kubona urwego rwa Leta rubishinzwe",
    },
    sidebarFooter: "Dufasha kumenya aho wahera",
    sidebarFooterText: "Uko ibintu byifashe mu gace utuyemo biratandukanye. Baza inzobere cyangwa urwego rubifitiye ububasha.",
    eyebrow: "UBUFASHA KU BANYARWANDA",
    title: "Menya intambwe ikurikira,",
    titleAccent: "aho waba uhera hose.",
    intro: "Reba inama rusange zagufasha ku bibazo bya buri munsi mu Rwanda. Hitamo icyiciro cyangwa ubaze mu magambo yawe.",
    assistantLabel: "UMUFASHA W'ABATURAGE",
    demoLabel: "IGERAGEZA RIKORANA",
    chatTitle: "Wifuza gufashwa iki uyu munsi?",
    chatSubtitle: "Tangira uhitamo icyiciro cyangwa wandike ikibazo hasi.",
    welcome: "Murakaza neza. Nshobora kugufasha gutekereza ku ntambwe ya mbere mu buhinzi, ubuzima, uburezi, akazi, ubucuruzi buciriritse, cyangwa serivisi za Leta. Ntanga inama rusange gusa; si inama itangwa n'urwego rwa Leta.",
    demoNotice: "Ibisubizo by'igerageza gusa",
    demoNoticeText: "Iri gerageza rikoresha ingero zateguwe mbere. Ntirihujwe na AI nyayo, serivisi za Leta, cyangwa amakuru agezweho ya Leta.",
    promptsLabel: "HITAMO ICYICIRO",
    guideKicker: "UKO BIKORWA",
    guideTitle: "Ubufasha bwizewe kandi busobanutse",
    guideIntro: "Ubufasha bugufasha gutegura intambwe ikurikira, ntibugufatira ibyemezo.",
    guideSteps: [
      { title: "Hitamo icyiciro", detail: "Hitamo aho ikibazo cyawe gihuriye cyane." },
      { title: "Reba intambwe rusange", detail: "Koresha ingero mu gutegura ibyo wabaza cyangwa wagenzura." },
      { title: "Emeza amakuru y'ingenzi", detail: "Baza inzobere cyangwa urebe amakuru yatangajwe n'urwego rwemewe." },
    ],
    prompts: {
      agriculture: "Nakwitangira he kugira ngo mbone inama ku buhinzi?",
      health: "Nabona nte ubufasha bwizewe ku buzima?",
      education: "Ni iki nareba mbere yo guhitamo amasomo?",
      jobs: "Nakora nte gahunda yo gushaka akazi mu mutekano?",
      business: "Ni iyihe ntambwe ya mbere y'ubucuruzi bwanjye?",
      services: "Namenya nte urwego rwa Leta rubifitiye ububasha?",
    },
    inputLabel: "Ikibazo cyawe",
    inputPlaceholder: "Baza ikibazo—wirinde gushyiramo amakuru bwite",
    send: "Ohereza",
    clear: "Siba ibiganiro",
    clearAria: "Siba ibiganiro",
    noPersonal: "Ntugashyiremo amazina, nimero za telefoni, indangamuntu, amagambo y'ibanga, cyangwa andi makuru bwite.",
    replyLabel: "INTAMBWE RUSANGE WAHERAHO",
    sourceNote: "Nta makuru mashya yagenzuwe",
    footerTitle: "Icy'ingenzi kumenya",
    footerText: "Uyu mufasha ni igerageza ryo kwiga, si serivisi ya Leta cyangwa umusimbura w'inama y'inzobere. Baza urwego rubifitiye ububasha, inzobere, cyangwa urebe amakuru yatangajwe n'urwego rwemewe kugira ngo umenye ibisabwa ubu. Ku kibazo cyihutirwa cy'ubuzima cyangwa umutekano, shakisha ubufasha bwihuse imbonankubone.",
    greeting: "Murakaza neza. Mwifuza gufashwa iki?",
    generalPrompt: "Wambwira icyiciro ikibazo kijyanye na cyo—ubuhinzi, ubuzima, uburezi, akazi, ubucuruzi buciriritse, cyangwa serivisi za Leta? Irinde amakuru bwite cyangwa y'ibanga.",
    urgentSafety: "Niba hari umuntu uri mu kaga kihutirwa, shaka ubufasha bwihuse imbonankubone cyangwa uvugane na serivisi z'ubutabazi zo mu gace urimo. Iri gerageza ntirishobora gusuzuma ikibazo cyangwa kohereza ubutabazi.",
    guidance: {
      agriculture: {
        title: "Ubuhinzi n'ubworozi",
        summary: "Banza usobanure ikibazo ukurikije uko ibintu byifashe mu gace urimo.",
        steps: [
          "Andika igihingwa cyangwa itungo, icyahindutse, n'igihe wabimenyeye.",
          "Baza umukozi ushinzwe ubujyanama mu buhinzi mu gace urimo cyangwa koperative kugira ngo bakugire inama ijyanye n'aho uri.",
          "Mbere yo kugura inyongeramusaruro, genzura ibiri ku gipfunyika, uyigurisha, igiciro cyose, n'uko ihuye n'ikibazo ufite.",
        ],
        caution: "Iri gerageza ntirifite amakuru agezweho y'ikirere, ibiciro ku masoko, indwara z'ibihingwa cyangwa amatungo, cyangwa inkunga. Ntirishobora kugenzura inama z'ubuhinzi.",
      },
      health: {
        title: "Kubona ubufasha ku buzima",
        summary: "Ku kibazo cy'ubuzima, vugana n'umukozi w'ubuzima ubifitiye ubumenyi.",
        steps: [
          "Baza ikigo nderabuzima kiri hafi cyangwa undi mukozi w'ubuzima ubifitiye uburenganzira.",
          "Basobanuze ubufasha bukwiye n'amakuru cyangwa ibyangombwa wakwitwaza.",
          "Niba ikibazo cyihutirwa cyangwa gikomeje gukomera, shakisha ubufasha imbonankubone vuba aho kwishingikiriza kuri aka kiganiro.",
        ],
        caution: "Uyu mufasha ntasuzuma indwara, ngo atange imiti, cyangwa ngo asuzume ibimenyetso. Ntushyiremo amakuru y'ubuzima cyangwa akuranga.",
      },
      education: {
        title: "Uburezi n'amahugurwa",
        summary: "Gereranya amahitamo ukoresheje amakuru mashya atangwa n'ishuri cyangwa ikigo gitanga amahugurwa.",
        steps: [
          "Andika amasomo, urwego, aho wifuza kwigira, n'ubumenyi ushaka kunguka.",
          "Baza ishuri cyangwa ikigo gitanga amahugurwa ibisabwa, amatariki, amafaranga, n'ubufasha bitanga.",
          "Emeza ibisabwa by'ingenzi ubibaza urwego rushinzwe uburezi cyangwa ureba amakuru yatangajwe n'urwego rwemewe.",
        ],
        caution: "Iri gerageza ntirifite urutonde rw'amashuri rugezweho, amatariki yo kwiyandikisha, buruse, cyangwa amakuru y'amafaranga y'ishuri.",
      },
      jobs: {
        title: "Akazi n'ubumenyi",
        summary: "Gahunda nto kandi igenzurwa ishobora gutuma gushaka akazi birushaho gusobanuka no kuba mu mutekano.",
        steps: [
          "Andika ubumenyi n'ubunararibonye wifuza kugaragaza, utegure CV yoroshye kandi itanga amakuru y'ukuri.",
          "Mbere yo gusaba akazi, genzura ko amatangazo ari ku muyoboro wemewe w'umukoresha.",
          "Witondere umuntu ugusaba amafaranga, amagambo y'ibanga, cyangwa ibyangombwa by'ibanga mbere yo kugenzura amahirwe y'akazi.",
        ],
        caution: "Nta kazi cyangwa amafaranga yinjira byizewe. Iri gerageza ntirishobora kugenzura imyanya y'akazi, abakoresha, cyangwa amahugurwa.",
      },
      business: {
        title: "Ubucuruzi buciriritse",
        summary: "Tangira usobanukiwe neza icyo wifuza kunoza mu bikorwa by'ubucuruzi bwawe.",
        steps: [
          "Andika ibicuruzwa cyangwa serivisi wagurishije, ibyakugendeyeho, n'intego ikurikira ukoresheje inyandiko wizera.",
          "Hitamo impinduka imwe ifatika ugerageze, urebe umusaruro wabyo mbere yo gushoramo andi mafaranga.",
          "Mbere yo gufata inguzanyo cyangwa kwishyura serivisi, gereranya ibisabwa byose kandi ugenzure ko uyitanga yemewe.",
        ],
        caution: "Iyi ni inama rusange yo kwiga, si inama y'imari cyangwa amategeko. Iri gerageza ntirifite amakuru mashya y'isoko cyangwa inguzanyo.",
      },
      services: {
        title: "Serivisi za Leta",
        summary: "Banza umenye serivisi ukeneye, hanyuma wemeze uko itangwa ubaza urwego rubishinzwe.",
        steps: [
          "Andika serivisi ukeneye n'akarere muri rusange uzayisabiramo.",
          "Vugana n'ibiro by'umurenge cyangwa akarere bireba, cyangwa urebe amakuru yatangajwe n'urwego rwa Leta, kugira ngo umenye intambwe n'ibisabwa ubu.",
          "Mbere yo gutanga amakuru cyangwa kwishyura, banza wemeze amafaranga n'ibyangombwa usabwa ubibaza urwo rwego.",
        ],
        caution: "Iri gerageza si urubuga rwa Leta kandi nta rutonde rw'ibiro, mafishi, mafaranga, cyangwa makuru y'uko serivisi ihagaze rifite.",
      },
      general: {
        title: "Dushake aho wahera",
        summary: "Ibibazo by'abaturage bishobora kuba bireba serivisi zitandukanye, bityo kumenya icyiciro bifasha.",
        steps: [
          "Hitamo icyiciro kiri hafi y'ikibazo: ubuhinzi, ubuzima, uburezi, akazi, ubucuruzi buciriritse, cyangwa serivisi za Leta.",
          "Tanga amakuru rusange gusa, urugero ubwoko bw'ubufasha ukeneye—ntutange amazina cyangwa ibiranga umuntu.",
          "Ku mategeko cyangwa ibisabwa biriho ubu, byemeze ubibaza inzobere cyangwa ureba amakuru yatangajwe n'urwego rwemewe.",
        ],
        caution: "Iri gerageza ritanga ingero rusange zateguwe mbere; ntirigenzura amakuru mashya cyangwa ay'inzego za Leta.",
      },
    } satisfies Record<Sector, Guidance>,
  },
} satisfies Record<Language, object>;

const serviceKeywords: Record<Exclude<Sector, "general">, string[]> = {
  agriculture: ["farm", "crop", "seed", "livestock", "animal", "market price", "ubuhinzi", "amatungo", "imbuto"],
  health: ["health", "clinic", "medicine", "doctor", "symptom", "hospital", "pain", "bleeding", "breath", "fever", "unconscious", "overdose", "pregnan", "ubuzima", "umuti", "ivuriro", "indwara", "ububabare", "guhumeka", "umuriro"],
  education: ["school", "student", "learn", "scholar", "admission", "course", "amashuri", "uburezi", "kwiga"],
  jobs: ["job", "work", "career", "cv", "employment", "akazi", "umurimo"],
  business: ["business", "loan", "shop", "entrepreneur", "company", "finance", "inguzanyo", "ubucuruzi"],
  services: ["government", "document", "permit", "identity", "district", "sector office", "serivisi", "icyangombwa", "akarere", "umurenge"],
};

function detectSector(text: string): Sector {
  const normalized = text.toLocaleLowerCase();
  for (const [sector, keywords] of Object.entries(serviceKeywords) as [Exclude<Sector, "general">, string[]][]) {
    if (keywords.some((keyword) => normalized.includes(keyword))) return sector;
  }
  return "general";
}

function isUrgentSafetyQuestion(text: string) {
  const normalized = text.toLocaleLowerCase();
  return ["emergency", "urgent medical", "urgent health", "urgent safety", "immediate danger", "can't breathe", "cannot breathe", "severe bleeding", "unconscious", "chest pain", "overdose", "byihutirwa", "ubutabazi", "bigoranye guhumeka", "yabuze ubwenge"].some((word) => normalized.includes(word));
}

export default function CommunityAssistant() {
  const [language, setLanguage] = useState<Language>("en");
  const [draft, setDraft] = useState("");
  const [nextId, setNextId] = useState(2);
  const [messages, setMessages] = useState<Message[]>([
    { id: 1, role: "assistant", text: copy.en.welcome },
  ]);
  const text = copy[language];

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  function submitPrompt(prompt: string, sector?: Sector) {
    const trimmed = prompt.trim();
    if (!trimmed) return;
    const selectedSector = sector || detectSector(trimmed);
    const urgentSafety = isUrgentSafetyQuestion(trimmed);
    const response: Message = urgentSafety
      ? { id: nextId + 1, role: "assistant", text: text.urgentSafety }
      : { id: nextId + 1, role: "assistant", guidance: text.guidance[selectedSector] };
    setMessages((current) => [
      ...current,
      { id: nextId, role: "user", text: trimmed },
      response,
    ]);
    setNextId((current) => current + 2);
    setDraft("");
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    submitPrompt(draft);
  }

  function clearConversation() {
    setMessages([{ id: nextId, role: "assistant", text: text.greeting }]);
    setNextId((current) => current + 1);
    setDraft("");
  }

  return (
    <div className="community-app">
      <aside className="community-sidebar" aria-label={text.brand}>
        <a className="community-brand" href="#home" aria-label={text.brand}>
          <span className="community-brand-mark" aria-hidden="true">R</span>
          <span><strong>{text.brand}</strong><small>{text.brandNote}</small></span>
        </a>
        <div className="community-sidebar-heading">{text.navTitle}</div>
        <p className="community-sidebar-hint">{text.navHint}</p>
        <nav className="community-sector-nav" aria-label={text.navTitle}>
          {sectors.map((sector) => (
            <button
              className="community-sector-link"
              key={sector.id}
              type="button"
              onClick={() => submitPrompt(text.prompts[sector.id], sector.id)}
            >
              <span className={`community-sector-icon community-sector-icon-${sector.id}`} aria-hidden="true">{sector.icon}</span>
              <span><strong>{text.sectorNames[sector.id]}</strong><small>{text.sectorDescriptions[sector.id]}</small></span>
              <span className="community-sector-arrow" aria-hidden="true">›</span>
            </button>
          ))}
        </nav>
        <div className="community-sidebar-note">
          <span className="community-note-mark" aria-hidden="true">i</span>
          <div><strong>{text.sidebarFooter}</strong><p>{text.sidebarFooterText}</p></div>
        </div>
      </aside>

      <main className="community-main" id="home">
        <header className="community-topbar">
          <span className="community-breadcrumb">Rwanda <span aria-hidden="true">/</span> {text.breadcrumb}</span>
          <div className="community-language" role="group" aria-label={text.languageGroupLabel}>
            <button type="button" aria-pressed={language === "en"} onClick={() => setLanguage("en")}>EN</button>
            <button type="button" aria-pressed={language === "rw"} onClick={() => setLanguage("rw")}>RW</button>
          </div>
        </header>

        <div className="community-content">
          <section className="community-hero" aria-labelledby="community-title">
            <div className="community-hero-copy">
              <span className="community-eyebrow"><i aria-hidden="true" />{text.eyebrow}</span>
              <h1 id="community-title">{text.title}<br /><em>{text.titleAccent}</em></h1>
              <p>{text.intro}</p>
            </div>
            <div className="community-hero-art" aria-hidden="true">
              <span className="community-hero-ring community-hero-ring-one" />
              <span className="community-hero-ring community-hero-ring-two" />
              <span className="community-hero-center">RW</span>
              <span className="community-hero-dot community-hero-dot-one" />
              <span className="community-hero-dot community-hero-dot-two" />
              <span className="community-hero-dot community-hero-dot-three" />
            </div>
          </section>

          <div className="community-demo-notice" role="note">
            <span className="community-demo-icon" aria-hidden="true">!</span>
            <div><strong>{text.demoNotice}</strong><p>{text.demoNoticeText}</p></div>
          </div>

          <section className="community-workspace" aria-label={text.assistantLabel}>
            <div className="community-chat panel">
              <div className="community-chat-header">
                <div className="community-chat-identity">
                  <span className="community-assistant-avatar" aria-hidden="true">R</span>
                  <div><span className="community-chat-kicker">{text.assistantLabel}</span><h2>{text.chatTitle}</h2><p>{text.chatSubtitle}</p></div>
                </div>
                <button className="community-clear-button" type="button" onClick={clearConversation} aria-label={text.clearAria}>{text.clear}</button>
              </div>

              <div className="community-message-list" role="log" aria-live="polite" aria-relevant="additions">
                {messages.map((message) => (
                  <article className={`community-message community-message-${message.role}`} key={message.id}>
                    {message.role === "assistant" && <span className="community-message-avatar" aria-hidden="true">R</span>}
                    <div className="community-message-content">
                      {message.text && <p className="community-message-text">{message.text}</p>}
                      {message.guidance && <div className="community-guidance">
                        <span className="community-guidance-label">{text.replyLabel}</span>
                        <h3>{message.guidance.title}</h3>
                        <p>{message.guidance.summary}</p>
                        <ol>{message.guidance.steps.map((step) => <li key={step}>{step}</li>)}</ol>
                        <p className="community-guidance-caution">{message.guidance.caution}</p>
                        <span className="community-source-note">{text.sourceNote}</span>
                      </div>}
                    </div>
                  </article>
                ))}
              </div>

              <div className="community-chat-controls">
                <div className="community-prompt-heading">{text.promptsLabel}</div>
                <div className="community-prompt-list">
                  {sectors.map((sector) => (
                    <button className="community-prompt-chip" key={sector.id} type="button" onClick={() => submitPrompt(text.prompts[sector.id], sector.id)}>
                      {text.prompts[sector.id]}
                    </button>
                  ))}
                </div>
                <form className="community-composer" onSubmit={handleSubmit}>
                  <label className="sr-only" htmlFor="community-question">{text.inputLabel}</label>
                  <textarea
                    id="community-question"
                    value={draft}
                    onChange={(event) => setDraft(event.target.value)}
                    placeholder={text.inputPlaceholder}
                    maxLength={500}
                    rows={2}
                  />
                  <button className="community-send-button" type="submit" disabled={!draft.trim()}>{text.send}<span aria-hidden="true">↗</span></button>
                </form>
                <p className="community-privacy-hint">{text.noPersonal}</p>
              </div>
            </div>

            <aside className="community-side-panel">
              <div className="community-sector-panel panel">
                <div className="community-panel-heading"><span className="community-panel-kicker">{text.guideKicker}</span><span className="community-panel-count">03</span></div>
                <h2>{text.guideTitle}</h2>
                <p>{text.guideIntro}</p>
                <ol className="community-how-steps">
                  {text.guideSteps.map((step, index) => (
                    <li key={step.title}>
                      <span className="community-how-number">{String(index + 1).padStart(2, "0")}</span>
                      <span><strong>{step.title}</strong><small>{step.detail}</small></span>
                    </li>
                  ))}
                </ol>
              </div>
              <div className="community-safety-card">
                <span className="community-safety-icon" aria-hidden="true">✓</span>
                <div><strong>{language === "en" ? "Your privacy matters" : "Kurinda amakuru yawe ni ingenzi"}</strong><p>{language === "en" ? "Messages stay in this browser session and are cleared when you refresh. No information is sent to a service." : "Ubutumwa buguma muri iyi browser gusa, bugasibangana ufashe refresh. Nta makuru yoherezwa ku yindi serivisi."}</p></div>
              </div>
            </aside>
          </section>

          <footer className="community-footer">
            <span className="community-footer-mark" aria-hidden="true">i</span>
            <div><strong>{text.footerTitle}</strong><p>{text.footerText}</p></div>
            <span className="community-prototype-tag">{text.demoLabel}</span>
          </footer>
        </div>
      </main>
    </div>
  );
}
