// Fills the groups from GitHub topics, so adding or promoting an app needs no change here:
//   launchpad                    the app shows
//   launchpad-<group>            in this group, e.g. launchpad-languages or launchpad-how-things-work;
//                                a group that isn't on the page yet is added at the end
//   in-the-making                muted, until the topic is removed
// Name = the repository's name, line = its description, link = /<repository>/ on this site.
// The groups in index.html are the starting point. A tagged repository is added to them, or, if it is
// already there, takes the place its tags say (and its description, when it has one).
// The dot after a name: green and filled when the app holds a token here, red and hollow when not (see markSynced).
// After the dot: when you last changed something in the app (see markUpdated).
// Both sit together in a <small> in the name, which the bento layout moves below the app's line.
// Bento also needs an icon for each app (ICONS) and a size for each box (arrange); as a list, neither shows.
// The last answer from GitHub is kept in this browser, so the page opens at once and works offline.
(function () {
  const ASK = "https://api.github.com/search/repositories?per_page=100&q=user:ivaturi+topic:launchpad";
  const KEY = "launchpad.apps.v1";
  const NO_GROUP = "more";
  const place = document.getElementById("groups");

  // Each app's drawing, on a 512 square: the lines of its own icon.svg. Fika and Fairbairn have no icon file, so theirs were drawn for this page.
  // An app that isn't here shows without one.
  const ICONS = {
    fika: '<path d="M241 261C240 259 236 255 235 252C235 248 235 243 237 239C238 234 242 229 246 226C251 223 257 221 263 221C270 221 277 222 283 226C289 229 296 235 300 242C303 249 306 258 306 267C305 275 303 285 297 293C292 301 284 309 275 314C266 318 253 321 242 320C231 319 219 315 209 308C199 301 190 291 185 279C180 268 177 253 178 239C180 226 185 211 193 200C202 188 215 177 229 172C242 166 260 163 275 165C291 167 309 173 322 183C334 193 347 209 353 224C360 240 363 261 360 278C358 296 350 316 339 330C327 345 310 359 292 366C274 373 251 376 231 373C211 370 189 361 173 348C157 335 142 315 135 295C127 276 124 250 127 229C131 207 141 183 156 166C170 148 204 132 213 125M394 256A138 138 0 1 1 118 256A138 138 0 1 1 394 256ZM372 282l5 11M301 325l-4 11M228 378l-11 5M309 156l12 -2M320 228l10 6M237 202l7 -10M211 235l-2 -12M175 308l-11 -4"/>',
    bora: '<path d="M176 118V278H336V118M176 196H336M256 278V376M112 376H400"/>',
    agora: '<path d="M112 200 256 120 400 200ZM160 200V360M256 200V360M352 200V360M112 372H400"/>',
    flux: '<path class="dots" d="M112 384H400"/><path d="M112 120C140 270 220 344 400 356"/>',
    circuits: '<path d="M236 136H128V376H384V320M384 192V136H276M236 100V172M276 80V192M340 206H428L384 290ZM340 300H428"/>',
    fairbairn: '<path d="M256 172C216 144 164 136 112 144V356C164 348 216 356 256 384C296 356 348 348 400 356V144C348 136 296 144 256 172ZV384"/>',
    rasoi: '<path d="M116 232H396V312A72 72 0 0 1 324 384H188A72 72 0 0 1 116 312ZM116 268H76M396 268H436M206 176C206 150 230 150 230 124M282 176C282 150 306 150 306 124"/>',
  };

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

  // For bento: how wide each box is, upright (of 12) and on a wide screen (of 24), so that any number of apps fills whole rows.
  // Upright, one wide box and then two side by side; on a wide screen three to a row, with the widest first and then last.
  function arrange() {
    const all = [...place.querySelectorAll("a")], n = all.length, rest = n % 3;
    all.forEach((a, i) => {
      const li = a.parentNode, repo = repoOf(a), name = a.querySelector("b").firstChild.textContent;
      li.dataset.shade = i % 6 + 1;
      li.style.setProperty("--upright", i % 3 === 0 || (i % 3 === 1 && i === n - 1) ? 12 : 6);
      li.style.setProperty("--wide", i >= n - rest ? 24 / rest : [10, 7, 7, 7, 7, 10][i % 6]);
      li.style.setProperty("--letters", name.length);
      if (Object.hasOwn(ICONS, repo) && !a.querySelector("svg")) a.insertAdjacentHTML("afterbegin", `<svg viewBox="72 72 368 368" aria-hidden="true">${ICONS[repo]}</svg>`);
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
  // Rasoi saves to a repository of its own instead, with a token that opens only that, so there is no gist of it to ask about.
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
      const repo = repoOf(a), own = Connect.OWN_REPOSITORY.includes(repo), on = !!(own ? ownToken(repo) : tokenOf(repo));
      let dot = a.querySelector("u");
      if (!dot) {
        dot = el("u");
        dot.setAttribute("role", "img");
        stateOf(a).prepend(dot);
      }
      dot.className = on ? "on" : "";
      dot.setAttribute("aria-label", `${on ? "connected" : "not connected"} to your ${own ? "repository" : "gist"}`);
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
    if (time && minutes < 1) return "just now";
    if (time && minutes < 60) return ago(minutes, "minute");
    if (time && minutes < 24 * 60) return ago(Math.floor(minutes / 60), "hour");
    const days = Math.round((Date.parse(dayOf(Date.now())) - Date.parse(day)) / 864e5);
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
      const kept = Connect.away(), repos = [...place.querySelectorAll("a")].map(repoOf).filter(r => !Connect.OWN_REPOSITORY.includes(r)).filter(r => !kept || (kept.back || []).includes(r));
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
