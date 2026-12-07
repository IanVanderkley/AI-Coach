"use client";
import { useRef, useState, type FormEvent } from "react";
import {
  CATEGORIES,
  CATEGORY_LABELS,
  TITLE_LIMIT,
  MESSAGE_LIMIT,
  parseFeedback,
} from "@/lib/feedback/validation";
export function FeedbackForm() {
  const [category, setCategory] = useState<string>("general");
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const pending = useRef(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending.current) return;
    const input = parseFeedback({ category, title, message });
    if (!input) {
      setError("Enter a title of 3–100 characters and feedback of 10–2,000 characters.");
      return;
    }
    pending.current = true;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      });
      const result = await response.json();
      if (!response.ok || result.ok !== true) {
        setError(
          typeof result.error === "string" ? result.error : "Could not submit feedback.",
        );
        return;
      }
      setTitle("");
      setMessage("");
      setSent(true);
    } catch {
      setError("Could not confirm your submission. Please try again later if needed.");
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  return (
    <section className="feedback-panel" aria-label="Submit feedback">
      {sent ? (
        <>
          <h2>Thanks for your feedback!</h2>
          <p role="status">Your submission has been received for private review.</p>
          <button type="button" onClick={() => setSent(false)}>
            Send another submission
          </button>
        </>
      ) : (
        <form className="feedback-form" onSubmit={submit}>
          <p>
            Feedback is private and reviewed by administrators. If signed in, your account
            is associated with the submission. Guests can submit too. Do not include
            passwords, email addresses, payment details or other sensitive information.
          </p>
          <label>
            Category
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              disabled={busy}
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {CATEGORY_LABELS[c]}
                </option>
              ))}
            </select>
          </label>
          <label>
            Title
            <input
              required
              minLength={3}
              maxLength={TITLE_LIMIT}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              disabled={busy}
              placeholder="A short summary"
            />
          </label>
          <label>
            Feedback
            <textarea
              required
              minLength={10}
              maxLength={MESSAGE_LIMIT}
              rows={7}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              disabled={busy}
              placeholder="Describe what happened, what you expected, or what you would like improved."
            />
            <span className="feedback-count">
              {message.length}/{MESSAGE_LIMIT}
            </span>
          </label>
          {error && <p role="alert">{error}</p>}
          <button className="feedback-primary" disabled={busy} type="submit">
            {busy ? "Submitting…" : "Submit feedback"}
          </button>
        </form>
      )}
    </section>
  );
}
