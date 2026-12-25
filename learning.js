// Saving in a private repository called "learning", in the GitHub account of whoever connects. Every learning app has the folder of its subject there.
// Fika, Bora, Fala, Agora, Flux and Circuits load it as /learning.js, so a change here reaches all of them at once: test it with every one. Without
// it an app goes on by itself and keeps everything on the device, to be saved next time.
//
// An app writes two files in its folder: progress.json, its record, and notebook.md, the notebook as text to read. README.md and
// notes.md beside them are the learner's own, and are never touched. The token is kept under "<app>.repo.token" and opens only that repository.
// Before this the record was in a private gist. A device with only a gist token goes on using that until it is moved: connect().
//
// store.js hands over: app and name; ns, the start of its names in storage; folder; key, where the record is; places, what is kept on this
// device about where you left off; gistFile; load, save and merge for the record; text, which is the same for two records that hold the same;
// notebook, which turns a record into paragraphs (null: not ready yet); and syncGist, for a device that hasn't been moved.
// Only if the app needs it: fresh, which marks a record as a new start when it takes the place of what is saved; and tokens, the names
// "repo.token" and "gist.token" to their values, if they aren't simply what is stored.
const Learning = ({ app, name, ns, folder, key, places = [], gistFile, load, save, merge, text, notebook, syncGist, fresh = r => r, tokens }) => {
  const API = "https://api.github.com", LIVE = ns === app + ".";
  const TOKEN = ns + "repo.token", REPO = ns + "repo.name", MOVED = ns + "repo.moved", SYNCED = ns + "synced", GIST_TOKEN = ns + "gist.token", GIST = ns + "gist.id";
  const PROGRESS = folder + "progress.json", NOTEBOOK = folder + "notebook.md";
  const LAG = 60000;     // GitHub's list of files can be a little behind what was just saved
  const PAUSE = 10000;   // changes made close together, such as pages turned, are saved together
  const get = k => localStorage.getItem(k), stored = tokens || (name => get(ns + name)), token = () => stored("repo.token"), gistToken = () => stored("gist.token");

  // An error carries GitHub's status, or 0 when it couldn't be reached.
  async function ask(t, path, { method = "GET", body, raw } = {}) {
    let res;
    try {
      res = await fetch(API + path, { method, cache: "no-store", body: body && JSON.stringify(body),
        headers: { Authorization: "Bearer " + t, Accept: raw ? "application/vnd.github.raw+json" : "application/vnd.github+json" } });
    } catch (e) { throw Object.assign(new Error("offline"), { status: 0 }); }
    if (!res.ok) throw Object.assign(new Error("GitHub " + res.status), { status: res.status });
    return raw ? res.text() : res.json();
  }

  // The repository is the one called "learning" in the account that the token belongs to: { t, repo }. It has to be private.
  async function doorOf(t) {
    const repo = (await ask(t, "/user")).login + "/learning";
    if (!(await ask(t, "/repos/" + repo)).private) throw Object.assign(new Error("public repository"), { status: 403, open: true });
    return { t, repo };
  }
  // The one this device is connected to. Its name is kept, so that this is asked only once.
  async function door() {
    const t = token();
    if (!get(REPO)) localStorage.setItem(REPO, (await doorOf(t)).repo);
    return { t, repo: get(REPO) };
  }

  // ---- The two files ----
  const base64 = s => { let out = ""; for (const b of new TextEncoder().encode(s)) out += String.fromCharCode(b); return btoa(out); };
  const sent = {};   // path → { sha, was, at }: what this page last saved, and the version it took the place of
  async function versions({ t, repo }, trust) {
    const none = e => { if (e.status === 409) return { tree: [] }; throw e; };   // nothing has been saved in it yet
    const { tree } = await ask(t, `/repos/${repo}/git/trees/HEAD?recursive=1`).catch(none), shas = {};
    for (const f of tree) if (f.path === PROGRESS || f.path === NOTEBOOK) shas[f.path] = f.sha;
    if (trust) for (const path in sent) if (shas[path] === sent[path].was && Date.now() - sent[path].at < LAG) shas[path] = sent[path].sha;
    return shas;
  }
  const readFile = ({ t, repo }, sha) => ask(t, `/repos/${repo}/git/blobs/${sha}`, { raw: true });
  const readRecord = async (d, sha) => sha ? merge({}, JSON.parse(await readFile(d, sha))) : null;
  async function writeFile({ t, repo }, path, content, was, message) {
    const res = await ask(t, `/repos/${repo}/contents/${path}`, { method: "PUT", body: { message, content: base64(content), ...(was && { sha: was }) } });
    sent[path] = { sha: res.content.sha, was, at: Date.now() };
  }
  // Always in the same order, whichever device writes it, so that GitHub shows only what changed.
  const sorted = x => Array.isArray(x) ? x.map(sorted) : x && typeof x === "object" ? Object.fromEntries(Object.keys(x).sort((a, b) => a.localeCompare(b, "en", { numeric: true })).map(k => [k, sorted(x[k])])) : x;
  const page = record => { const words = notebook(record); return words && [`# ${name} notebook`, `What I've gathered in [${name}](https://ivaturi.github.io/${app}/), newest first. ${name} writes this file, so my own notes go in another one, such as notes.md.`,
    ...(words.length ? words : ["Nothing yet."])].join("\n\n") + "\n"; };

  // replace: what is here takes the place of what is saved, instead of the two being added together.
  async function syncRepo(trust = true, replace = false) {
    const d = await door(), shas = await versions(d, trust);
    try {
      const saved = await readRecord(d, shas[PROGRESS]);
      const all = saved && !replace ? merge(saved, load()) : load();   // what is here is read after the wait: it may have changed meanwhile
      save(all);
      if (!saved || text(all) !== text(saved)) await writeFile(d, PROGRESS, JSON.stringify(sorted(all), null, 1) + "\n", shas[PROGRESS], `${name}: progress`);
      const words = page(all);
      if (words && (!shas[NOTEBOOK] || await readFile(d, shas[NOTEBOOK]) !== words)) await writeFile(d, NOTEBOOK, words, shas[NOTEBOOK], `${name}: notebook`);
    } catch (e) {
      // Another device or app saved at the same moment: read again, and add the two together.
      if (trust && (e.status === 409 || e.status === 422)) return syncRepo(false, replace);
      throw e;
    }
    localStorage.setItem(SYNCED, new Date().toISOString());
  }

  // One sync at a time: one asked for while another runs comes after it.
  let running = Promise.resolve(), timer = null;
  function sync(replace) {
    clearTimeout(timer); timer = null;
    return running = running.catch(() => {}).then(() => token() ? syncRepo(true, replace === true) : gistToken() ? syncGist() : undefined);
  }
  const quietly = () => { sync().catch(() => {}); };
  function later() { clearTimeout(timer); timer = setTimeout(quietly, token() ? PAUSE : 4000); }
  // Leaving the page doesn't wait for the pause. If it is cut short, the next visit saves it.
  document.addEventListener("visibilitychange", () => { if (document.hidden && timer) quietly(); });

  // ---- Connecting ----
  // The record in the gist from before, or null. This app's own gist token may be gone or not work, so the other apps' are tried too.
  async function oldGist() {
    if (!LIVE) return null;
    const own = gistToken(), all = new Set([own, ...Object.keys(localStorage).filter(k => k.endsWith(".gist.token")).map(get)].filter(Boolean));
    for (const t of all) {
      try {
        for (let n = 1; n <= 10; n++) {
          const list = await ask(t, `/gists?per_page=100&page=${n}`), hit = list.find(g => g.files[gistFile]);
          if (hit) {
            const f = (await ask(t, "/gists/" + hit.id)).files[gistFile], content = f.truncated ? await (await fetch(f.raw_url)).text() : f.content;
            return { record: merge({}, JSON.parse(content || "{}")), own: t === own };
          }
          if (list.length < 100) break;
        }
      } catch (e) { if (!e.status || e.status >= 500) throw e; }   // GitHub won't take this token: on to the next
    }
    return null;
  }

  // The tokens that other learning apps on this device have for the same repository. Rasoi's opens another one.
  const known = () => [...new Set(Object.keys(localStorage).filter(k => /\.repo\.token$/.test(k) && k !== TOKEN && !k.startsWith("rasoi.")).map(get).filter(Boolean))];

  // Connects this device, bringing along what the gist has. The gist itself stays as it is. Without a token it uses one that another app has.
  // Resolves to null when done, or, when this device has something that isn't saved, to { keep }: ask, then keep("here") or keep("saved").
  async function connect(pasted) {
    let d, shas, failed;
    for (const one of pasted ? [pasted.replace(/\s+/g, "")] : known()) {
      try { d = await doorOf(one); shas = await versions(d, false); break; } catch (e) { failed = failed || e; }
    }
    if (!shas) throw failed || Object.assign(new Error("no token"), { status: 401 });
    const inRepo = await readRecord(d, shas[PROGRESS]), old = await oldGist();
    const saved = inRepo && old ? merge(inRepo, old.record) : inRepo || (old && old.record);
    const finish = async (record, { replace, forget } = {}) => {
      const before = [key, GIST_TOKEN, GIST, ...places].map(k => [k, get(k)]);
      save(record);
      if (forget) places.forEach(k => localStorage.removeItem(k));
      localStorage.setItem(TOKEN, d.t); localStorage.setItem(REPO, d.repo);
      try { await sync(replace); }
      catch (e) {
        localStorage.removeItem(TOKEN); localStorage.removeItem(REPO);
        for (const [k, v] of before) if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v);
        throw e;
      }
      if (saved) localStorage.setItem(MOVED, "1");
      localStorage.removeItem(GIST_TOKEN); localStorage.removeItem(GIST);
      return null;
    };
    const here = load();
    // Synced with that gist until now: nothing to choose, so the two are added together. so are
    // a dev copy's.
    if (!saved) return finish(here);
    if (!LIVE || (old && old.own) || typeof Connect === "undefined") return finish(merge(saved, here));
    const newer = Connect.newer(app, saved);
    if (newer !== "here" && newer !== "both") return finish(saved);
    return { keep: which => which === "here" ? finish(fresh(here), { replace: true }) : finish(saved, { forget: true }) };
  }

  return {
    sync, later, connect,
    url: () => "https://github.com" + (get(REPO) ? `/${get(REPO)}/tree/HEAD/${folder}` : ""),
    newRepoUrl: "https://github.com/new?name=learning&visibility=private",
    // Everything is preset but the repository, which GitHub lets nobody preset.
    tokenUrl: "https://github.com/settings/personal-access-tokens/new?name=Learning&description=Keeps+what+you+learn+in+your+private+repository&expires_in=none&contents=write",
    // Where this device saves: "repo", "gist" (until it is moved), or "" for nowhere but here.
    savesTo: () => token() ? "repo" : gistToken() ? "gist" : "",
    canReuse: () => known().length > 0,
    lastSync: () => get(SYNCED),
    // For "sync now": looks for the old gist again if it wasn't found when connecting.
    async syncNow() {
      if (token() && !get(MOVED)) {
        const old = await oldGist();
        if (old) { save(merge(load(), old.record)); localStorage.setItem(MOVED, "1"); }
      }
      return sync();
    },
    foundOld: () => !LIVE || !!get(MOVED),
    disconnect() { clearTimeout(timer); timer = null; [TOKEN, REPO, MOVED, GIST_TOKEN, GIST, SYNCED].forEach(k => localStorage.removeItem(k)); }
  };
};
