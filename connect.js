// Connecting an app to its gist without losing anything: shared by the launchpad (sync.js) and the apps, which load it
// from here as /connect.js. An app asks check() when a token is pasted; an app without this file still connects, unasked.
//
// It relies on what the apps have in common: a record under "<repo>.progress.v<n>" or "<repo>.data.v<n>", a token and a gist id
// under "<repo>.gist.token" and "<repo>.gist.id", and a file in the gist called "<repo>-progress.json" or "<repo>.json".
// The apps depend on check() and on what it answers, so keep both as they are.
const Connect = (() => {
  const AWAY = "launchpad.away.v1";   // what "disconnect all" has set aside (sync.js)
  const LINK = [".gist.token", ".gist.id"];
  // The apps that save to a repository instead, with a token for it under "<repo>.repo.token". They connect only in the app itself.
  // All but Rasoi and Varv saved in a gist before, and on a device where one hasn't been moved yet it still does.
  const OWN_REPOSITORY = ["rasoi", "fika", "bora", "agora", "flux", "circuits", "fala", "fairbairn", "varv"];
  // The apps with nothing to save. The launchpad gives them no dot, and leaves them out of its sync page and its count.
  const NO_SYNC = ["raaga", "taala"];
  const get = key => localStorage.getItem(key), parse = text => { try { return JSON.parse(text) || {}; } catch (e) { return {}; } };
  const away = () => { const kept = parse(get(AWAY)); return kept.keys ? kept : null; };

  // Resolves to a page of the gists the token can see, or to one gist, changed first if `change` is given.
  // An error carries the status and method, which the apps put in their own words. Status 0: GitHub couldn't be reached.
  async function askGitHub(token, page = 1, one = "", change) {
    const method = change ? "PATCH" : "GET";
    const fail = (status, message) => Object.assign(new Error(message), { status, method, step: method });
    let res;
    try {
      res = await fetch("https://api.github.com/gists" + (one || `?per_page=100&page=${page}`), { cache: "no-store", method, body: change && JSON.stringify(change),
        headers: { Authorization: "Bearer " + token, Accept: "application/vnd.github+json" } });
    } catch (e) { throw fail(0, "couldn't reach github. check you're online and try again."); }
    if (res.status === 401) throw fail(401, "github didn't accept that token. check you copied all of it, and that it hasn't expired.");
    if (res.status === 403 || res.status === 404) throw fail(res.status, `that token can't ${change ? "change" : "read"} gists. it needs gists: read and write.`);
    if (!res.ok) throw fail(res.status, "github had a problem. try again in a while.");
    return res.json();
  }

  const recordKey = repo => Object.keys(localStorage).find(k => k.startsWith(repo + ".") && /^(progress|data)\.v\d+$/.test(k.slice(repo.length + 1)));
  const fileName = (gist, repo) => [repo + "-progress.json", repo + ".json"].find(name => gist.files[name]);

  // Whether `a` has something that `b` doesn't, by the rules the apps add two copies together with: where only one can stand,
  // the latest version counts, and the earliest day something was finished. Empty values say nothing, and neither do Fika's level
  // and when it was last started over: Fika asks for a level before anything else, so a new device always has one.
  // changedAt (Fika, Bora, Agora) says only when, not what.
  const SETTINGS = ["level", "levelAt", "resetAt", "changedAt"];
  function extra(a, b) {
    if (!a) return false;
    if (Array.isArray(a)) return a.some(x => !Array.isArray(b) || !b.some(y => !extra(x, y)));
    if (typeof a === "object") {
      const other = b && typeof b === "object" ? b : {}, mine = a.updatedAt || a.at, theirs = other.updatedAt || other.at;
      if (mine && theirs && mine !== theirs && !(a.done && !other.done)) return mine > theirs;
      return Object.keys(a).some(k => !SETTINGS.includes(k) && extra(a[k], other[k]));
    }
    if (a === b) return false;
    const day = /^\d{4}-\d\d-\d\d$/;
    return day.test(a) && day.test(b) ? a < b : true;
  }

  const record = repo => { const key = recordKey(repo); return key ? parse(get(key)) : {}; };
  // Which side has something the other doesn't: "here", "gist", "both", or "" when they match.
  function newer(repo, saved) {
    const here = extra(record(repo), saved), there = extra(saved, record(repo));
    return here && there ? "both" : here ? "here" : there ? "gist" : "";
  }

  // What an app has saved in its gist.
  async function read(token, repo, id) {
    const full = await askGitHub(token, 1, "/" + id), name = fileName(full, repo), file = full.files[name];
    const text = file.truncated ? await fetch(file.raw_url).then(r => r.text()).catch(() => { throw Object.assign(new Error("couldn't reach github. check you're online and try again."), { status: 0 }); }) : file.content;
    return { repo, id, name, saved: parse(text) };
  }

  // Finds the first token that works, and what each app has saved with it. Changes nothing.
  async function look(repos, tokens) {
    let token, gists, failed;
    for (const t of tokens) {
      try { gists = await askGitHub(t); token = t; break; } catch (e) { failed = failed || e; }
    }
    if (!token) throw failed;
    for (let page = 2, got = gists.length; got === 100 && page <= 5; page++) {
      const more = await askGitHub(token, page);
      got = more.length;
      gists.push(...more);
    }
    const found = await Promise.all(repos.map(async repo => {
      const gist = gists.find(g => fileName(g, repo));
      if (!gist) return { repo };   // nothing saved yet: what is here becomes the first copy
      return { ...await read(token, repo, gist.id), at: gist.updated_at };
    }));
    for (const f of found) f.differs = !!f.saved && extra(record(f.repo), f.saved);
    return { token, found };
  }

  // Connects what was found. Where the two differ, `keep` says which one stays: "here" or "saved". It takes the other's place.
  // An app is connected only once its own part is done, so if GitHub can't be reached halfway, the rest stay as they were.
  async function settle({ token, found }, keep) {
    for (const f of found) {
      const { repo, id, name, saved } = f;
      if (get(repo + ".gist.token")) continue;   // connected meanwhile, in the app itself
      const key = recordKey(repo);
      if (key && saved) {
        const here = parse(get(key));
        if (f.differs && keep === "here") {
          // Fika drops what other devices still have from before a fresh start, so this counts as one. The other apps can't do that.
          const stays = JSON.stringify("resetAt" in here ? { ...here, resetAt: new Date().toISOString() } : here);
          await askGitHub(token, 1, "/" + id, { files: { [name]: { content: stays } } });
          localStorage.setItem(key, stays);
        } else {
          // Also when nothing differs: all that could be lost is a level or a fresh start in Fika, and that would reach the gist otherwise.
          localStorage.setItem(key, JSON.stringify(saved));
          if (f.differs) for (const place of [".place.v1", ".quiz.v1"]) localStorage.removeItem(repo + place);   // where you left off, in Bora and Agora
        }
      }
      if (id) localStorage.setItem(repo + ".gist.id", id); else localStorage.removeItem(repo + ".gist.id");
      localStorage.setItem(repo + ".gist.token", token);
    }
  }

  // After "disconnect all": this app's own part comes back, and what was done in it since is cleared. The other apps stay as they are.
  // It comes back disconnected, so nothing syncs until the check is done. The copy goes last, so doing this twice does no harm.
  function bringBack(repo) {
    const kept = away();
    if (!kept || (kept.back || []).includes(repo)) return;
    const own = k => k.startsWith(repo + ".");
    Object.keys(localStorage).filter(own).forEach(k => localStorage.removeItem(k));
    for (const k of Object.keys(kept.keys).filter(own)) {
      if (!LINK.includes(k.slice(repo.length))) localStorage.setItem(k, kept.keys[k]);
      delete kept.keys[k];
    }
    kept.back = [...(kept.back || []), repo];
    localStorage.setItem(AWAY, JSON.stringify(kept));
  }

  // For an app, when a token is pasted. Resolves to null when there is nothing to ask: go on and connect.
  // Otherwise to a plan: ask which to keep, call plan.keep("here") or plan.keep("saved"), and connect once that is done.
  async function check(repo, token) {
    token = token.replace(/\s+/g, "");
    await askGitHub(token);   // before anything changes
    bringBack(repo);
    const plan = await look([repo], [token]);
    if (!plan.found[0].differs) { await settle(plan); return null; }
    return { keep: which => settle(plan, which) };
  }

  return { OWN_REPOSITORY, NO_SYNC, away, askGitHub, fileName, record, newer, read, look, settle, check };
})();
