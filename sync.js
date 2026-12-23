// GitHub sync for all the apps at once: the status line at the foot of the page, and what it opens (#sync, #disconnect).
// Nothing here is needed to use an app: each one still connects and disconnects by itself, and this page shows the result.
//
// Connecting puts a token where an app looks for it, "<repo>.gist.token". The app does the rest when it next opens:
// it merges what is on this device into its gist. If there is something here that the gist doesn't have, this page asks first.
// "disconnect all" also sets aside everything the apps keep in this browser, tokens included, so they start empty and
// nothing done in them afterwards can reach your gists. Connecting again clears that and puts yours back as it was.
// It all stays on this device, under AWAY: { since, code, keys: { every key that isn't the launchpad's own } }.
// The code keeps a child from connecting again; it is not a lock. Anyone who can read this browser's storage can read it.
(function () {
  const AWAY = "launchpad.away.v1", OWN = "launchpad.";
  // What an app forgets when it is disconnected, the same as in its own settings. Its progress stays.
  const LINK = [".gist.token", ".gist.id", ".synced", ".lastSync", ".share.id", ".share.prefs"];
  const line = document.getElementById("status");
  const pages = { "#sync": document.getElementById("sync"), "#disconnect": document.getElementById("disconnect") };
  const STAY = {}, OFFLINE = "couldn't reach github. check you're online and try again.";
  let problem = "", typed = "", busy = false;   // typed: what was in the box, kept when the page is drawn again
  let asking = null;   // what look() found, while the page asks what to do with progress that is only here

  const apps = () => [...document.querySelectorAll("#groups a")].map(a => ({
    repo: decodeURIComponent(a.getAttribute("href")).replace(/\//g, ""), name: a.querySelector("b").firstChild.textContent }));
  const tokenOf = repo => localStorage.getItem(repo + ".gist.token");
  const on = app => !!tokenOf(app.repo);
  const appKeys = () => Object.keys(localStorage).filter(k => !k.startsWith(OWN));
  function away() {
    try { return JSON.parse(localStorage.getItem(AWAY)); } catch (e) { return null; }
  }

  // ---- What the buttons do ----
  // GitHub is asked first, so a mistyped token is never saved. Resolves to a page of the gists the token can see, or to one gist, changed first if `change` is given.
  async function askGitHub(token, page = 1, one = "", change) {
    let res;
    try {
      res = await fetch("https://api.github.com/gists" + (one || `?per_page=100&page=${page}`), { cache: "no-store",
        method: change ? "PATCH" : "GET", body: change && JSON.stringify(change),
        headers: { Authorization: "Bearer " + token, Accept: "application/vnd.github+json" } });
    } catch (e) { throw new Error(OFFLINE); }
    if (res.status === 401) throw new Error("github didn't accept that token. check you copied all of it, and that it hasn't expired.");
    if (res.status === 403 || res.status === 404) throw new Error(`that token can't ${change ? "change" : "read"} gists. it needs gists: read and write.`);
    if (!res.ok) throw new Error("github had a problem. try again in a while.");
    return res.json();
  }

  // An app's own record here, and the file it keeps in its gist: "<repo>-progress.json" or "<repo>.json".
  const recordKey = repo => Object.keys(localStorage).find(k => k.startsWith(repo + ".") && /^(progress|data)\.v\d+$/.test(k.slice(repo.length + 1)));
  const fileName = (gist, repo) => [repo + "-progress.json", repo + ".json"].find(name => gist.files[name]);
  const parse = text => { try { return JSON.parse(text) || {}; } catch (e) { return {}; } };

  // Whether everything in `a` is in `b` already. Empty values say nothing, and neither does when Fika was last started over (see settle).
  function within(a, b) {
    if (!a) return true;
    if (Array.isArray(a)) return a.every(x => Array.isArray(b) && b.some(y => within(x, y)));
    if (typeof a === "object") return Object.keys(a).every(k => k === "resetAt" || within(a[k], b && b[k]));
    return a === b;
  }

  // Finds the token that works and what each app has saved with it. Changes nothing.
  async function look(list) {
    const known = [...new Set(apps().map(a => tokenOf(a.repo)).filter(Boolean))];
    let token, gists, failed;
    for (const t of known.length && !typed ? known : [typed]) {
      try { gists = await askGitHub(t); token = t; break; } catch (e) { failed = failed || e; }
    }
    if (!token) throw failed;
    for (let page = 2, got = gists.length; got === 100 && page <= 5; page++) {
      const more = await askGitHub(token, page);
      got = more.length;
      gists.push(...more);
    }
    const found = await Promise.all(list.map(async app => {
      const gist = gists.find(g => fileName(g, app.repo));
      if (!gist) return { app };   // nothing saved yet: what is here becomes the first copy
      const full = await askGitHub(token, 1, "/" + gist.id), name = fileName(full, app.repo), file = full.files[name];
      const text = file.truncated ? await fetch(file.raw_url).then(r => r.text()).catch(() => { throw new Error(OFFLINE); }) : file.content;
      return { app, id: gist.id, name, saved: parse(text) };
    }));
    for (const f of found) {
      const key = recordKey(f.app.repo);
      f.differs = !!f.saved && !!key && !within(parse(localStorage.getItem(key)), f.saved);
    }
    return { token, found };
  }

  // Connects what was found. Where the two differ, `keep` says which one stays: "here" or "saved". It takes the other's place.
  // An app is connected only once its own part is done, so if GitHub can't be reached halfway, the rest stay as they were.
  async function settle({ token, found }, keep) {
    for (const { app, id, name, saved, differs } of found) {
      if (on(app)) continue;   // connected meanwhile, in the app itself
      const key = recordKey(app.repo);
      if (key && saved) {
        const here = parse(localStorage.getItem(key));
        if (differs && keep === "here") {
          // Fika drops what other devices still have from before a fresh start, so this counts as one. The other apps can't do that.
          const stays = JSON.stringify("resetAt" in here ? { ...here, resetAt: new Date().toISOString() } : here);
          await askGitHub(token, 1, "/" + id, { files: { [name]: { content: stays } } });
          localStorage.setItem(key, stays);
        } else if (differs) {
          localStorage.setItem(key, JSON.stringify(saved));
          for (const place of [".place.v1", ".quiz.v1"]) localStorage.removeItem(app.repo + place);   // where you left off, in Bora and Agora
        } else if ((here.resetAt || "") !== (saved.resetAt || "")) {
          // Fika started over here while disconnected, and nothing done since: synced as it is, that would empty the gist too.
          localStorage.setItem(key, JSON.stringify({ ...here, resetAt: saved.resetAt || "" }));
        }
      }
      if (id) localStorage.setItem(app.repo + ".gist.id", id); else localStorage.removeItem(app.repo + ".gist.id");
      localStorage.setItem(app.repo + ".gist.token", token);
    }
  }

  // Asks first if an app has something here that its gist doesn't.
  async function connect(list) {
    const plan = await look(list);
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
    const { keys } = away();
    appKeys().forEach(k => localStorage.removeItem(k));
    for (const k in keys) localStorage.setItem(k, token && k.endsWith(".gist.token") && keys[k] ? token : keys[k]);
    localStorage.removeItem(AWAY);
  }

  // With a code set, it takes the code or a GitHub token that is yours: one of those set aside, or a new one that sees the same gists.
  async function connectAgain() {
    const { code, keys } = away();
    if (!code || typed === code) return bringBack();
    if (typed.length < 20) throw new Error(typed ? "that isn't the code." : "type your code first.");
    const values = end => Object.keys(keys).filter(k => k.endsWith(end)).map(k => keys[k]);
    if (values(".gist.token").includes(typed)) return bringBack();
    const mine = values(".gist.id");
    for (let page = 1; page <= 5; page++) {
      const gists = await askGitHub(typed, page);
      if (gists.some(g => mine.includes(g.id))) return bringBack(typed);
      if (gists.length < 100) break;
    }
    throw new Error("that token doesn't open the gists that were connected here.");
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

  function choice(text, about, keep) {
    const b = go(text);
    b.onclick = () => run(() => { const plan = asking; asking = null; return settle(plan, keep); }, "");
    return [b, el("p", about, { className: "about" })];
  }
  const askPage = () => {
    const list = asking.found.filter(f => f.differs).map(f => f.app);
    return [
      lead("there's progress on this device."),
      note(`${inWords(list)} ${list.length === 1 ? "has" : "have"} something here that isn't in your gist. which do you want to keep?`),
      ...choice("keep what's here", "replaces what's saved in your gist.", "here"),
      ...choice("keep what's saved", "replaces what's on this device.", "saved")];
  };

  function syncPage() {
    if (asking) return askPage();
    const kept = away();
    if (kept) return [
      lead(`disconnected since ${when(kept.since)}.`),
      note("connect, and your progress comes back as you left it. what was done here since then is cleared."),
      form(connectAgain, "", ...(kept.code ? [box("your code", { type: "text" })] : []), trouble(), go("connect all", true)),
      ...(kept.code ? [note("forgot it? paste your github token instead.")] : [])];

    const list = apps(), off = list.filter(a => !on(a)), some = off.length < list.length;
    const rows = el("ul");
    rows.append(...list.map(app => {
      const li = el("li"), name = el("b", app.name), dot = el("u"), b = el("button", on(app) ? "disconnect" : "connect", { type: "button", disabled: busy });
      dot.className = on(app) ? "on" : "";
      b.setAttribute("aria-label", b.textContent + " " + app.name);
      b.onclick = () => {
        if (on(app)) return run(() => disconnect(app));
        if (!some && !typed) { problem = "paste your token first."; draw(); pages["#sync"].querySelector("input").focus(); return; }
        run(() => connect([app]));
      };
      name.append(dot);
      li.append(name, b);
      return li;
    }));
    const top = !some ? [
      lead("no apps connected."),
      note(`paste your token once. it connects all ${list.length}.`),
      form(() => typed ? connect(off) : Promise.reject(new Error("paste your token first.")), "",
        box("github token", { type: "password", placeholder: "github_pat_…" }), trouble(), go("connect all", true))]
      : off.length ? [
        lead(count(list) + "."),
        note(`${inWords(off)} can use the token your other apps already have. nothing to paste.`),
        form(() => connect(off), "", trouble(), go(off.length === 1 ? "connect " + off[0].name : "connect the rest", true))]
      : [lead(`all ${list.length} apps connected.`), trouble()];
    return [...top, rows, ...(some ? [link("disconnect all", "#disconnect")] : [])];
  }

  function disconnectPage() {
    return [
      lead("every app disconnects, and your progress is set aside on this device."),
      note("the apps start empty. whatever happens in them stays apart from yours, and never reaches your gists."),
      note("connect again from here and everything is as you left it. no token to paste."),
      form(() => {
        if (typed && !/^\d{4}$/.test(typed)) throw new Error("a code is 4 digits. or leave it empty.");
        setAside(typed);
      }, "", box("a code for connecting again, if you want one", { type: "text", inputMode: "numeric", maxLength: 4, placeholder: "4 digits" }), trouble(), go("disconnect all", true)),
      note("an app with its own icon on the home screen keeps its own data, which this can't reach.")];
  }

  function draw() {
    const kept = away();
    line.textContent = kept ? "disconnected" : count(apps());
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
