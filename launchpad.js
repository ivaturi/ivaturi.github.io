// Fills the two lists from GitHub topics, so adding or promoting an app needs no change here:
//   launchpad                    the app shows, as ready
//   launchpad + in-the-making    it shows in the second list instead
// Name = the repository's name, line = its description, link = /<repository>/ on this site.
// The list in index.html is what shows until GitHub first answers; after that, the last answer is kept
// in this browser, so the page opens at once and still works when GitHub can't be reached.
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

  let kept = null;
  try { kept = localStorage.getItem(KEY); if (kept) show(JSON.parse(kept)); } catch (e) { kept = null; }

  fetch(ASK)
    .then(r => r.ok ? r.json() : Promise.reject(r.status))
    .then(d => {
      // Nothing tagged, or only part of an answer: keep what is showing.
      if (d.incomplete_results || !d.items.length) return;
      const apps = toApps(d.items), now = JSON.stringify(apps);
      if (now === kept) return;
      show(apps);
      try { localStorage.setItem(KEY, now); } catch (e) {}
    })
    .catch(() => {});
})();
