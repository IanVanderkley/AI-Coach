"use client";

import { useState } from "react";
import { useFormStatus } from "react-dom";
import { removeParticipant, clearEventContacts } from "./moderation-actions";
import styles from "./participants.module.css";

function ConfirmButton({
  label,
  disabled = false,
}: {
  label: string;
  disabled?: boolean;
}) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={disabled || pending}>
      {pending ? "Working…" : label}
    </button>
  );
}

export function RemovalControl({
  participantId,
  displayName,
}: {
  participantId: string;
  displayName: string;
}) {
  const [confirm, setConfirm] = useState(false);
  return (
    <div className={styles.danger}>
      {confirm ? (
        <form className={styles.danger} action={removeParticipant}>
          <strong>Permanently remove {displayName}?</strong>
          <p>
            Delete this registration, contact and all competition attempts, including any
            active attempt. This cannot be undone.
          </p>
          <input type="hidden" name="participantId" value={participantId} />
          <input type="hidden" name="confirmation" value="REMOVE" />
          <div className={styles.contactButtons}>
            <button type="button" onClick={() => setConfirm(false)}>
              Cancel
            </button>
            <ConfirmButton label="Delete participant permanently" />
          </div>
        </form>
      ) : (
        <button type="button" onClick={() => setConfirm(true)}>
          Remove participant
        </button>
      )}
    </div>
  );
}

export function CleanupControl() {
  const [confirm, setConfirm] = useState(false);
  const [phrase, setPhrase] = useState("");
  return (
    <section className={styles.danger}>
      <h2>Post-event contact cleanup</h2>
      <p>
        Only after the prize is distributed and all attempts have ended. This deletes all
        event emails, not registrations or scores.
      </p>
      {confirm ? (
        <form className={styles.danger} action={clearEventContacts}>
          <label>
            Type DELETE CONTACTS to confirm
            <br />
            <input
              name="confirmation"
              value={phrase}
              onChange={(e) => setPhrase(e.target.value)}
              autoComplete="off"
              required
            />
          </label>
          <div className={styles.contactButtons}>
            <button
              type="button"
              onClick={() => {
                setConfirm(false);
                setPhrase("");
              }}
            >
              Cancel
            </button>
            <ConfirmButton
              label="Permanently clear event emails"
              disabled={phrase !== "DELETE CONTACTS"}
            />
          </div>
        </form>
      ) : (
        <button type="button" onClick={() => setConfirm(true)}>
          Clear event contact information
        </button>
      )}
    </section>
  );
}
