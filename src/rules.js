export const sentences = t => (t.match(/[^.!?\n]+[.!?]*/g) || []).map(s => s.trim()).filter(Boolean);
export const mask = t => t.replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, "[email]").replace(/\+?\d[\d -]{8,}\d/g, "[phone]");

const FEATURES = ["login","sign ?up","payments?","product (?:management|listing)","contact form","admin (?:panel|dashboard)","dashboard","search","booking","gallery","blog","cart","chat","notifications?"];
const DELIVERABLES = ["website","web ?app","mobile app","app","online store","e-commerce (?:website|site|store)","portfolio","landing page","logo","booking site"];
const VAGUE = /\b(modern|simple|quickly|quick|asap|soon|clean|nice|good|professional|user[- ]friendly|attractive|fast|etc)\b/gi;
const HEDGE = /\b(maybe|might|possibly|optional|later|if possible)\b/i;
const DATE = /\b(?:by|before|in|within|next)\s+(?:\d+\s+(?:days?|weeks?|months?)|monday|tuesday|wednesday|thursday|friday|saturday|sunday|week|month|\d{1,2}(?:st|nd|rd|th)?\s+[a-z]{3,})\b/i;

export function analyze(text) {
  const items = [];
  const add = (category, label, status, quote) => {
    if (!items.some(i => i.category === category && i.label === label)) items.push({ category, label, status, quote });
  };
  for (const s of sentences(text)) {
    for (const [category, list] of [["deliverable", DELIVERABLES], ["feature", FEATURES]]) {
      for (const p of list) {
        const m = s.match(new RegExp(`\\b(?:${p})\\b`, "i"));
        if (!m) continue;
        const before = s.slice(0, m.index), after = s.slice(m.index + m[0].length);
        const negated = /\b(no|not|without|don'?t|don’t)\b[^,;]{0,20}$/i.test(before) || /^\s*(is\s+)?not\s+(needed|required)/i.test(after);
        if (negated) add("constraint", `Not wanted: ${m[0]}`, "Confirmed", s);
        else add(category, m[0], HEDGE.test(before.split(/[,;]/).pop() + m[0] + after.split(/[,;]/)[0]) ? "Unclear" : "Confirmed", s);
      }
    }
    for (const v of s.match(VAGUE) || []) add(/quick|asap|soon/i.test(v) ? "deadline" : "quality", `“${v}” is vague`, "Unclear", s);
    const d = s.match(DATE);
    if (d) add("deadline", d[0], HEDGE.test(s) ? "Unclear" : "Confirmed", s);
    if (/\b(i|we)(’ll|'ll| will)\b/i.test(s)) add("responsibility", s, "Confirmed", s);
  }
  for (const s of sentences(text)) {
    const list = s.match(/((?:[A-Z]\w+(?:, *| and ))+[A-Z]\w+) pages/);
    if (list) list[1].split(/, *| and /).forEach(n => add("feature", `${n} page`, HEDGE.test(s) ? "Unclear" : "Confirmed", s));
    const money = s.match(/(?:₹|\$|\brs\.? ?)\s?\d[\d,]*k?|\bbudget\b[^.\d]*\d[\d,]*k?/i);
    if (money) add("budget", money[0], HEDGE.test(s) || /around|about|approx/i.test(s) ? "Unclear" : "Confirmed", s);
    if (s.split(/\s+/).length > 1 && !items.some(i => i.quote === s)) add("review", s, "Unclear", s);
  }
  return verify(items);
}

const TOPICS = [
  ["Pages or screens", /\bpages?\b|\bscreens?\b/i, "Which pages or screens do you need?"],
  ["Deadline", DATE, "What exact date do you need this by?"],
  ["Content provider", /\b(i|we|you)\b[^.]*\b(send|provide|share|write|supply)\b[^.]*\b(content|photos?|images|text|copy)\b/i, "Who will provide the text and images?"],
  ["Definition of done", /\b(done|complete when|acceptance|sign[- ]off)\b/i, "How will we agree the work is finished?"],
  ["Budget", /\b(budget|price|cost|₹|\$|rs\.?)\b/i, "What is your budget?"],
  ["Hosting and domain", /\b(hosting|domain)\b/i, "Who will arrange hosting and the domain?"],
  ["Design reference", /\b(reference|like this|brand|colou?rs?)\b/i, "Can you share brand colours or sites you like?"],
  ["Payment gateway", /\b(razorpay|stripe|paypal|upi)\b/i, "Which payment gateway should be used?", /payment/i],
];

const TYPES = [
  [/store|shop|e-commerce|cart/i, [["Delivery", /deliver|shipping|pickup/i, "How will orders be delivered?"], ["Product count", /\d+ products/i, "Roughly how many products will you sell?"]]],
  [/\bapp\b/i, [["Platforms", /android|\bios\b|iphone|web ?app/i, "Android, iOS or web?"]]],
  [/booking|appointment/i, [["Cancellation rules", /cancel|reschedul/i, "Can customers cancel or reschedule a booking?"]]],
];

// Missing decisions come from a fixed checklist, never from the AI.
export const missing = text => TOPICS.filter(([, found, , needs]) => !found.test(text) && (!needs || needs.test(text)))
  .concat(TYPES.filter(([type]) => type.test(text)).flatMap(([, list]) => list.filter(([, found]) => !found.test(text))))
  .map(([label, , question]) => ({ category: "missing", label, status: "Missing", quote: "", question }));

export const questions = items => [...items.filter(i => i.status === "Missing"), ...items.filter(i => i.status === "Unclear")]
  .map((i, n) => `${n + 1}. ${i.question || `You wrote “${i.quote}”. What exactly do you mean by ${i.label.replace(/ is vague$/, "")}?`}`).join("\n");

export function brief(items, original) {
  const ok = c => items.filter(i => i.status === "Confirmed" && i.category === c).map(i => `- ${i.label}${i.origin === "you" ? " (added by you)" : ""}`).join("\n") || "- To be confirmed";
  const checklist = items.filter(i => i.status === "Confirmed" && ["deliverable", "feature"].includes(i.category)).map(i => `[ ] ${i.label}`).join("\n") || "To be confirmed";
  const open = items.filter(i => i.status !== "Confirmed").map(i => `- ${i.label}: To be confirmed`).join("\n") || "- None";
  return `PROJECT BRIEF (draft)\n\nDeliverables\n${ok("deliverable")}\n\nFeatures\n${ok("feature")}\n\nConstraints\n${ok("constraint")}\n\nDeadline\n${ok("deadline")}\n\nBudget\n${ok("budget")}\n\nResponsibilities\n${ok("responsibility")}\n\nOpen points\n${open}\n\nChecklist\n${checklist}\n\nOriginal request\n"${original}"`;
}

// Second pass on every item, including AI output: negations, maybes, contradictions.
export function verify(items) {
  const out = items.map(i => ({ ...i }));
  const flag = (i, why) => { i.status = "Unclear"; i.note = why; };
  for (const i of out) {
    if (i.category !== "feature" || !i.quote) continue;
    const at = i.quote.toLowerCase().indexOf(i.label.toLowerCase());
    if (at < 0) continue;
    const clause = i.quote.slice(0, at).split(/[,;]|\bbut\b/).pop();
    if (/\b(no|not|without|don[’']?t)\b/i.test(clause)) flag(i, "Check: the quote may exclude this");
    else if (/\b(maybe|might|possibly|optional)\b/i.test(clause)) flag(i, "Check: the client is not sure");
  }
  for (const category of ["deadline", "budget"]) {
    const same = out.filter(i => i.category === category && !i.label.includes("vague"));
    if (new Set(same.map(i => i.label.toLowerCase())).size > 1) same.forEach(i => flag(i, `Conflicting ${category}s`));
  }
  for (const no of out.filter(i => i.label.startsWith("Not wanted: "))) {
    const name = no.label.slice(12).toLowerCase();
    const yes = out.find(i => i.category === "feature" && i.label.toLowerCase() === name);
    if (yes) [yes, no].forEach(i => flag(i, "Contradiction"));
  }
  return out;
}

// Apply the client's reply to the current review and record every change.
export function merge(current, found, source) {
  const still = new Set(missing(source).map(i => i.label));
  const log = [];
  let items = current.filter(i => {
    if (i.status !== "Missing" || still.has(i.label)) return true;
    log.push(`Addressed in reply: ${i.label}`); return false;
  });
  for (const n of found) {
    const old = items.find(i => i.category === n.category && i.label.toLowerCase() === n.label.toLowerCase());
    if (!old) { items.push({ ...n, origin: "reply" }); log.push(`New from reply: ${n.label} (${n.status})`); }
    else if (old.status !== n.status) { log.push(`${n.label}: ${old.status} → ${n.status}`); Object.assign(old, n, { origin: "reply" }); }
  }
  const checked = verify(items);
  checked.forEach(i => { if (i.note && !items.some(o => o.label === i.label && o.note === i.note)) log.push(`${i.note}: ${i.label}`); });
  return { items: checked, log };
}
