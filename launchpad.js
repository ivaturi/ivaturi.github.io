// Fills the groups from GitHub topics, so adding or promoting an app needs no change here:
//   launchpad                    the app shows
//   launchpad-<group>            in this group, e.g. launchpad-languages or launchpad-how-things-work;
//                                a group that isn't on the page yet is added at the end
//   in-the-making                muted, until the topic is removed
// Name = the repository's name, line = its description, link = /<repository>/ on this site.
// The groups in index.html are the starting point. A tagged repository is added to them, or, if it is
// already there, takes the place its tags say (and its description, when it has one).
// The dot after a name: green and filled when the app holds a token here, red and hollow when not (see markSynced).
// An app with nothing to save has none (NO_SYNC in connect.js).
// After the dot: when you last changed something in the app (see markUpdated).
// Both sit together in a <small> in the name, which stripes and tiles put under the rest.
// Stripes and tiles also need an icon and a shade for each app (ICONS, arrange); as a list, neither shows.
// The last answer from GitHub is kept in this browser, so the page opens at once and works offline.
(function () {
  const ASK = "https://api.github.com/search/repositories?per_page=100&q=user:ivaturi+topic:launchpad";
  const KEY = "launchpad.apps.v1";
  const NO_GROUP = "more";
  const place = document.getElementById("groups");

  // Each app's drawing. An app without one shows with its first letter.
  const ICONS = Looks.icons;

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

  // For stripes and tiles: a shade and an icon for each app.
  function arrange() {
    const all = [...place.querySelectorAll("a")], n = all.length;
    all.forEach((a, i) => {
      const li = a.parentNode, repo = repoOf(a), name = a.querySelector("b").firstChild.textContent;
      li.dataset.shade = i % 6 + 1;   // tiles
      li.style.setProperty("--down", `${n > 1 ? i / (n - 1) * 100 : 0}%`);   // stripes: how far down the page
      li.classList.toggle("alone", i === n - 1 && n % 3 === 1);   // tiles, three to a row on a phone: one left over goes in the middle
      if (a.querySelector("svg")) return;
      const drawn = Object.hasOwn(ICONS, repo);
      a.insertAdjacentHTML("afterbegin", `<svg viewBox="72 72 368 368" aria-hidden="true"${drawn ? "" : ' class="letter"'}>${drawn ? ICONS[repo] : '<text x="256" y="340"></text>'}</svg>`);
      if (!drawn) a.querySelector("text").textContent = name[0];
    });
  }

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
    arrange();
    mark();
  }

  // Every app on this site keeps its token under "<repo>.gist.token" in storage this page shares with it.
  // It is sent only to GitHub, to ask when the gists last changed (see askGists), and never kept elsewhere or shown.
  // An app with its own icon on an iPhone's Home Screen has storage of its own there, which this page can't see.
  const stored = key => { try { return localStorage.getItem(key); } catch (e) { return null; } };
  const tokenOf = repo => stored(repo + ".gist.token");
  // The apps in OWN_REPOSITORY save to a repository instead, with a token that opens only that, so there is no gist of theirs to ask about.
  const ownToken = repo => stored(repo + ".repo.token");
  const repoOf = a => decodeURIComponent(a.getAttribute("href")).replace(/\//g, "");
  // Where the dot and the time go.
  function stateOf(a) {
    let state = a.querySelector("small");
    if (!state) { state = el("small"); a.querySelector("b").append(state); }
    return state;
  }
  function markSynced() {
    for (const a of place.querySelectorAll("a")) {
      if (Connect.NO_SYNC.includes(repoOf(a))) { stateOf(a); continue; }   // empty, so its icon stays level with the others in stripes
      const repo = repoOf(a), own = Connect.OWN_REPOSITORY.includes(repo), on = !!(own && ownToken(repo) || tokenOf(repo));
      let dot = a.querySelector("u");
      if (!dot) {
        dot = el("u");
        dot.setAttribute("role", "img");
        stateOf(a).prepend(dot);
      }
      dot.className = on ? "on" : "";
      dot.setAttribute("aria-label", `${on ? "connected" : "not connected"} to your ${own && ownToken(repo) ? "repository" : "gist"}`);
    }
  }

  // ---- Last updated, and which is newer ----
  // The later of two: the newest moment in what the app has saved in its gist, and the newest one in what it has here.
  // A moment is { day, time }: the day is "YYYY-MM-DD", local, so days compare as text. The time is in milliseconds, or 0 when only
  // the day is known: then the page says the day and no more. An app with neither shows nothing.
  // After it: whether this device or the gist has something the other doesn't. It compares what is in them (Connect.newer),
  // because the side with the later moment can still be missing something. When they match, it says nothing.
  const GISTS = "launchpad.gists.v3";   // { repo: { day, time, here } }, kept so the page has them at once and offline (see newest for `here`)
  const NONE = { day: "", time: 0 };
  const dayOf = time => new Date(time).toLocaleDateString("sv-SE");
  const saved = new Map();   // repo -> { at, saved }: what its gist held when last asked, and when that was last changed
  const checked = new Set();   // the apps compared since the page was last opened or come back to

  function gistMoments() {
    try { return JSON.parse(stored(GISTS)) || {}; } catch (e) { return {}; }
  }

  // If the entries carry updatedAt, only that counts, because their other dates can be ones you typed (Fairbairn's due dates).
  // Otherwise every date in it is a day you did something. A date still to come is never a change.
  // The apps note the time of what you do: with updatedAt (Fairbairn), where you left off, place.at (Flux, Circuits), or changedAt
  // (Fika, Bora, Agora). These last three noted only the day before 2026-12-23. For a day without a time, it is when the gist was
  // last changed (`changed`), if that was on the same day: the apps save to it as soon as you finish something.
  function momentIn(record, changed) {
    const now = Date.now(), today = dayOf(now), stamps = [], dates = [];
    const note = (v, key) => {
      let day = "", time = 0;
      if (typeof v === "number") { if (v > Date.UTC(2020, 0) && v < Date.UTC(2100, 0)) time = v; }
      else if (/^(s:)?\d{4}-\d\d-\d\d$/.test(v)) day = v.slice(-10);   // Fika marks some of its days "s:"
      else if (/^\d{4}-\d\d-\d\dT/.test(v)) time = Date.parse(v) || 0;
      if (time) day = dayOf(time);
      if (day && day <= today) (key === "updatedAt" ? stamps : dates).push({ day, time: Math.min(time, now) });
    };
    const walk = (v, key) => {
      if (v && typeof v === "object") for (const k in v) { if (!Array.isArray(v)) note(k); walk(v[k], k); }
      else if (v) note(v, key);
    };
    walk(record);
    const all = stamps.length ? stamps : dates, day = all.map(m => m.day).sort().pop();
    if (!day) return NONE;
    let time = 0;
    if (stamps.length || record.place?.at || record.changedAt) time = Math.max(...all.filter(m => m.day === day).map(m => m.time));
    if (!time && changed && dayOf(changed) === day) time = Math.min(Date.parse(changed), now);
    return { day, time };
  }

  const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
  function inWords({ day, time }) {
    const ago = (n, unit) => `${n} ${unit}${n === 1 ? "" : "s"} ago`, minutes = Math.floor((Date.now() - time) / 6e4);
    const days = Math.round((Date.parse(dayOf(Date.now())) - Date.parse(day)) / 864e5);
    // Minutes and hours only for today: once midnight has passed, it was yesterday.
    if (time && days <= 0 && minutes < 1) return "just now";
    if (time && days <= 0 && minutes < 60) return ago(minutes, "minute");
    if (time && days <= 0 && minutes < 6 * 60) return ago(Math.floor(minutes / 60), "hour");
    if (days <= 0) return "today";
    if (days === 1) return "yesterday";
    if (days <= 3) return ago(days, "day");
    const [y, m, d] = day.split("-").map(Number);
    return `${d} ${MONTHS[m - 1]}${y === new Date().getFullYear() ? "" : " " + y}`;
  }

  // What the sync page says about an app too: { newer: "here" | "gist" | "both" | "", here: moment, gist: moment }, or null before it is known.
  function compare(repo) {
    if (!checked.has(repo)) return null;
    const last = saved.get(repo);
    return { newer: Connect.newer(repo, last.saved), here: momentIn(Connect.record(repo)), gist: momentIn(last.saved, last.at) };
  }
  const NEWER = { here: "newer here", gist: "newer in gist", both: "new in both" };

  // A short stand-in for what an app has here, to see later whether it has changed.
  const printOf = repo => [...JSON.stringify(Connect.record(repo))].reduce((h, c) => (h * 31 + c.codePointAt(0)) | 0, 0);

  // On the same day, with a time for the gist only, that time counts unless this device has something newer, whose time nobody knows.
  // Before GitHub has answered: unless what is here has changed since the gist was last seen to have all of it (`here` in GISTS).
  function newest(repo, known) {
    const here = known ? known.here : momentIn(Connect.record(repo)), kept = !known && tokenOf(repo) && gistMoments()[repo];
    const gist = known ? known.gist : kept || NONE;
    if (here.day !== gist.day) return here.day > gist.day ? here : gist;
    if (here.time || !gist.time) return here.time > gist.time ? here : gist;
    return (known ? known.newer === "here" || known.newer === "both" : kept.here !== printOf(repo)) ? here : gist;
  }

  function markUpdated() {
    for (const a of place.querySelectorAll("a")) {
      const repo = repoOf(a), known = compare(repo), last = newest(repo, known);
      let tag = a.querySelector("time");
      if (!last.day) { if (tag) tag.remove(); continue; }
      if (!tag) { tag = el("time"); stateOf(a).append(tag); }
      tag.dateTime = last.time ? new Date(last.time).toISOString() : last.day;
      tag.textContent = inWords(last);
      if (known && known.newer) tag.append(" ", el("mark", NEWER[known.newer]));
      tag.setAttribute("aria-label", "last updated " + tag.textContent);
    }
  }

  // Asks GitHub with the tokens the apps have here. An app that isn't connected is looked up with the others' tokens.
  // A gist is read again only when it has changed. If GitHub can't be reached, the last ones stay.
  let asking = false, again = false;
  async function askGists() {
    if (asking) { again = true; return; }
    asking = true;
    try {
      const kept = Connect.away(), repos = [...place.querySelectorAll("a")].map(repoOf).filter(r => ![...Connect.OWN_REPOSITORY, ...Connect.NO_SYNC].includes(r)).filter(r => !kept || (kept.back || []).includes(r));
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
        const moments = gistMoments();
        for (const repo of checked) {
          const { newer, gist } = compare(repo);
          moments[repo] = { ...gist, here: newer === "here" || newer === "both" ? null : printOf(repo) };
        }
        try {
          localStorage.setItem(GISTS, JSON.stringify(moments));
          ["launchpad.gists.v1", "launchpad.gists.v2"].forEach(old => localStorage.removeItem(old));
        } catch (e) {}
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
  window.Launchpad = { compare, momentIn, inWords };

  arrange();
  mark();
  addEventListener("pageshow", look);
  addEventListener("storage", mark);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) look(); });
  // The minutes move on while the page is open.
  setInterval(() => { if (!document.hidden && !document.getElementById("home").hidden) mark(); }, 6e4);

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
