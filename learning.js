// Saving in the private repository ivaturi/learning, where every learning app has the folder of its subject.
// Bora, Agora, Flux and Circuits load it as /learning.js, so a change here reaches all of them at once: test it with every one. Without it
// an app goes on by itself and keeps everything on the device, to be saved next time. Fika has its own version of it, in its store.js.
//
// An app writes two files in its folder: progress.json, its record, and notebook.md, the notebook as text to read. README.md and
// notes.md beside them are the learner's own, and are never touched. The token is kept under "<app>.repo.token" and opens only that repository.
// Before this the record was in a private gist. A device with only a gist token goes on using that until it is moved: connect().
//
// store.js hands over: app and name; ns, the start of its names in storage; folder; key, where the record is; places, what is kept on this
// device about where you left off; gistFile; load, save and merge for the record; text, which is the same for two records that hold the same;
// notebook, which turns a record into lines of text; and syncGist, for a device that hasn't been moved.
const Learning = ({ app, name, ns, folder, key, places = [], gistFile, load, save, merge, text, notebook, syncGist }) => {
  const REPO = "ivaturi/learning", API = "https://api.github.com", LIVE = ns === app + ".";
  const TOKEN = ns + "repo.token", MOVED = ns + "repo.moved", SYNCED = ns + "synced", GIST_TOKEN = ns + "gist.token", GIST = ns + "gist.id";
  const PROGRESS = folder + "progress.json", NOTEBOOK = folder + "notebook.md";
  const LAG = 60000;     // GitHub's list of files can be a little behind what was just saved
  const PAUSE = 10000;   // changes made close together, such as pages turned, are saved together
  const get = k => localStorage.getItem(k), token = () => get(TOKEN), gistToken = () => get(GIST_TOKEN);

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

  // ---- The two files ----
  const base64 = s => { let out = ""; for (const b of new TextEncoder().encode(s)) out += String.fromCharCode(b); return btoa(out); };
  const sent = {};   // path → { sha, was, at }: what this page last saved, and the version it took the place of
  async function versions(t, trust) {
    const { tree } = await ask(t, `/repos/${REPO}/git/trees/HEAD?recursive=1`), shas = {};
    for (const f of tree) if (f.path === PROGRESS || f.path === NOTEBOOK) shas[f.path] = f.sha;
    if (trust) for (const path in sent) if (shas[path] === sent[path].was && Date.now() - sent[path].at < LAG) shas[path] = sent[path].sha;
    return shas;
  }
  const readFile = (t, sha) => ask(t, `/repos/${REPO}/git/blobs/${sha}`, { raw: true });
  const readRecord = async (t, sha) => sha ? merge({}, JSON.parse(await readFile(t, sha))) : null;
  async function writeFile(t, path, content, was, message) {
    const res = await ask(t, `/repos/${REPO}/contents/${path}`, { method: "PUT", body: { message, content: base64(content), ...(was && { sha: was }) } });
    sent[path] = { sha: res.content.sha, was, at: Date.now() };
  }
  // Always in the same order, whichever device writes it, so that GitHub shows only what changed.
  const sorted = x => Array.isArray(x) ? x.map(sorted) : x && typeof x === "object" ? Object.fromEntries(Object.keys(x).sort((a, b) => a.localeCompare(b, "en", { numeric: true })).map(k => [k, sorted(x[k])])) : x;
  const page = record => { const words = notebook(record); return [`# ${name} notebook`, `What I've gathered in [${name}](https://ivaturi.github.io/${app}/), newest first. ${name} writes this file, so my own notes go in [notes.md](${LIVE ? "" : "../"}notes.md).`,
    ...(words.length ? words : ["Nothing yet."])].join("\n\n") + "\n"; };

  // replace: what is here takes the place of what is saved, instead of the two being added together.
  async function syncRepo(trust = true, replace = false) {
    const t = token(), shas = await versions(t, trust);
    try {
      const saved = await readRecord(t, shas[PROGRESS]);
      const all = saved && !replace ? merge(saved, load()) : load();   // what is here is read after the wait: it may have changed meanwhile
      save(all);
      if (!saved || text(all) !== text(saved)) await writeFile(t, PROGRESS, JSON.stringify(sorted(all), null, 1) + "\n", shas[PROGRESS], `${name}: progress`);
      const words = page(all);
      if (!shas[NOTEBOOK] || await readFile(t, shas[NOTEBOOK]) !== words) await writeFile(t, NOTEBOOK, words, shas[NOTEBOOK], `${name}: notebook`);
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
    const own = gistToken(), tokens = new Set([own, ...Object.keys(localStorage).filter(k => k.endsWith(".gist.token")).map(get)].filter(Boolean));
    for (const t of tokens) {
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
    let t, shas, failed;
    for (const one of pasted ? [pasted.replace(/\s+/g, "")] : known()) {
      try { shas = await versions(one, false); t = one; break; } catch (e) { failed = failed || e; }
    }
    if (!t) throw failed || Object.assign(new Error("no token"), { status: 401 });
    const inRepo = await readRecord(t, shas[PROGRESS]), old = await oldGist();
    const saved = inRepo && old ? merge(inRepo, old.record) : inRepo || (old && old.record);
    const finish = async (record, { replace, forget } = {}) => {
      const before = [key, GIST_TOKEN, GIST, ...places].map(k => [k, get(k)]);
      save(record);
      if (forget) places.forEach(k => localStorage.removeItem(k));
      localStorage.setItem(TOKEN, t);
      try { await sync(replace); }
      catch (e) {
        localStorage.removeItem(TOKEN);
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
    return { keep: which => which === "here" ? finish(here, { replace: true }) : finish(saved, { forget: true }) };
  }

  return {
    sync, later, connect,
    url: `https://github.com/${REPO}/tree/HEAD/${folder}`,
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
    disconnect() { clearTimeout(timer); timer = null; [TOKEN, MOVED, GIST_TOKEN, GIST, SYNCED].forEach(k => localStorage.removeItem(k)); }
  };
};
