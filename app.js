// Plot Check app. All data stays on this device (localStorage). No server.
(function () {
"use strict";
const KEY = "plotcheck.v1";
const $ = (s, r = document) => r.querySelector(s);
const app = $("#app");
let S = load();

function load() {
  try { const d = JSON.parse(localStorage.getItem(KEY)); if (d && Array.isArray(d.plots)) return d; } catch (e) {}
  return { plots: [], cur: null };
}
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { toast("Could not save on this device"); } }
function uid() { return Math.random().toString(36).slice(2, 9); }
function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }
function toast(m) { const t = $("#toast"); t.textContent = m; t.classList.add("show"); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove("show"), 2200); }
function plot() { return S.plots.find(p => p.id === S.cur); }
function inr(n) { if (n == null || isNaN(n)) return "—"; return "₹" + Math.round(n).toLocaleString("en-IN"); }
function lakh(n) { if (!n) return "—"; return n >= 1e7 ? "₹" + (n / 1e7).toFixed(2) + " crore" : n >= 1e5 ? "₹" + (n / 1e5).toFixed(2) + " lakh" : inr(n); }
function num(v) { if (v == null || v === "") return null; const n = parseFloat(String(v).replace(/[,₹\s]/g, "")); return isNaN(n) ? null : n; }
function pd(s) { if (!s) return null; const d = new Date(s); return isNaN(d) ? null : d; }
function fmtD(s) { const d = pd(s); return d ? d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "—"; }
function linkHtml(k) { const L = LINKS[k]; if (!L) return ""; return `<a href="${L.url}" target="_blank" rel="noopener">${esc(L.label)} ↗</a>${L.verify ? ' <span class="vf">(link not checked live)</span>' : ""}${L.guide ? ' <span class="vf">(guide, not an official site)</span>' : ""}`; }

// ---------- applicability ----------
function applies(it, p) {
  if (it.where && !it.where.includes(p.area)) return false;
  if (it.kind && !it.kind.includes(p.kind)) return false;
  return true;
}
function stageItems(st, p) { return st.items.filter(it => applies(it, p)); }
function progress(p) {
  let tot = 0, done = 0, bad = 0;
  STAGES.forEach(st => stageItems(st, p).forEach(it => { tot++; const v = p.st[st.id + "." + it.id]; if (v === "ok" || v === "na") done++; if (v === "bad") { bad++; done++; } }));
  return { tot, done, bad, pct: tot ? Math.round(done * 100 / tot) : 0 };
}

// ---------- auto checks ----------
const TITLES = /\b(sri|shri|smt|srimathi|shrimati|mr|mrs|ms|dr|late|s\/o|d\/o|w\/o|c\/o|son|daughter|wife|of)\b/g;
function nameTokens(s) { return String(s || "").toLowerCase().replace(/[^a-z\s\/]/g, " ").replace(TITLES, " ").split(/\s+/).filter(t => t.length > 1); }
function nameMatch(a, b) {
  const A = nameTokens(a), B = nameTokens(b); if (!A.length || !B.length) return null;
  const [s, l] = A.length <= B.length ? [A, B] : [B, A];
  const hit = s.filter(t => l.some(u => u === t || (t.length > 3 && u.length > 3 && (u.startsWith(t.slice(0, 4)) || t.startsWith(u.slice(0, 4)))))).length;
  return hit / s.length >= 0.67;
}
function normSy(s) { return String(s || "").toLowerCase().replace(/survey|sy|no|number|[\s.:]/g, "").replace(/\\/g, "/").replace(/\/\//g, "/*/").replace(/^\/+|\/+$/g, ""); }
function syMatch(a, b) {
  const A = normSy(a), B = normSy(b); if (!A || !B) return null;
  if (A === B) return true;
  const strip = x => x.replace(/\/\*\//g, "/").replace(/\*/g, "");
  return strip(A) === strip(B);
}
const DOC_TYPES = [
  ["deed", "Seller's title deed"], ["rtc", "RTC / pahani"], ["khata", "Khata / Form 9 / 11A / e-Khata"], ["ec", "Encumbrance certificate"],
  ["conv", "Conversion order"], ["layout", "Layout approval / release"], ["sketch", "Survey sketch"], ["tax", "Tax receipt"], ["other", "Other"]
];
const docName = t => (DOC_TYPES.find(d => d[0] === t) || [, "Document"])[1];

function autoChecks(p) {
  const f = p.f, out = [];
  const add = (lvl, title, detail, stage) => out.push({ lvl, title, detail, stage });
  const docs = p.docs || [];
  // names
  if (f.seller) {
    docs.filter(d => d.owner).forEach(d => {
      const m = nameMatch(f.seller, d.owner);
      if (m === false) add("bad", `Owner on ${docName(d.type)} doesn't match the seller`, `Seller: "${f.seller}". ${docName(d.type)} shows "${d.owner}". Find out why before paying.`, "seller");
      else if (m) add("ok", `${docName(d.type)} owner matches the seller`, d.owner, "seller");
    });
  }
  // survey number
  if (f.survey) {
    docs.filter(d => d.survey).forEach(d => {
      const m = syMatch(f.survey, d.survey);
      if (m === false) add("bad", `Survey number differs on ${docName(d.type)}`, `You entered ${f.survey}; ${docName(d.type)} says ${d.survey}. Get a written explanation (old and new numbers, hissa split).`, "land");
      else if (m) add("ok", `Survey number agrees on ${docName(d.type)}`, d.survey, "land");
    });
  }
  // PID
  if (f.pid) docs.filter(d => d.pid).forEach(d => {
    if (String(d.pid).replace(/\D/g, "") !== String(f.pid).replace(/\D/g, "")) add("bad", `Property ID differs on ${docName(d.type)}`, `${f.pid} vs ${d.pid}.`, "khata");
  });
  // extent
  const ext = num(f.extent);
  if (ext) docs.filter(d => num(d.extent)).forEach(d => {
    const e = num(d.extent), diff = Math.abs(e - ext) / ext;
    if (diff > 0.02) add("warn", `Area differs on ${docName(d.type)}`, `You entered ${ext} sq m; ${docName(d.type)} says ${e} sq m (${(diff * 100).toFixed(1)}% apart). Check units and measurements.`, "site");
  });
  // khata type
  if (f.khataType === "B") add("bad", "B-Khata", "Paying tax on a B-Khata does not make the property compliant. Check whether it can move to A-Khata before you buy, and how it affects loans and building plans.", "khata");
  if (f.khataType === "none") add("bad", "No khata in the seller's name", "Without a khata in the seller's name, the local body has no record of this site as theirs.", "khata");
  if (f.khataType === "draft") add("warn", "Only a draft e-Khata", "Ask the seller to get the final e-Khata before registration.", "khata");
  // agricultural
  if (p.kind === "agri") add("warn", "Farm land, not a building site", "You can't build until it is converted and a plan is approved. Check your eligibility to buy farm land with an advocate.", "approvals");
  if (p.kind !== "agri" && !f.convNo) add("warn", "Conversion order not entered", "Ask for the DC conversion order number and date.", "approvals");
  if (p.kind !== "agri" && !f.layoutNo) add("warn", "Layout approval not entered", "Ask for the layout approval and site release order numbers.", "approvals");
  // chronology
  const cd = pd(f.convDate), ld = pd(f.layoutDate), rd = pd(f.releaseDate), dd = pd(f.dealDate);
  if (cd && ld && ld < cd) add("bad", "Layout approved before land conversion", `Conversion ${fmtD(f.convDate)}, layout ${fmtD(f.layoutDate)}. That order is unusual; ask your advocate.`, "approvals");
  if (ld && rd && rd < ld) add("warn", "Release date is before layout approval", "Check the dates you entered.", "approvals");
  if (rd && dd && dd < rd) add("bad", "Deal date is before the site release", "Sites shouldn't be sold before the authority releases them.", "approvals");
  // RERA
  const la = num(f.layoutArea), np = num(f.totalPlots);
  if (p.kind === "layout" && !f.reraNo && ((la && la > 500) || (np && np > 8))) add("warn", "Developer layout with no RERA number", "Layouts on more than 500 sq m or with more than 8 units usually need RERA registration (RERA Act, section 3). Search Karnataka RERA and ask the developer in writing.", "rera");
  if (f.reraNo) add("info", "RERA number given", `Search ${f.reraNo} on Karnataka RERA and read the project's approvals and complaints.`, "rera");
  // EC
  const ef = pd(f.ecFrom), et = pd(f.ecTo);
  if (!ef || !et) add("warn", "Encumbrance certificate not entered", "Get an EC for the longest period available and enter its dates.", "ec");
  else {
    const yrs = (et - ef) / 3.156e10;
    if (yrs < 13) add("warn", `EC covers only ${yrs.toFixed(1)} years`, "Ask for a longer period. Advocates often ask for about 30 years, using a manual EC for years before computerisation.", "ec");
    else add("ok", `EC covers ${yrs.toFixed(1)} years`, `${fmtD(f.ecFrom)} to ${fmtD(f.ecTo)}`, "ec");
    const ref = dd || new Date();
    const lag = (ref - et) / 864e5;
    if (lag > 30) add("warn", "EC is out of date", `It ends ${Math.round(lag)} days before ${dd ? "the deal date" : "today"}. Take a fresh EC just before registration.`, "ec");
  }
  // deeds vs EC
  const ecs = docs.filter(d => d.type === "ec" && d.text), squash = x => (x || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (ecs.length) {
    const ecT = squash(ecs.map(d => d.text).join(" "));
    const refs = uniq([...docs.filter(d => d.deed && d.deed.regNo).map(d => d.deed.regNo), ...(p.chain || []).map(c => c.ref).filter(Boolean)]);
    refs.forEach(r => { const k = squash(r), tail = (r.match(/(\d{3,6})-(\d{4})/) || [])[0];
      if (ecT.includes(k) || (tail && ecT.includes(squash(tail)))) add("ok", `Document ${r} appears in the EC`, "The registered deed shows up in the encumbrance certificate.", "ec");
      else add("bad", `Document ${r} not found in the EC`, "A registered sale should appear in the EC for its period. Check the EC period covers the deed date, or take a fresh EC. If it still isn't there, stop and ask your advocate.", "ec"); });
    docs.filter(d => d.deed && d.deed.vendor).forEach(d => { const last = d.deed.vendor.split(" ").filter(w => w.length > 2).pop();
      if (last && !ecT.includes(squash(last))) add("warn", `Seller ${d.deed.vendor} not seen in the EC`, "The EC should show the transactions by the current and earlier owners. The name may be spelled differently or in Kannada: check by eye.", "ec"); });
    if (et) docs.filter(d => d.deed && d.date).forEach(d => { const dt = new Date(d.date); if (!isNaN(dt) && (dt > et || (ef && dt < ef))) add("warn", `Deed dated ${fmtD(d.date)} is outside the EC period`, "Take an EC that covers this date.", "ec"); });
  }
  // price
  const price = num(f.price), gv = num(f.gv);
  if (price && gv && ext) {
    const g = gv * ext;
    if (price < g * 0.98) add("warn", "Price is below guidance value", `Guidance value works out to ${lakh(g)} against a price of ${lakh(price)}. Stamp duty is charged on the higher figure.`, "money");
    else if (price > g * 2) add("info", "Price is well above guidance value", `Guidance value ${lakh(g)}, price ${lakh(price)}. Compare with recent sales nearby.`, "money");
    else add("ok", "Price is at or above guidance value", `Guidance ${lakh(g)}, price ${lakh(price)}.`, "money");
  }
  if (price && price >= 5e6) add("info", "TDS applies", "Price is ₹50 lakh or more: deduct 1% TDS and file the statement. Confirm the current section with a tax adviser.", "money");
  // payments
  (p.pays || []).forEach(x => { if (x.mode === "cash" && num(x.amt) >= 2e5) add("bad", "Cash payment of ₹2 lakh or more", `${inr(num(x.amt))} on ${fmtD(x.date)}. Income-tax rules bar receiving this much in cash in one deal.`, "money"); });
  const paid = (p.pays || []).reduce((a, x) => a + (num(x.amt) || 0), 0);
  if (price && paid > price * 0.2 && !p.st["money.agreement"]) add("warn", "Over 20% paid without a ticked sale agreement", `Paid ${lakh(paid)} so far. Make sure a written agreement with a refund clause is in place.`, "money");
  // title chain
  chainChecks(p).forEach(c => out.push(c));
  // checklist issues
  STAGES.forEach(st => stageItems(st, p).forEach(it => { if (p.st[st.id + "." + it.id] === "bad") add("bad", it.t, (p.notes[st.id + "." + it.id] || "Marked as a problem in the checklist."), st.id); }));
  // scan findings
  docs.forEach(d => (d.flags || []).forEach(fl => add("warn", `${docName(d.type)}: ${fl}`, "Found when reading the file. Check it.", "title")));
  docs.forEach(d => (d.review || []).forEach(rv => { const [l, m] = rv.split("|"); add(l === "bad" ? "bad" : l === "warn" ? "warn" : "info", `Deed${d.ref ? " " + d.ref : ""}: ${m}`, "From reading the sale deed. Check it on the document.", "deed"); }));
  return out;
}
function verdict(p) {
  const ch = autoChecks(p), pr = progress(p);
  const bad = ch.filter(c => c.lvl === "bad").length, warn = ch.filter(c => c.lvl === "warn").length;
  if (bad) return { cls: "v-bad", t: `Stop: ${bad} serious ${bad > 1 ? "problems" : "problem"}`, d: "Don't pay more until these are cleared in writing." };
  if (pr.pct < 60) return { cls: "v-info", t: `In progress: ${pr.pct}% checked`, d: warn ? `${warn} things to look into. Keep going through the steps.` : "Keep going through the steps." };
  if (warn) return { cls: "v-warn", t: `Nearly there: ${warn} to look into`, d: "Clear these with your advocate before registration." };
  return { cls: "v-ok", t: "No problems found so far", d: "Still get a written title opinion from a local advocate." };
}

// ---------- title chain ----------
function names(s) { return String(s || "").split(/,|&|\band\b|;/i).map(x => x.trim()).filter(Boolean); }
function anyMatch(a, b) { return names(a).some(x => names(b).some(y => nameMatch(x, y))); }
function chainChecks(p) {
  const out = [], ch = (p.chain || []).filter(c => c.from || c.to).slice().sort((a, b) => (a.date || "9").localeCompare(b.date || "9"));
  if (!ch.length) { out.push({ lvl: "warn", title: "Title chain not built yet", detail: "Add each change of owner in the Title chain tab. The app checks for gaps.", stage: "title" }); return out; }
  for (let i = 1; i < ch.length; i++) if (ch[i].from && ch[i - 1].to && !anyMatch(ch[i].from, ch[i - 1].to))
    out.push({ lvl: "bad", title: "Gap in the title chain", detail: `${fmtD(ch[i - 1].date)}: went to "${ch[i - 1].to}". Next, ${fmtD(ch[i].date)}: "${ch[i].from}" transferred it. How did ${ch[i].from} get it?`, stage: "title" });
  ch.forEach(c => {
    if (["sale", "gift", "release", "partition"].includes(c.how) && !c.ref) out.push({ lvl: "warn", title: `No document number for the ${c.how} ${c.date ? "of " + fmtD(c.date) : (c.from || "?") + " → " + (c.to || "?")}`, detail: "Every sale, gift, release or partition should be a registered document. Note its number and check it in the EC.", stage: "title" });
    if (c.how === "inheritance") out.push({ lvl: "info", title: `Inheritance on ${fmtD(c.date)}`, detail: "Match the legal-heir certificate and family tree. All heirs must sign the next sale or give a registered release.", stage: "title" });
    if (!c.mr) out.push({ lvl: "warn", title: `No mutation noted for ${c.date ? fmtD(c.date) : (c.from || "?") + " → " + (c.to || "?")}`, detail: "Each change should show as a mutation (MR) in the RTC or khata.", stage: "land" });
  });
  const last = ch[ch.length - 1];
  if (p.f.seller && last.to && !anyMatch(last.to, p.f.seller)) out.push({ lvl: "bad", title: "Chain doesn't end with the seller", detail: `The last owner in the chain is "${last.to}", but the seller is "${p.f.seller}".`, stage: "title" });
  else if (p.f.seller && last.to) out.push({ lvl: "ok", title: "Chain ends with the seller", detail: `${ch.length} step${ch.length > 1 ? "s" : ""} recorded.`, stage: "title" });
  const first = pd(ch[0].date); if (first && (new Date() - first) / 3.156e10 < 13) out.push({ lvl: "info", title: "Chain goes back less than 13 years", detail: "Advocates usually look back about 30 years. Add earlier owners if you can.", stage: "title" });
  return out;
}
const HOW = [["sale", "Sale deed"], ["inheritance", "Inheritance"], ["partition", "Partition deed"], ["gift", "Gift deed"], ["release", "Release deed"], ["will", "Will"], ["court", "Court decree"], ["grant", "Government grant"]];
function vChain() {
  const p = plot(); p.chain = p.chain || [];
  const draw = () => {
    const sorted = p.chain.map((c, i) => [c, i]).sort((a, b) => (a[0].date || "9").localeCompare(b[0].date || "9"));
    const issues = chainChecks(p).filter(c => c.lvl !== "ok");
    $("#chainList").innerHTML = (sorted.length ? `<div class="tl">${sorted.map(([c, i]) => `<div class="tli" data-i="${i}">
      <div class="dot"></div><div class="card">
      <div class="fgrid"><label class="f"><span>Date</span><input type="date" data-ck="date" value="${esc(c.date || "")}"></label>
      <label class="f"><span>How</span><select data-ck="how">${HOW.map(h => `<option value="${h[0]}" ${c.how === h[0] ? "selected" : ""}>${h[1]}</option>`).join("")}</select></label></div>
      <div class="fgrid"><label class="f"><span>From</span><input data-ck="from" value="${esc(c.from || "")}" placeholder="Earlier owner(s)"></label>
      <label class="f"><span>To</span><input data-ck="to" value="${esc(c.to || "")}" placeholder="New owner(s), comma separated"></label></div>
      <div class="fgrid"><label class="f"><span>Registered doc no.</span><input data-ck="ref" value="${esc(c.ref || "")}"></label>
      <label class="f"><span>Mutation (MR) no.</span><input data-ck="mr" value="${esc(c.mr || "")}"></label></div>
      <button class="btn sm danger" data-rm>Remove</button></div></div>`).join("")}</div>` : `<div class="card empty muted">No owners yet. Start with the oldest owner you know.</div>`) +
      (issues.length ? `<h2>What the chain shows</h2><div class="card"><ul class="chk">${issues.map(c => `<li><span class="ico">${c.lvl === "bad" ? "⛔" : c.lvl === "warn" ? "⚠️" : "ℹ️"}</span><div><b>${esc(c.title)}</b><div class="small muted">${esc(c.detail)}</div></div></li>`).join("")}</ul></div>` : "");
    $("#chainList").querySelectorAll("[data-ck]").forEach(el => el.onchange = () => { p.chain[+el.closest("[data-i]").dataset.i][el.dataset.ck] = el.value.trim(); save(); draw(); });
    $("#chainList").querySelectorAll("[data-rm]").forEach(b => b.onclick = () => { p.chain.splice(+b.closest("[data-i]").dataset.i, 1); save(); draw(); });
  };
  app.innerHTML = `<h1>Title chain</h1><p class="muted small">Every change of owner, oldest first: sale, inheritance, partition, gift. The app checks that each new seller is the previous buyer, that the chain ends with your seller, and that every step has a registered document and a mutation.</p>
  <div class="btns"><button class="btn pri" id="addLink">+ Add a change of owner</button></div><div id="chainList"></div>`;
  $("#addLink").onclick = () => { const last = p.chain.slice().sort((a, b) => (a.date || "9").localeCompare(b.date || "9")).pop(); p.chain.push({ how: "sale", from: last ? last.to : "" }); save(); draw(); };
  draw();
}

// ---------- score and voice ----------
function riskScore(p, ch, pr) {
  const bad = ch.filter(c => c.lvl === "bad").length, warn = ch.filter(c => c.lvl === "warn").length;
  return Math.max(0, Math.min(100, Math.round(pr.pct * 0.5 + 50 - bad * 15 - warn * 3)));
}
function ring(sc) {
  const col = sc >= 75 ? "var(--ok)" : sc >= 45 ? "var(--warn)" : "var(--bad)", c = 2 * Math.PI * 26;
  return `<div class="ring" title="Readiness score"><svg viewBox="0 0 64 64" width="64" height="64" aria-hidden="true"><circle cx="32" cy="32" r="26" fill="none" stroke="var(--line)" stroke-width="7"/><circle cx="32" cy="32" r="26" fill="none" stroke="${col}" stroke-width="7" stroke-linecap="round" stroke-dasharray="${(sc / 100 * c).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 32 32)"/></svg><span>${sc}%</span><small>ready</small></div>`;
}
function speakSummary(p, v, ch) {
  if (!("speechSynthesis" in window)) return toast("Read aloud isn't available in this browser");
  speechSynthesis.cancel();
  const top = ch.filter(c => c.lvl === "bad" || c.lvl === "warn").slice(0, 4);
  const t = `${p.name}. ${v.t}. ${v.d} ` + (top.length ? "Main points. " + top.map(c => c.title + ".").join(" ") : "No open problems found.");
  const u = new SpeechSynthesisUtterance(t.replace(/₹/g, "rupees ")); u.lang = "en-IN"; u.rate = 0.95;
  const vo = speechSynthesis.getVoices().find(x => x.lang === "en-IN"); if (vo) u.voice = vo;
  speechSynthesis.speak(u);
}

// ---------- reading files (auto-added) ----------
async function readOne(f, p) {
  const { text: raw, how } = await fileToText(f, m => setQ(f._qid, m));
  const text = normDigits(raw); window._pcLastText = text;
  if (text.replace(/\s/g, "").length < 25) return { error: "No readable text. Retake the photo straight on, in good light." };
  const type = guessType(text, f.name), found = extract(text, p, how !== "pdf text");
  const d = Object.assign({ id: uid(), type, file: f.name, how, text: text.slice(0, 15000), added: Date.now() }, found.pick);
  if (found.unclear) d.unclear = true;
  if (type === "deed") {
    const A = analyzeDeed(text, p); d.review = A.checks.filter(c => c[0] !== "ok").map(c => c[0] + "|" + c[1]); d.good = A.checks.filter(c => c[0] === "ok").map(c => c[1]);
    if (A.f.vendor) d.owner = A.f.vendor; if (A.f.date) d.date = A.f.date.split(/[\/.-]/).reverse().join("-"); if (A.f.area) d.extent = String(A.f.area); if (A.f.regNo) d.ref = A.f.regNo;
    d.deed = A.f; d.flags = [];
  }
  if (type === "ec") {
    const fm = text.match(/from\s*date\s*:?\s*(\d{2})[-\/.](\d{2})[-\/.](\d{4})/i), tm = text.match(/to\s*date\s*:?\s*(\d{2})[-\/.](\d{2})[-\/.](\d{4})/i);
    if (fm) d.from = `${fm[3]}-${fm[2]}-${fm[1]}`; if (tm) d.to = `${tm[3]}-${tm[2]}-${tm[1]}`;
    if (!fm || !tm) { const pm = text.match(/(?:period|from)\D{0,15}(\d{2})[-\/.](\d{2})[-\/.](\d{4})\s*(?:to|till|upto|-)\s*(\d{2})[-\/.](\d{2})[-\/.](\d{4})/i); if (pm) { d.from = `${pm[3]}-${pm[2]}-${pm[1]}`; d.to = `${pm[6]}-${pm[5]}-${pm[4]}`; } }
  }
  return { doc: d };
}
function mergeFacts(p, d) {
  const f = p.f, A = p.auto = p.auto || {};
  const put = (k, v) => { if (v && !f[k]) { f[k] = String(v); A[k] = d.file || docName(d.type); } };
  if (["rtc", "khata"].includes(d.type) && !d.unclear) put("seller", d.owner);
  put("survey", d.survey); put("pid", d.pid);
  if (d.deed) { put("site", d.deed.site); put("extent", d.deed.area); if (d.deed.ew && d.deed.ns) put("sides", `${d.deed.ew} m × ${d.deed.ns} m`); }
  if (d.type === "khata") put("extent", d.extent);
  if (d.type === "ec") { put("ecFrom", d.from); put("ecTo", d.to); }
  if (d.deed && d.deed.vendor && d.deed.purchaser && !(p.chain || []).some(c => c.ref && c.ref === d.deed.regNo)) (p.chain = p.chain || []).push({ date: d.date || "", from: d.deed.vendor, to: d.deed.purchaser, how: "sale", ref: d.deed.regNo || "", mr: "" });
}
let queue = [];
function setQ(id, msg) { const q = queue.find(x => x.id === id); if (q) { q.msg = msg; const el = document.getElementById("q" + id); if (el) $(".qm", el).textContent = msg; } }
function drawQueue() {
  const box = $("#queue"); if (!box) return;
  box.innerHTML = queue.map(q => `<div class="qrow ${q.state}" id="q${q.id}"><span class="qi">${q.state === "done" ? "✅" : q.state === "err" ? "⚠️" : q.state === "wait" ? "⏳" : '<span class="spin"></span>'}</span><div class="grow"><b>${esc(q.name)}</b><div class="small muted qm">${esc(q.msg)}</div></div></div>`).join("");
}
let busy = false;
async function addFiles(files, p, after) {
  const h0 = location.hash;
  [...files].slice(0, 40).forEach(f => { f._qid = uid(); queue.push({ id: f._qid, name: f.name, msg: "Waiting…", state: "wait", f }); });
  drawQueue(); if (busy) return; busy = true;
  while (true) {
    const q = queue.find(x => x.state === "wait"); if (!q) break;
    q.state = "run"; q.msg = "Reading…"; drawQueue();
    try {
      const r = await readOne(q.f, p);
      if (r.error) { q.state = "err"; q.msg = r.error; }
      else { (p.docs = p.docs || []).unshift(r.doc); mergeFacts(p, r.doc); save(); q.state = "done"; q.msg = `${docName(r.doc.type)}${r.doc.unclear ? " · text unclear, retake if you can" : ""}`; q.f = null; }
    } catch (e) { q.state = "err"; q.msg = "Couldn't read: " + (e.message || e); }
    drawQueue();
  }
  busy = false;
  setTimeout(() => { queue = queue.filter(x => x.state === "err"); if (after && location.hash === h0) after(); }, 900);
}
function uploader(p, mini) {
  if (mini) return `<div class="drop mini" id="drop"><div class="btns center-btns">
      <label class="btn pri">＋ Add more files<input type="file" id="fileIn" accept="image/*,application/pdf" multiple hidden></label>
      <label class="btn">📷 Photo<input type="file" id="camIn" accept="image/*" capture="environment" hidden></label></div></div><div id="queue"></div>`;
  return `<div class="drop" id="drop">
    <div class="dropic">📄</div>
    <b>Add the property documents</b>
    <p class="small muted">One file or many: photos, scans, PDFs, WhatsApp images. English and Kannada. Read on this device only.</p>
    <div class="btns center-btns">
      <label class="btn pri">📁 Choose files<input type="file" id="fileIn" accept="image/*,application/pdf" multiple hidden></label>
      <label class="btn">📷 Take a photo<input type="file" id="camIn" accept="image/*" capture="environment" hidden></label>
    </div>
    <p class="small muted hide-m">or drag and drop files here</p>
  </div><div id="queue"></div>`;
}
function wireUploader(p, after) {
  const go2 = fs => { if (fs && fs.length) addFiles(fs, p, after); };
  $("#fileIn").onchange = e => { go2(e.target.files); e.target.value = ""; };
  $("#camIn").onchange = e => { go2(e.target.files); e.target.value = ""; };
  const dz = $("#drop");
  ["dragenter", "dragover"].forEach(ev => dz.addEventListener(ev, e => { e.preventDefault(); dz.classList.add("over"); }));
  ["dragleave", "drop"].forEach(ev => dz.addEventListener(ev, e => { e.preventDefault(); dz.classList.remove("over"); }));
  dz.addEventListener("drop", e => go2(e.dataTransfer.files));
  drawQueue();
  if (pendingShare && pendingShare.length) { const f = pendingShare; pendingShare = null; go2(f); }
}

// ---------- what's missing ----------
const NEED = [
  ["deed", "Seller's title deed", "Shows how the seller got the land.", null],
  ["rtc", "RTC / pahani", "Revenue record of owner and extent.", "rtcView"],
  ["khata", "Khata / e-Khata / Form 9 or 11A", "Local body record in the seller's name.", null],
  ["ec", "Encumbrance certificate (EC)", "Shows sales, loans and agreements on the land.", "ecSearch"],
  ["conv", "Land conversion order", "Proves the land can be used for houses.", "rdgis"],
  ["layout", "Layout approval and site release", "Proves the layout and your site are approved.", null],
  ["sketch", "Survey sketch (Akarband, Form 10, tippan)", "Confirms the survey number's shape and extent.", "mojini"],
  ["tax", "Property tax receipt", "Shows tax is paid up to date.", null]
];
function missingDocs(p) {
  const have = new Set((p.docs || []).map(d => d.type));
  return NEED.filter(n => !have.has(n[0]) && !(p.kind === "agri" && ["conv", "layout"].includes(n[0])) && !(p.kind === "resale" && n[0] === "layout" && have.has("deed")));
}

// ---------- the report screen ----------
function vNew() {
  app.innerHTML = `<h1>Check a property</h1><p class="muted">Two quick choices, then add the documents.</p>
  <p><b>Where is it?</b></p><div class="choice">${AREAS.map((a, i) => `<label><input type="radio" name="area" value="${a.id}" ${i === 0 ? "checked" : ""}><div><b>${a.name}</b><small>${a.sub}</small></div></label>`).join("")}</div>
  <p><b>What are you buying?</b></p><div class="choice">${KINDS.map((a, i) => `<label><input type="radio" name="kind" value="${a.id}" ${i === 0 ? "checked" : ""}><div><b>${a.name}</b><small>${a.sub}</small></div></label>`).join("")}</div>
  <label class="f"><span>Name it (optional)</span><input id="nName" placeholder="e.g. Site 12, Green Park layout"></label>
  <div class="btns"><button class="btn pri big" id="create">Next: add documents →</button></div>`;
  $("#create").onclick = () => {
    const n = S.plots.length + 1;
    const p = { id: uid(), name: $("#nName").value.trim() || `Property ${n}`, area: $("input[name=area]:checked").value, kind: $("input[name=kind]:checked").value, f: {}, auto: {}, docs: [], chain: [], pays: [], st: {}, notes: {}, created: Date.now() };
    S.plots.unshift(p); S.cur = p.id; save(); go("plot");
  };
}
function vPlot() {
  const p = plot(), docs = p.docs || [];
  if (!docs.length && !Object.keys(p.f).length) {
    app.innerHTML = `<div class="stepper"><span class="on">1 · Add files</span><span>2 · Read</span><span>3 · Report</span></div>${uploader(p)}
    <div class="card soft small"><b>What to add</b><ul class="plain">${NEED.filter(n => !(p.kind === "agri" && ["conv", "layout"].includes(n[0]))).map(n => `<li>${esc(n[1])}</li>`).join("")}</ul>
    Don't have them? <a href="#docs/ask">Send the seller a list on WhatsApp</a>.</div>`;
    wireUploader(p, () => vPlot()); return;
  }
  const ch = autoChecks(p), v = verdict(p), pr = progress(p), sc = riskScore(p, ch, pr);
  const bad = ch.filter(c => c.lvl === "bad"), warn = ch.filter(c => c.lvl === "warn" && !/not entered|not built/i.test(c.title)), ok = ch.filter(c => c.lvl === "ok");
  const miss = missingDocs(p), f = p.f, A = p.auto || {};
  const deeds = docs.filter(d => d.deed);
  const rows = [
    ["Seller (current owner)", f.seller], ["Site / plot no.", f.site], ["Survey no.", f.survey], ["Property ID", f.pid], ["Area", f.extent && `${f.extent} sq m${f.sides ? " (" + f.sides + ")" : ""}`], ["Price", f.price && lakh(num(f.price))],
    ["EC period", f.ecFrom && f.ecTo && `${fmtD(f.ecFrom)} to ${fmtD(f.ecTo)}`]
  ].filter(r => r[1]);
  const kvRows = rows.map(([l, val]) => { const k = { "Seller (current owner)": "seller", "Site / plot no.": "site", "Survey no.": "survey", "Property ID": "pid", "Area": "extent" }[l]; return `<div class="kvr"><span>${l}</span><b>${esc(val)}</b>${k && A[k] ? `<small>from ${esc(A[k])}</small>` : ""}</div>`; }).join("");
  const deedRows = deeds.map(d => `<div class="kvr"><span>Sale deed${d.ref ? " " + esc(d.ref) : ""}</span><b>${esc(d.deed.vendor || "?")} → ${esc(d.deed.purchaser || "?")}</b><small>${d.deed.price ? lakh(d.deed.price) : ""}${d.date ? " · " + fmtD(d.date) : ""}${d.deed.bounds && Object.keys(d.deed.bounds).length === 4 ? ` · E ${esc(d.deed.bounds.East)}, W ${esc(d.deed.bounds.West)}, N ${esc(d.deed.bounds.North)}, S ${esc(d.deed.bounds.South)}` : ""}</small></div>`).join("");
  const li = (c, i) => `<li><span class="ico">${i}</span><div class="grow"><b>${esc(c.title)}</b><div class="small muted">${esc(c.detail)}</div></div></li>`;
  app.innerHTML = `
  <div class="verdict ${v.cls}"><div class="row"><div class="grow"><b>${esc(v.t)}</b>${esc(v.d)}</div>${ring(sc)}</div></div>
  <div class="tiles">
    <a href="#plot" data-jump="probs" class="tile t-bad"><b>${bad.length}</b><span>Problems</span></a>
    <a href="#plot" data-jump="checks" class="tile t-warn"><b>${warn.length}</b><span>To check</span></a>
    <a href="#plot" data-jump="missing" class="tile"><b>${miss.length}</b><span>Missing docs</span></a>
    <a href="#docs" class="tile"><b>${docs.length}</b><span>Documents</span></a>
  </div>
  ${uploader(p, true)}
  ${claudeBlock(p)}
  <h2>🏠 The property</h2>
  <div class="card">${kvRows || '<p class="muted small">Nothing found yet. Add the RTC, khata or sale deed.</p>'}${deedRows}<div class="btns" style="margin-bottom:0"><a class="btn sm" href="#details">✏️ Correct or add details</a></div></div>
  <h2 id="probs">⛔ Problems ${bad.length ? `<span class="pill p-bad">${bad.length}</span>` : ""}</h2>
  <div class="card">${bad.length ? `<ul class="chk">${bad.map(c => li(c, "⛔")).join("")}</ul>` : '<p class="muted small" style="margin:0">None found so far.</p>'}</div>
  <h2 id="checks">⚠️ Things to check ${warn.length ? `<span class="pill p-warn">${warn.length}</span>` : ""}</h2>
  <div class="card">${warn.length ? `<ul class="chk">${warn.map(c => li(c, "⚠️")).join("")}</ul>` : '<p class="muted small" style="margin:0">Nothing to check so far.</p>'}</div>
  ${bad.length + warn.length ? `<div class="btns"><a class="btn pri" href="#docs/ask">💬 Ask the seller about these</a></div>` : ""}
  <h2 id="missing">📂 Documents still missing ${miss.length ? `<span class="pill p-info">${miss.length}</span>` : ""}</h2>
  <div class="card">${miss.length ? `<ul class="chk">${miss.map(n => `<li><span class="ico">○</span><div class="grow"><b>${esc(n[1])}</b><div class="small muted">${esc(n[2])}${n[3] ? ` Get it: ${linkHtml(n[3])}` : " Ask the seller."}</div></div></li>`).join("")}</ul><div class="btns" style="margin-bottom:0"><a class="btn sm" href="#docs/ask">📋 Ask the seller on WhatsApp</a></div>` : '<p class="muted small" style="margin:0">You have every main document. 👍</p>'}</div>
  ${ok.length || deeds.some(d => (d.good || []).length) ? `<details class="card"><summary><b>✅ Looks fine (${ok.length + deeds.reduce((a, d) => a + (d.good || []).length, 0)})</b></summary><ul class="chk">${ok.map(c => li(c, "✅")).join("")}${deeds.map(d => (d.good || []).map(g => `<li><span class="ico">✅</span><div class="small">${esc(g)}</div></li>`).join("")).join("")}</ul></details>` : ""}
  <h2>🌐 Verify on official websites</h2>
  <p class="small muted">Papers can be faked. Check the government records match. <a href="#sites">See all with values to type ›</a></p>
  <div class="card"><ul class="chk">${["rdgis", "rtcView", "ecSearch", p.area === "blr" ? "eaasthiBlr" : p.area === "gp" ? "eswathu" : "eaasthi", "ecourts"].map(k => `<li><span class="ico">🔗</span><div class="grow">${linkHtml(k)}</div></li>`).join("")}</ul></div>
  <h2>⚖️ For your advocate</h2>
  <div class="grid2">
    <a class="ft" href="#steps"><span>✅</span><b>Full checklist</b><small>${pr.done} of ${pr.tot} steps done</small></a>
    <a class="ft" href="#chain"><span>🔗</span><b>Title chain</b><small>${(p.chain || []).length} owner change(s)</small></a>
    <a class="ft" href="#cost"><span>₹</span><b>Costs</b><small>Stamp duty and fees</small></a>
    <a class="ft" href="#report"><span>📑</span><b>Share report</b><small>WhatsApp, print, PDF</small></a>
  </div>
  <div class="btns"><button class="btn sm" id="speak">🔊 Read aloud</button><button class="btn sm danger" id="del">Delete this property</button></div>
  <p class="small muted center">A checklist, not legal advice. Get a licensed advocate's sign-off before you pay.</p>`;
  wireUploader(p, () => vPlot()); wireClaude(p);
  app.querySelectorAll("[data-jump]").forEach(a => a.onclick = e => { e.preventDefault(); document.getElementById(a.dataset.jump).scrollIntoView({ behavior: "smooth" }); });
  $("#speak").onclick = () => speakSummary(p, v, ch);
  $("#del").onclick = () => { if (confirmBox(`Delete "${p.name}" from this device?`)) { S.plots = S.plots.filter(x => x !== p); S.cur = null; save(); go("home"); } };
}

// ---------- Claude summary ----------
const CLAUDE_MODEL = "claude-opus-5-5";
const CLAUDE_SYS = "You are a careful property-verification assistant for plot purchases in Karnataka, India. You are not a lawyer and must say so once. Use only the facts and document text provided; never invent fees, rules, record contents or URLs. If something is missing or unreadable, say what is needed. Write in plain, short English for a buyer reading on a phone. Use Indian number formats (lakh, crore) and the ₹ sign.";
function caseFile(p) {
  const L = [reportText(p), "", "DOCUMENT TEXT (read on the buyer's phone; may contain OCR errors)"];
  (p.docs || []).forEach((d, i) => { if (d.text) L.push(`--- Document ${i + 1}: ${docName(d.type)}${d.file ? " (" + d.file + ")" : ""} ---`, d.text); });
  return L.join("\n");
}
const ASK = "Review this plot purchase file. Give: 1) a one-line verdict (Stop / Conditional go / Go) with the main reason; 2) a short summary of the property, parties and price as the documents show them; 3) problems ranked High, Medium, Low, each with what to do; 4) anything that doesn't match between documents; 5) what documents or checks are still missing, with the official Karnataka portal to use; 6) questions to ask the seller and the advocate. Keep it under 500 words.";
async function claudeSummary(p, out) {
  const key = localStorage.getItem("plotcheck.key");
  out.innerHTML = `<div class="card">Claude is reading your file…</div>`;
  try {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01", "anthropic-dangerous-direct-browser-access": "true", "anthropic-beta": "server-side-fallback-2026-07-01" },
      body: JSON.stringify({ model: CLAUDE_MODEL, max_tokens: 16000, thinking: { type: "adaptive" }, output_config: { effort: "medium" }, fallbacks: "default", system: CLAUDE_SYS, messages: [{ role: "user", content: caseFile(p) + "\n\n" + ASK }] })
    });
    const j = await res.json();
    if (!res.ok) throw new Error((j.error && j.error.message) || ("HTTP " + res.status));
    if (j.stop_reason === "refusal") throw new Error("Claude declined this request.");
    const txt = (j.content || []).filter(b => b.type === "text").map(b => b.text).join("\n").trim();
    p.summary = { at: new Date().toISOString(), text: txt }; save();
    showSummary(p, out);
  } catch (e) { out.innerHTML = `<div class="card"><b>Couldn't get the summary.</b><p class="small muted">${esc(e.message || e)}. Check your API key in ⋯ › Claude settings, or use "Copy for Claude" instead.</p></div>`; }
}
function mdLite(t) { return esc(t).replace(/^### (.*)$/gm, "<h3>$1</h3>").replace(/^## (.*)$/gm, "<h3>$1</h3>").replace(/^# (.*)$/gm, "<h3>$1</h3>").replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/^\s*[-*] (.*)$/gm, "• $1").replace(/\n/g, "<br>"); }
function showSummary(p, out) {
  if (!p.summary) { out.innerHTML = ""; return; }
  out.innerHTML = `<div class="card claude"><div class="row"><b class="grow">⚖️ Claude's summary</b><span class="small muted">${new Date(p.summary.at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}</span></div><div class="small" style="margin-top:8px">${mdLite(p.summary.text)}</div>
  <div class="btns"><button class="btn sm" id="sumSpeak">🔊 Read aloud</button><button class="btn sm" id="sumCopy">Copy</button></div><p class="small muted">Not legal advice. Get a licensed advocate's sign-off before paying.</p></div>`;
  $("#sumCopy").onclick = () => navigator.clipboard?.writeText(p.summary.text).then(() => toast("Copied"));
  $("#sumSpeak").onclick = () => { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(p.summary.text.replace(/[#*•]/g, "").replace(/₹/g, "rupees ")); u.lang = "en-IN"; speechSynthesis.speak(u); };
}
function lookupPrompt(p) {
  const f = p.f, area = AREAS.find(a => a.id === p.area)?.name || "";
  const L = [`Run a property check (Karnataka). Look up this plot on the official websites in my browser. I will do any logins, OTPs and captchas. Don't pay, book or submit anything.`, "",
    `Area: ${area}. Type: ${KINDS.find(k => k.id === p.kind)?.name}.`];
  [["District", f.district], ["Taluk", f.taluk], ["Hobli", f.hobli], ["Village", f.village], ["Survey no. and hissa", f.survey], ["Site no.", f.site], ["Property ID / ePID", f.pid], ["Seller", f.seller], ["Layout", f.layoutName], ["RERA no.", f.reraNo]].forEach(([l, v]) => { if (v) L.push(`${l}: ${v}`); });
  L.push("", "Check these and save what each shows, with the date:");
  const sites = ["rdgis", "rtcView", "mutStatus", "ecSearch", "kaveri", ...(p.area === "blr" ? ["eaasthiBlr", "btoa"] : p.area === "gp" ? ["eswathu"] : ["eaasthi"]), "recordRoom", "ecourts", "cersai", ...(p.kind === "layout" ? ["rera"] : [])];
  sites.forEach(k => L.push(`- ${LINKS[k].label}: ${LINKS[k].url}`));
  L.push("", "Then compare what the websites show with the facts below and give me: verdict, problems ranked by risk, mismatches, what's missing, and next steps. Not legal advice.", "", "MY FILE SO FAR:", reportText(p));
  return L.join("\n");
}
function claudeBlock(p) {
  const has = !!localStorage.getItem("plotcheck.key");
  return `<div class="card soft"><b>⚖️ Ask Claude for a summary</b><p class="small muted" style="margin:4px 0 10px">Claude reads your details and every document's text, then gives a verdict, problems ranked by risk, mismatches, what's missing and questions for the seller.</p>
  <div class="btns" style="margin:0">${has ? '<button class="btn pri" id="sumGo">Get Claude\'s summary</button>' : '<button class="btn pri" id="sumKey">Set up in-app summary</button>'}<button class="btn" id="sumCopyCase">Copy for Claude app</button></div>
  <hr class="sep"><b>🌐 Have Claude check the websites</b><p class="small muted" style="margin:4px 0 10px">Claude opens Bhoomi, RD GIS, Kaveri EC, ${p.area === "blr" ? "BBMP/GBA e-Khata" : p.area === "gp" ? "e-Swathu" : "e-Aasthi"}, eCourts and more in your browser, using this plot's details, and compares the records with your documents. You do the logins and captchas. Works in the Claude desktop app.</p>
  <button class="btn" id="lookGo">Copy request and open Claude</button></div><div id="sumOut"></div>`;
}
function wireClaude(p) {
  const out = $("#sumOut"); showSummary(p, out);
  const g = $("#sumGo"); if (g) g.onclick = () => claudeSummary(p, out);
  const k = $("#sumKey"); if (k) k.onclick = () => go("claude");
  $("#lookGo").onclick = () => navigator.clipboard?.writeText(lookupPrompt(p)).then(() => { toast("Copied. Paste it into Claude."); window.open("https://claude.ai/new", "_blank", "noopener"); }, () => toast("Copy not allowed here"));
  $("#sumCopyCase").onclick = () => navigator.clipboard?.writeText(caseFile(p) + "\n\n" + ASK).then(() => { toast("Copied. Paste it into Claude."); window.open("https://claude.ai/new", "_blank", "noopener"); }, () => toast("Copy not allowed here"));
}
function vClaudeSettings() {
  const k = localStorage.getItem("plotcheck.key") || "";
  app.innerHTML = `<h1>Claude settings</h1>
  <div class="card"><p>Two ways to get Claude's summary of a plot:</p>
  <p><b>1. Copy for Claude app</b> (no setup): copies the whole plot file, including the text of every document, and opens Claude. Paste it in the chat.</p>
  <p><b>2. In-app summary</b>: add your own Anthropic API key. The summary then appears right inside Plot Check. API use is billed to your Anthropic account, separately from your Claude subscription. Get a key at <a href="https://console.anthropic.com/settings/keys" target="_blank" rel="noopener">console.anthropic.com ↗</a>.</p>
  <label class="f"><span>Anthropic API key (stays on this device)</span><input id="apikey" type="password" autocomplete="off" value="${esc(k)}" placeholder="sk-ant-..."></label>
  <div class="btns"><button class="btn pri" id="saveKey">Save</button>${k ? '<button class="btn danger" id="delKey">Remove key</button>' : ""}</div>
  <p class="small muted">The key and your documents' text are sent only to Anthropic's API when you tap "Get Claude's summary". Model: Claude Opus 5.5.</p></div>`;
  $("#saveKey").onclick = () => { const v = $("#apikey").value.trim(); if (v) localStorage.setItem("plotcheck.key", v); toast("Saved"); history.back(); };
  const d = $("#delKey"); if (d) d.onclick = () => { localStorage.removeItem("plotcheck.key"); toast("Removed"); vClaudeSettings(); };
}

// ---------- files shared from WhatsApp etc. (Android share target) ----------
let pendingShare = null;
async function takeShared() {
  try { const c = await caches.open("plotcheck-share"); const keys = await c.keys(); const files = [];
    for (const k of keys) { const r = await c.match(k); const b = await r.blob(); files.push(new File([b], decodeURIComponent(r.headers.get("x-name") || "shared"), { type: b.type })); await c.delete(k); }
    return files; } catch (e) { return []; }
}
async function vShare() {
  const files = await takeShared();
  if (!files.length) { app.innerHTML = `<div class="card empty">Nothing was shared. Share photos or PDFs to Plot Check from WhatsApp or your gallery.</div>`; return; }
  pendingShare = files;
  app.innerHTML = `<h1>${files.length} file${files.length > 1 ? "s" : ""} received</h1><p class="muted">Which plot are they for?</p>` +
    S.plots.map(p => `<div class="card"><a class="stage" href="#plot" data-open="${p.id}"><span class="ic">📍</span><b class="grow">${esc(p.name)}</b><span>›</span></a></div>`).join("") +
    `<div class="btns"><a class="btn pri" href="#new">+ New plot</a></div>`;
  app.querySelectorAll("[data-open]").forEach(a => a.onclick = () => { S.cur = a.dataset.open; save(); });
}

// ---------- routing ----------
const TABS = [["plot", "Report", "📋"], ["docs", "Documents", "📄"], ["sites", "Verify online", "🌐"], ["steps", "Checklist", "✅"], ["chain", "Title chain", "🔗"], ["details", "Details", "✏️"], ["cost", "Costs", "₹"], ["report", "Share", "📤"]];
const BNAV = ["plot", "docs", "sites"];
function go(h) { location.hash = h; }
window.addEventListener("hashchange", render);
function render() {
  const [r, a] = (location.hash.slice(1) || "home").split("/");
  $("#menu").hidden = true;
  const p = plot();
  const inPlot = p && TABS.some(t => t[0] === r) || (p && r === "stage");
  $("#tabs").hidden = !inPlot;
  $("#back").hidden = r === "home";
  $("#title").textContent = inPlot ? (p.name || "Plot") : "Plot Check";
  $("#subtitle").textContent = inPlot ? [AREAS.find(x => x.id === p.area)?.name, KINDS.find(x => x.id === p.kind)?.name].filter(Boolean).join(" · ") : "Karnataka plot verification";
  const cur = r === "stage" ? "steps" : r;
  document.body.classList.toggle("inplot", !!inPlot);
  if (inPlot) {
    $("#tabs").innerHTML = TABS.map(t => `<a href="#${t[0]}" class="${cur === t[0] ? "on" : ""}"><span>${t[2]}</span>${t[1]}</a>`).join("");
    const more = !BNAV.includes(cur);
    $("#bnav").innerHTML = BNAV.map(k => { const t = TABS.find(x => x[0] === k); return `<a href="#${k}" class="${cur === k ? "on" : ""}"><span class="bi">${t[2]}</span>${t[1].replace("Verify online", "Verify")}</a>`; }).join("") + `<button id="moreBtn" class="${more ? "on" : ""}"><span class="bi">⋯</span>More</button>`;
    $("#moreBtn").onclick = () => { const sh = $("#sheet"); sh.innerHTML = `<div class="sheetin">${TABS.filter(t => !BNAV.includes(t[0])).map(t => `<a href="#${t[0]}"><span class="bi">${t[2]}</span>${t[1]}</a>`).join("")}</div>`; sh.hidden = false; };
  }
  $("#bnav").hidden = !inPlot; $("#sheet").hidden = true;
  const V = { home: vHome, new: vNew, plot: vPlot, details: vDetails, docs: vDocs, chain: vChain, steps: vSteps, stage: vStage, sites: vSites, cost: vCost, report: vReport, portals: vPortals, flags: vFlags, about: vAbout, share: vShare, claude: vClaudeSettings }[r] || vHome;
  if (inPlot || ["home", "new", "portals", "flags", "about", "share", "claude"].includes(r)) V(a); else vHome();
  window.scrollTo(0, 0);
  const on = $("#tabs a.on"); if (on) on.scrollIntoView({ inline: "center", block: "nearest" });
}
$("#back").onclick = () => { const r = location.hash.slice(1).split("/")[0]; go(r === "stage" ? "steps" : (TABS.some(t => t[0] === r) && r !== "plot") ? "plot" : "home"); };
$("#menuBtn").onclick = e => { e.stopPropagation(); $("#menu").hidden = !$("#menu").hidden; };
document.addEventListener("click", e => { if (!e.target.closest("#menu")) $("#menu").hidden = true; });
document.addEventListener("click", e => { if (e.target.id === "sheet" || e.target.closest(".sheetin a")) $("#sheet").hidden = true; });
$("#menu").onclick = e => {
  const b = e.target.closest("button"); if (!b) return;
  if (b.dataset.go) go(b.dataset.go);
  if (b.dataset.act === "export") exportData();
  if (b.dataset.act === "import") $("#importFile").click();
  $("#menu").hidden = true;
};
$("#importFile").onchange = async e => {
  const f = e.target.files[0]; if (!f) return;
  try { const d = JSON.parse(await f.text()); if (!Array.isArray(d.plots)) throw 0;
    if (!confirmBox(`Restore ${d.plots.length} plot file(s)? Plots with the same ID are replaced; others are kept.`)) return;
    d.plots.forEach(np => { const i = S.plots.findIndex(x => x.id === np.id); if (i >= 0) S.plots[i] = np; else S.plots.push(np); });
    save(); toast("Restored"); render();
  } catch (x) { toast("That file isn't a Plot Check backup"); }
  e.target.value = "";
};
function confirmBox(m) { return window.confirm(m); }
function exportData() {
  const blob = new Blob([JSON.stringify(S, null, 1)], { type: "application/json" });
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "plot-check-backup-" + new Date().toISOString().slice(0, 10) + ".json"; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  toast("Backup saved to your downloads");
}

// ---------- views ----------
function vHome() {
  S.cur = S.cur && plot() ? S.cur : null;
  const list = S.plots.map(p => { const pr = progress(p), v = verdict(p);
    const sc = riskScore(p, autoChecks(p), pr);
    return `<div class="card plotcard"><a class="stage" href="#plot" data-open="${p.id}">${ring(sc)}<div class="grow"><h3>${esc(p.name || "Untitled plot")}</h3>
    <div class="small muted">${esc([AREAS.find(x => x.id === p.area)?.name, KINDS.find(x => x.id === p.kind)?.name].join(" · "))}</div>
    <div class="prog"><i style="width:${pr.pct}%"></i></div><span class="pill ${v.cls.replace("v-", "p-")}">${esc(v.t)}</span></div></a></div>`; }).join("");
  app.innerHTML = `
  <section class="hero">
    <svg class="heroart" viewBox="0 0 120 90" aria-hidden="true"><rect x="14" y="16" width="92" height="58" rx="4" fill="none" stroke="currentColor" stroke-width="3" stroke-dasharray="6 5"/><circle cx="14" cy="16" r="5" fill="#f2b84b"/><circle cx="106" cy="16" r="5" fill="#f2b84b"/><circle cx="14" cy="74" r="5" fill="#f2b84b"/><circle cx="106" cy="74" r="5" fill="#f2b84b"/><path d="M42 46l12 12 24-26" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/></svg>
    <p class="eyebrow">Your pocket property lawyer</p>
    <h1>Check every paper before you pay</h1>
    <p>Title, RTC, khata, EC, approvals, court cases and the sale deed, for plots in Bengaluru, Kalaburagi and village layouts.</p>
    <div class="btns"><a class="btn pri big" href="#new">＋ Check a new plot</a>${S.plots.length ? "" : '<button class="btn ghost" id="demo">See a sample</button>'}</div>
  </section>
  <div class="feat">
    <a href="#new" class="ft"><span>📷</span><b>Read seller's photos</b><small>WhatsApp images, scans, PDFs. English and Kannada.</small></a>
    <a href="#portals" class="ft"><span>🌐</span><b>Official websites</b><small>Bhoomi, RD GIS, Kaveri, e-Swathu, eCourts</small></a>
    <a href="#flags" class="ft"><span>🚩</span><b>Red flags</b><small>When to stop and call your advocate</small></a>
  </div>
  ${S.plots.length ? `<h2>Your plots</h2>` : ""}${list}
  ${installCard()}
  <div class="card soft"><h3>⚖️ Let Claude do the lookups</h3><p class="small muted">In Claude, say "run a property check" with the village, survey number and your documents folder. Claude opens these official sites in your browser (you do the logins and captchas), reads the results and your documents, and gives you a lawyer-style report plus a file you restore here (⋯ › Restore a backup). Still get a licensed advocate's sign-off before you pay.</p></div>
  <p class="small muted center">Everything stays on this device. Back up from the ⋯ menu. A checklist, not legal advice.</p>`;
  app.querySelectorAll("[data-open]").forEach(a => a.onclick = () => { S.cur = a.dataset.open; save(); });
  const d = $("#demo"); if (d) d.onclick = () => { const p = demoPlot(); S.plots.unshift(p); S.cur = p.id; save(); go("plot"); };
}
function demoPlot() {
  // Fictional example. Names and numbers are made up to show how the checks work.
  return { id: uid(), name: "Sample: Site 7, Green Meadows (fictional)", area: "gp", kind: "layout", demo: true, created: Date.now(),
    f: { district: "Kalaburagi", taluk: "Kalaburagi", hobli: "Sample hobli", village: "Sample village", survey: "88/2", site: "7", pid: "100000000000000007", layoutName: "Green Meadows", extent: "120", sides: "10 x 12", road: "9", seller: "Ravi Kumar Patil", sellerFather: "Shankar Patil", developer: "", price: "780000", gv: "7000", dealDate: "", convNo: "CNV/12/2023-24", convDate: "2024-03-10", layoutNo: "LA/45/2024-25", layoutDate: "2024-01-15", releaseNo: "", releaseDate: "", reraNo: "", layoutArea: "8094", totalPlots: "40", khataType: "form11a", ecFrom: "2012-04-01", ecTo: "2026-06-30" },
    docs: [{ type: "rtc", owner: "Ravi Kumar Patil", survey: "88/2", extent: "", pid: "", date: "2026-05-01", ref: "" }, { type: "khata", owner: "Ravi K Patil", survey: "88/2", extent: "120", pid: "100000000000000007", date: "2026-05-10", ref: "" }, { type: "deed", owner: "Ravi Kumar Patil", survey: "88/*/2", extent: "", pid: "", date: "2023-02-20", ref: "XYZ-1-01111-2022-23" }],
    chain: [{ date: "1995-06-01", from: "Basappa", to: "Mallappa, Shivappa", how: "inheritance", ref: "", mr: "MR 3/1995-96" }, { date: "2023-02-20", from: "Mallappa, Shivappa", to: "Ravi Kumar Patil", how: "sale", ref: "XYZ-1-01111-2022-23", mr: "MR 40/2022-23" }],
    pays: [{ date: "2026-11-01", amt: "50000", mode: "upi", ref: "" }], st: { "seller.id": "ok", "land.rtc": "ok" }, notes: {} };
}

const FIELDS = [
  ["Location", [["district", "District"], ["taluk", "Taluk"], ["hobli", "Hobli / town"], ["village", "Village"], ["survey", "Survey no. and hissa", "e.g. 45/2"], ["site", "Site / plot no."], ["pid", "Property ID / ePID", "", "numeric"], ["layoutName", "Layout or project name"]]],
  ["Size", [["extent", "Area (sq m)", "", "decimal"], ["sides", "Four sides (m)", "e.g. 12 x 18"], ["road", "Road width in front (m)", "", "decimal"]]],
  ["Seller", [["seller", "Seller's name (as in deed)"], ["sellerFather", "Father's / husband's name"], ["developer", "Developer / company (if any)"]]],
  ["Price", [["price", "Price (₹)", "", "numeric"], ["gv", "Guidance value (₹ per sq m)", "From Kaveri", "decimal"], ["dealDate", "Planned registration date", "", "date"]]],
  ["Approvals", [["convNo", "Conversion order no."], ["convDate", "Conversion date", "", "date"], ["layoutNo", "Layout approval no."], ["layoutDate", "Layout approval date", "", "date"], ["releaseNo", "Site release order no."], ["releaseDate", "Release date", "", "date"], ["reraNo", "RERA no. (if any)"], ["layoutArea", "Layout land area (sq m)", "", "decimal"], ["totalPlots", "Number of plots in layout", "", "numeric"]]],
  ["Khata and EC", [["khataType", "Khata status", "", "khata"], ["ecFrom", "EC from", "", "date"], ["ecTo", "EC to", "", "date"]]]
];
const KHATA_OPTS = [["", "Not checked"], ["A", "A-Khata / regular"], ["final", "Final e-Khata"], ["draft", "Draft e-Khata"], ["form9", "e-Swathu Form 9"], ["form11a", "e-Swathu Form 11A"], ["form11b", "e-Swathu Form 11B"], ["B", "B-Khata"], ["none", "No khata"]];
function vDetails() {
  const p = plot(), f = p.f;
  const input = ([k, l, ph, t]) => t === "khata"
    ? `<label class="f"><span>${l}</span><select data-k="${k}">${KHATA_OPTS.map(o => `<option value="${o[0]}" ${f[k] === o[0] ? "selected" : ""}>${o[1]}</option>`).join("")}</select></label>`
    : `<label class="f"><span>${l}</span><input data-k="${k}" ${t === "date" ? 'type="date"' : t ? `inputmode="${t}"` : ""} placeholder="${esc(ph || "")}" value="${esc(f[k] || "")}"></label>`;
  app.innerHTML = `<h1>Plot details</h1><p class="muted small">Fill what you know. Leave the rest blank. Everything saves as you type.</p>
  <label class="f"><span>Plot name</span><input id="pname" value="${esc(p.name)}"></label>
  <div class="fgrid"><label class="f"><span>Where</span><select id="parea">${AREAS.map(a => `<option value="${a.id}" ${p.area === a.id ? "selected" : ""}>${a.name}</option>`).join("")}</select></label>
  <label class="f"><span>Type</span><select id="pkind">${KINDS.map(a => `<option value="${a.id}" ${p.kind === a.id ? "selected" : ""}>${a.name}</option>`).join("")}</select></label></div>
  ${FIELDS.map(([g, fs]) => `<fieldset><legend>${g}</legend><div class="fgrid">${fs.map(input).join("")}</div></fieldset>`).join("")}
  <fieldset><legend>Payments made</legend><div id="pays"></div><button class="btn sm" id="addPay">+ Add payment</button><p></p></fieldset>
  <div class="btns"><a class="btn pri" href="#plot">See checks</a></div>`;
  app.querySelectorAll("[data-k]").forEach(el => el.oninput = el.onchange = () => { f[el.dataset.k] = el.value.trim(); save(); });
  $("#pname").oninput = e => { p.name = e.target.value; save(); $("#title").textContent = p.name; };
  $("#parea").onchange = e => { p.area = e.target.value; save(); };
  $("#pkind").onchange = e => { p.kind = e.target.value; save(); };
  const drawPays = () => {
    $("#pays").innerHTML = (p.pays || []).map((x, i) => `<div class="fgrid" data-i="${i}"><label class="f"><span>Date</span><input type="date" data-pk="date" value="${esc(x.date || "")}"></label>
    <label class="f"><span>Amount (₹)</span><input inputmode="numeric" data-pk="amt" value="${esc(x.amt || "")}"></label>
    <label class="f"><span>How</span><select data-pk="mode">${["bank", "cheque", "upi", "cash"].map(m => `<option ${x.mode === m ? "selected" : ""}>${m}</option>`).join("")}</select></label>
    <label class="f"><span>Ref / UTR</span><input data-pk="ref" value="${esc(x.ref || "")}"></label><button class="btn sm danger" data-rm="${i}">Remove</button></div>`).join("");
    $("#pays").querySelectorAll("[data-pk]").forEach(el => el.oninput = el.onchange = () => { p.pays[+el.closest("[data-i]").dataset.i][el.dataset.pk] = el.value; save(); });
    $("#pays").querySelectorAll("[data-rm]").forEach(b => b.onclick = () => { p.pays.splice(+b.dataset.rm, 1); save(); drawPays(); });
  };
  $("#addPay").onclick = () => { (p.pays = p.pays || []).push({ mode: "bank" }); save(); drawPays(); };
  drawPays();
}

// ---------- documents ----------
function askList(p) {
  const L = ["Your PAN and Aadhaar (originals to see, copies to keep)", "Title deed by which you got this property, and all earlier deeds (about 30 years)", "Family tree and legal-heir certificate, if any owner inherited it"];
  L.push("Latest RTC and mutation (MR) extracts for the survey number", "Survey sketch, Akarband, Form 10, podi tippani and hissa atlas");
  if (p.kind !== "agri") L.push("DC conversion order and boundary chart", "Layout approval, final approval and site release order", "Relinquishment deeds for roads, park and civic amenity");
  if (p.area === "gp") L.push("e-Swathu Form 9 or 11A for the site");
  if (p.area === "blr") L.push("Final e-Khata (A-Khata) and ePID");
  if (p.area === "klb") L.push("Khata extract from the Mahanagara Palike");
  L.push("Property tax receipts up to this year", "Encumbrance certificate (longest period available)", "Bank loan closure letter, if there was ever a loan");
  if (p.kind === "layout") L.push("RERA registration certificate, or the reason it isn't needed", "Company or firm authority for the person signing");
  L.push("Draft sale deed for my advocate to review");
  return L;
}
function sellerQs(p) {
  const ch = autoChecks(p).filter(c => c.lvl === "bad" || (c.lvl === "warn" && !/not entered|not built|not yet/i.test(c.title)));
  ch.sort((a, b) => (a.lvl === "bad" ? 0 : 1) - (b.lvl === "bad" ? 0 : 1));
  const Q = [[/couldn't find|only \d of 4|no witnesses|mentions cash|document number on/i, null],
    [/no mutation noted for (.+)/i, m => `Was the khata / RTC mutated after the transfer (${m[1]})? Please share the mutation (MR) extract.`],
    [/no document number for the \w+ (.+)/i, m => `What is the registered document number for the transfer ${m[1]}? Please share a copy.`],
    [/no reference to the land conversion/i, () => "Please share the DC land conversion order, and can its number be cited in the sale deed?"],
    [/no reference to the layout approval/i, () => "Please share the layout approval, and can it be cited in the sale deed?"],
    [/no reference to the site release/i, () => "Please share the site release order for this site."],
    [/no indemnity/i, () => "Will you add an indemnity clause covering any defect in title?"],
    [/khata transfer|help transfer the khata/i, () => "Will you add a clause that you will sign and cooperate for the khata transfer within a fixed time?"],
    [/more than one place of execution/i, () => "The deed names more than one place of execution. Can this be corrected?"],
    [/not found in the ec/i, () => "A registered deed doesn't appear in the EC. Can you share an EC covering that date?"],
    [/ec is out of date|ec covers only/i, () => "Please share a fresh EC covering at least the last 30 years."],
    [/mortgage|loan|bank/i, () => "Was there ever a loan on this property? Please share the loan closure letter and release deed."],
    [/survey number differs/i, () => "The survey numbers differ between documents. Please explain the old and new numbers (hissa split) with the record."],
    [/seller .* not seen in the ec/i, () => "The seller's name doesn't show in the EC. Please explain."]];
  return uniq(ch.map(c => { for (const [re, fn] of Q) { const m = c.title.match(re); if (m) return fn ? fn(m) : null; } return `${c.title.replace(/^Deed[^:]*:\s*/, "In the sale deed: ").replace(/\.$/, "")}. Please explain.`; }).filter(Boolean)).slice(0, 12);
}
function vAsk() {
  const p = plot(), L = askList(p), Q = sellerQs(p);
  const txt = "Hello. Before we go ahead with the plot" + (p.f.site ? ` (site ${p.f.site})` : "") + ", please share copies of these documents for my advocate to check:\n" + L.map((x, i) => `${i + 1}. ${x}`).join("\n") + (Q.length ? "\n\nI also have some questions from the documents so far:\n" + Q.map((x, i) => `${i + 1}. ${x}`).join("\n") : "") + "\nThank you.";
  app.innerHTML = `<h1>Ask the seller</h1><p class="muted small">Send this before you pay any advance. Tick each one as it arrives.</p>
  ${Q.length ? `<h2>💬 Questions from what we found (${Q.length})</h2><div class="card"><ol class="small">${Q.map(q => `<li>${esc(q)}</li>`).join("")}</ol></div><h2>📂 Documents to ask for</h2>` : ""}
  <div class="btns"><a class="btn pri" href="https://wa.me/?text=${encodeURIComponent(txt)}" target="_blank" rel="noopener">Send on WhatsApp</a><button class="btn" id="copyAsk">Copy</button><a class="btn" href="#docs">Back to documents</a></div>
  <div class="card"><ul class="chk">${L.map((x, i) => `<li><input type="checkbox" id="a${i}" ${p.asked && p.asked[i] ? "checked" : ""}><label for="a${i}" class="grow">${esc(x)}</label></li>`).join("")}</ul></div>`;
  $("#copyAsk").onclick = () => navigator.clipboard?.writeText(txt).then(() => toast("Copied"), () => toast("Copy not allowed here"));
  app.querySelectorAll("input[type=checkbox]").forEach(c => c.onchange = () => { p.asked = p.asked || {}; p.asked[c.id.slice(1)] = c.checked; save(); });
}
const DOC_ICON = { deed: "📜", rtc: "🌾", khata: "🏷️", ec: "🔒", conv: "🔄", layout: "🗺️", sketch: "📐", tax: "🧾", other: "📄" };
function vDocs(sub) {
  if (sub === "ask") return vAsk();
  const p = plot();
  app.innerHTML = `<h1>Documents</h1>${uploader(p)}
  <div class="btns"><button class="btn sm" id="addDoc">＋ Type in a document by hand</button><a class="btn sm" href="#docs/ask">📋 What to ask the seller for</a></div>
  <div id="docList"></div>`;
  const draw = () => {
    const ic = { ok: "✅", warn: "⚠️", bad: "⛔", info: "ℹ️" };
    $("#docList").innerHTML = (p.docs || []).map((d, i) => `<details class="card doc" data-i="${i}"><summary class="row"><span class="docic">${DOC_ICON[d.type] || "📄"}</span><div class="grow"><b>${esc(docName(d.type))}</b><div class="small muted">${esc([d.file, d.owner, d.survey && "Sy " + d.survey, d.ref].filter(Boolean).join(" · ") || "Tap to fill in")}</div></div>${(d.review || []).some(r => r.startsWith("bad")) ? '<span class="pill p-bad">Problem</span>' : (d.review || []).some(r => r.startsWith("warn")) || (d.flags || []).length || d.unclear ? '<span class="pill p-warn">Check</span>' : ""}</summary>
    ${d.unclear ? '<p class="small" style="color:var(--warn)">⚠️ The text was hard to read. Retake the photo straight on, in good light, or download the PDF from the official site.</p>' : ""}
    ${(d.review || []).length || (d.good || []).length ? `<div class="review"><b>Sale deed review</b><ul class="chk">${(d.review || []).map(r => { const [l, m] = r.split("|"); return `<li><span class="ico">${ic[l]}</span><div class="small">${esc(m)}</div></li>`; }).join("")}${(d.good || []).map(g => `<li><span class="ico">✅</span><div class="small">${esc(g)}</div></li>`).join("")}</ul></div>` : ""}
    ${(d.flags || []).length ? `<p class="small">⚠️ ${d.flags.map(esc).join(", ")}</p>` : ""}
    <div class="fgrid"><label class="f"><span>Type</span><select data-dk="type">${DOC_TYPES.map(t => `<option value="${t[0]}" ${d.type === t[0] ? "selected" : ""}>${t[1]}</option>`).join("")}</select></label>${[["owner", "Owner / seller named"], ["survey", "Survey no."], ["extent", "Area (sq m)"], ["pid", "Property ID"], ["date", "Document date", "date"], ["ref", "Doc / order no."]].map(([k, l, t]) => `<label class="f"><span>${l}</span><input data-dk="${k}" ${t ? `type="${t}"` : ""} value="${esc(d[k] || "")}"></label>`).join("")}</div>
    ${d.text ? `<details class="small"><summary>Show the text it read</summary><pre class="rep" style="max-height:240px;overflow:auto">${esc(d.text.slice(0, 8000))}</pre></details>` : ""}
    <button class="btn sm danger" data-rm>Remove this document</button></details>`).join("") || `<div class="card empty muted">No documents yet.</div>`;
    $("#docList").querySelectorAll("[data-dk]").forEach(el => el.onchange = () => { p.docs[+el.closest("[data-i]").dataset.i][el.dataset.dk] = el.value.trim(); save(); });
    $("#docList").querySelectorAll("[data-rm]").forEach(b => b.onclick = () => { p.docs.splice(+b.closest("[data-i]").dataset.i, 1); save(); draw(); });
  };
  $("#addDoc").onclick = () => { (p.docs = p.docs || []).unshift({ type: "rtc" }); save(); draw(); $("#docList details").open = true; };
  wireUploader(p, draw);
  draw();
}
let pdfjs = null, ocrWorker = null;
const KN_DIGITS = "೦೧೨೩೪೫೬೭೮೯";
function normDigits(t) { return t.replace(/[೦-೯]/g, d => KN_DIGITS.indexOf(d)); }
async function getPdfjs() {
  if (!pdfjs) { pdfjs = await import("./vendor/pdf.min.mjs"); pdfjs.GlobalWorkerOptions.workerSrc = new URL("vendor/pdf.worker.min.mjs", location.href).href; }
  return pdfjs;
}
function loadScript(src) { return new Promise((ok, no) => { if (window.Tesseract) return ok(); const s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = () => no(new Error("Couldn't load the text reader")); document.head.appendChild(s); }); }
async function getOcr(onProg) {
  await loadScript("vendor/tess/tesseract.min.js");
  if (!ocrWorker) {
    const base = new URL("vendor/tess/", location.href).href;
    ocrWorker = await Tesseract.createWorker(["eng", "kan"], 1, {
      workerPath: base + "worker.min.js", corePath: base, langPath: base + "lang", gzip: true, workerBlobURL: false,
      logger: m => { if (ocrWorker && ocrWorker._prog) ocrWorker._prog(m); else if (onProg) onProg(m); }
    });
  }
  ocrWorker._prog = onProg;
  return ocrWorker;
}
async function prepImage(src) {
  // Load an image (file or canvas), scale so the long side is ~2000px, greyscale and boost contrast for OCR.
  let bmp = src;
  if (src instanceof Blob) bmp = await createImageBitmap(src);
  const w = bmp.width, h = bmp.height, k = Math.min(2.5, 2000 / Math.max(w, h));
  const c = document.createElement("canvas"); c.width = Math.round(w * k); c.height = Math.round(h * k);
  const x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(bmp, 0, 0, c.width, c.height);
  const d = x.getImageData(0, 0, c.width, c.height), a = d.data;
  for (let i = 0; i < a.length; i += 4) { let g = 0.299 * a[i] + 0.587 * a[i + 1] + 0.114 * a[i + 2]; g = Math.max(0, Math.min(255, (g - 128) * 1.35 + 140)); a[i] = a[i + 1] = a[i + 2] = g; }
  x.putImageData(d, 0, 0);
  return c;
}
async function ocrCanvas(c, onProg) { const w = await getOcr(onProg); const r = await w.recognize(c); return r.data.text || ""; }
async function fileToText(file, onStep) {
  const isPdf = file.type === "application/pdf" || /\.pdf$/i.test(file.name);
  if (!isPdf) { onStep("Reading the photo (first time downloads the reader, about 8 MB)…"); return { text: await ocrCanvas(await prepImage(file), m => m.status === "recognizing text" && onStep(`Reading the photo… ${Math.round(m.progress * 100)}%`)), how: "photo" }; }
  const lib = await getPdfjs();
  const doc = await lib.getDocument({ data: await file.arrayBuffer() }).promise;
  let text = ""; const n = Math.min(doc.numPages, 40);
  for (let i = 1; i <= n; i++) { const pg = await doc.getPage(i); const c = await pg.getTextContent(); text += c.items.map(x => x.str).join(" ") + "\n"; }
  if (text.replace(/\s/g, "").length > 80) return { text, how: "pdf text" };
  // Scanned PDF: render pages and read them.
  text = ""; const m = Math.min(doc.numPages, 15);
  for (let i = 1; i <= m; i++) {
    onStep(`Scanned PDF: reading page ${i} of ${m}${doc.numPages > m ? ` (first ${m} only)` : ""}…`);
    const pg = await doc.getPage(i), vp = pg.getViewport({ scale: 2 });
    const c = document.createElement("canvas"); c.width = vp.width; c.height = vp.height;
    await pg.render({ canvasContext: c.getContext("2d"), viewport: vp }).promise;
    text += await ocrCanvas(await prepImage(c)) + "\n";
  }
  return { text, how: "scanned pdf" };
}
function guessType(t, name) {
  const s = (t + " " + name).toLowerCase();
  const R = {
    deed: [/absolute sale|deed of sale|sale deed|ಕ್ರಯ ?ಪತ್ರ/g, /\bvendor\b/g, /\bpurchaser\b/g, /witnesseth|schedule property/g],
    ec: [/encumbrance certificate|ecc number|ಋಣಭಾರ ಪ್ರಮಾಣ/g, /form\s*no\.?\s*1[56]\b.*encumbrance/g],
    rtc: [/records? of rights|pahani|\brtc\b|ಪಹಣಿ/g, /cultivat|crop details|ಬೆಳೆ/g],
    khata: [/e-?swathu|form\s*-?\s*(9|11a|11b)\b|e-?khata|e-?aasthi|ನಮೂನೆ[ -]?(9|11)|ಇ-?ಸ್ವತ್ತು/g, /property tax|ತೆರಿಗೆ/g],
    conv: [/conversion|non.?agricultural|ಭೂ ?ಪರಿವರ್ತನ/g],
    layout: [/layout (plan |)approv|release of sites|site release|ವಿನ್ಯಾಸ ಅನುಮೋದನ/g],
    sketch: [/tippan|akarband|atlas|form\s*10\b|ಟಿಪ್ಪಣಿ|ಆಕಾರಬಂದ್/g],
    tax: [/tax receipt|challan|ರಸೀದಿ/g]
  };
  let best = "other", bs = 0;
  const head = t.slice(0, 300).toLowerCase(); let first = "", fi = 1e9;
  for (const k in R) { const i = head.search(new RegExp(R[k][0].source)); if (i >= 0 && i < fi) { fi = i; first = k; } }
  for (const k in R) { const sc = R[k].reduce((a, re) => a + Math.min(5, (s.match(re) || []).length), 0) * (k === "deed" ? 1.2 : 1) + (k === first ? 3 : 0); if (sc > bs) { bs = sc; best = k; } }
  return bs >= 1 ? best : "other";
}
const WORDN = s => parseFloat(String(s).replace(/[;,]/g, "").replace(/\/-?$/, ""));
function analyzeDeed(t, p) {
  const f = {}, C = [], add = (l, m) => C.push([l, m]);
  const flat = t.replace(/\s+/g, " ");
  const parts = flat.split(/IN FAVOU?R OF/i);
  const nm = x => { const m = (x || "").match(/(?:SRI|SMT|SHRI|KUM)\.?\s*([A-Z][A-Za-z. ]{3,40}?)\s*,?\s*[SDW5]\s*\/\s*[O0o]\b/i) || (x || "").match(/\b([A-Z][A-Z.]+(?: [A-Z][A-Z.]+){0,4})\s*,?\s*[SDW5]\s*\/\s*[O0o]\b/); return m ? m[1].replace(/\s+/g, " ").trim() : ""; };
  f.vendor = nm(parts[0]); f.purchaser = parts[1] ? nm(parts[1]) : "";
  const pm = flat.match(/consideration (?:of|amount of)?\s*(?:rs\.?|₹)\s*([\d,;]{4,})/i) || flat.match(/(?:rs\.?|₹)\s*([\d,;]{5,})\s*\/?-?\s*\(\s*[A-Za-z ]+only\s*\)/i);
  f.price = pm ? WORDN(pm[1]) : null;
  const dm = flat.match(/\((\d{2}[\/.-]\d{2}[\/.-]\d{4})\)/); f.date = dm ? dm[1] : "";
  const sm = flat.match(/site\s*no\.?\s*0*(\d+)/i); f.site = sm ? sm[1] : "";
  const ew = flat.match(/east[\s-]*(?:to[\s-]*)?west\s*:?\s*(?:measuring\s*)?([\d.]+)\s*(?:m\b|mtr|met)/i), ns = flat.match(/north[\s-]*(?:to[\s-]*)?south\s*:?\s*(?:measuring\s*)?([\d.]+)\s*(?:m\b|mtr|met)/i), ar = [...flat.matchAll(/(?:measuring|in all|total(?: area)?(?: of)?)\s*:?\s*([\d.]+)\s*(?:sq\.?\s*m|square\s*met)/gi)].pop();
  f.ew = ew && +ew[1]; f.ns = ns && +ns[1]; f.area = ar && +ar[1];
  const b = {}; ["East", "West", "North", "South"].forEach(d => { const m = flat.match(new RegExp(d + "\\s*by\\s*:?\\s*([^:]{2,40}?)(?=\\s*(?:East|West|North|South)\\s*by|\\s*page|\\s*IN WITNESS|(?<!\\b(?:No|Sy|Sri|Smt))\\.\\s+[A-Z]|\\.?$)", "i")); if (m) b[d] = m[1].replace(/[.,;]\s*$/, "").trim(); });
  f.bounds = b;
  const reg = flat.match(/\b[A-Z]{2,5}-\d{1,2}-\d{3,6}-\d{4}-\d{2}\b/g) || []; f.regNo = reg.length ? reg[reg.length - 1] : "";
  // checks
  f.vendor ? add("ok", `Seller (vendor): ${f.vendor}`) : add("warn", "Couldn't find the seller's name. Check page 1.");
  if (f.purchaser) add("ok", `Buyer (purchaser): ${f.purchaser}`);
  if (p.f.seller && f.vendor && nameMatch(p.f.seller, f.vendor) === false) add("bad", `Vendor "${f.vendor}" isn't the seller you entered ("${p.f.seller}").`);
  if (f.price) { add("ok", `Price: ${lakh(f.price)}`); const pf = num(p.f.price); if (pf && Math.abs(pf - f.price) > 1) add("bad", `Deed price ${lakh(f.price)} differs from your price ${lakh(pf)}.`); }
  else add("warn", "Couldn't find the sale price.");
  const pays = [...flat.matchAll(/\b[a-e]\)\s*(?:rs\.?|₹)\s*([\d,;]{4,})/gi)].map(m => WORDN(m[1]));
  if (pays.length && f.price) { const sum = pays.reduce((a, x) => a + x, 0); Math.abs(sum - f.price) < 2 ? add("ok", `Payments listed add up to the price (${pays.length} payment${pays.length > 1 ? "s" : ""}).`) : add("bad", `Payments listed add up to ${lakh(sum)}, not the price ${lakh(f.price)}.`); }
  if (/\bcash\b/i.test(flat)) add("warn", "The deed mentions cash. Check how much was paid in cash.");
  if (/rtgs|neft|imps|utr|cheque|upi/i.test(flat)) add("ok", "Payment by bank transfer or cheque is recorded.");
  if (f.ew && f.ns && f.area) { const calc = f.ew * f.ns; Math.abs(calc - f.area) / f.area < 0.02 ? add("ok", `Measurements agree: ${f.ew} m × ${f.ns} m = ${f.area} sq m.`) : add("warn", `${f.ew} m × ${f.ns} m = ${calc.toFixed(2)} sq m, but the deed says ${f.area} sq m. Is the site irregular? Ask for all four sides.`); }
  else add("warn", "Couldn't find all measurements (east-west, north-south, total area). A schedule should give all four sides.");
  const nb = Object.keys(b).length; nb === 4 ? add("ok", `Boundaries given on all four sides: E ${b.East}, W ${b.West}, N ${b.North}, S ${b.South}.`) : add("warn", `Only ${nb} of 4 boundaries found. Check the schedule.`);
  const places = uniq([...flat.matchAll(/(?:executed|written|signed) at\s+([A-Z][a-z]+)/g)].map(m => m[1]));
  if (places.length > 1) add("warn", `The deed names more than one place of execution: ${places.join(" and ")}. Get it corrected.`);
  /conver/i.test(flat) ? add("ok", "Refers to the land conversion.") : add("warn", "No reference to the land conversion order. Ask for it to be cited.");
  /approv/i.test(flat) ? add("ok", "Refers to the layout approval.") : add("warn", "No reference to the layout approval.");
  /release/i.test(flat) ? add("ok", "Refers to the site release.") : add("warn", "No reference to the site release order.");
  /free from (all )?(kinds of )?encumbrance/i.test(flat) ? add("ok", "Seller says it's free from encumbrances.") : add("warn", "No 'free from encumbrances' statement.");
  /indemni/i.test(flat) ? add("ok", "Seller gives an indemnity.") : add("warn", "No indemnity from the seller for title defects.");
  const kStrong = /(shall|will|undertake|agrees?)[^.]{0,60}(khata|katha)[^.]{0,40}transfer|(shall|will|undertake|agrees?)[^.]{0,100}(sign|cooperat|assist|help)[^.]{0,100}(khata|katha)|(khata|katha)[^.]{0,100}(shall|will)[^.]{0,60}(sign|cooperat|assist)/i.test(flat);
  const kWeak = /no objection[\s\S]{0,120}(khata|katha)|(khata|katha)[\s\S]{0,120}no objection/i.test(flat);
  kStrong ? add("ok", "Seller must sign or cooperate for the khata transfer.") : kWeak ? add("warn", "Seller only says 'no objection' to the khata transfer. That doesn't oblige them to sign the papers. Add a clause that they will sign and cooperate within a fixed time.") : add("warn", "No clause making the seller help transfer the khata.");
  /witness/i.test(flat) ? add("ok", "Has a witnesses section.") : add("warn", "No witnesses found.");
  if (f.regNo) add("info", `Document number on the deed: ${f.regNo}. Check it in the EC.`);
  if (p.f.survey) { const sys = [...flat.matchAll(/sy\.?\s*no\.?\s*([\d\/*]+)/gi)].map(m => m[1]); if (sys.length && !sys.some(x => syMatch(x, p.f.survey))) add("bad", `Survey numbers in the deed (${uniq(sys).join(", ")}) don't include ${p.f.survey}.`); }
  if (p.f.site && f.site && +p.f.site !== +f.site) add("bad", `Deed is for site ${f.site}, not site ${p.f.site}.`);
  return { f, checks: C };
}
function uniq(a) { return [...new Set(a.map(x => x.trim()))].filter(Boolean); }
function extract(t, p, ocr) {
  const sy = uniq([...t.matchAll(/(?:sy\.?\s*no\.?|survey\s*(?:no\.?|number)|s\.\s*no\.?|ಸರ್ವೆ\s*ನಂ\.?|ಸರ್ವೇ\s*ನಂ\.?|ಸ\.\s*ನಂ\.?|ಸರ್ವೆ\s*ನಂಬರ್)\s*[:\-]?\s*(\d+\s*(?:\/+\s*[0-9A-Za-z*]+){0,3})/gi)].map(m => m[1].replace(/\s/g, "").replace(/\/\//g, "/*/"))).slice(0, 8);
  const pid = uniq(t.match(/\b\d{15,21}\b/g) || []).slice(0, 5);
  const area = uniq([...t.matchAll(/(\d[\d,]*\.?\d*)\s*(?:sq\.?\s*m(?:trs?|eters?|etres?)?\b|square\s*met)/gi)].map(m => m[1].replace(/,/g, ""))).slice(0, 6);
  const docno = uniq(t.match(/\b[A-Z]{2,5}-\d{1,2}-\d{3,6}-\d{4}-\d{2}\b/g) || []).slice(0, 10);
  const dates = uniq(t.match(/\b\d{2}[-\/.]\d{2}[-\/.]\d{4}\b/g) || []);
  const amts = uniq([...t.matchAll(/(?:rs\.?|₹|inr)\s*([\d,]{4,}(?:\.\d+)?)/gi)].map(m => m[1])).slice(0, 8);
  const STOP = /^(RECORD|RECORDS|RIGHTS|TENANCY|CROPS|FORM|DISTRICT|TALUK|HOBLI|VILLAGE|SURVEY|NUMBER|GOVERNMENT|KARNATAKA|OF|AND|THE|LAND|DETAILS|DATE|TOTAL|EXTENT|OWNER|NAME|FATHER|LATE|SRI|SMT|SHRI|MR|MRS|PLOT|SITE|NO|ENCUMBRANCE|CERTIFICATE|SALE|DEED|AREA|ROAD|WEST|EAST|NORTH|SOUTH|SUB|REGISTRAR|OFFICE|PROPERTY|DEPARTMENT|REVENUE|STAMPS|REGISTRATION|DOCUMENT|PAGE|SPECIMEN|COPY|NOT|FOR|LEGAL|USE|KALABURAGI|GULBARGA|BENGALURU|BANGALORE|URBAN|RURAL|LAYOUT|APPROVAL|AUTHORITY|DEVELOPMENT|PANCHAYAT|GRAM)$/;
  const people = uniq([...t.matchAll(/\b([A-Z][A-Z.]{2,}(?:\s+[A-Z][A-Z.]{1,}){1,3})\b/g)].map(m => m[1].split(/\s+/).filter(w => !STOP.test(w.replace(/\./g, ""))).join(" ")).filter(n => n.split(" ").length >= 2)).slice(0, 6);
  const toks = t.split(/\s+/).filter(Boolean), good = toks.filter(w => /^[A-Za-z]{3,}[.,:]?$|^[\u0C80-\u0CFF]{3,}[.,:]?$|^\d[\d\/.,:-]*$/.test(w)).length;
  const unclear = !!ocr && toks.length > 20 && good / toks.length < 0.45;
  const flags = [];
  const low = t.toLowerCase();
  [["ಅಡಮಾನ", "mentions a mortgage (ಅಡಮಾನ)"], ["ಸಾಲ", "mentions a loan (ಸಾಲ)"], ["ನ್ಯಾಯಾಲಯ", "mentions a court (ನ್ಯಾಯಾಲಯ)"], ["ತಕರಾರು", "mentions an objection (ತಕರಾರು)"], ["mortgage", "mentions a mortgage"], ["attachment", "mentions an attachment"], ["court", "mentions a court"], ["injunction", "mentions an injunction"], ["lis pendens", "mentions lis pendens"], ["agreement of sale", "mentions an agreement of sale"], ["power of attorney", "mentions a power of attorney"], ["loan", "mentions a loan"]].forEach(([k, m]) => { if (low.includes(k)) flags.push(m); });
  let sellerSeen = null;
  if (p.f.seller) { const toks = nameTokens(p.f.seller); sellerSeen = toks.length && toks.every(x => low.includes(x)); }
  const pick = { owner: unclear ? "" : (people[0] || ""), survey: sy[0] || "", pid: pid[0] || "", extent: area[0] || "", ref: docno[0] || "", flags };
  const chips = (k, arr, lbl) => arr.length ? `<div class="small"><b>${lbl}</b><div class="chips">${arr.map((v, i) => `<button class="chip" data-set="${k}|${esc(v)}" ${i === 0 ? 'style="outline:2px solid var(--acc)"' : ""}>${esc(v)}</button>`).join("")}</div></div>` : "";
  const html = (unclear ? `<div class="small" style="color:var(--bad)">⚠️ The text looks unclear. Retake the photo straight on, in good light, with the page filling the frame. Photos of a screen read badly: download the PDF instead.</div>` : "") + chips("owner", people, "Names (tap the owner)") + chips("survey", sy, "Survey numbers") + chips("pid", pid, "Property IDs") + chips("extent", area, "Areas (sq m)") + chips("ref", docno, "Document numbers") +
    (dates.length ? `<div class="small"><b>Dates</b> ${dates.slice(0, 12).map(esc).join(", ")}${dates.length > 12 ? " …" : ""}</div>` : "") +
    (amts.length ? `<div class="small"><b>Amounts</b> ${amts.map(a => "₹" + esc(a)).join(", ")}</div>` : "") +
    (sellerSeen === true ? `<div class="small">✅ Seller's name appears in the text</div>` : sellerSeen === false ? `<div class="small">⚠️ Seller's name not found in the text (may be in Kannada)</div>` : "") +
    (flags.length ? `<div class="small">⚠️ Words to look at: ${flags.map(esc).join(", ")}</div>` : "") +
    (/ecc number|encumbrance/i.test(t) && dates.length ? `<div class="small muted">Tip: copy the EC's "from" and "to" dates into Details.</div>` : "");
  return { html: html || `<p class="small muted">No survey numbers, IDs or areas recognised.</p>`, pick, unclear };
}

// ---------- steps ----------
function vSteps() {
  const p = plot();
  app.innerHTML = `<h1>Steps</h1><p class="muted small">Twelve stages, in the order most buyers do them. Only steps that apply to ${esc(AREAS.find(a => a.id === p.area)?.name)} and "${esc(KINDS.find(k => k.id === p.kind)?.name)}" are shown.</p>` +
    STAGES.map(st => { const its = stageItems(st, p); if (!its.length) return "";
      const d = its.filter(it => p.st[st.id + "." + it.id]).length, b = its.filter(it => p.st[st.id + "." + it.id] === "bad").length;
      return `<div class="card"><a class="stage" href="#stage/${st.id}"><span class="ic">${st.icon}</span><div class="grow"><b>${esc(st.title)}</b><div class="prog"><i style="width:${Math.round(d * 100 / its.length)}%"></i></div><span class="small muted">${d} of ${its.length}</span> ${b ? `<span class="pill p-bad">${b} problem${b > 1 ? "s" : ""}</span>` : ""}</div><span>›</span></a></div>`; }).join("");
}
function vStage(id) {
  const p = plot(), st = STAGES.find(s => s.id === id) || STAGES[0], its = stageItems(st, p);
  const idx = STAGES.indexOf(st), nx = STAGES.slice(idx + 1).find(s => stageItems(s, p).length);
  app.innerHTML = `<h1>${st.icon} ${esc(st.title)}</h1><p class="muted">${esc(st.why)}</p><div class="card">` +
    its.map(it => { const k = st.id + "." + it.id, v = p.st[k] || "";
      return `<div class="item" data-k="${k}"><div class="t">${esc(it.t)}</div><div class="how">${esc(it.how)}${it.verify ? ' <span class="vf">Reported rule or practice: confirm with your advocate or the official site.</span>' : ""}</div>
      ${it.link ? `<div class="small" style="margin-bottom:8px">${linkHtml(it.link)}</div>` : ""}
      <div class="seg">${[["ok", "✓ Done, OK"], ["bad", "⚠ Problem"], ["na", "N/A"]].map(([val, l]) => `<button data-v="${val}" class="${v === val ? "on" : ""}">${l}</button>`).join("")}</div>
      <textarea class="note" placeholder="Notes: what you saw, document no., date">${esc(p.notes[k] || "")}</textarea></div>`; }).join("") +
    `</div><div class="btns">${nx ? `<a class="btn pri" href="#stage/${nx.id}">Next: ${esc(nx.title)} ›</a>` : `<a class="btn pri" href="#report">See the report</a>`}<a class="btn" href="#steps">All steps</a></div>`;
  app.querySelectorAll(".item").forEach(el => {
    const k = el.dataset.k;
    el.querySelectorAll(".seg button").forEach(b => b.onclick = () => { p.st[k] = p.st[k] === b.dataset.v ? "" : b.dataset.v; if (!p.st[k]) delete p.st[k]; save(); el.querySelectorAll(".seg button").forEach(x => x.classList.toggle("on", p.st[k] === x.dataset.v)); });
    $(".note", el).oninput = e => { p.notes[k] = e.target.value; save(); };
  });
}

// ---------- websites with what to type ----------
function kv(label, val) { return val ? `<div class="kv"><span class="muted">${esc(label)}</span> <code>${esc(val)}</code> <button class="chip" data-copy="${esc(val)}">Copy</button></div>` : ""; }
function vSites() {
  const p = plot(), f = p.f;
  const loc = [f.district, f.taluk, f.hobli, f.village].filter(Boolean).join(" › ");
  const owners = uniq([f.seller, f.developer, ...(p.docs || []).map(d => d.owner)].filter(Boolean));
  const today = new Date(), from30 = new Date(today.getFullYear() - 30, 0, 1);
  const sy = String(f.survey || ""), base = sy.split("/")[0], hissa = sy.split("/").slice(1).join("/");
  const blocks = [
    ["rdgis", "Owners, mutations, revenue court cases and land conversion for the survey number, all on one map.", [["Village", loc], ["Survey no.", base], ["Hissa", hissa]], "In the left panel, open Owners, RTC, Mutation, Revenue court cases (should be 0) and Land conversion details. Print each to PDF."],
    ["rtcView", "Current and past-year RTCs.", [["Place", loc], ["Survey no.", base], ["Hissa", hissa]], "Choose the year to see older RTCs too."],
    ["mutStatus", "Is any mutation pending or objected?", [["Place", loc], ["Survey no.", sy]], ""],
    ["ecSearch", "Encumbrance certificate: sales, mortgages and agreements.", [["Place", loc], ["Survey and hissa", sy], ["Property number", f.pid], ["Suggested from date", from30.toISOString().slice(0, 10)], ["To date", today.toISOString().slice(0, 10)]], "Choose Non-Agricultural for a converted site. Read every entry, then enter the EC dates in Details."],
    ["kaveri", "Guidance value, fee calculator, certified copies, registration.", [["Place", loc]], "Use 'Guideline Value' and the fee calculator, then enter the guidance value in Details."],
    ...(p.area === "blr" ? [["eaasthiBlr", "e-Khata status of the seller's property.", [["ePID", f.pid]], "Log in with mobile OTP. Confirm final e-Khata and A/B status."], ["btoa", "If it's B-Khata: can it convert?", [["ePID", f.pid]], ""]] : []),
    ...(p.area === "gp" ? [["eswathu", "Village khata (Form 9 / 11A) and mutation tab.", [["Property ID", f.pid]], "Search Your Property, then read owner details and the mutation tab. The Form 9 PDF password is the property ID."]] : []),
    ...(p.area === "klb" ? [["eaasthi", "City khata.", [["Property no.", f.pid]], "If not online, ask the Mahanagara Palike for the khata extract."]] : []),
    ["ecourts", "Civil cases by party name, in the district and taluk courts.", owners.map(o => ["Party name", o]).concat([["District", f.district]]), "Search each name, and the earlier owners from the title chain."],
    ["cersai", "Mortgages registered by banks.", [["Survey no.", sy], ["Property ID", f.pid]], "Search by asset details."],
    ...(p.kind === "layout" ? [["rera", "Is the layout registered?", [["Project", f.layoutName], ["Promoter", f.developer || f.seller], ["RERA no.", f.reraNo], ["District", f.district]], ""]] : []),
    ["mojini", "Survey sketches, hissa and 11E.", [["Survey no.", sy]], ""],
    ["recordRoom", "Old scanned revenue records.", [["Survey no.", sy]], "Needs a login with eKYC."],
    ["dishaank", "See the survey number on the map at the site.", [["Survey no.", base]], "Open it while standing on the plot."]
  ];
  app.innerHTML = `<h1>Websites to check</h1><p class="muted small">Each official site with what to type, taken from your details. Fill in Details first for best results. Government sites use captchas and logins, so these checks are done by you; tick them off in Steps afterwards.</p>` +
    blocks.map(([k, why, vals, tip]) => `<div class="card"><h3>${linkHtml(k)}</h3><p class="small muted">${esc(why)}</p>${vals.map(v => kv(v[0], v[1])).join("")}${tip ? `<p class="small">${esc(tip)}</p>` : ""}</div>`).join("");
  app.querySelectorAll("[data-copy]").forEach(b => b.onclick = () => { navigator.clipboard?.writeText(b.dataset.copy).then(() => toast("Copied"), () => toast("Copy not allowed here")); });
}

// ---------- costs ----------
function vCost() {
  const p = plot(), f = p.f; p.cost = p.cost || Object.assign({ adv: "", survey: "", other: "" }, DEFAULT_RATES);
  const c = p.cost;
  const draw = () => {
    const price = num(f.price) || 0, gv = (num(f.gv) || 0) * (num(f.extent) || 0), base = Math.max(price, gv);
    const duty = base * (num(c.duty) || 0) / 100, cess = duty * (num(c.cessPctOfDuty) || 0) / 100, reg = base * (num(c.reg) || 0) / 100;
    const extra = (num(c.adv) || 0) + (num(c.survey) || 0) + (num(c.other) || 0);
    const paid = (p.pays || []).reduce((a, x) => a + (num(x.amt) || 0), 0);
    $("#costOut").innerHTML = `<table><tr><td>Price</td><td class="n">${inr(price)}</td></tr>
    <tr><td>Guidance value × area</td><td class="n">${gv ? inr(gv) : "enter in Details"}</td></tr>
    <tr><td>Duty is charged on</td><td class="n">${inr(base)}</td></tr>
    <tr><td>Stamp duty (${c.duty}%)</td><td class="n">${inr(duty)}</td></tr>
    <tr><td>Cess (${c.cessPctOfDuty}% of duty)</td><td class="n">${inr(cess)}</td></tr>
    <tr><td>Registration fee (${c.reg}%)</td><td class="n">${inr(reg)}</td></tr>
    <tr><td>Advocate, surveyor, other</td><td class="n">${inr(extra)}</td></tr>
    <tr class="tot"><td>Total cost</td><td class="n">${inr(price + duty + cess + reg + extra)}</td></tr>
    <tr><td>Paid so far</td><td class="n">${inr(paid)}</td></tr><tr><td>Still to pay the seller</td><td class="n">${inr(Math.max(price - paid, 0))}</td></tr></table>
    ${price >= 5e6 ? `<p class="small">TDS: 1% of price is about ${inr(price * 0.01)}, deducted from the seller's payment.</p>` : ""}`;
  };
  app.innerHTML = `<h1>Costs</h1><div class="card"><p class="small vf">${esc(RATES_NOTE)}</p>${linkHtml("kaveri")}
  <div class="fgrid" style="margin-top:10px">${[["duty", "Stamp duty %"], ["reg", "Registration fee %"], ["cessPctOfDuty", "Cess, % of stamp duty"], ["adv", "Advocate fee ₹"], ["survey", "Surveyor ₹"], ["other", "Other ₹"]].map(([k, l]) => `<label class="f"><span>${l}</span><input inputmode="decimal" data-c="${k}" value="${esc(c[k])}"></label>`).join("")}</div></div>
  <div class="card" id="costOut"></div><p class="small muted">Price, area and guidance value come from Details.</p>`;
  app.querySelectorAll("[data-c]").forEach(el => el.oninput = () => { c[el.dataset.c] = el.value; save(); draw(); });
  draw();
}

// ---------- report ----------
function reportText(p) {
  const f = p.f, v = verdict(p), pr = progress(p), ch = autoChecks(p);
  const L = [];
  L.push(`PLOT CHECK REPORT: ${p.name}`, `${AREAS.find(a => a.id === p.area)?.name} · ${KINDS.find(k => k.id === p.kind)?.name}`, `Made ${new Date().toLocaleDateString("en-IN")}`, "");
  L.push(`VERDICT: ${v.t}. ${v.d}`, `Steps: ${pr.done} of ${pr.tot} done, ${pr.bad} problems`, "");
  L.push("DETAILS");
  FIELDS.forEach(([, fs]) => fs.forEach(([k, l]) => { if (f[k]) L.push(`- ${l}: ${f[k]}`); }));
  L.push("", "AUTOMATIC CHECKS");
  ch.forEach(c => L.push(`[${c.lvl.toUpperCase()}] ${c.title}: ${c.detail}`));
  L.push("", "STEPS");
  STAGES.forEach(st => { const its = stageItems(st, p); if (!its.length) return; L.push(`${st.title}`);
    its.forEach(it => { const k = st.id + "." + it.id, s = p.st[k]; L.push(`  ${s === "ok" ? "[OK]" : s === "bad" ? "[PROBLEM]" : s === "na" ? "[N/A]" : "[ ]"} ${it.t}${p.notes[k] ? " — " + p.notes[k] : ""}`); }); });
  if ((p.chain || []).length) { L.push("", "TITLE CHAIN"); p.chain.slice().sort((a, b) => (a.date || "").localeCompare(b.date || "")).forEach(c => L.push(`- ${c.date || "?"}: ${c.from || "?"} to ${c.to || "?"} by ${c.how || "?"}${c.ref ? ", doc " + c.ref : ""}${c.mr ? ", " + c.mr : ""}`)); }
  if ((p.docs || []).length) { L.push("", "DOCUMENTS"); p.docs.forEach(d => L.push(`- ${docName(d.type)}${d.ref ? " " + d.ref : ""}${d.date ? ", " + d.date : ""}${d.owner ? ", owner " + d.owner : ""}${d.survey ? ", Sy " + d.survey : ""}${d.extent ? ", " + d.extent + " sq m" : ""}`)); }
  L.push("", "This is a checklist, not a legal title opinion. Get a written opinion from a licensed advocate.");
  return L.join("\n");
}
function vReport() {
  const p = plot(), t = reportText(p);
  app.innerHTML = `<h1>Report</h1><p class="muted small">Share it with your advocate or family, or paste it into Claude with your documents for a deeper review. It contains the details you entered, so share it only with people you trust.</p>
  <div class="btns"><button class="btn pri" id="share">Share</button><button class="btn" id="copy">Copy</button><button class="btn" id="print">Print / PDF</button></div><pre class="rep">${esc(t)}</pre>`;
  $("#copy").onclick = () => navigator.clipboard?.writeText(t).then(() => toast("Copied"), () => toast("Copy not allowed here"));
  $("#share").onclick = () => navigator.share ? navigator.share({ title: "Plot Check: " + p.name, text: t }).catch(() => {}) : navigator.clipboard?.writeText(t).then(() => toast("Copied (sharing not available here)"));
  $("#print").onclick = () => window.print();
}

// ---------- general pages ----------
function vPortals() {
  app.innerHTML = `<h1>Official websites</h1><p class="muted small">Karnataka government portals used in the steps. Bookmark the ones you use.</p><div class="card"><ul class="chk">` +
    Object.keys(LINKS).map(k => `<li><span class="ico">🔗</span><div class="grow">${linkHtml(k)}</div></li>`).join("") + `</ul></div>`;
}
function vFlags() {
  app.innerHTML = `<h1>Red flags</h1><p class="muted">If you see any of these, slow down and get your advocate's view before paying anything more.</p><div class="card"><ul class="chk">` +
    RED_FLAGS.map(r => `<li><span class="ico">🚩</span><div>${esc(r)}</div></li>`).join("") + `</ul></div>`;
}
function vAbout() {
  app.innerHTML = `<h1>About Plot Check</h1>
  <p>A step-by-step checklist for buying a residential plot in Karnataka: Bengaluru, Kalaburagi city, and village layouts under a Gram Panchayat. It compares the details you enter, reads text PDFs on your device, and points you to the official website for each check.</p>
  <p><b>It is not legal advice</b> and can't see government records itself. Rules, fees and websites change. Steps marked "confirm" are reported rules or common practice. Always get a written title opinion from a licensed local advocate.</p>
  <p><b>Privacy:</b> everything stays in this browser on this device. Nothing is uploaded. Clearing browser data deletes it, so back up from the ⋯ menu.</p>
  <h2>Sources</h2><div class="card"><ul class="chk">${SOURCES.map(([l, u]) => `<li><span class="ico">📰</span><a href="${u}" target="_blank" rel="noopener">${esc(l)} ↗</a></li>`).join("")}</ul></div>
  <p class="small muted">PDF reading uses PDF.js (Apache 2.0, Mozilla). Photo and scan reading uses Tesseract.js (Apache 2.0) with English and Kannada data. Version 1.3, December 2026.</p>`;
}

// ---------- install ----------
let deferredInstall = null;
window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); deferredInstall = e; render(); });
window.addEventListener("appinstalled", () => { deferredInstall = null; toast("Installed"); render(); });
function installCard() {
  if (window.matchMedia("(display-mode: standalone)").matches || navigator.standalone) return "";
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  return `<div class="card"><h3>📲 Install Plot Check</h3><p class="small muted">${deferredInstall ? "Add it to your home screen or desktop. It works offline." : ios ? "In Safari, tap Share, then 'Add to Home Screen'." : "In Chrome or Edge, open the browser menu and choose 'Install app' or 'Add to Home screen'."}</p>${deferredInstall ? '<button class="btn pri" id="installBtn">Install</button>' : ""}</div>`;
}
document.addEventListener("click", e => { if (e.target.id === "installBtn" && deferredInstall) { deferredInstall.prompt(); deferredInstall.userChoice.finally(() => { deferredInstall = null; render(); }); } });

window._pc = { analyzeDeed, guessType, extract, normDigits };
// ---------- start ----------
if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) navigator.serviceWorker.register("sw.js").catch(() => {});
if (!location.hash) location.hash = S.cur && plot() ? "plot" : "home"; else render();
})();
