// Fills the groups from GitHub topics, so adding or promoting an app needs no change here:
//   launchpad                    the app shows
//   launchpad-<group>            in this group, e.g. launchpad-languages or launchpad-how-things-work;
//                                a group that isn't on the page yet is added at the end
//   in-the-making                muted, until the topic is removed
// Name = the repository's name, line = its description, link = /<repository>/ on this site.
// The groups in index.html are the starting point. A tagged repository is added to them, or, if it is
// already there, takes the place its tags say (and its description, when it has one).
// The dot after a name: green and filled when the app holds a gist token here, red and hollow when not (see markSynced).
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
    markSynced();
  }

  // Every app on this site keeps its token under "<repo>.gist.token" in storage this page shares with it.
  // Only whether one is there is looked at: it is never kept, shown or sent. An app with its own icon on an
  // iPhone's Home Screen has storage of its own there, which this page can't see.
  function hasToken(repo) {
    try { return !!localStorage.getItem(repo + ".gist.token"); } catch (e) { return false; }
  }
  function markSynced() {
    for (const a of place.querySelectorAll("a")) {
      const name = a.querySelector("b");
      const on = hasToken(decodeURIComponent(a.getAttribute("href")).replace(/\//g, ""));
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

  markSynced();
  // Coming back from an app, where a token may have been added or removed.
  addEventListener("pageshow", markSynced);
  addEventListener("storage", markSynced);
  document.addEventListener("visibilitychange", markSynced);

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
