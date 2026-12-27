// GitHub sync for all the apps at once: the status line in settings, and what it opens (#sync, #disconnect).
// Nothing here is needed to use an app: each one still connects and disconnects by itself, and this page shows the result.
//
// Connecting puts a token where an app looks for it, "<repo>.gist.token". The app does the rest when it next opens:
// it syncs. If there is something here that the gist doesn't have, this page asks first which to keep (connect.js, which the apps use too).
// "disconnect all" also sets aside everything the apps keep in this browser, tokens included, so they start empty and
// nothing done in them afterwards can reach your gists. Connecting again clears that and puts yours back as it was.
// It all stays on this device, under AWAY: { since, code, keys: { every key that isn't the launchpad's own }, back: [repo] }.
// back: apps that were connected in the app itself since. They have brought their own part back (connect.js), so they are left alone.
// The code keeps a child from connecting again; it is not a lock. Anyone who can read this browser's storage can read it.
(function () {
  const AWAY = "launchpad.away.v1", OWN = "launchpad.";
  // What an app forgets when it is disconnected, the same as in its own settings. Its progress stays.
  const LINK = [".repo.token", ".repo.name", ".repo.moved", ".trouble", ".gist.token", ".gist.id", ".synced", ".lastSync", ".share.id", ".share.prefs"];
  const line = document.getElementById("status");
  const pages = { "#sync": document.getElementById("sync"), "#disconnect": document.getElementById("disconnect") };
  const STAY = {}, { away, askGitHub, look, settle } = Connect;
  let problem = "", typed = "", busy = false;   // typed: what was in the box, kept when the page is drawn again
  let asking = null;   // what look() found, while the page asks what to do with progress that is only here

  // Every app that has something to save.
  const apps = () => [...document.querySelectorAll("#groups a")].map(a => ({
    repo: decodeURIComponent(a.getAttribute("href")).replace(/\//g, ""), name: a.querySelector("b").firstChild.textContent })).filter(a => !Connect.NO_SYNC.includes(a.repo));
  const tokenOf = repo => localStorage.getItem(repo + ".gist.token");
  const own = app => Connect.OWN_REPOSITORY.includes(app.repo);   // connects only in the app itself, with a token for a repository
  const on = app => !!(own(app) && localStorage.getItem(app.repo + ".repo.token") || tokenOf(app.repo));
  const appKeys = () => Object.keys(localStorage).filter(k => !k.startsWith(OWN));

  // ---- What the buttons do ----
  // Asks first if an app has something here that its gist doesn't.
  async function connect(list) {
    const known = [...new Set(apps().map(a => tokenOf(a.repo)).filter(Boolean))];
    const plan = await look(list.map(a => a.repo), known.length && !typed ? known : [typed]);
    if (plan.found.some(f => f.differs)) { asking = plan; return STAY; }
    await settle(plan);
  }

  const disconnect = app => LINK.forEach(end => localStorage.removeItem(app.repo + end));

  function setAside(code) {
    if (away()) return;   // done already, in another tab: what is there now isn't yours
    const keys = {};
    for (const k of appKeys()) keys[k] = localStorage.getItem(k);
    const all = JSON.stringify({ since: new Date().toISOString(), code, keys });
    try { localStorage.setItem(AWAY, all); } catch (e) {}
    // Only once the copy is known to be there does anything go.
    if (localStorage.getItem(AWAY) !== all) {
      localStorage.removeItem(AWAY);
      throw new Error("there's no room on this device to set your progress aside. nothing has changed.");
    }
    Object.keys(keys).forEach(k => localStorage.removeItem(k));
  }

  // The copy goes last, so if anything stops this halfway, doing it again finishes it.
  function bringBack(token) {
    const { keys, back = [] } = away();
    appKeys().filter(k => !back.some(repo => k.startsWith(repo + "."))).forEach(k => localStorage.removeItem(k));
    for (const k in keys) localStorage.setItem(k, token && k.endsWith(".gist.token") && keys[k] ? token : keys[k]);
    localStorage.removeItem(AWAY);
  }

  async function accountOf(token) {
    let res;
    try { res = await fetch("https://api.github.com/user", { cache: "no-store", headers: { Authorization: "Bearer " + token, Accept: "application/vnd.github+json" } }); }
    catch (e) { throw new Error("couldn't reach github. check you're online and try again."); }
    return res.ok ? (await res.json()).login : "";
  }

  // With a code set, it takes the code or a GitHub token that is yours: one of those set aside, or a new one of the same GitHub account.
  async function connectAgain() {
    const { code, keys, back = [] } = away();
    if (!code || typed === code) return bringBack();
    if (typed.length < 20) throw new Error(typed ? "that isn't the code." : "type your code first.");
    const values = end => [...Object.keys(keys).filter(k => k.endsWith(end)).map(k => keys[k]), ...back.map(repo => localStorage.getItem(repo + end))].filter(Boolean);
    if ([...values(".gist.token"), ...values(".repo.token")].includes(typed)) return bringBack();
    // The account the repositories are in, "<account>/<name>": a token of the same account is yours, whatever it opens.
    const names = [...values(".repo.name"), ...values(".repo.saved.v1").map(text => { try { return JSON.parse(text).repo; } catch (e) { return ""; } })];
    if (names.some(Boolean)) {
      const account = await accountOf(typed);
      if (names.some(name => name && name.split("/")[0] === account)) return bringBack();
    }
    const mine = values(".gist.id");
    for (let page = 1; page <= 5; page++) {
      const gists = await askGitHub(typed, page);
      if (gists.some(g => mine.includes(g.id))) return bringBack(typed);
      if (gists.length < 100) break;
    }
    throw new Error("that token isn't from the github account that was connected here.");
  }

  // ---- The pages ----
  function el(tag, text, props) {
    const e = Object.assign(document.createElement(tag), props);
    if (text) e.textContent = text;
    return e;
  }
  const lead = text => el("p", text, { className: "lead" });
  const note = text => el("p", text);
  function go(text, submit) {
    const b = el("button", text, { className: "go", type: submit ? "submit" : "button", disabled: busy });
    const arrow = el("em", "→");
    arrow.setAttribute("aria-hidden", "true");
    b.append(arrow);
    return b;
  }
  const link = (text, href) => { const a = el("a", text, { className: "go", href }), arrow = el("em", "→"); arrow.setAttribute("aria-hidden", "true"); a.append(arrow); return a; };

  function box(label, props) {
    const l = el("label", label), i = el("input", "", { autocomplete: "off", autocapitalize: "off", spellcheck: false, value: typed, ...props });
    i.oninput = () => { typed = i.value.replace(/\s+/g, ""); };
    l.append(i);
    return l;
  }
  // `then` is where a success leads; without it the page is drawn again.
  async function run(act, then) {
    if (busy) return;
    busy = true; problem = ""; draw();
    try {
      const stay = await act() === STAY;
      typed = "";
      if (!stay && then != null) location.hash = then;
    } catch (e) { problem = e.message; }
    busy = false;
    refresh();
  }
  const inWords = list => list.map(a => a.name).join(", ").replace(/, ([^,]*)$/, " and $1");
  function form(act, then, ...parts) {
    const f = el("form", "", { onsubmit: e => { e.preventDefault(); run(act, then); } });
    f.append(...parts);
    return f;
  }
  const trouble = () => { const p = el("p", problem, { className: "problem" }); p.setAttribute("role", "status"); return p; };

  const count = list => {
    const n = list.filter(on).length;
    return n === 0 ? "no apps connected" : n === list.length ? "all connected" : `${n} of ${list.length} apps connected`;
  };
  function when(since) {
    const d = new Date(since), time = d.toLocaleTimeString("sv-SE", { hour: "2-digit", minute: "2-digit" });
    if (d.toDateString() === new Date().toDateString()) return time;
    return `${d.getDate()} ${["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"][d.getMonth()]}, ${time}`;
  }

  // When each side last changed, unless that would seem to contradict it: a side can have something new and still the earlier moment.
  // On the same day, two moments can be told apart only if both have a time; if not, the newer side's is enough.
  function sideBySide({ newer, here, gist }) {
    const { inWords } = Launchpad, both = here.day && gist.day;
    if (!newer) return here.day ? "same here and in your gist" : "";
    if (newer === "both") return "new in both." + (both ? ` here: ${inWords(here)}. gist: ${inWords(gist)}` : "");
    const [first, other, name, otherName] = newer === "here" ? [here, gist, "here", "gist"] : [gist, here, "in gist", "here"];
    if (!other.day) return "only " + name + (first.day ? ": " + inWords(first) : "");
    const sameDay = first.day === other.day, timed = first.time && other.time;
    if (first.day < other.day || sameDay && timed && first.time < other.time) return "newer " + name;
    return `newer ${name}: ${inWords(first)}` + (sameDay && !timed ? "" : `. ${otherName}: ${inWords(other)}`);
  }
  const compared = repo => { const c = Launchpad.compare(repo); return c ? sideBySide(c) : ""; };

  function choice(text, about, keep) {
    const b = go(text);
    b.onclick = () => run(() => { const plan = asking; asking = null; return settle(plan, keep); }, "");
    return [b, el("p", about, { className: "about" })];
  }
  const askPage = () => {
    const list = apps().filter(a => asking.found.some(f => f.differs && f.repo === a.repo));
    const sides = list.map(app => {
      const { saved, at } = asking.found.find(f => f.repo === app.repo);
      return { app, newer: Connect.newer(app.repo, saved), here: Launchpad.momentIn(Connect.record(app.repo)), gist: Launchpad.momentIn(saved, at) };
    });
    // One app: its moments go with the choices. More: a line for each.
    const [one] = sides, from = moment => list.length === 1 && moment.day ? `from ${Launchpad.inWords(moment)}. ` : "";
    return [
      lead("there's progress on this device."),
      note(`${inWords(list)} ${list.length === 1 ? "has" : "have"} something here that isn't in your gist. which do you want to keep?`),
      ...(list.length > 1 ? sides.map(s => el("p", `${s.app.name}: ${sideBySide(s)}`, { className: "side" })) : one.newer === "both" ? [note("your gist has something this device doesn't, too.")] : []),
      ...choice("keep what's here", from(one.here) + "replaces what's saved.", "here"),
      ...choice("keep what's saved", from(one.gist) + "replaces what's on this device.", "saved")];
  };

  function syncPage() {
    if (asking) return askPage();
    const kept = away();
    if (kept) return [
      lead(`disconnected since ${when(kept.since)}.`),
      note("connect, and your progress comes back as you left it. what was done here since then is cleared."),
      form(connectAgain, "", ...(kept.code ? [box("your code", { type: "text" })] : []), trouble(), go("connect all", true)),
      ...(kept.code ? [note("forgot it? paste your github token instead.")] : [])];

    const list = apps(), shared = list.filter(a => !own(a)), off = shared.filter(a => !on(a)), some = off.length < shared.length;
    const apart = list.filter(a => own(a) && !on(a)), alone = apart.length ? [note(`${inWords(apart)} ${apart.length === 1 ? "saves to a repository, so connect it in the app" : "save to a repository, so connect them in the apps"}.`)] : [];
    const rows = el("ul");
    rows.append(...list.map(app => {
      const li = el("li"), name = el("b", app.name), dot = el("u"), b = el("button", on(app) ? "disconnect" : "connect", { type: "button", disabled: busy });
      dot.className = on(app) ? "on" : "";
      b.setAttribute("aria-label", b.textContent + " " + app.name);
      b.onclick = () => {
        if (on(app)) return run(() => disconnect(app));
        if (own(app)) { location.href = `/${encodeURIComponent(app.repo)}/#sync`; return; }
        if (!some && !typed) { problem = "paste your token first."; draw(); pages["#sync"].querySelector("input").focus(); return; }
        run(() => connect([app]));
      };
      name.append(dot);
      const about = el("div"), sides = compared(app.repo);
      about.append(name);
      if (sides) about.append(el("small", sides));
      li.append(about, b);
      return li;
    }));
    // When every app saves to a repository, there is no token to paste here.
    const top = !shared.length ? [lead(count(list) + "."), trouble()] : !some ? [
      lead(count(list) + "."),
      note(`paste your token once. it connects ${apart.length || shared.length < list.length ? inWords(shared) : `all ${list.length}`}.`),
      form(() => typed ? connect(off) : Promise.reject(new Error("paste your token first.")), "",
        box("github token", { type: "password", placeholder: "github_pat_…" }), trouble(), go(shared.length === 1 ? "connect " + shared[0].name : "connect all", true))]
      : off.length ? [
        lead(count(list) + "."),
        note(`${inWords(off)} can use the token your other apps already have. nothing to paste.`),
        form(() => connect(off), "", trouble(), go(off.length === 1 ? "connect " + off[0].name : "connect the rest", true))]
      : [lead(apart.length ? count(list) + "." : `all ${list.length} apps connected.`), trouble()];
    return [...top, ...alone, rows, ...(list.some(on) ? [link("disconnect all", "#disconnect")] : [])];
  }

  function disconnectPage() {
    return [
      lead("every app disconnects, and your progress is set aside on this device."),
      note("the apps start empty. whatever happens in them stays apart from yours, and never reaches your gists."),
      note("connect again and everything is as you left it. from here, there's no token to paste."),
      form(() => {
        if (typed && !/^\d{4}$/.test(typed)) throw new Error("a code is 4 digits. or leave it empty.");
        setAside(typed);
      }, "", box("a code for connecting again, if you want one", { type: "text", inputMode: "numeric", maxLength: 4, placeholder: "4 digits" }), trouble(), go("disconnect all", true)),
      note("an app with its own icon on the home screen keeps its own data, which this can't reach.")];
  }

  function draw() {
    const kept = away();
    line.textContent = kept && !(kept.back || []).length ? "disconnected" : count(apps());
    if (!pages["#sync"].hidden) pages["#sync"].querySelector("div").replaceChildren(...syncPage());
    if (!pages["#disconnect"].hidden) pages["#disconnect"].querySelector("div").replaceChildren(...disconnectPage());
  }
  // The list's dots and days follow too (launchpad.js), and answer with "marked", which draws this again.
  const refresh = () => document.dispatchEvent(new Event("changed"));

  function route() {
    for (const hash in pages) pages[hash].hidden = location.hash !== hash;
    // Nothing to disconnect: no apps connected, or all set aside already.
    if (location.hash === "#disconnect" && (away() || !apps().some(on))) { location.replace("#sync"); return; }
    problem = typed = "";
    asking = null;
    draw();
  }
  document.addEventListener("marked", () => { if (!busy && !document.activeElement?.closest("form")) draw(); });
  addEventListener("hashchange", route);
  route();
})();
