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

  // ---- Last updated, and which is newer ----
  // The later of two days: the newest one in what the app has saved in its gist, and the newest one in what it has here.
  // An app with neither shows no day. Days are "YYYY-MM-DD", local, so they compare as text.
  // After the day: whether this device or the gist has something the other doesn't. It compares what is in them (Connect.newer),
  // because the side with the later day can still be missing something. When they match, it says nothing.
  const GISTS = "launchpad.gists.v2";   // { repo: the newest day in its gist }, kept so the days show at once and offline
  const dayOf = time => new Date(time).toLocaleDateString("sv-SE");
  const saved = new Map();   // repo -> { at, saved }: what its gist held when last asked, and when that was last changed
  const checked = new Set();   // the apps compared since the page was last opened or come back to

  function gistDays() {
    try { return JSON.parse(stored(GISTS)) || {}; } catch (e) { return {}; }
  }

  // If the entries carry updatedAt, only that counts, because their other dates can be ones you typed (Fairbairn's due dates).
  // Otherwise every date in it is a day you did something. A date still to come is never a change.
  function dayIn(record) {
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
    walk(record);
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

  // What the sync page says about an app too: { newer: "here" | "gist" | "both" | "", here: day, gist: day }, or null before it is known.
  function compare(repo) {
    return checked.has(repo) ? { newer: Connect.newer(repo, saved.get(repo).saved), here: dayIn(Connect.record(repo)), gist: dayIn(saved.get(repo).saved) } : null;
  }
  const NEWER = { here: "newer here", gist: "newer in gist", both: "new in both" };

  function markUpdated() {
    const days = gistDays();
    for (const a of place.querySelectorAll("a")) {
      const repo = repoOf(a), known = compare(repo);
      const day = [dayIn(Connect.record(repo)), known ? known.gist : tokenOf(repo) && days[repo] || ""].sort().pop();
      let tag = a.querySelector("time");
      if (!day) { if (tag) tag.remove(); continue; }
      if (!tag) { tag = el("time"); a.querySelector("b").append(tag); }
      tag.dateTime = day;
      tag.textContent = inWords(day) + (known && known.newer ? " · " + NEWER[known.newer] : "");
      tag.setAttribute("aria-label", "last updated " + tag.textContent);
    }
  }

  // Asks GitHub with the tokens the apps have here. An app that isn't connected is looked up with the others' tokens.
  // A gist is read again only when it has changed. If GitHub can't be reached, the last days stay.
  let asking = false, again = false;
  async function askGists() {
    if (asking) { again = true; return; }
    asking = true;
    try {
      const kept = Connect.away(), repos = [...place.querySelectorAll("a")].map(repoOf).filter(r => !kept || (kept.back || []).includes(r));
      const left = new Set(repos);
      const own = new Map(repos.filter(tokenOf).map(r => [r, tokenOf(r)]));
      for (const token of new Set(own.values())) {
        try {
          for (let page = 1; page <= 5 && left.size; page++) {
            const list = await Connect.askGitHub(token, page);
            await Promise.all([...left].filter(r => !own.has(r) || own.get(r) === token).map(async repo => {
              const id = own.has(repo) && stored(repo + ".gist.id"), gist = list.find(g => id ? g.id === id : Connect.fileName(g, repo));
              if (!gist) return;
              left.delete(repo);
              const last = saved.get(repo);
              if (!last || last.id !== gist.id || last.at !== gist.updated_at) saved.set(repo, { ...await Connect.read(token, repo, gist.id), at: gist.updated_at });
              checked.add(repo);
            }));
            if (list.length < 100) break;
          }
        } catch (e) {}   // offline, or a token GitHub won't take: go on with the next
      }
      if (checked.size) {
        const days = gistDays();
        for (const repo of checked) days[repo] = dayIn(saved.get(repo).saved);
        try { localStorage.setItem(GISTS, JSON.stringify(days)); localStorage.removeItem("launchpad.gists.v1"); } catch (e) {}
        mark();
      }
    } finally { asking = false; }
    if (again) { again = false; askGists(); }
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
  // On opening, on coming back from an app, and after connecting, both sides may have changed: say nothing about them until GitHub has answered.
  function look() { checked.clear(); mark(); askGists(); }
  document.addEventListener("changed", look);
  window.Launchpad = { compare, dayIn, inWords };

  mark();
  addEventListener("pageshow", look);
  addEventListener("storage", mark);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) look(); });

  let kept = null;
  try { kept = localStorage.getItem(KEY); if (kept) show(merge(JSON.parse(kept))); } catch (e) { kept = null; }

  fetch(ASK)
    .then(r => r.ok ? r.json() : Promise.reject(r.status))
    .then(d => {
      if (d.incomplete_results) return;   // only part of an answer: keep what is showing
      const tagged = toApps(d.items), now = JSON.stringify(tagged);
      if (now === (kept || "[]")) return;
      show(merge(tagged));
      askGists();
      try { localStorage.setItem(KEY, now); } catch (e) {}
    })
    .catch(() => {});
})();
