"use client";

import { FormEvent, useState } from "react";
import { APP_NAME, FORM_ENDPOINT, SUGGESTION_EMAIL } from "@/lib/config";

type Status = "idle" | "sending" | "done" | "error";
const MAX = 1000;

export function SuggestionBox() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [trap, setTrap] = useState(""); // honeypot: real people leave this empty
  const [status, setStatus] = useState<Status>("idle");

  const configured = Boolean(FORM_ENDPOINT || SUGGESTION_EMAIL);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (trap || !message.trim()) return;

    if (FORM_ENDPOINT) {
      setStatus("sending");
      try {
        const res = await fetch(FORM_ENDPOINT, {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify({ name, email, message, app: APP_NAME }),
        });
        if (!res.ok) throw new Error("bad status");
        setStatus("done");
        setName(""); setEmail(""); setMessage("");
      } catch {
        setStatus("error");
      }
      return;
    }

    // No endpoint: open the visitor's email app
    const subject = encodeURIComponent(`${APP_NAME} suggestion`);
    const body = encodeURIComponent(`${message}\n\n${name ? "From: " + name : ""}${email ? "\nReply to: " + email : ""}`);
    window.location.href = `mailto:${SUGGESTION_EMAIL}?subject=${subject}&body=${body}`;
    setStatus("done");
  }

  return (
    <section id="suggest" className="alt">
      <div className="wrap">
        <h2>Suggestion box</h2>
        <p className="sub">Found a bug or want a feature? Tell us what would make {APP_NAME} better.</p>

        <form className="sbox" onSubmit={onSubmit} noValidate>
          <div className="srow">
            <div className="field">
              <label htmlFor="s-name">Name <span>(optional)</span></label>
              <input id="s-name" type="text" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} />
            </div>
            <div className="field">
              <label htmlFor="s-email">Email <span>(optional, if you want a reply)</span></label>
              <input id="s-email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} maxLength={120} />
            </div>
          </div>

          <div className="field">
            <label htmlFor="s-msg">Your suggestion</label>
            <textarea id="s-msg" rows={5} required value={message} onChange={(e) => setMessage(e.target.value.slice(0, MAX))} placeholder="Type your idea, problem or feedback here" />
            <small className="count">{message.length}/{MAX}</small>
          </div>

          {/* honeypot field, hidden from people */}
          <input className="trap" tabIndex={-1} autoComplete="off" aria-hidden="true" value={trap} onChange={(e) => setTrap(e.target.value)} name="website" />

          <button className="btn main sbtn" type="submit" disabled={status === "sending" || !message.trim() || !configured}>
            {status === "sending" ? "Sending…" : "Send suggestion"}
          </button>

          <p role="status" aria-live="polite" className={`smsg`}>
            {'Your Suggestion matters a lot to us ,We will take soon'}
          </p>

          <p role="status" aria-live="polite" className={`smsg ${status}`}>
            {status === "done" && "Thank you! Your suggestion has been sent."}
            {status === "error" && "Sorry, it could not be sent. Please try again in a moment."}
            {!configured && "The suggestion box is not connected yet."}
          </p>
        </form>
      </div>
    </section>
  );
}