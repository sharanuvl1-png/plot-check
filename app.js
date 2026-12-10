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
function normSy(s) { return String(s || "").toLowerCase().replace(/survey|sy|no|number|[\s.:]/g, "").replace(/\\/g, "/").replace(/^\/+|\/+$/g, ""); }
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
    if (["sale", "gift", "release", "partition"].includes(c.how) && !c.ref) out.push({ lvl: "warn", title: `No document number for the ${c.how} of ${fmtD(c.date)}`, detail: "Every sale, gift, release or partition should be a registered document. Note its number and check it in the EC.", stage: "title" });
    if (c.how === "inheritance") out.push({ lvl: "info", title: `Inheritance on ${fmtD(c.date)}`, detail: "Match the legal-heir certificate and family tree. All heirs must sign the next sale or give a registered release.", stage: "title" });
    if (!c.mr) out.push({ lvl: "warn", title: `No mutation noted for ${fmtD(c.date)}`, detail: "Each change should show as a mutation (MR) in the RTC or khata.", stage: "land" });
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
  return `<div class="ring" title="Readiness score"><svg viewBox="0 0 64 64" width="64" height="64" aria-hidden="true"><circle cx="32" cy="32" r="26" fill="none" stroke="var(--line)" stroke-width="7"/><circle cx="32" cy="32" r="26" fill="none" stroke="${col}" stroke-width="7" stroke-linecap="round" stroke-dasharray="${(sc / 100 * c).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 32 32)"/></svg><span>${sc}</span><small>ready</small></div>`;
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

// ---------- routing ----------
const TABS = [["plot", "Summary"], ["details", "Details"], ["docs", "Documents"], ["chain", "Title chain"], ["steps", "Steps"], ["sites", "Websites"], ["cost", "Costs"], ["report", "Report"]];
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
  if (inPlot) $("#tabs").innerHTML = TABS.map(t => `<a href="#${t[0]}" class="${(r === t[0] || (r === "stage" && t[0] === "steps")) ? "on" : ""}">${t[1]}</a>`).join("");
  const V = { home: vHome, new: vNew, plot: vPlot, details: vDetails, docs: vDocs, chain: vChain, steps: vSteps, stage: vStage, sites: vSites, cost: vCost, report: vReport, portals: vPortals, flags: vFlags, about: vAbout }[r] || vHome;
  if (inPlot || ["home", "new", "portals", "flags", "about"].includes(r)) V(a); else vHome();
  window.scrollTo(0, 0);
  const on = $("#tabs a.on"); if (on) on.scrollIntoView({ inline: "center", block: "nearest" });
}
$("#back").onclick = () => { const r = location.hash.slice(1).split("/")[0]; go(r === "stage" ? "steps" : (TABS.some(t => t[0] === r) && r !== "plot") ? "plot" : "home"); };
$("#menuBtn").onclick = e => { e.stopPropagation(); $("#menu").hidden = !$("#menu").hidden; };
document.addEventListener("click", e => { if (!e.target.closest("#menu")) $("#menu").hidden = true; });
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
    return `<div class="card"><a class="stage" href="#plot" data-open="${p.id}"><span class="ic">📍</span><div class="grow"><h3>${esc(p.name || "Untitled plot")}</h3>
    <div class="small muted">${esc([AREAS.find(x => x.id === p.area)?.name, KINDS.find(x => x.id === p.kind)?.name].join(" · "))}</div>
    <div class="prog"><i style="width:${pr.pct}%"></i></div><span class="pill ${v.cls.replace("v-", "p-")}">${esc(v.t)}</span></div></a></div>`; }).join("");
  app.innerHTML = `
  <h1>Check a plot before you buy</h1>
  <p class="muted">Enter what you know and what the documents say. The app checks them against each other, tells you what's missing, and gives you the official website for every step, with what to type in.</p>
  <div class="btns"><a class="btn pri" href="#new">+ New plot</a>${S.plots.length ? "" : '<button class="btn" id="demo">Try a sample plot</button>'}<a class="btn" href="#portals">Official websites</a><a class="btn" href="#flags">Red flags</a></div>
  ${list || `<div class="card empty"><p><b>No plots yet.</b></p><p class="muted">Start with the plot you are thinking of buying.</p></div>`}
  ${installCard()}
  <div class="card"><h3>⚖️ Let Claude do the lookups</h3><p class="small muted">In Claude, say "run a property check" with the village, survey number and your documents folder. Claude opens these official sites in your browser (you do the logins and captchas), reads the results and your documents, and gives you a lawyer-style report plus a file you restore here (⋯ › Restore a backup). Still get a licensed advocate's sign-off before you pay.</p></div>
  <p class="small muted">Everything stays on this phone or computer. Use "Back up my data" in the ⋯ menu to keep a copy. This app is a checklist, not legal advice.</p>`;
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
function vNew() {
  app.innerHTML = `<h1>New plot</h1>
  <label class="f"><span>A name for this plot</span><input id="nName" placeholder="e.g. Site 12, Kusnoor layout"></label>
  <p><b>Where is it?</b></p><div class="choice">${AREAS.map((a, i) => `<label><input type="radio" name="area" value="${a.id}" ${i === 0 ? "checked" : ""}><div><b>${a.name}</b><small>${a.sub}</small></div></label>`).join("")}</div>
  <p><b>What are you buying?</b></p><div class="choice">${KINDS.map((a, i) => `<label><input type="radio" name="kind" value="${a.id}" ${i === 0 ? "checked" : ""}><div><b>${a.name}</b><small>${a.sub}</small></div></label>`).join("")}</div>
  <div class="btns"><button class="btn pri" id="create">Create</button></div>`;
  $("#create").onclick = () => {
    const p = { id: uid(), name: $("#nName").value.trim() || "My plot", area: $("input[name=area]:checked").value, kind: $("input[name=kind]:checked").value, f: {}, docs: [], chain: [], pays: [], st: {}, notes: {}, created: Date.now() };
    S.plots.unshift(p); S.cur = p.id; save(); go("details");
  };
}
function vPlot() {
  const p = plot(), v = verdict(p), pr = progress(p), ch = autoChecks(p);
  const order = { bad: 0, warn: 1, info: 2, ok: 3 };
  ch.sort((a, b) => order[a.lvl] - order[b.lvl]);
  const ico = { bad: "⛔", warn: "⚠️", info: "ℹ️", ok: "✅" };
  const next = []; STAGES.some(st => stageItems(st, p).some(it => { if (!p.st[st.id + "." + it.id]) { next.push([st, it]); } return next.length >= 3; }));
  const sc = riskScore(p, ch, pr);
  app.innerHTML = `
  <div class="verdict ${v.cls}"><div class="row"><div class="grow"><b>${esc(v.t)}</b>${esc(v.d)}</div>${ring(sc)}</div></div>
  <div class="btns" style="margin-top:-4px"><button class="btn sm" id="speak">🔊 Read aloud</button><a class="btn sm" href="#docs/ask">📋 Ask the seller for documents</a></div>
  <div class="card"><div class="row"><div class="grow"><b>Steps checked</b><div class="prog"><i style="width:${pr.pct}%"></i></div><span class="small muted">${pr.done} of ${pr.tot} done${pr.bad ? `, ${pr.bad} problem${pr.bad > 1 ? "s" : ""}` : ""}</span></div><a class="btn sm" href="#steps">Open steps</a></div></div>
  ${next.length ? `<h2>Do next</h2><div class="card"><ul class="chk">${next.map(([st, it]) => `<li><span class="ico">${st.icon}</span><div class="grow"><a href="#stage/${st.id}">${esc(it.t)}</a>${it.link ? `<div class="small">${linkHtml(it.link)}</div>` : ""}</div></li>`).join("")}</ul></div>` : ""}
  <h2>Automatic checks</h2>
  <p class="small muted">Worked out from your details, documents and payments. Add more in Details and Documents to get more checks.</p>
  <div class="card"><ul class="chk">${ch.map(c => `<li><span class="ico">${ico[c.lvl]}</span><div class="grow"><b>${esc(c.title)}</b><div class="small muted">${esc(c.detail)}</div></div></li>`).join("") || "<li>Nothing to check yet. Fill in Details.</li>"}</ul></div>
  <div class="btns"><a class="btn" href="#details">Edit details</a><a class="btn" href="#docs">Add a document</a><a class="btn" href="#report">Report</a><button class="btn danger" id="del">Delete plot</button></div>`;
  $("#speak").onclick = () => speakSummary(p, v, ch);
  $("#del").onclick = () => { if (confirmBox(`Delete "${p.name}" from this device? This can't be undone unless you have a backup.`)) { S.plots = S.plots.filter(x => x !== p); S.cur = null; save(); go("home"); } };
}

const FIELDS = [
  ["Location", [["district", "District"], ["taluk", "Taluk"], ["hobli", "Hobli / town"], ["village", "Village"], ["survey", "Survey no. and hissa", "e.g. 192/4"], ["site", "Site / plot no."], ["pid", "Property ID / ePID", "", "numeric"], ["layoutName", "Layout or project name"]]],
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
function vAsk() {
  const p = plot(), L = askList(p);
  const txt = "Hello. Before we go ahead with the plot" + (p.f.site ? ` (site ${p.f.site})` : "") + ", please share copies of these documents for my advocate to check:\n" + L.map((x, i) => `${i + 1}. ${x}`).join("\n") + "\nThank you.";
  app.innerHTML = `<h1>Ask the seller</h1><p class="muted small">Send this list before you pay any advance. Tick each one as it arrives.</p>
  <div class="btns"><a class="btn pri" href="https://wa.me/?text=${encodeURIComponent(txt)}" target="_blank" rel="noopener">Send on WhatsApp</a><button class="btn" id="copyAsk">Copy</button><a class="btn" href="#docs">Back to documents</a></div>
  <div class="card"><ul class="chk">${L.map((x, i) => `<li><input type="checkbox" id="a${i}" ${p.asked && p.asked[i] ? "checked" : ""}><label for="a${i}" class="grow">${esc(x)}</label></li>`).join("")}</ul></div>`;
  $("#copyAsk").onclick = () => navigator.clipboard?.writeText(txt).then(() => toast("Copied"), () => toast("Copy not allowed here"));
  app.querySelectorAll("input[type=checkbox]").forEach(c => c.onchange = () => { p.asked = p.asked || {}; p.asked[c.id.slice(1)] = c.checked; save(); });
}
function vDocs(sub) {
  if (sub === "ask") return vAsk();
  const p = plot();
  app.innerHTML = `<h1>Documents</h1><div class="btns"><a class="btn sm" href="#docs/ask">📋 What to ask the seller for</a></div>
  <p class="muted small">For each document, note what it says: owner, survey number, area, property ID. The app compares them with your details and with each other. For a PDF with text (most downloads from Kaveri, Bhoomi and e-Swathu), tap "Read a PDF" and it fills what it can find. Files are read on this device only and are not uploaded or stored.</p>
  <div class="btns"><button class="btn pri" id="addDoc">+ Add document</button><label class="btn">📄 Read a PDF<input type="file" id="pdfIn" accept="application/pdf" hidden></label></div>
  <div id="scan"></div><div id="docList"></div>`;
  const draw = () => {
    $("#docList").innerHTML = (p.docs || []).map((d, i) => `<div class="card" data-i="${i}"><div class="row"><select data-dk="type" class="grow">${DOC_TYPES.map(t => `<option value="${t[0]}" ${d.type === t[0] ? "selected" : ""}>${t[1]}</option>`).join("")}</select><button class="btn sm danger" data-rm>Remove</button></div>
    <div class="fgrid" style="margin-top:8px">${[["owner", "Owner / seller named"], ["survey", "Survey no."], ["extent", "Area (sq m)"], ["pid", "Property ID"], ["date", "Document date", "date"], ["ref", "Doc / order no."]].map(([k, l, t]) => `<label class="f"><span>${l}</span><input data-dk="${k}" ${t ? `type="${t}"` : ""} value="${esc(d[k] || "")}"></label>`).join("")}</div>
    ${d.file ? `<div class="small muted">From file: ${esc(d.file)}</div>` : ""}
    ${(d.flags || []).length ? `<div class="small">${d.flags.map(x => `⚠️ ${esc(x)}`).join("<br>")}</div>` : ""}</div>`).join("") || `<div class="card empty muted">No documents yet.</div>`;
    $("#docList").querySelectorAll("[data-dk]").forEach(el => el.oninput = el.onchange = () => { p.docs[+el.closest("[data-i]").dataset.i][el.dataset.dk] = el.value.trim(); save(); });
    $("#docList").querySelectorAll("[data-rm]").forEach(b => b.onclick = () => { p.docs.splice(+b.closest("[data-i]").dataset.i, 1); save(); draw(); });
  };
  $("#addDoc").onclick = () => { (p.docs = p.docs || []).unshift({ type: "rtc" }); save(); draw(); };
  $("#pdfIn").onchange = e => { const f = e.target.files[0]; if (f) readPdf(f, p, draw); e.target.value = ""; };
  draw();
}
let pdfjs = null;
async function readPdf(file, p, draw) {
  const box = $("#scan");
  box.innerHTML = `<div class="card">Reading ${esc(file.name)}…</div>`;
  try {
    if (!pdfjs) { pdfjs = await import("./vendor/pdf.min.mjs"); pdfjs.GlobalWorkerOptions.workerSrc = new URL("vendor/pdf.worker.min.mjs", location.href).href; }
    const doc = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
    let text = ""; const n = Math.min(doc.numPages, 40);
    for (let i = 1; i <= n; i++) { const pg = await doc.getPage(i); const c = await pg.getTextContent(); text += c.items.map(x => x.str).join(" ") + "\n"; }
    const found = extract(text, p);
    if (text.replace(/\s/g, "").length < 40) { box.innerHTML = `<div class="card"><b>No text found in this PDF.</b><p class="small muted">It is probably a scan or photo. Type the key details by hand below.</p></div>`; return; }
    const type = guessType(text, file.name);
    box.innerHTML = `<div class="card"><b>Found in ${esc(file.name)}</b> <span class="pill p-info">${esc(docName(type))}?</span>
    ${found.html}
    <div class="btns"><button class="btn pri" id="useScan">Add as document</button><button class="btn" id="dropScan">Dismiss</button></div>
    <p class="small muted">Kannada text in some PDFs doesn't extract cleanly. Check every value against the document.</p></div>`;
    $("#dropScan").onclick = () => box.innerHTML = "";
    $("#useScan").onclick = () => { (p.docs = p.docs || []).unshift(Object.assign({ type, file: file.name }, found.pick)); save(); box.innerHTML = ""; draw(); toast("Added. Check the values."); };
    box.querySelectorAll("[data-set]").forEach(c => c.onclick = () => { const [k, v] = c.dataset.set.split("|"); found.pick[k] = v; box.querySelectorAll(`[data-set^="${k}|"]`).forEach(x => x.style.outline = ""); c.style.outline = "2px solid var(--acc)"; });
  } catch (err) {
    box.innerHTML = `<div class="card"><b>Couldn't read that PDF.</b><p class="small muted">${esc(err && err.message || err)}. It may be password protected. Type the details by hand.</p></div>`;
  }
}
function guessType(t, name) {
  const s = (t + " " + name).toLowerCase();
  if (/encumbrance|form\s*no\.?\s*1[56]\b|ecc number/.test(s)) return "ec";
  if (/record of rights|pahani|rtc/.test(s)) return "rtc";
  if (/e-?swathu|form\s*-?\s*(9|11a|11b)|e-?khata|e-?aasthi|khata/.test(s)) return "khata";
  if (/conversion|non.?agricultural|95\s*\(/.test(s)) return "conv";
  if (/layout|release of sites|urban development authority/.test(s)) return "layout";
  if (/sale deed|absolute sale|vendor|purchaser/.test(s)) return "deed";
  if (/tippan|akarband|atlas|sketch|form\s*10/.test(s)) return "sketch";
  return "other";
}
function uniq(a) { return [...new Set(a.map(x => x.trim()))].filter(Boolean); }
function extract(t, p) {
  const sy = uniq([...t.matchAll(/(?:sy\.?\s*no\.?|survey\s*(?:no\.?|number)|s\.\s*no\.?)\s*[:\-]?\s*(\d+\s*(?:\/\s*[0-9A-Za-z*]+){0,3})/gi)].map(m => m[1].replace(/\s/g, ""))).slice(0, 8);
  const pid = uniq(t.match(/\b\d{15,21}\b/g) || []).slice(0, 5);
  const area = uniq([...t.matchAll(/(\d[\d,]*\.?\d*)\s*(?:sq\.?\s*m(?:trs?|eters?|etres?)?\b|square\s*met)/gi)].map(m => m[1].replace(/,/g, ""))).slice(0, 6);
  const docno = uniq(t.match(/\b[A-Z]{2,5}-\d{1,2}-\d{3,6}-\d{4}-\d{2}\b/g) || []).slice(0, 10);
  const dates = uniq(t.match(/\b\d{2}[-\/.]\d{2}[-\/.]\d{4}\b/g) || []);
  const amts = uniq([...t.matchAll(/(?:rs\.?|₹|inr)\s*([\d,]{4,}(?:\.\d+)?)/gi)].map(m => m[1])).slice(0, 8);
  const flags = [];
  const low = t.toLowerCase();
  [["mortgage", "mentions a mortgage"], ["attachment", "mentions an attachment"], ["court", "mentions a court"], ["injunction", "mentions an injunction"], ["lis pendens", "mentions lis pendens"], ["agreement of sale", "mentions an agreement of sale"], ["power of attorney", "mentions a power of attorney"], ["loan", "mentions a loan"]].forEach(([k, m]) => { if (low.includes(k)) flags.push(m); });
  let sellerSeen = null;
  if (p.f.seller) { const toks = nameTokens(p.f.seller); sellerSeen = toks.length && toks.every(x => low.includes(x)); }
  const pick = { survey: sy[0] || "", pid: pid[0] || "", extent: area[0] || "", ref: docno[0] || "", flags };
  const chips = (k, arr, lbl) => arr.length ? `<div class="small"><b>${lbl}</b><div class="chips">${arr.map((v, i) => `<button class="chip" data-set="${k}|${esc(v)}" ${i === 0 ? 'style="outline:2px solid var(--acc)"' : ""}>${esc(v)}</button>`).join("")}</div></div>` : "";
  const html = chips("survey", sy, "Survey numbers") + chips("pid", pid, "Property IDs") + chips("extent", area, "Areas (sq m)") + chips("ref", docno, "Document numbers") +
    (dates.length ? `<div class="small"><b>Dates</b> ${dates.slice(0, 12).map(esc).join(", ")}${dates.length > 12 ? " …" : ""}</div>` : "") +
    (amts.length ? `<div class="small"><b>Amounts</b> ${amts.map(a => "₹" + esc(a)).join(", ")}</div>` : "") +
    (sellerSeen === true ? `<div class="small">✅ Seller's name appears in the text</div>` : sellerSeen === false ? `<div class="small">⚠️ Seller's name not found in the text (may be in Kannada)</div>` : "") +
    (flags.length ? `<div class="small">⚠️ Words to look at: ${flags.map(esc).join(", ")}</div>` : "") +
    (/ecc number|encumbrance/i.test(t) && dates.length ? `<div class="small muted">Tip: copy the EC's "from" and "to" dates into Details.</div>` : "");
  return { html: html || `<p class="small muted">No survey numbers, IDs or areas recognised.</p>`, pick };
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
  <p class="small muted">PDF reading uses PDF.js (Apache 2.0, Mozilla). Version 1.0, December 2026.</p>`;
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

// ---------- start ----------
if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) navigator.serviceWorker.register("sw.js").catch(() => {});
if (!location.hash) location.hash = S.cur && plot() ? "plot" : "home"; else render();
})();
