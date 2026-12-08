import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { VERTICALS, TWISTS, KEYWORDS, makeCall, makeSet, keywordScore, contextScore, qaScore, assistAt, evaluate, BEHAVIOURS } from "./calls.js";

const ease = [0.22, 1, 0.36, 1];
const M = `${import.meta.env.BASE_URL}m/`;
const JOB = "https://job-boards.greenhouse.io/cresta/jobs/5146185008";
const SRC = "https://github.com/dhruvpaleja/cresta-by-dhruv/blob/main/src/calls.js";
const reduced = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const VK = Object.keys(VERTICALS);
const HERO_WORDS = ["airline.", "bank.", "phone company.", "hotel."];
const SETS = Object.fromEntries(VK.map((v) => [v, makeSet(v, 60)]));
// one hand-picked call per industry for the live replay
const SHOW = {
  airline: makeCall("airline", 11, { intent: "rebook", twist: "repeat", verified: true, empathy: true, recap: true, resolved: true }),
  bank: makeCall("bank", 12, { intent: "dispute", twist: "implicit", verified: false, empathy: true, recap: true, resolved: true }),
  telecom: makeCall("telecom", 13, { intent: "bill", twist: "escalate", verified: true, empathy: false, recap: false, resolved: false }),
  hotel: makeCall("hotel", 14, { intent: "charge", twist: "negated", verified: true, empathy: true, recap: true, resolved: true }),
};
const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

function useSmoothScroll() {
  useEffect(() => {
    if (reduced()) return;
    let lenis, id = 0, alive = true;
    const onClick = (e) => {
      const a = e.target.closest('a[href^="#"]');
      const href = a?.getAttribute("href");
      if (!a || !href || href === "#" || !lenis) return;
      const el = document.querySelector(href);
      if (el) { e.preventDefault(); lenis.scrollTo(el, { offset: -80 }); }
    };
    import("lenis").then(({ default: Lenis }) => {
      if (!alive) return;
      lenis = new Lenis({ lerp: 0.1 });
      const raf = (t) => { lenis.raf(t); id = requestAnimationFrame(raf); };
      id = requestAnimationFrame(raf);
    });
    document.addEventListener("click", onClick);
    return () => { alive = false; cancelAnimationFrame(id); lenis?.destroy(); document.removeEventListener("click", onClick); };
  }, []);
}

function Reveal({ children, delay = 0, className = "", y = 20, ...rest }) {
  return (
    <motion.div className={className} initial={{ opacity: 0, y, filter: "blur(8px)" }} whileInView={{ opacity: 1, y: 0, filter: "blur(0px)" }}
      viewport={{ once: true, margin: "-60px" }} transition={{ duration: 0.9, delay, ease }} {...rest}>
      {children}
    </motion.div>
  );
}

function RotatingWord({ word }) {
  return (
    <span className="relative inline-block h-[1.08em] overflow-hidden whitespace-nowrap align-top">
      <AnimatePresence mode="wait" initial={false}>
        <motion.span key={word} className="ink-grad inline-block" initial={{ y: "100%", opacity: 0, filter: "blur(6px)" }} animate={{ y: 0, opacity: 1, filter: "blur(0px)" }}
          exit={{ y: "-100%", opacity: 0, filter: "blur(6px)", transition: { duration: 0.25, ease: "easeIn" } }} transition={{ duration: 0.55, ease }}>{word}</motion.span>
      </AnimatePresence>
    </span>
  );
}

const BTN = "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full transition duration-300 active:scale-[.97]";

function Tabs({ value, onChange, label, small }) {
  return (
    <div className="flex flex-wrap gap-1.5" role="tablist" aria-label={label}>
      {VK.map((v) => (
        <button key={v} role="tab" aria-selected={value === v} onClick={() => onChange(v)}
          className={`${BTN} border ${small ? "px-3 py-1.5 text-[13px]" : "px-4 py-2 text-[14px]"} font-medium ${value === v ? "border-ink bg-ink text-paper" : "border-line bg-paper/70 text-mute hover:border-ink/30 hover:text-ink"}`}>{VERTICALS[v].name}</button>
      ))}
    </div>
  );
}

function ConceptStrip() {
  return (
    <div className="fixed inset-x-0 top-0 z-[60] flex h-7 items-center justify-center bg-purple px-3 text-center text-[12px] font-medium leading-none text-paper">
      <span>Concept by <a href="https://dhruvpaleja.vercel.app" className="underline underline-offset-2">Dhruv Paleja</a>, not an official Cresta site</span>
    </div>
  );
}

function Nav() {
  return (
    <header className="fixed inset-x-0 top-7 z-50 border-b border-line/70 bg-paper/75 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-[1240px] items-center justify-between px-4 sm:px-6">
        <a href="#top" className="text-[17px] font-bold tracking-[-0.03em]">Demo desk <span className="font-medium text-mute">for Cresta</span></a>
        <nav className="flex items-center gap-1 text-[15px]">
          <a href="#read" className="hidden rounded-full px-3 py-2 text-mute hover:text-ink sm:inline">Keywords vs context</a>
          <a href="#assess" className="hidden rounded-full px-3 py-2 text-mute hover:text-ink md:inline">The assessment</a>
          <a href={JOB} className={`${BTN} ml-1 bg-ink px-4 py-2 font-medium text-paper hover:bg-purple-deep`}>The open role</a>
        </nav>
      </div>
    </header>
  );
}

const TONE = {
  info: "border-blue/25 bg-blue/[.05]",
  warn: "border-warn/35 bg-warn/[.07]",
  risk: "border-risk/35 bg-risk/[.06]",
  done: "border-purple/35 bg-purple/[.07]",
};

/* the live element: a made-up call plays, and assist cards appear as it goes */
function LiveCall() {
  const [v, setV] = useState("airline");
  const [i, setI] = useState(0);
  const call = SHOW[v];
  const n = call.turns.length;
  useEffect(() => { setI(reduced() ? n - 1 : 0); }, [v, n]);
  useEffect(() => {
    if (reduced()) return;
    const t = setTimeout(() => {
      if (i < n - 1) setI(i + 1);
      else { const nx = VK[(VK.indexOf(v) + 1) % VK.length]; setV(nx); }
    }, i < n - 1 ? 2100 : 5200);
    return () => clearTimeout(t);
  }, [i, n, v]);
  const shown = call.turns.slice(Math.max(0, i - 3), i + 1);
  const cards = assistAt(call, i);
  const live = i < n - 1;
  return (
    <div className="glass relative overflow-hidden rounded-[24px]">
      <div className="relative h-[92px] overflow-hidden sm:h-[108px]">
        <AnimatePresence initial={false}>
          <motion.video key={v} src={`${M}${VERTICALS[v].film}.mp4`} poster={`${M}${VERTICALS[v].film}.jpg`} autoPlay muted loop playsInline aria-hidden="true"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.8 }} className="absolute inset-0 h-full w-full object-cover" />
        </AnimatePresence>
        <div className="absolute inset-0 bg-gradient-to-t from-paper/95 via-paper/30 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 px-4 pb-2.5">
          <p className="text-[15px] font-bold tracking-[-0.02em]">{VERTICALS[v].brand} <span className="font-medium text-mute">· {call.name}</span></p>
          <p className="flex items-center gap-2 text-[13px] text-mute">
            {live ? <span className="wave" aria-hidden="true"><i /><i style={{ animationDelay: ".2s" }} /><i style={{ animationDelay: ".4s" }} /></span> : <span className="h-2 w-2 rounded-full bg-ok" />}
            <span className="tnum font-mono">{mmss(call.turns[i].t)}</span>
          </p>
        </div>
      </div>
      <div className="px-4 pb-4 pt-2 sm:px-5">
        <Tabs value={v} onChange={(x) => setV(x)} label="Industry" small />
        <ul className="mt-3 flex min-h-[214px] flex-col justify-end gap-2" aria-live="polite">
          <AnimatePresence initial={false}>
            {shown.map((u, k) => {
              const idx = Math.max(0, i - 3) + k;
              return (
                <motion.li key={`${v}-${idx}`} layout initial={{ opacity: 0, y: 14, filter: "blur(5px)" }} animate={{ opacity: k === shown.length - 1 ? 1 : 0.62, y: 0, filter: "blur(0px)" }} exit={{ opacity: 0 }} transition={{ duration: 0.5, ease }}
                  className={`max-w-[88%] rounded-[14px] px-3 py-2 text-[14px] leading-snug ${u.who === "c" ? "bubble-c self-start" : "bubble-a self-end"}`}>
                  <span className="mb-0.5 block text-[11px] font-medium text-mute">{u.who === "c" ? "Customer" : "Agent"} <span className="font-mono">{mmss(u.t)}</span></span>
                  {u.text}
                </motion.li>
              );
            })}
          </AnimatePresence>
        </ul>
        <div className="mt-3 border-t border-line pt-3">
          <p className="text-[12px] font-medium text-mute">What the agent sees</p>
          <ul className="mt-2 grid gap-1.5">
            <AnimatePresence initial={false}>
              {cards.slice(-3).map((c) => (
                <motion.li key={`${v}-${c.k}`} layout initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.45, ease }}
                  className={`rounded-[12px] border px-3 py-2 text-[13px] leading-snug ${TONE[c.tone]}`}>
                  <span className="font-bold">{c.title}.</span> {c.body}
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        </div>
      </div>
    </div>
  );
}

function Hero() {
  const [w, setW] = useState(0);
  useEffect(() => { if (reduced()) return; const t = setInterval(() => setW((x) => (x + 1) % HERO_WORDS.length), 2400); return () => clearInterval(t); }, []);
  return (
    <section id="top" className="aura relative overflow-hidden px-4 pb-16 pt-[124px] sm:px-6 sm:pb-24 sm:pt-[148px]">
      <div className="relative mx-auto grid max-w-[1240px] gap-10 lg:grid-cols-[1.15fr_1fr] lg:items-center">
        <div>
          <Reveal><p className="text-[15px] font-medium text-mute">A working demo for the Conversational Design, Demo Engineer role, India, remote</p></Reveal>
          <motion.h1 initial={{ opacity: 0, y: 30, filter: "blur(12px)" }} animate={{ opacity: 1, y: 0, filter: "blur(0px)" }} transition={{ duration: 1.1, ease }}
            className="mt-4 font-bold leading-[0.98] tracking-[-0.05em] [font-size:clamp(2.6rem,6.6vw,5.9rem)]">
            Demo calls that sound like a real <RotatingWord word={HERO_WORDS[w]} />
          </motion.h1>
          <Reveal delay={0.15}>
            <p className="mt-6 max-w-[560px] text-[18px] leading-relaxed text-mute sm:text-[19px]">
              Your role asks for synthetic conversations that feel industry-real, and scoring that goes <span className="text-ink">beyond keyword-based logic</span>. So I built a small version of both. 240 made-up calls across four industries, an assist panel that reacts as each call plays, and a check that reads the whole call before it says &ldquo;complaint&rdquo;.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <a href="#read" className={`${BTN} bg-ink px-6 py-3.5 text-[16px] font-medium text-paper hover:bg-purple-deep`}>See what keywords miss</a>
              <a href="#assess" className={`${BTN} border border-ink/15 bg-paper/60 px-6 py-3.5 text-[16px] font-medium hover:bg-paper`}>Open the assessment</a>
            </div>
          </Reveal>
        </div>
        <Reveal delay={0.25}><LiveCall /></Reveal>
      </div>
    </section>
  );
}

const MEDIA = [["agent"], ["airline"], ["assist"], ["bank"], ["insight"], ["telecom"], ["automate"], ["hotel"]];
function Marquee() {
  const items = [...MEDIA, ...MEDIA];
  return (
    <section aria-label="Cresta product films" className="border-y border-line py-6">
      <div className="overflow-hidden">
        <div className="flex w-max gap-4 [animation:ticker_60s_linear_infinite] hover:[animation-play-state:paused]">
          {items.map(([n], k) => (
            <div key={k} className="h-[150px] w-[260px] shrink-0 overflow-hidden rounded-[16px] border border-line bg-mist sm:h-[186px] sm:w-[320px]">
              <video src={`${M}${n}.mp4`} poster={`${M}${n}.jpg`} autoPlay muted loop playsInline preload="none" className="h-full w-full object-cover" aria-hidden="true" />
            </div>
          ))}
        </div>
      </div>
      <p className="mx-auto mt-3 max-w-[1240px] px-4 text-[13px] text-mute sm:px-6">Cresta&rsquo;s own product and industry films, from cresta.com</p>
    </section>
  );
}

const LINES = [
  "I'm not upset, I just want to understand the charge.",
  "This is the third time I'm calling about this.",
  "Can I speak to a supervisor?",
  "No complaints about the staff, they've been lovely.",
  "I was told it would be fixed last week and it still hasn't been.",
  "Oh great, another surprise. Love that for me.",
];

function Verdict({ title, r, sub }) {
  return (
    <div className={`rounded-[14px] border p-3.5 ${r.complaint ? "border-risk/40 bg-risk/[.05]" : "border-line bg-paper"}`}>
      <p className="text-[12px] font-medium text-mute">{title}</p>
      <p className={`mt-0.5 text-[18px] font-bold tracking-[-0.02em] ${r.complaint ? "text-risk" : ""}`}>{r.complaint ? "Unhappy call" : "Fine"}</p>
      <p className="mt-0.5 text-[13px] leading-snug text-mute">{sub}</p>
    </div>
  );
}

/* the wow: 60 calls, two ways of reading them */
function Read() {
  const [v, setV] = useState("telecom");
  const [mode, setMode] = useState("cx");
  const [sel, setSel] = useState(null);
  const [line, setLine] = useState(LINES[0]);
  const calls = SETS[v];
  const score = mode === "cx" ? contextScore : keywordScore;
  const rows = calls.map((c) => ({ c, p: score(c).complaint, t: c.truth.complaint }));
  const unhappy = rows.filter((x) => x.t).length;
  const caught = rows.filter((x) => x.p && x.t).length;
  const missed = rows.filter((x) => !x.p && x.t).length;
  const alarms = rows.filter((x) => x.p && !x.t).length;
  const focus = sel != null ? calls[sel] : null;
  const one = { turns: [{ who: "c", text: line }] };
  useEffect(() => setSel(null), [v]);
  return (
    <section id="read" className="px-4 py-20 sm:px-6 sm:py-28">
      <div className="mx-auto max-w-[1240px]">
        <Reveal>
          <h2 className="max-w-[900px] font-bold leading-[0.98] tracking-[-0.045em] [font-size:clamp(2rem,4.6vw,3.8rem)]">A keyword list misses most unhappy calls.</h2>
          <p className="mt-4 max-w-[680px] text-[18px] leading-relaxed text-mute">Unhappy customers rarely say &ldquo;complaint&rdquo;. They say it&rsquo;s the third time they&rsquo;ve called, or ask for a manager. Happy ones say &ldquo;no complaints&rdquo;. Type a line and watch both checks read it.</p>
        </Reveal>

        <div className="mt-8 grid gap-4 rounded-[22px] border border-line bg-mist/50 p-4 sm:p-6 lg:grid-cols-[1.2fr_1fr]">
          <div className="min-w-0">
            <label htmlFor="line" className="text-[14px] font-medium text-mute">What the customer says</label>
            <input id="line" value={line} onChange={(e) => setLine(e.target.value)} className="mt-2 w-full rounded-[12px] border border-line bg-paper px-4 py-3 text-[16px] outline-none focus:border-purple" />
            <div className="mt-3 flex flex-wrap gap-1.5">
              {LINES.map((l) => (
                <button key={l} onClick={() => setLine(l)} className={`${BTN} border px-3 py-1.5 text-[13px] ${line === l ? "border-purple bg-purple/10 text-purple-deep" : "border-line bg-paper text-mute hover:text-ink"}`}>{l.length > 34 ? l.slice(0, 32) + "…" : l}</button>
              ))}
            </div>
          </div>
          <div className="grid min-w-0 gap-3 sm:grid-cols-2 lg:grid-cols-1">
            <Verdict title="Keyword list" r={keywordScore(one)} sub={keywordScore(one).why} />
            <Verdict title="Reading the context" r={contextScore(one)} sub={contextScore(one).why.join(", ")} />
          </div>
        </div>

        <div className="mt-10 rounded-[24px] border border-line p-4 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <Tabs value={v} onChange={setV} label="Industry for the 60 calls" />
            <div className="flex rounded-full border border-line p-1" role="radiogroup" aria-label="How to score">
              {[["kw", "Keyword list"], ["cx", "Reading the context"]].map(([k, l]) => (
                <button key={k} role="radio" aria-checked={mode === k} onClick={() => setMode(k)}
                  className={`${BTN} px-4 py-2 text-[14px] font-medium ${mode === k ? "bg-purple text-paper" : "text-mute hover:text-ink"}`}>{l}</button>
              ))}
            </div>
          </div>
          <dl className="tnum mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div><dt className="text-[14px] text-mute">Unhappy calls in the set</dt><dd className="text-[34px] font-bold tracking-[-0.04em]">{unhappy}<span className="text-[16px] font-medium text-mute"> of 60</span></dd></div>
            <div><dt className="text-[14px] text-mute">Caught</dt><dd className="text-[34px] font-bold tracking-[-0.04em] text-purple">{caught}</dd></div>
            <div><dt className="text-[14px] text-mute">Missed</dt><dd className={`text-[34px] font-bold tracking-[-0.04em] ${missed ? "text-risk" : ""}`}>{missed}</dd></div>
            <div><dt className="text-[14px] text-mute">False alarms</dt><dd className={`text-[34px] font-bold tracking-[-0.04em] ${alarms ? "text-warn" : ""}`}>{alarms}</dd></div>
          </dl>
          <div className="mt-6 flex flex-wrap gap-1.5">
            {rows.map((x, k) => {
              const cls = x.p && x.t ? "bg-purple" : !x.p && x.t ? "bg-paper shadow-[inset_0_0_0_2px_var(--color-risk)]" : x.p && !x.t ? "bg-warn/25 shadow-[inset_0_0_0_2px_var(--color-warn)]" : "bg-mist";
              return <motion.button layout key={x.c.id} onClick={() => setSel(k)} onMouseEnter={() => setSel(k)} aria-label={`Call ${k + 1}: ${TWISTS[x.c.twist].note}`} className={`cell ${cls} ${sel === k ? "cell-on" : ""}`} />;
            })}
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-[13px] text-mute">
            <span className="flex items-center gap-2"><i className="inline-block h-3.5 w-3.5 rounded bg-purple" />unhappy, caught</span>
            <span className="flex items-center gap-2"><i className="inline-block h-3.5 w-3.5 rounded shadow-[inset_0_0_0_2px_var(--color-risk)]" />unhappy, missed</span>
            <span className="flex items-center gap-2"><i className="inline-block h-3.5 w-3.5 rounded bg-warn/25 shadow-[inset_0_0_0_2px_var(--color-warn)]" />fine, flagged anyway</span>
            <span className="flex items-center gap-2"><i className="inline-block h-3.5 w-3.5 rounded bg-mist" />fine</span>
          </div>
          <div className="mt-6 min-h-[120px]" aria-live="polite">
            {focus ? <CallCard c={focus} /> : <p className="rounded-[14px] border border-dashed border-line p-5 text-[15px] text-mute">Point at any square to read that call, both verdicts, and the agent&rsquo;s scorecard.</p>}
          </div>
        </div>
        <Reveal><p className="mt-5 max-w-[780px] text-[15px] leading-relaxed text-mute">To be fair about it: I wrote these calls, so the context rules fit them well. They still miss sarcasm, on purpose. In a real assessment I&rsquo;d keep rules like these for the cheap, clear cases and send the unsure calls to a model with a written rubric, then check its answers against a set a person has marked.</p></Reveal>
      </div>
    </section>
  );
}

function CallCard({ c }) {
  const kw = keywordScore(c), cx = contextScore(c), qa = qaScore(c);
  return (
    <div className="grid gap-4 rounded-[18px] border border-line p-4 sm:p-5 lg:grid-cols-[1.3fr_1fr]">
      <div className="min-w-0">
        <p className="text-[15px] font-bold">{VERTICALS[c.vertical].brand}, {VERTICALS[c.vertical].intents[c.intent].label.toLowerCase()} <span className="font-medium text-mute">· {mmss(c.seconds)}</span></p>
        <p className="mt-1 text-[14px] text-mute">{TWISTS[c.twist].note}{!c.truth.resolved ? " Not solved on the call." : ""}</p>
        <ol className="mt-3 max-h-[260px] space-y-1.5 overflow-auto pr-1 text-[14px] leading-snug">
          {c.turns.map((u, k) => (
            <li key={k} className="flex gap-2"><span className="w-[64px] shrink-0 font-medium text-mute">{u.who === "c" ? "Customer" : "Agent"}</span><span>{u.text}</span></li>
          ))}
        </ol>
      </div>
      <div className="grid content-start gap-3">
        <div className="grid grid-cols-2 gap-2">
          <Verdict title="Keyword list" r={kw} sub={kw.why} />
          <Verdict title="Reading the context" r={cx} sub={cx.why[0]} />
        </div>
        <div className="rounded-[14px] bg-mist/60 p-3.5">
          <p className="text-[12px] font-medium text-mute">Agent scorecard</p>
          <ul className="mt-1.5 space-y-1 text-[14px]">
            {qa.map((b) => <li key={b.k} className={b.ok ? "" : "text-risk"}>{b.ok ? "✓" : "✕"} {b.label}</li>)}
          </ul>
        </div>
      </div>
    </div>
  );
}

/* the business case: what a conversation assessment would hand a seller */
function Assess() {
  const [v, setV] = useState("airline");
  const [vol, setVol] = useState(50000);
  const calls = SETS[v];
  const s = useMemo(() => {
    const cx = calls.map(contextScore);
    const by = {};
    calls.forEach((c, k) => {
      const b = (by[c.intent] ||= { n: 0, unhappy: 0, solved: 0 });
      b.n++; if (cx[k].complaint) b.unhappy++; if (c.truth.resolved) b.solved++;
    });
    const qa = BEHAVIOURS.map((b) => ({ ...b, pct: Math.round((100 * calls.filter((c) => qaScore(c).find((q) => q.k === b.k).ok).length) / calls.length) }));
    const auto = calls.filter((c) => VERTICALS[v].intents[c.intent].auto).length;
    return { by, qa, auto, unhappy: cx.filter((x) => x.complaint).length, repeat: cx.filter((x) => x.repeat).length, solved: calls.filter((c) => c.truth.resolved).length, m: evaluate(calls) };
  }, [v, calls]);
  const V = VERTICALS[v];
  const share = s.auto / calls.length;
  return (
    <section id="assess" className="aura px-4 py-20 sm:px-6 sm:py-28">
      <div className="mx-auto max-w-[1240px]">
        <Reveal>
          <h2 className="max-w-[900px] font-bold leading-[0.98] tracking-[-0.045em] [font-size:clamp(2rem,4.6vw,3.8rem)]">The assessment a seller would bring to the first meeting.</h2>
          <p className="mt-4 max-w-[680px] text-[18px] leading-relaxed text-mute">Sixty calls per industry, read by the context check and the agent scorecard, rolled up into the three things a buyer asks: why are people calling, where are they unhappy, and what could an AI agent take off the queue.</p>
        </Reveal>
        <div className="glass mt-10 rounded-[26px] p-4 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <Tabs value={v} onChange={setV} label="Industry for the assessment" />
            <p className="text-[14px] text-mute">{V.brand}, 60 made-up calls</p>
          </div>
          <dl className="tnum mt-7 grid grid-cols-2 gap-5 sm:grid-cols-4">
            {[["Unhappy calls", s.unhappy, "text-risk"], ["Repeat callers", s.repeat, ""], ["Solved on the call", s.solved, "text-ok"], ["An AI agent could take", s.auto, "text-purple"]].map(([l, n, c]) => (
              <div key={l}><dt className="text-[14px] text-mute">{l}</dt><dd className={`text-[40px] font-bold leading-tight tracking-[-0.05em] ${c}`}>{n}<span className="text-[16px] font-medium text-mute"> of 60</span></dd></div>
            ))}
          </dl>
          <div className="mt-8 grid gap-6 lg:grid-cols-[1.3fr_1fr]">
            <div className="min-w-0 overflow-x-auto">
              <table className="tnum w-full min-w-[460px] text-left text-[14px]">
                <caption className="sr-only">Calls by reason</caption>
                <thead className="text-mute"><tr className="border-b border-line"><th className="py-2 font-medium">Why they called</th><th className="py-2 font-medium">Calls</th><th className="py-2 font-medium">Unhappy</th><th className="py-2 font-medium">AI agent could take it</th></tr></thead>
                <tbody>
                  {Object.entries(s.by).sort((a, b) => b[1].n - a[1].n).map(([ik, b]) => (
                    <tr key={ik} className="border-b border-line/70">
                      <td className="py-2.5 pr-3 font-medium">{V.intents[ik].label}</td>
                      <td className="py-2.5">{b.n}</td>
                      <td className="py-2.5"><span className="inline-flex items-center gap-2"><span className="h-1.5 rounded-full bg-risk/70" style={{ width: `${Math.max(4, (b.unhappy / b.n) * 70)}px` }} />{Math.round((100 * b.unhappy) / b.n)}%</span></td>
                      <td className="py-2.5">{V.intents[ik].auto ? <span className="font-medium text-purple">Yes</span> : <span className="text-mute">Keep a person</span>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="min-w-0">
              <p className="text-[14px] font-medium text-mute">How often agents did the basics</p>
              <ul className="mt-3 space-y-3">
                {s.qa.map((b) => (
                  <li key={b.k}>
                    <div className="flex justify-between text-[14px]"><span>{b.label}</span><span className="tnum font-bold">{b.pct}%</span></div>
                    <div className="mt-1 h-2 overflow-hidden rounded-full bg-line"><motion.div className="h-full rounded-full bg-gradient-to-r from-purple to-blue" initial={false} animate={{ width: `${b.pct}%` }} transition={{ duration: 0.7, ease }} /></div>
                  </li>
                ))}
              </ul>
            </div>
          </div>
          <div className="mt-8 rounded-[18px] bg-ink p-5 text-paper sm:p-7">
            <label htmlFor="vol" className="flex flex-wrap items-baseline justify-between gap-2 text-[15px] text-paper/70">If {V.brand} took this many calls a month <span className="tnum text-[26px] font-bold tracking-[-0.03em] text-paper">{vol.toLocaleString("en-US")}</span></label>
            <input id="vol" type="range" min="5000" max="500000" step="5000" value={vol} onChange={(e) => setVol(Number(e.target.value))} className="mt-3 w-full" />
            <p className="mt-3 text-[17px] leading-relaxed">About <span className="tnum font-bold text-[#b9a6f5]">{Math.round(share * vol).toLocaleString("en-US")}</span> of them are the kind an AI agent could take end to end, and about <span className="tnum font-bold text-[#ff9aa4]">{Math.round((s.unhappy / 60) * vol).toLocaleString("en-US")}</span> end with an unhappy customer worth a coaching moment.</p>
            <p className="mt-2 text-[13px] text-paper/55">Shares come from the 60 made-up calls above, so the numbers only show the shape of the story. With a customer&rsquo;s real transcripts, this is the page I&rsquo;d build.</p>
          </div>
        </div>
      </div>
    </section>
  );
}

const SHIP = [
  ["Write calls the way each industry talks", "Airlines ask for a booking reference, banks for the last four digits, telcos for a PIN. I'd build a library of call reasons, phrasing and twists per industry, so a demo for a bank never sounds like a hotel."],
  ["Rules first, a model for the unsure calls", "Cheap, clear signals like repeat calls and manager requests stay as rules. The unsure calls go to a model with a written rubric, and every answer is checked against a set a person marked."],
  ["A demo account that's ready on Monday", "Seeded calls, intents, scorecards and dashboards that can be cloned per prospect, with a short script for the solution engineer: the three moments to click, and what to say at each."],
  ["Turn every demo into the next template", "When a prospect asks a new question, the answer becomes a reusable story. After a month there's a shelf of them, by industry and by use case."],
];
function Ship() {
  return (
    <section id="ship" className="px-4 py-20 sm:px-6 sm:py-28">
      <div className="mx-auto max-w-[1240px]">
        <Reveal><h2 className="max-w-[900px] font-bold leading-[0.98] tracking-[-0.045em] [font-size:clamp(2rem,4.6vw,3.8rem)]">How I&rsquo;d work on demos at Cresta, in my first month.</h2></Reveal>
        <div className="mt-10 grid gap-4 md:grid-cols-2">
          {SHIP.map(([h, p], k) => (
            <Reveal key={h} delay={k * 0.06} className="rounded-[18px] border border-line p-6 sm:p-7">
              <p className="tnum text-[14px] font-medium text-purple">Week {k + 1}</p>
              <p className="mt-3 text-[22px] font-bold tracking-[-0.03em]">{h}</p>
              <p className="mt-2 text-[16px] leading-relaxed text-mute">{p}</p>
            </Reveal>
          ))}
        </div>
        <Reveal><p className="mt-6 text-[15px] text-mute">The calls, both checks, the scorecard and the assist panel are under 300 lines of plain JavaScript. <a href={SRC} className="text-purple underline underline-offset-4">Read the code</a>.</p></Reveal>
      </div>
    </section>
  );
}

function Me() {
  return (
    <section id="me" className="px-3 pb-16 sm:px-6 sm:pb-24">
      <div className="relative mx-auto max-w-[1240px] overflow-hidden rounded-[28px] bg-purple px-5 py-14 text-paper sm:px-12 sm:py-20">
        <div className="relative grid gap-10 lg:grid-cols-[1.1fr_1fr]">
          <Reveal>
            <p className="text-[15px] font-medium text-paper/70">For the Conversational Design, Demo Engineer role, India, remote</p>
            <h2 className="mt-4 font-bold leading-[0.95] tracking-[-0.05em] [font-size:clamp(2.2rem,5vw,4.2rem)]">I&rsquo;d rather show you than tell you.</h2>
            <p className="mt-5 max-w-[520px] text-[18px] leading-relaxed text-paper/80">I&rsquo;m Dhruv, 20, from Mumbai. I&rsquo;ve applied on your Greenhouse page too, and I can join immediately.</p>
            <div className="mt-7 flex flex-wrap gap-3">
              <a href={JOB} className={`${BTN} bg-paper px-5 py-3 text-[16px] font-medium text-ink hover:bg-mist`}>The role at Cresta</a>
              <a href="https://github.com/dhruvpaleja" className={`${BTN} border border-paper/30 px-5 py-3 text-[16px] hover:bg-paper/10`}>GitHub</a>
              <a href="https://dhruvpaleja.vercel.app" className={`${BTN} border border-paper/30 px-5 py-3 text-[16px] hover:bg-paper/10`}>My work</a>
              <a href="https://www.linkedin.com/in/dhruvpaleja" className={`${BTN} border border-paper/30 px-5 py-3 text-[16px] hover:bg-paper/10`}>LinkedIn</a>
            </div>
          </Reveal>
          <Reveal delay={0.1} className="space-y-3">
            {[
              ["I've built a voice agent people use", "I co-founded Soul Yatri and built its backend, including an AI calling agent. The app is used by 5,000 astrologers."],
              ["I've listened to a lot of conversations", "From 15 I was Head of Communications at Go Shoonya and ran 600+ interviews."],
              ["Five years of building", "TypeScript, React, Node and Python, from side projects to production."],
              ["Honest about the gap", "I haven't worked inside a contact center. I learn fast, and I'm finishing a B.Tech in AI in 2028. Remote, on your hours."],
            ].map(([h, p]) => (
              <div key={h} className="rounded-[16px] border border-paper/20 bg-paper/10 p-4 backdrop-blur sm:p-5">
                <p className="text-[16px] font-bold">{h}</p>
                <p className="mt-1 text-[15px] leading-snug text-paper/75">{p}</p>
              </div>
            ))}
          </Reveal>
        </div>
      </div>
    </section>
  );
}

export default function App() {
  useSmoothScroll();
  return (
    <>
      <ConceptStrip />
      <Nav />
      <main>
        <Hero />
        <Marquee />
        <Read />
        <Assess />
        <Ship />
        <Me />
      </main>
      <footer className="px-5 pb-10 text-center text-[13px] leading-relaxed text-mute sm:px-8">
        Unsolicited concept by Dhruv Paleja, not affiliated with Cresta. Product and industry films belong to Cresta, used from cresta.com for this review. Every call, brand, name and number here is made up. The demo runs in your browser and sends nothing anywhere.
      </footer>
    </>
  );
}
