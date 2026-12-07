"use client";

import { useRef, useState } from "react";
import type { ContactResult } from "@/lib/events/contact-access";
import { revealParticipantContact } from "./contact-actions";
import styles from "./participants.module.css";

export function ContactControl({ participantId }: { participantId: string }) {
  const [result, setResult] = useState<ContactResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [copyMessage, setCopyMessage] = useState("");
  const busy = useRef(false);

  async function reveal() {
    if (busy.current) return;
    busy.current = true;
    setLoading(true);
    setResult(null);
    setCopyMessage("");
    try {
      setResult(await revealParticipantContact(participantId));
    } catch {
      setResult({ status: "unavailable" });
    } finally {
      busy.current = false;
      setLoading(false);
    }
  }

  async function copy(email: string) {
    try {
      await navigator.clipboard.writeText(email);
      setCopyMessage("Email copied.");
    } catch {
      setCopyMessage("Copy unavailable. Select and copy the email manually.");
    }
  }

  return (
    <div className={styles.contact}>
      {result === null ? (
        <button
          className={styles.button}
          type="button"
          disabled={loading}
          onClick={() => void reveal()}
        >
          {loading ? "Loading contact…" : "Reveal contact email"}
        </button>
      ) : (
        <>
          <p role="status">
            {result.status === "found"
              ? result.email
              : result.status === "missing"
                ? "No email was provided."
                : "Contact unavailable. Check administrator access and try again."}
          </p>
          <div className={styles.contactButtons}>
            {result.status === "found" && (
              <button
                className={styles.button}
                type="button"
                onClick={() => void copy(result.email)}
              >
                Copy email
              </button>
            )}
            {result.status === "unavailable" && (
              <button
                className={styles.button}
                type="button"
                onClick={() => void reveal()}
              >
                Retry
              </button>
            )}
            <button
              className={styles.button}
              type="button"
              onClick={() => {
                setResult(null);
                setCopyMessage("");
              }}
            >
              Hide contact
            </button>
          </div>
          {copyMessage && <p role="status">{copyMessage}</p>}
        </>
      )}
    </div>
  );
}
