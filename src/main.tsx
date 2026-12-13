import React from "react";
import ReactDOM from "react-dom/client";
import { useState } from "react";
import CommunityAssistant from "./CommunityAssistant";
import AuthScreen, { type AuthProfile } from "./AuthScreen";

const sessionKey = "imboni_demo_session";

function AppEntry() {
  const [profile, setProfile] = useState<AuthProfile | null>(() => {
    try {
      const saved = localStorage.getItem(sessionKey);
      if (!saved) return null;
      const parsed = JSON.parse(saved) as Partial<AuthProfile>;
      if (
        (parsed.type === "account" || parsed.type === "guest") &&
        typeof parsed.name === "string"
      ) {
        return parsed as AuthProfile;
      }
    } catch {
      localStorage.removeItem(sessionKey);
    }
    return null;
  });

  function signOut() {
    localStorage.removeItem(sessionKey);
    setProfile(null);
  }

  if (!profile) return <AuthScreen onAuthenticated={setProfile} />;
  return <CommunityAssistant profile={profile} onSignOut={signOut} />;
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <AppEntry />
  </React.StrictMode>,
);
