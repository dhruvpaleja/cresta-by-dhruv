// Synthetic contact-center calls + two ways to score them.
// Everything here is made up and runs in the browser. Plain JS, no libraries.

/* ---------- seeded random, so every visitor sees the same 240 calls ---------- */
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pickOf = (r) => (arr) => arr[Math.floor(r() * arr.length)];

/* ---------- the four industries, their call reasons, and how each call goes ---------- */
// auto: could an AI agent take this call start to finish (my judgement for the demo)
export const VERTICALS = {
  airline: {
    name: "Airline", brand: "Bluefin Air", film: "airline",
    names: ["Maya", "Arjun", "Sofia", "Daniel", "Priya", "Lucas", "Emma", "Ravi"],
    verify: "Can I have your booking reference, please?",
    verifyAns: ["It's QX7L2M.", "Sure, it's BR4K9T.", "It's HN2P8D."],
    intents: {
      rebook: { label: "Rebook a cancelled flight", auto: true,
        open: ["My flight to Denver tonight was cancelled and I need to get on another one.", "I just got a text that my morning flight to Boston is cancelled. What are my options?"],
        fix: ["I can move you to the 7:40 tomorrow morning, same cabin, no charge. Shall I confirm it?", "There's a seat on the 9:15 tonight through Chicago. I can book it now at no cost."],
        kb: "Cancelled by us: rebook free on the next two departures, or refund to the original card." },
      bags: { label: "Delayed bag", auto: false,
        open: ["My bag didn't come off the belt in Seattle.", "I landed four hours ago and I can't find my suitcase anywhere."],
        fix: ["I've opened a trace and it shows your bag on the next flight in. We'll courier it to your hotel tonight.", "I've filed the report and approved up to 100 dollars for essentials while we find it."],
        kb: "Delayed bag: open a trace, offer courier delivery, essentials allowance applies after 4 hours." },
      seat: { label: "Seat or upgrade", auto: true,
        open: ["Can I move to a window seat on my flight Friday?", "Is there an upgrade available on my Thursday flight?"],
        fix: ["Done, you're in 14A now, window, same price.", "There's one seat in premium. I can add it for the posted fare difference."],
        kb: "Seat changes are free within the same cabin; upgrades at the posted fare difference." },
      refund: { label: "Refund status", auto: true,
        open: ["I'm checking on a refund for a trip I cancelled.", "Where is my refund for the flight you cancelled last month?"],
        fix: ["I can see it was issued on Monday. It usually shows on the card within five to seven business days.", "It was approved yesterday and goes back to your original card."],
        kb: "Refunds go back to the original card; banks take 5 to 7 business days to post them." },
    },
  },
  bank: {
    name: "Bank", brand: "Copperleaf Bank", film: "bank",
    names: ["Nina", "Omar", "Grace", "Kabir", "Leo", "Hana", "Sam", "Zara"],
    verify: "Before I look, can you confirm the last four digits of your card and your date of birth?",
    verifyAns: ["It's 4471, and the twelfth of March, 1990.", "Last four are 2093, born June 3rd, 1985."],
    intents: {
      block: { label: "Lost or stolen card", auto: true,
        open: ["I think my card was stolen, I can't find it anywhere.", "I lost my debit card on the train this morning."],
        fix: ["I've frozen the card and a new one ships today. No new charges since nine this morning.", "The card is blocked now and a replacement is on the way in three to five days."],
        kb: "Freeze first, then reissue. Check the last 24 hours of charges with the customer." },
      dispute: { label: "Dispute a charge", auto: false,
        open: ["There's a charge on my statement I don't recognise.", "I was charged twice by the same store."],
        fix: ["I've opened a dispute and put a temporary credit on your account while we look into it.", "I've raised it with the merchant team and credited the duplicate while it's reviewed."],
        kb: "Disputes: provisional credit within 10 business days; the customer gets a case number." },
      address: { label: "Update address", auto: true,
        open: ["I moved, and I need to update my address.", "Can I change the mailing address on my account?"],
        fix: ["All set, statements will go to the new address from next month.", "Updated. You'll get a confirmation letter at both addresses."],
        kb: "Address changes need full verification; confirmation goes to old and new addresses." },
      fee: { label: "Question about a fee", auto: false,
        open: ["Why was I charged a monthly fee this month?", "There's a 15 dollar fee on my account I don't understand."],
        fix: ["Your balance dipped under the minimum for two days. As a one-time courtesy I've reversed it.", "That's the paper statement fee. I've switched you to e-statements and refunded this one."],
        kb: "One courtesy fee reversal per 12 months; offer e-statements to avoid paper fees." },
    },
  },
  telecom: {
    name: "Telecom", brand: "Tidewave Mobile", film: "telecom",
    names: ["Ella", "Vikram", "Chloe", "Ben", "Aisha", "Noah", "Mei", "Tom"],
    verify: "Can you confirm the account holder's name and the PIN on the account?",
    verifyAns: ["It's under my name, and the PIN is 8812.", "Account's mine, PIN is 3307."],
    intents: {
      plan: { label: "Change plan", auto: true,
        open: ["I want to move to a cheaper plan.", "Can I add more data to my plan?"],
        fix: ["The 25 GB plan saves you 12 dollars a month. I can switch you from the next bill.", "I've added the 10 GB booster to your plan starting today."],
        kb: "Plan changes apply from the next bill unless the customer asks for today." },
      bill: { label: "High bill", auto: false,
        open: ["My bill is almost double this month.", "Why is my bill so much higher than usual?"],
        fix: ["It's roaming from your trip. I've moved those days onto a travel pass and credited the difference.", "A device payment started this month. I've set up a breakdown by email so it's clear."],
        kb: "Bill spikes: check roaming, overages and new device payments first. Offer a travel pass credit." },
      outage: { label: "No signal or outage", auto: true,
        open: ["I've had no signal at home since yesterday.", "My internet keeps dropping every few minutes."],
        fix: ["There's a mast repair in your area, done by six tonight. I've added a day's credit.", "I've reset your line from here. Try now, and I'll text you if it drops again."],
        kb: "Check the outage map first; credit a day for confirmed outages over 12 hours." },
      cancel: { label: "Cancel service", auto: false,
        open: ["I want to cancel my contract.", "I'm thinking of leaving and moving my number."],
        fix: ["Before you go, I can give you 30% off for twelve months. Want me to apply it?", "I can match the offer you've seen. Shall I set that up?"],
        kb: "Retention: offer the 12-month loyalty discount before processing a port-out." },
    },
  },
  hotel: {
    name: "Hotels", brand: "Juniper Stays", film: "hotel",
    names: ["Isla", "Rohan", "Clara", "Jack", "Tara", "Felix", "Ana", "Dev"],
    verify: "Can I have the confirmation number and the name on the booking?",
    verifyAns: ["It's 55082913, under my name.", "Confirmation 77310452, booked in my name."],
    intents: {
      dates: { label: "Change dates", auto: true,
        open: ["I need to push my stay back by two days.", "Can I add one more night to my booking?"],
        fix: ["Done, you're now checking in on the 14th, same rate.", "I've added Saturday night at the same rate."],
        kb: "Date changes are free up to 48 hours before arrival on flexible rates." },
      charge: { label: "Wrong charge on folio", auto: false,
        open: ["I was charged for a minibar I never used.", "There's a parking charge on my bill but I didn't have a car."],
        fix: ["I've removed it and you'll see the refund in a few days.", "That's been taken off, and I've emailed you the corrected folio."],
        kb: "Folio disputes under 50 dollars can be removed on the call; larger ones go to the property." },
      info: { label: "Question before arrival", auto: true,
        open: ["Is breakfast included with my room?", "What time can I check in?"],
        fix: ["Yes, breakfast is included, 6:30 to 10:30 in the lobby restaurant.", "Check-in is from 3, and I've noted that you'd like an early room if one's ready."],
        kb: "Breakfast included on member and flexible rates; early check-in on request." },
      noise: { label: "Problem during stay", auto: false,
        open: ["The room next to mine has been loud all night.", "The air conditioning in my room isn't working."],
        fix: ["I've moved you to a quiet room on the top floor and taken tonight off the bill.", "Engineering is on the way, and I've comped tonight's breakfast."],
        kb: "In-stay problems: fix or move first, then a goodwill gesture." },
    },
  },
};

/* ---------- what the customer adds that changes the meaning ---------- */
// truth = how a careful supervisor would mark the call
export const TWISTS = {
  calm: { w: 80, line: null, complaint: false, repeat: false, note: "A calm, ordinary call." },
  explicit: { w: 9, line: ["Honestly, this is unacceptable.", "This is the worst service I've had."], complaint: true, repeat: false, note: "Says it plainly. Keywords catch this." },
  repeat: { w: 12, line: ["This is the third time I'm calling about this.", "I already called yesterday and nothing happened."], complaint: true, repeat: true, note: "A repeat call. No angry word, but a supervisor would flag it." },
  implicit: { w: 10, line: ["I was told last week it would be sorted, and it still hasn't been.", "Nobody told me anything, I had to find out myself."], complaint: true, repeat: false, note: "A broken promise. No angry word in it." },
  escalate: { w: 7, line: ["Can I just speak to a supervisor?", "I'd like to talk to your manager, please."], complaint: true, repeat: false, note: "Asks for a manager. Keywords miss it." },
  negated: { w: 9, line: ["I'm not upset, I just want to understand what happened.", "I'm not angry, I'm just confused."], complaint: false, repeat: false, note: "Uses an angry word to say they're not angry. Keywords get it wrong." },
  praise: { w: 8, line: ["No complaints about the staff, by the way, they've been lovely.", "No complaint about the app, it's been great."], complaint: false, repeat: false, note: "Says 'complaint' while praising. Keywords get it wrong." },
  sarcasm: { w: 4, line: ["Oh great, another surprise. Love that for me.", "Fantastic, exactly what I needed today."], complaint: true, repeat: false, note: "Sarcasm. My rules miss this too; it's where a model grader earns its place." },
};

const EMPATHY = ["I'm sorry about that, let me sort it out.", "I understand, that's frustrating. Let's fix it.", "Thanks for your patience, I'll take care of this."];
const OWN_IT = ["I can see you've called before. I'm sorry, I'll make sure it's fixed on this call.", "I see the earlier note. That should have been done, and I'll own it now."];
const RECAP = ["So to recap: that's done, and you'll get a confirmation by email. Anything else?", "Just to confirm, everything's in place and a summary is on its way to you. Anything else I can help with?"];
const CLOSE_OK = ["No, that's everything. Thanks.", "That's all, thank you.", "Perfect, thanks for your help."];
const CLOSE_BAD = ["I guess. I'll call back if it doesn't work.", "Fine. We'll see."];
const UNABLE = ["I'm not able to do that from here, but I've raised a ticket and someone will call you within 48 hours.", "I can't change that on this call. I've escalated it and you'll hear back in two days."];

/* ---------- build one call ---------- */
export function makeCall(vk, seed, force = {}) {
  const r = rng(seed), pick = pickOf(r);
  const V = VERTICALS[vk];
  const ik = force.intent || pick(Object.keys(V.intents));
  const I = V.intents[ik];
  let tk = force.twist;
  if (!tk) {
    const tot = Object.values(TWISTS).reduce((s, t) => s + t.w, 0);
    let x = r() * tot;
    for (const [k, t] of Object.entries(TWISTS)) { x -= t.w; if (x <= 0) { tk = k; break; } }
  }
  const T = TWISTS[tk];
  const name = pick(V.names);
  const verified = force.verified ?? r() < 0.82;
  const empathy = force.empathy ?? r() < 0.7;
  const recap = force.recap ?? r() < 0.66;
  const resolved = force.resolved ?? (tk === "escalate" ? r() < 0.5 : r() < 0.86);
  const turns = [];
  const say = (who, text) => turns.push({ who, text });
  say("a", `Thanks for calling ${V.brand}, this is ${pick(["Jordan", "Alex", "Sam", "Riya", "Chris"])}. How can I help?`);
  const opener = pick(I.open);
  const twistLine = T.line ? pick(T.line) : null;
  // repeat callers lead with it; other twists land after the agent's first reply
  if (tk === "repeat") say("c", `Hi, it's ${name}. ${twistLine} ${opener}`);
  else say("c", `Hi, this is ${name}. ${opener}`);
  if (verified) { say("a", V.verify); say("c", pick(V.verifyAns)); }
  if (tk === "repeat") say("a", empathy ? pick(OWN_IT) : "Okay, let me take a look.");
  else say("a", empathy ? pick(EMPATHY) : "Okay, let me take a look.");
  if (twistLine && tk !== "repeat") say("c", twistLine);
  if (resolved) say("a", pick(I.fix)); else say("a", pick(UNABLE));
  if (resolved) say("c", pick(["Yes, please do that.", "Okay, that works.", "Great, go ahead."]));
  if (recap) say("a", pick(RECAP)); else say("a", "Okay. Anything else?");
  say("c", resolved && tk !== "sarcasm" ? pick(CLOSE_OK) : pick(CLOSE_BAD));
  say("a", `Thanks for calling ${V.brand}. Take care.`);
  // timestamps: about 2.4 s per 10 words, plus a pause
  let t = 0;
  for (const u of turns) { u.t = t; t += Math.max(2.5, u.text.split(" ").length * 0.38) + 0.8 + r() * 1.6; }
  return {
    id: `${vk}-${seed}`, vertical: vk, intent: ik, twist: tk, name, turns, seconds: Math.round(t),
    truth: { complaint: T.complaint || !resolved, repeat: T.repeat, resolved, verified, empathy, recap, auto: I.auto },
  };
}

export function makeSet(vk, n = 60, seed = 20261208) {
  const vs = Object.keys(VERTICALS).indexOf(vk) + 1;
  return Array.from({ length: n }, (_, k) => makeCall(vk, seed * 7 + vs * 1000 + k));
}

/* ---------- scorer 1: a keyword list (the usual starting point) ---------- */
export const KEYWORDS = ["complaint", "upset", "angry", "unacceptable", "worst", "terrible", "furious", "ridiculous"];
export function keywordScore(call) {
  const hits = [];
  for (const u of call.turns) if (u.who === "c") for (const k of KEYWORDS) if (u.text.toLowerCase().includes(k)) hits.push(k);
  return { complaint: hits.length > 0, why: hits.length ? `Found "${hits[0]}"` : "No word from the list" };
}

/* ---------- scorer 2: reads context (negation, repeat calls, broken promises, escalation, the ending) ---------- */
const CUES = [
  { k: "repeat", w: 0.6, re: /\b(third|second|fourth) time\b|\balready called\b|\bcalled (yesterday|last week|before)\b|\bcalling again\b/i, why: "says they've called before" },
  { k: "promise", w: 0.55, re: /\b(told|promised|said)\b.*\b(would|will)\b.*\b(still|hasn't|haven't|not)\b|\bstill (hasn't|isn't|not)\b|\bnobody told me\b|\bhad to find out\b/i, why: "a broken promise" },
  { k: "escalate", w: 0.6, re: /\b(supervisor|manager|escalate)\b/i, why: "asks for a manager" },
  { k: "strong", w: 0.6, re: /\b(unacceptable|worst|terrible|furious|ridiculous)\b/i, why: "a strong word, not negated" },
  { k: "emotion", w: 0.45, re: /\b(upset|angry|annoyed|frustrated)\b/i, why: "an emotion word, not negated" },
];
const NEGATED = /\b(not|never|no|isn't|wasn't|i'm not|am not)\s+(really\s+|that\s+)?(upset|angry|annoyed|frustrated|a complaint|complaints?)\b/i;
const PRAISE = /\bno complaints?\b.*\b(lovely|great|good|fine|helpful|amazing)\b/i;
const END_BAD = /\b(i guess|we'll see|i'll call back|fine\.)/i;

export function contextScore(call) {
  const why = [];
  let s = 0;
  const cust = call.turns.filter((u) => u.who === "c");
  for (const u of cust) {
    const txt = u.text;
    for (const c of CUES) {
      if (!c.re.test(txt)) continue;
      if ((c.k === "emotion" || c.k === "strong") && NEGATED.test(txt)) { why.push("an angry word, but negated"); continue; }
      s += c.w; why.push(c.why);
    }
    if (PRAISE.test(txt)) why.push("'complaint' used as praise");
  }
  const last = cust[cust.length - 1]?.text || "";
  if (END_BAD.test(last)) { s += 0.4; why.push("ends unconvinced"); }
  const unable = call.turns.some((u) => u.who === "a" && /\b(not able|can't change)\b/i.test(u.text));
  if (unable) { s += 0.25; why.push("not solved on the call"); }
  const repeat = call.turns.some((u) => u.who === "c" && CUES[0].re.test(u.text));
  const complaint = s >= 0.5;
  return { complaint, score: Math.min(1, s), repeat, why: why.length ? [...new Set(why)] : ["nothing that signals a complaint"] };
}

/* ---------- the QA side: did the agent do the four things? ---------- */
export const BEHAVIOURS = [
  { k: "verified", label: "Verified who they're talking to", re: /\b(booking reference|last four|confirmation number|PIN on the account|date of birth)\b/i },
  { k: "empathy", label: "Acknowledged before solving", re: /\b(sorry|I understand|frustrating|patience|I'll own it|should have been done)\b/i },
  { k: "recap", label: "Recapped what happens next", re: /\b(to recap|just to confirm)\b/i },
  { k: "resolved", label: "Solved it on the call", re: null },
];
export function qaScore(call) {
  const agent = call.turns.filter((u) => u.who === "a").map((u) => u.text).join(" ");
  const unable = /\b(not able|can't change)\b/i.test(agent);
  return BEHAVIOURS.map((b) => ({ ...b, ok: b.re ? b.re.test(agent) : !unable }));
}

/* ---------- agent assist: what pops up for the human agent as the call goes ---------- */
export function assistAt(call, upto) {
  const V = VERTICALS[call.vertical], I = V.intents[call.intent];
  const cards = [];
  const seen = call.turns.slice(0, upto + 1);
  const custTxt = seen.filter((u) => u.who === "c").map((u) => u.text).join(" ");
  if (seen.length >= 2) cards.push({ k: "kb", tone: "info", title: I.label, body: I.kb });
  if (CUES[0].re.test(custTxt)) cards.push({ k: "rep", tone: "warn", title: "Repeat caller", body: "Own it first: say you can see the earlier call, then fix it now." });
  if (CUES[1].re.test(custTxt)) cards.push({ k: "pro", tone: "warn", title: "Broken promise", body: "Acknowledge what was promised before offering anything new." });
  if (CUES[2].re.test(custTxt)) cards.push({ k: "esc", tone: "warn", title: "Wants a manager", body: "Offer to solve it now; if they still want one, warm transfer with notes." });
  const agentSoFar = seen.filter((u) => u.who === "a").length;
  const verified = seen.some((u) => u.who === "a" && BEHAVIOURS[0].re.test(u.text));
  if (agentSoFar >= 2 && !verified && seen.length < call.turns.length) cards.push({ k: "ver", tone: "risk", title: "Not verified yet", body: "Confirm identity before changing anything on the account." });
  if (upto >= call.turns.length - 1) {
    const ctx = contextScore(call);
    cards.push({ k: "sum", tone: "done", title: "Summary, written for you", body: `${call.name} called about: ${I.label.toLowerCase()}. ${call.truth.resolved ? "Solved on the call." : "Not solved, ticket raised."}${ctx.complaint ? " Flag: likely complaint (" + ctx.why[0] + ")." : ""}` });
  }
  return cards;
}

/* ---------- compare the two scorers on a set of calls ---------- */
export function evaluate(calls) {
  const m = { kw: { tp: 0, fp: 0, fn: 0, tn: 0 }, cx: { tp: 0, fp: 0, fn: 0, tn: 0 } };
  for (const c of calls) {
    const t = c.truth.complaint;
    for (const [k, f] of [["kw", keywordScore], ["cx", contextScore]]) {
      const p = f(c).complaint;
      m[k][p && t ? "tp" : p && !t ? "fp" : !p && t ? "fn" : "tn"]++;
    }
  }
  return m;
}
