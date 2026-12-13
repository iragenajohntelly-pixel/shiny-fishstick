import { FormEvent, useRef, useState } from "react";
import "./community-assistant.css";
import type { AuthProfile } from "./AuthScreen";

type Language = "en" | "rw";
type MessageRole = "assistant" | "user";
type ChatMessage = {
  id: number;
  role: MessageRole;
  text: string;
  isError?: boolean;
};
type ChatErrorCode =
  | "invalid_request"
  | "request_too_large"
  | "rate_limited"
  | "not_configured"
  | "provider_auth"
  | "provider_quota"
  | "provider_model"
  | "provider_error"
  | "timeout"
  | "network_error";

class ChatRequestError extends Error {
  constructor(readonly code: ChatErrorCode) {
    super(code);
  }
}

const errorCodes: ChatErrorCode[] = [
  "invalid_request",
  "request_too_large",
  "rate_limited",
  "not_configured",
  "provider_auth",
  "provider_quota",
  "provider_model",
  "provider_error",
  "timeout",
  "network_error",
];

const copy = {
  en: {
    badge: "COMMUNITY SUPPORT",
    title: "Imboni",
    subtitle: "A helpful starting point for community questions in Rwanda.",
    language: "Language",
    signOut: "Sign out",
    guestLabel: "Guest",
    english: "English",
    kinyarwanda: "Kinyarwanda",
    topics: "What can I help with?",
    suggestions: [
      "How can I improve soil health on a small farm?",
      "What should I ask before accepting a job offer?",
      "How can I make a simple business budget?",
      "Where can I verify information about a public service?",
    ],
    welcome:
      "Hello! I can help you think through agriculture, health, education, work, small business, or public services. What would you like to know?",
    inputLabel: "Your question",
    placeholder: "Ask a question. Please do not include personal or sensitive details.",
    send: "Send",
    sending: "Thinking...",
    clear: "New conversation",
    assistant: "Imboni",
    assistantLabel: "AI assistant",
    you: "You",
    privacyTitle: "Your privacy matters",
    privacyText:
      "Your messages are sent to OpenAI to generate replies. This site does not save conversations. OpenAI may retain API data in abuse-monitoring logs under its current policies. Please leave out names, contact details, account numbers, and other sensitive information.",
    aiTitle: "AI-generated guidance",
    aiText:
      "Replies may be inaccurate or out of date. Imboni is not an official service and cannot verify current rules, prices, dates, eligibility, or contacts.",
    safetyTitle: "Use qualified support",
    safetyText:
      "For urgent health concerns, contact a qualified health worker. For legal, financial, or government decisions, confirm details with a qualified professional or the relevant official service.",
    errors: {
      invalid_request: "That request could not be sent. Please shorten your question and try again.",
      request_too_large: "This conversation is too long to send. Start a new conversation and try again.",
      rate_limited: "Too many requests in a short time. Please wait a moment and try again.",
      not_configured: "The AI assistant is not configured yet. Please try again later.",
      provider_auth: "OpenAI rejected this API key. The key owner must replace or restore the server-side key.",
      provider_quota: "OpenAI cannot answer now because the API account has no usable quota or has reached its limit. Add billing or increase the available quota.",
      provider_model: "The configured OpenAI model is unavailable for this API account. Check OPENAI_MODEL or use a model enabled for this account.",
      provider_error: "The AI service could not answer right now. Please try again later.",
      timeout: "The response took too long. Please try a shorter question.",
      network_error: "Could not reach the assistant service. Check your connection and try again.",
    },
    localConfiguration:
      "Local AI setup is missing OPENAI_API_KEY. Add your private key to the project-root .env file, then restart npm run dev. Do not share the key in chat.",
    footer: "A community information prototype. Not an official government service.",
  },
  rw: {
    badge: "UBUFASHA KU BANYARWANDA",
    title: "Imboni",
    subtitle: "Aho watangirira ushaka amakuru rusange afasha abaturage mu Rwanda.",
    language: "Ururimi",
    signOut: "Sohoka",
    guestLabel: "Umushyitsi",
    english: "Icyongereza",
    kinyarwanda: "Ikinyarwanda",
    topics: "Nakugirira akahe kamaro?",
    suggestions: [
      "Nakora iki ngo ubutaka bwanjye bworohe ku buhinzi buto?",
      "Ni ibihe bibazo nabaza mbere yo kwemera akazi?",
      "Nakora nte ingengo y'imari yoroshye y'ubucuruzi?",
      "Ni hehe nakwemeza amakuru ajyanye na serivisi za Leta?",
    ],
    welcome:
      "Muraho! Nshobora kugufasha ku bibazo by'ubuhinzi, ubuzima, uburezi, akazi, ubucuruzi buto cyangwa serivisi za Leta. Wifuza kumenya iki?",
    inputLabel: "Ikibazo cyawe",
    placeholder: "Andika ikibazo. Irinde gushyiramo amakuru akuranga cyangwa ibanga.",
    send: "Ohereza",
    sending: "Ndimo gutekereza...",
    clear: "Tangira ikiganiro gishya",
    assistant: "Imboni",
    assistantLabel: "Umufasha wa AI",
    you: "Wowe",
    privacyTitle: "Turubaha ubuzima bwite bwawe",
    privacyText:
      "Ubutumwa bwawe bwoherezwa kuri OpenAI kugira ngo itange ibisubizo. Uru rubuga ntirubika ibiganiro. OpenAI ishobora kubika amakuru mu igenzura ryo gukumira ikoreshwa ribi hakurikijwe amategeko yayo. Irinde amazina, nimero za telefoni, nimero za konti n'andi makuru y'ibanga.",
    aiTitle: "Inama zitangwa na AI",
    aiText:
      "Ibisubizo bishobora kuba bitari byo cyangwa bishaje. Imboni si serivisi ya Leta kandi ntishobora kugenzura amategeko, ibiciro, amatariki, ibisabwa cyangwa aho wahamagara ubu.",
    safetyTitle: "Gisha inama inzobere",
    safetyText:
      "Mu kibazo cy'ubuzima cyihutirwa, hamagara umukozi w'ubuzima ubifitiye ubumenyi. Ku byemezo by'amategeko, amafaranga cyangwa serivisi za Leta, banza wemeze amakuru ku nzobere cyangwa urwego rwa Leta rubishinzwe.",
    errors: {
      invalid_request: "Ubutumwa ntibwoherejwe. Gabanya amagambo y'ikibazo wongere ugerageze.",
      request_too_large: "Ikiganiro ni kirekire cyane. Tangira ikindi kiganiro wongere ugerageze.",
      rate_limited: "Wohereje ubutumwa bwinshi mu gihe gito. Tegereza gato wongere ugerageze.",
      not_configured: "Imboni ntirashyirwaho neza. Ongera ugerageze nyuma.",
      provider_auth: "OpenAI yanze uru rufunguzo rwa API. Nyir'urufunguzo agomba gusimbuza cyangwa kugarura urufunguzo mu buryo bw'inyuma.",
      provider_quota: "OpenAI ntishobora gusubiza ubu kuko konti ya API nta amafaranga afite cyangwa igeze ku rugero. Ongeramo uburyo bwo kwishyura cyangwa kongera quota.",
      provider_model: "Imodeli ya OpenAI yashyizweho ntiboneka kuri iyi konti ya API. Reba OPENAI_MODEL cyangwa hitamo imodeli konti yemerewe.",
      provider_error: "Serivisi ya AI ntishoboye gusubiza ubu. Ongera ugerageze nyuma.",
      timeout: "Igisubizo cyatinze. Gerageza kubaza mu magambo make.",
      network_error: "Ntibyashobotse kugera kuri serivisi. Reba interineti wongere ugerageze.",
    },
    localConfiguration:
      "Imboni ntirashyizweho kuri mudasobwa yawe. Shyira OPENAI_API_KEY muri dosiye .env iri mu mizi y'umushinga, wongere utangize npm run dev. Ntushyire urufunguzo hano mu kiganiro.",
    footer: "Urubuga rugerageza gutanga amakuru ku baturage. Si urubuga rwa Leta.",
  },
};

function getErrorCode(payload: unknown): ChatErrorCode {
  if (typeof payload === "object" && payload !== null && "code" in payload) {
    const code = errorCodes.find((errorCode) => errorCode === payload.code);
    if (code) return code;
  }
  return "network_error";
}

function getReply(payload: unknown): string | null {
  if (
    typeof payload === "object" &&
    payload !== null &&
    "reply" in payload &&
    typeof payload.reply === "string" &&
    payload.reply.trim()
  ) {
    return payload.reply.trim();
  }
  return null;
}

type CommunityAssistantProps = {
  profile: AuthProfile;
  onSignOut: () => void;
};

export default function CommunityAssistant({ profile, onSignOut }: CommunityAssistantProps) {
  const [language, setLanguage] = useState<Language>("en");
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    { id: 1, role: "assistant", text: copy.en.welcome },
  ]);
  const nextId = useRef(2);
  const sendingRef = useRef(false);
  const text = copy[language];

  async function sendMessage(rawMessage: string) {
    const message = rawMessage.trim();
    if (!message || sendingRef.current) return;

    const userMessage: ChatMessage = {
      id: nextId.current++,
      role: "user",
      text: message,
    };
    const conversation = [
      ...messages.filter((item) => !item.isError),
      userMessage,
    ]
      .slice(-10)
      .map(({ role, text: content }) => ({ role, content }));

    sendingRef.current = true;
    setSending(true);
    setMessages((current) => [...current, userMessage]);
    setDraft("");

    try {
      const response = await fetch("/.netlify/functions/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ language, messages: conversation }),
      });

      let payload: unknown;
      try {
        payload = await response.json();
      } catch {
        throw new ChatRequestError("network_error");
      }

      if (!response.ok) throw new ChatRequestError(getErrorCode(payload));
      const reply = getReply(payload);
      if (!reply) throw new ChatRequestError("provider_error");

      setMessages((current) => [
        ...current,
        { id: nextId.current++, role: "assistant", text: reply },
      ]);
    } catch (error) {
      const code = error instanceof ChatRequestError ? error.code : "network_error";
      const errorText =
        code === "not_configured" && import.meta.env.DEV
          ? copy[language].localConfiguration
          : copy[language].errors[code];
      setMessages((current) => [
        ...current,
        {
          id: nextId.current++,
          role: "assistant",
          text: errorText,
          isError: true,
        },
      ]);
    } finally {
      sendingRef.current = false;
      setSending(false);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void sendMessage(draft);
  }

  function startNewConversation() {
    if (sendingRef.current) return;
    setMessages([{ id: nextId.current++, role: "assistant", text: text.welcome }]);
    setDraft("");
  }

  function changeLanguage(nextLanguage: Language) {
    setLanguage(nextLanguage);
    document.documentElement.lang = nextLanguage;
    setMessages((current) =>
      current.length === 1 && current[0].role === "assistant"
        ? [{ ...current[0], text: copy[nextLanguage].welcome }]
        : current,
    );
  }

  return (
    <main className="community-app">
      <header className="community-topbar">
        <a className="community-brand" href="#home" aria-label="Imboni home">
          <span className="community-brand-mark" aria-hidden="true">I</span>
          <span>Imboni</span>
        </a>
        <div className="community-account-controls">
          <span className="community-profile">
            {profile.type === "guest" ? text.guestLabel : profile.name}
          </span>
          <button className="community-signout" type="button" onClick={onSignOut}>
            {text.signOut}
          </button>
          <label className="community-language">
            <span>{text.language}</span>
            <select
              value={language}
              onChange={(event) => changeLanguage(event.target.value === "rw" ? "rw" : "en")}
              aria-label={text.language}
            >
              <option value="en">{text.english}</option>
              <option value="rw">{text.kinyarwanda}</option>
            </select>
          </label>
        </div>
      </header>

      <div className="community-layout" id="home">
        <section className="community-main" aria-labelledby="community-title">
          <div className="community-heading">
            <span className="community-eyebrow">{text.badge}</span>
            <h1 id="community-title">{text.title}</h1>
            <p>{text.subtitle}</p>
          </div>

          <div className="community-demo-notice" role="note">
            <strong>{text.aiTitle}</strong>
            <p>{text.aiText}</p>
          </div>

          <section className="community-chat" aria-label="Community assistant conversation">
            <div className="community-chat-header">
              <div className="community-chat-avatar" aria-hidden="true">I</div>
              <div>
                <strong>{text.assistant}</strong>
                <span className="community-online"><span aria-hidden="true" /> {text.assistantLabel}</span>
              </div>
              <button
                className="community-clear-button"
                type="button"
                onClick={startNewConversation}
                disabled={sending}
              >
                {text.clear}
              </button>
            </div>

            <div className="community-messages" aria-live="polite" aria-relevant="additions">
              {messages.map((message) => (
                <article
                  className={`community-message community-message-${message.role}${message.isError ? " community-message-error" : ""}`}
                  key={message.id}
                >
                  <span className="community-message-author">
                    {message.role === "assistant" ? text.assistant : text.you}
                  </span>
                  <p className="community-message-text">{message.text}</p>
                </article>
              ))}
              {sending && (
                <p className="community-sending" role="status">{text.sending}</p>
              )}
            </div>

            <form className="community-chat-form" onSubmit={handleSubmit}>
              <label className="community-input-label" htmlFor="community-question">
                {text.inputLabel}
              </label>
              <div className="community-composer">
                <textarea
                  id="community-question"
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                  placeholder={text.placeholder}
                  rows={2}
                  maxLength={1500}
                  disabled={sending}
                />
                <button
                  className="community-send-button"
                  type="submit"
                  disabled={sending || !draft.trim()}
                >
                  {sending ? text.sending : text.send}
                </button>
              </div>
            </form>

            <section className="community-suggestions" aria-labelledby="community-topics">
              <h2 id="community-topics">{text.topics}</h2>
              <div className="community-suggestion-list">
                {text.suggestions.map((suggestion) => (
                  <button
                    className="community-suggestion"
                    key={suggestion}
                    type="button"
                    onClick={() => void sendMessage(suggestion)}
                    disabled={sending}
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            </section>
          </section>
        </section>

        <aside className="community-sidebar" aria-label="Important information">
          <section className="community-info-card community-privacy-card">
            <span className="community-card-icon" aria-hidden="true">◉</span>
            <h2>{text.privacyTitle}</h2>
            <p>{text.privacyText}</p>
          </section>
          <section className="community-info-card community-safety-card">
            <span className="community-card-icon" aria-hidden="true">✓</span>
            <h2>{text.safetyTitle}</h2>
            <p>{text.safetyText}</p>
          </section>
        </aside>
      </div>

      <footer className="community-footer">{text.footer}</footer>
    </main>
  );
}
