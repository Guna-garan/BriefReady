import React, { useState } from "react";
import { analyze, missing, brief, questions, sentences, mask, verify, merge } from "./rules.js";

const SAMPLE = "Build a modern online store quickly. It needs product listing and a cart. No login needed. Maybe payments later. I will send the photos.";

export default function App() {
  const [text, setText] = useState("");
  const [result, setResult] = useState(null);
  const [doc, setDoc] = useState("");
  const [ask, setAsk] = useState("");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState("");
  const [reply, setReply] = useState("");
  const [log, setLog] = useState([]);

  const build = (items, source) => { setDoc(brief(items, source)); setAsk(questions(items)); };

  async function extract(source) {
    try {
      const r = await fetch("/api/analyze", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: source }) });
      if (!r.ok) throw new Error();
      return { items: verify((await r.json()).items), engine: "AI + checks" };
    } catch { return { items: analyze(source), engine: "Basic rules (AI unavailable)" }; }
  }

  async function run() {
    setBusy(true);
    const source = mask(text.trim());
    const { items, engine } = await extract(source);
    const all = [...items, ...missing(source)];
    setResult({ items: all, source, engine });
    build(all, source); setLog([]); setBusy(false);
  }

  async function applyReply() {
    setBusy(true);
    const answer = mask(reply.trim());
    const found = await extract(answer);
    const source = `${result.source}\n\nClient reply: ${answer}`;
    const next = merge(result.items, found.items, source);
    setResult({ items: next.items, source, engine: found.engine });
    build(next.items, source);
    setLog([...log, ...(next.log.length ? next.log : ["Reply read: no automatic changes. Update the items by hand."])]);
    setReply(""); setBusy(false);
  }

  const update = (n, patch) => setResult({ ...result, items: result.items.map((i, k) => (k === n ? { ...i, ...patch } : i)) });
  const copy = async (name, value) => { try { await navigator.clipboard.writeText(value); setCopied(name); } catch { setCopied("failed"); } };
  const unused = result ? sentences(result.source).filter(s => !result.items.some(i => i.quote && (i.quote.includes(s) || s.includes(i.quote)))) : [];

  return (
    <main>
      <h1>BriefReady</h1>
      <p>Paste a client request. See what is confirmed, and what you still need to ask.</p>
      <textarea aria-label="Project request" rows="6" maxLength="5000" value={text} onChange={e => setText(e.target.value)} placeholder="Paste the chat or email here" />
      <button disabled={busy || !text.trim()} onClick={run}>{busy ? "Reviewing…" : "Review request"}</button>
      <button className="plain" onClick={() => setText(SAMPLE)}>Try an example</button>
      <small>Emails and phone numbers are masked. Text is sent to Google Gemini when AI is enabled, so avoid confidential details. This app does not store it.</small>

      {result && <>
        <h2>Original request</h2>
        <blockquote>{result.source}</blockquote>
        <h2>Review</h2>
        <small>Engine: {result.engine}. Check each label before sending.</small>
        {result.items.map((i, n) => (
          <div className={`item ${i.status}`} key={n}>
            <select aria-label="Status" value={i.status} onChange={e => update(n, { status: e.target.value })}>
              <option>Confirmed</option><option>Unclear</option><option>Missing</option>
            </select>
            <input aria-label="Requirement" value={i.label} onChange={e => update(n, { label: e.target.value })} />
            {i.quote && <q>{i.quote}</q>}
            {(i.note || i.origin) && <small>{i.note}{i.origin && ` · from ${i.origin}`}</small>}
          </div>
        ))}
        {unused.length > 0 && <><h3>Sentences not used</h3><ul>{unused.map(s => <li key={s}>{s}</li>)}</ul></>}
        <button className="plain" onClick={() => setResult({ ...result, items: [...result.items, { category: "feature", label: "", status: "Unclear", quote: "", origin: "you" }] })}>Add item</button>
        <button onClick={() => build(result.items, result.source)}>Rebuild brief from review</button>
        <small>Rebuilding replaces your edits below.</small>

        {[["brief", "Editable brief and checklist", doc, setDoc, 18], ["questions", "Questions for the client", ask, setAsk, 9]].map(([id, title, value, set, rows]) => (
          <section key={id}>
            <h2>{title}</h2>
            <textarea aria-label={title} rows={rows} value={value} onChange={e => { set(e.target.value); setCopied(""); }} />
            <button onClick={() => copy(id, value)}>{copied === id ? "Copied" : "Copy"}</button>
          </section>
        ))}
        <h2>Client replied?</h2>
        <textarea aria-label="Client reply" rows="4" maxLength="4000" value={reply} onChange={e => setReply(e.target.value)} placeholder="Paste the client's answer" />
        <button disabled={busy || !reply.trim()} onClick={applyReply}>{busy ? "Updating…" : "Update brief"}</button>
        <small>Updating rebuilds the brief and replaces manual edits to it. Copy them first.</small>
        {log.length > 0 && <><h3>Change history</h3><ul>{log.map((l, n) => <li key={n}>{l}</li>)}</ul></>}
        {copied === "failed" && <p>Copy failed. Select the text and copy it manually.</p>}
      </>}
    </main>
  );
}
