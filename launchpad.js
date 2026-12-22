// Fills the two lists from GitHub topics, so adding or promoting an app needs no change here:
//   launchpad                    the app shows, as ready
//   launchpad + in-the-making    it shows in the second list instead
// Name = the repository's name, line = its description, link = /<repository>/ on this site.
// The lists in index.html are the starting point. A tagged repository is added to them, or, if it is
// already there, takes the place its tags say (and its description, when it has one).
// The last answer from GitHub is kept in this browser, so the page opens at once and works offline.
(function () {
  const ASK = "https://api.github.com/search/repositories?per_page=100&q=user:ivaturi+topic:launchpad";
  const KEY = "launchpad.apps.v1";

  const toApps = repos => repos
    .sort((a, b) => a.created_at.localeCompare(b.created_at))
    .map(r => ({ repo: r.name, line: r.description || "", making: r.topics.includes("in-the-making") }));

  function row(app) {
    const li = document.createElement("li"), a = document.createElement("a");
    const name = document.createElement("b"), line = document.createElement("span");
    a.href = "/" + encodeURIComponent(app.repo) + "/";
    name.textContent = app.repo.replace(/-/g, " ").toLowerCase();
    line.textContent = app.line.toLowerCase();
    a.append(name);
    if (app.line) a.append(line);
    li.append(a);
    return li;
  }

  function show(apps) {
    const making = apps.filter(a => a.making);
    document.getElementById("ready").replaceChildren(...apps.filter(a => !a.making).map(row));
    document.getElementById("making").replaceChildren(...making.map(row));
    document.getElementById("making-title").hidden = !making.length;
  }

  // The apps written in index.html, read before anything is replaced.
  const read = (id, making) => [...document.querySelectorAll("#" + id + " a")].map(a => ({
    repo: a.getAttribute("href").replace(/\//g, ""), line: a.querySelector("span").textContent, making }));
  const written = [...read("ready", false), ...read("making", true)];

  function merge(tagged) {
    const find = repo => tagged.find(t => t.repo === repo);
    const known = new Set(written.map(w => w.repo));
    return [
      ...written.map(w => { const t = find(w.repo); return t ? { repo: w.repo, line: t.line || w.line, making: t.making } : w; }),
      ...tagged.filter(t => !known.has(t.repo)),
    ];
  }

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
