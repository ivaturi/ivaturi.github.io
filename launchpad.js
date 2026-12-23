// Fills the groups from GitHub topics, so adding or promoting an app needs no change here:
//   launchpad                    the app shows
//   launchpad-<group>            in this group, e.g. launchpad-languages or launchpad-how-things-work;
//                                a group that isn't on the page yet is added at the end
//   in-the-making                muted, until the topic is removed
// Name = the repository's name, line = its description, link = /<repository>/ on this site.
// The groups in index.html are the starting point. A tagged repository is added to them, or, if it is
// already there, takes the place its tags say (and its description, when it has one).
// The dot after a name: green and filled when the app holds a gist token here, red and hollow when not (see markSynced).
// The day after the dot: when you last changed something in the app (see markUpdated).
// The last answer from GitHub is kept in this browser, so the page opens at once and works offline.
(function () {
  const ASK = "https://api.github.com/search/repositories?per_page=100&q=user:ivaturi+topic:launchpad";
  const KEY = "launchpad.apps.v1";
  const NO_GROUP = "more";
  const place = document.getElementById("groups");

  const groupOf = topics => {
    const t = topics.find(t => t.startsWith("launchpad-"));
    return t ? t.slice("launchpad-".length).replace(/-/g, " ") : "";
  };
  const toApps = repos => repos
    .sort((a, b) => a.created_at.localeCompare(b.created_at))
    .map(r => ({ repo: r.name, line: r.description || "", making: r.topics.includes("in-the-making"), group: groupOf(r.topics) }));

  function el(tag, text) {
    const e = document.createElement(tag);
    if (text) e.textContent = text;
    return e;
  }

  function row(app) {
    const li = el("li"), a = el("a"), name = el("b", app.repo.replace(/-/g, " ").toLowerCase());
    a.href = "/" + encodeURIComponent(app.repo) + "/";
    if (app.making) { li.className = "making"; name.append(el("i", "in the making")); }
    a.append(name);
    if (app.line) a.append(el("span", app.line.toLowerCase()));
    li.append(a);
    return li;
  }

  // The apps written in index.html, read before anything is replaced.
  const written = [...place.querySelectorAll("ul")].flatMap(ul => [...ul.querySelectorAll("li")].map(li => ({
    repo: li.querySelector("a").getAttribute("href").replace(/\//g, ""),
    line: li.querySelector("span").textContent,
    making: li.classList.contains("making"),
    group: ul.previousElementSibling.textContent })));

  function merge(tagged) {
    const known = new Set(written.map(w => w.repo));
    return [
      ...written.map(w => {
        const t = tagged.find(t => t.repo === w.repo);
        return t ? { repo: w.repo, line: t.line || w.line, making: t.making, group: t.group || w.group } : w;
      }),
      ...tagged.filter(t => !known.has(t.repo)),
    ];
  }

  function show(apps) {
    const groups = new Map(written.map(w => [w.group, []]));   // keeps the page's own order of groups
    const loose = [];
    for (const app of apps) {
      if (!app.group) { loose.push(app); continue; }
      if (!groups.has(app.group)) groups.set(app.group, []);
      groups.get(app.group).push(app);
    }
    if (loose.length) groups.set(NO_GROUP, [...(groups.get(NO_GROUP) || []), ...loose]);
    place.replaceChildren(...[...groups].filter(([, list]) => list.length).map(([name, list]) => {
      const section = el("section"), ul = el("ul");
      ul.append(...list.map(row));
      section.append(el("h2", name), ul);
      return section;
    }));
    mark();
  }

  // Every app on this site keeps its token under "<repo>.gist.token" in storage this page shares with it.
  // It is sent only to GitHub, to ask when the gists last changed (see askGists), and never kept elsewhere or shown.
  // An app with its own icon on an iPhone's Home Screen has storage of its own there, which this page can't see.
  const stored = key => { try { return localStorage.getItem(key); } catch (e) { return null; } };
  const tokenOf = repo => stored(repo + ".gist.token");
  const repoOf = a => decodeURIComponent(a.getAttribute("href")).replace(/\//g, "");
  function markSynced() {
    for (const a of place.querySelectorAll("a")) {
      const name = a.querySelector("b");
      const on = !!tokenOf(repoOf(a));
      let dot = name.querySelector("u");
      if (!dot) {
        dot = el("u");
        dot.setAttribute("role", "img");
        name.append(dot);
      }
      dot.className = on ? "on" : "";
      dot.setAttribute("aria-label", on ? "connected to your gist" : "not connected to your gist");
    }
  }

  // ---- Last updated ----
  // The later of two days: when the app's gist last changed (if it is connected), and the newest day in what the app
  // has saved in this browser. The second covers an app without a gist, and a change that hasn't reached the gist yet.
  // An app with neither shows no day. Days are "YYYY-MM-DD", local, so they compare as text.
  const GISTS = "launchpad.gists.v1";   // { repo: when its gist last changed }, kept so the days show at once and offline
  const dayOf = time => new Date(time).toLocaleDateString("sv-SE");

  function gistTimes() {
    try { return JSON.parse(stored(GISTS)) || {}; } catch (e) { return {}; }
  }

  // An app keeps its record under "<repo>.progress.v<n>" or "<repo>.data.v<n>". If its entries carry updatedAt, only that
  // counts, because their other dates can be ones you typed (Fairbairn's due dates). Otherwise every date in it is a day
  // you did something. A date still to come is never a change.
  function savedDay(repo) {
    const today = dayOf(Date.now()), stamps = [], dates = [];
    const note = (v, key) => {
      let day = "";
      if (typeof v === "number") { if (v > Date.UTC(2020, 0) && v < Date.UTC(2100, 0)) day = dayOf(v); }
      else if (/^(s:)?\d{4}-\d\d-\d\d$/.test(v)) day = v.slice(-10);   // Fika marks some of its days "s:"
      else if (/^\d{4}-\d\d-\d\dT/.test(v) && !isNaN(Date.parse(v))) day = dayOf(v);
      if (day && day <= today) (key === "updatedAt" ? stamps : dates).push(day);
    };
    const walk = (v, key) => {
      if (v && typeof v === "object") for (const k in v) { if (!Array.isArray(v)) note(k); walk(v[k], k); }
      else if (v) note(v, key);
    };
    try {
      for (const key of Object.keys(localStorage)) {
        if (key.startsWith(repo + ".") && /^(progress|data)\.v\d+$/.test(key.slice(repo.length + 1))) walk(JSON.parse(stored(key)));
      }
    } catch (e) {}
    return (stamps.length ? stamps : dates).sort().pop() || "";
  }

  function inWords(day) {
    const ago = Math.round((Date.parse(dayOf(Date.now())) - Date.parse(day)) / 864e5);
    if (ago <= 0) return "today";
    if (ago === 1) return "yesterday";
    if (ago < 7) return ago + " days ago";
    const [y, m, d] = day.split("-").map(Number);
    const month = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"][m - 1];
    return `${d} ${month}${y === new Date().getFullYear() ? "" : " " + y}`;
  }

  function markUpdated() {
    const times = gistTimes();
    for (const a of place.querySelectorAll("a")) {
      const repo = repoOf(a), gist = tokenOf(repo) && times[repo];
      const day = [savedDay(repo), gist ? dayOf(gist) : ""].sort().pop();
      let tag = a.querySelector("time");
      if (!day) { if (tag) tag.remove(); continue; }
      if (!tag) { tag = el("time"); a.querySelector("b").append(tag); }
      tag.dateTime = day;
      tag.textContent = inWords(day);
      tag.setAttribute("aria-label", "last updated " + tag.textContent);
    }
  }

  // One question to GitHub covers every app whose gist its token can see. An app connected with another account's
  // token is asked about with that one. Only the times are kept; if GitHub can't be reached, the last ones stay.
  let asking = false;
  async function askGists() {
    if (asking) return;
    asking = true;
    try {
      const left = new Map();   // gist id -> repo
      const tokens = new Set();
      for (const a of place.querySelectorAll("a")) {
        const repo = repoOf(a), token = tokenOf(repo), id = stored(repo + ".gist.id");
        if (token && id) { left.set(id, repo); tokens.add(token); }
      }
      const found = {};
      for (const token of tokens) {
        try {
          for (let page = 1; page <= 5 && left.size; page++) {
            const res = await fetch(`https://api.github.com/gists?per_page=100&page=${page}`, { cache: "no-store",
              headers: { Authorization: "Bearer " + token, Accept: "application/vnd.github+json" } });
            if (!res.ok) break;
            const list = await res.json();
            for (const g of list) if (left.has(g.id)) { found[left.get(g.id)] = g.updated_at; left.delete(g.id); }
            if (list.length < 100) break;
          }
        } catch (e) {}   // offline, or a token GitHub won't take: go on with the next
      }
      if (Object.keys(found).length) {
        try { localStorage.setItem(GISTS, JSON.stringify({ ...gistTimes(), ...found })); } catch (e) {}
        mark();
      }
    } finally { asking = false; }
  }

  // While everything is disconnected (sync.js), the page says nothing about the apps but their names: what is in them isn't yours.
  // An app connected in the app itself since is yours again.
  function mark() {
    markSynced(); markUpdated();
    const away = JSON.parse(stored("launchpad.away.v1"));
    if (away) for (const a of place.querySelectorAll("a")) {
      if (!(away.back || []).includes(repoOf(a))) a.querySelectorAll("u, time").forEach(e => e.remove());
    }
    document.dispatchEvent(new Event("marked"));
  }
  document.addEventListener("changed", () => { mark(); askGists(); });

  mark();
  // On opening, and on coming back from an app, where something may have changed.
  addEventListener("pageshow", () => { mark(); askGists(); });
  addEventListener("storage", mark);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) { mark(); askGists(); } });

  let kept = null;
  try { kept = localStorage.getItem(KEY); if (kept) show(merge(JSON.parse(kept))); } catch (e) { kept = null; }

  fetch(ASK)
    .then(r => r.ok ? r.json() : Promise.reject(r.status))
    .then(d => {
      if (d.incomplete_results) return;   // only part of an answer: keep what is showing
      const tagged = toApps(d.items), now = JSON.stringify(tagged);
      if (now === (kept || "[]")) return;
      show(merge(tagged));
      try { localStorage.setItem(KEY, now); } catch (e) {}
    })
    .catch(() => {});
})();
