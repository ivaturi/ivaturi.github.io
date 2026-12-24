// The release notes, at #versions, laid out as in the other apps: what's new in each version, newest first.
// They are read straight from CHANGELOG.md, so the history is written once.
// The version in index.html is the one in use.
(function () {
  const home = document.getElementById("home"), log = document.getElementById("versions"), list = document.getElementById("log");
  const number = document.getElementById("version").textContent;
  const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

  function el(tag, text, name) {
    const e = document.createElement(tag);
    if (text) e.textContent = text;
    if (name) e.className = name;
    return e;
  }
  const plain = t => t.replace(/\*\*(.+?)\*\*/g, "$1").replace(/\*(.+?)\*/g, "$1").replace(/`(.+?)`/g, "$1");
  function when(date) {
    const [y, m, d] = date.split("-").map(Number);
    return `${d} ${MONTHS[m - 1]} ${y}`;
  }

  // Only the first part of an entry is shown: what's new. The rest stays in CHANGELOG.md.
  function parse(md) {
    const all = [];
    let v = null, parts = 0;
    for (const line of md.split("\n")) {
      const head = line.match(/^## (\S+) · (.+?)(?: \((\d{4}-\d\d-\d\d)\))?\s*$/), item = line.match(/^- (.+)/);
      if (head) { all.push(v = { number: head[1], name: head[2], date: head[3], news: [] }); parts = 0; }
      else if (/^\*\*.+\*\*\s*$/.test(line)) parts++;
      else if (v && item && parts === 1) v.news.push(item[1]);
    }
    return all;
  }

  function entry(v) {
    const e = el("article"), h = el("h3"), news = el("ul");
    h.append(el("small", v.number), el("strong", plain(v.name)));
    if (v.date) h.append(el("time", when(v.date)));
    news.append(...v.news.map(n => el("li", plain(n))));
    e.append(h, news);
    return e;
  }

  let loaded = false;
  function route() {
    const on = location.hash === "#versions";
    home.hidden = on || ["#sync", "#disconnect", "#settings", "#customize"].includes(location.hash);   // the first two: sync.js; the rest: theme.js
    log.hidden = !on;
    scrollTo(0, 0);
    if (!on || loaded) return;
    list.replaceChildren(el("p", "loading…"));
    fetch("CHANGELOG.md?v=" + number)
      .then(r => r.ok ? r.text() : Promise.reject(r.status))
      .then(md => { list.replaceChildren(...parse(md).map(entry)); loaded = true; })
      .catch(() => list.replaceChildren(el("p", "couldn't load them. check you're online and try again.")));
  }
  addEventListener("hashchange", route);
  route();
})();
