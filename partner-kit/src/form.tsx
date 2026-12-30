import partner from "partner:config";
import { useEffect, useRef, useState } from "preact/hooks";
import type { RequestRecord } from "./record.ts";

export type Settled = Exclude<RequestRecord, { state: "none" }>;

interface Problem {
  field: string;
  text: string;
}

async function send(handle: string, body: object): Promise<Settled | Problem> {
  try {
    const response = await fetch(`/api/requests/${handle}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const answer = (await response.json()) as Settled & { problem?: string; field?: string };
    if (response.ok) return answer;
    return {
      field: answer.field ?? "",
      text: answer.problem ?? "Something went wrong. Nothing has changed.",
    };
  } catch {
    return {
      field: "",
      text: "We couldn't connect. Check your internet and press the button again. It won't be done twice.",
    };
  }
}

const day = (iso: string): string =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });

export function Receipt({ record }: { record: Settled }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);
  if (record.state === "declined") {
    return (
      <section class="receipt">
        <h2 ref={heading} tabIndex={-1}>
          Nothing has changed
        </h2>
        <p>You can come back whenever you're ready.</p>
      </section>
    );
  }
  return (
    <section class="receipt">
      <h2 ref={heading} tabIndex={-1}>
        {partner.kind === "bank" ? "Thank you. We've been told." : "That's done"}
      </h2>
      {record.paidFrom && (
        <p>
          Your {partner.kind === "transfer" ? partner.service : ""} is in your name. Your first payment can
          leave your account from {day(record.paidFrom)}.
        </p>
      )}
      <p>
        Your reference is <strong>{record.reference}</strong>.
      </p>
      {record.cancelled.length > 0 && (
        <>
          <h3>Payments we have stopped</h3>
          <ul class="stopped">
            {record.cancelled.map(({ payee, pence }) => (
              <li key={payee}>
                <span>{payee}</span>
                <span>£{(pence / 100).toFixed(2)}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

/** The company's own form. Used on its website and in the window another site's agent opens. */
export function PartnerForm({ handle, onSettled }: { handle: string; onSettled: (record: Settled) => void }) {
  const [problem, setProblem] = useState<Problem | null>(null);
  const [busy, setBusy] = useState(false);
  const form = useRef<HTMLFormElement>(null);

  const finish = async (body: object): Promise<void> => {
    if (busy) return;
    setBusy(true);
    setProblem(null);
    const answer = await send(handle, body);
    setBusy(false);
    if ("state" in answer) return onSettled(answer);
    setProblem(answer);
    const field = answer.field && form.current?.elements.namedItem(answer.field);
    if (field instanceof HTMLInputElement) field.focus();
  };

  const submit = (event: Event): void => {
    event.preventDefault();
    if (!form.current) return;
    const details = Object.fromEntries(new FormData(form.current));
    void finish({ decision: "confirm", details });
  };

  return (
    <form ref={form} onSubmit={submit} noValidate>
      <p class="demo-note">These details are made up. Please don't type real ones.</p>
      {partner.fields.map(({ name, label, hint, demo, type }) => {
        const wrong = problem?.field === name ? problem.text : null;
        const described = [hint && `${name}-hint`, wrong && `${name}-problem`].filter(Boolean).join(" ");
        return (
          <div class="field" key={name}>
            <label for={name}>{label}</label>
            {hint && (
              <p class="hint" id={`${name}-hint`}>
                {hint}
              </p>
            )}
            <input
              id={name}
              name={name}
              {...(type === "date" ? { type: "date" as const } : { type: "text" as const })}
              defaultValue={demo}
              autocomplete="off"
              maxLength={120}
              aria-invalid={wrong ? "true" : undefined}
              aria-describedby={described || undefined}
            />
            {wrong && (
              <p class="problem" id={`${name}-problem`} role="alert">
                {wrong}
              </p>
            )}
          </div>
        );
      })}
      {problem && !problem.field && (
        <p class="problem" role="alert">
          {problem.text}
        </p>
      )}
      <div class="buttons">
        <button type="submit" aria-disabled={busy}>
          {busy ? "One moment" : partner.confirm}
        </button>
        <button type="button" class="quiet" onClick={() => void finish({ decision: "decline" })}>
          {partner.decline}
        </button>
      </div>
    </form>
  );
}

export function PartnerPage({ handle, askedBy, onSettled }: PageProps) {
  const [settled, setSettled] = useState<Settled | null>(null);
  return (
    <>
      <header>
        <p class="brand">{partner.name}</p>
        <p class="demo">Demo company</p>
      </header>
      <main>
        {settled ? (
          <Receipt record={settled} />
        ) : (
          <>
            <h1>{partner.heading}</h1>
            <p class="intro">{partner.intro}</p>
            <ul class="rules">
              {partner.rules.map((rule) => (
                <li key={rule}>{rule}</li>
              ))}
            </ul>
            {askedBy && (
              <p class="asked">
                {askedBy} opened this page for you. It will only learn whether you finished, the date and a
                reference. It never sees what you type here.
              </p>
            )}
            <PartnerForm
              handle={handle}
              onSettled={(record) => {
                setSettled(record);
                onSettled?.(record);
              }}
            />
          </>
        )}
      </main>
    </>
  );
}

interface PageProps {
  handle: string;
  /** The site whose agent opened this window. */
  askedBy?: string;
  onSettled?: (record: Settled) => void;
}
