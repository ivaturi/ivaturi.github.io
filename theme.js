// The look of this page: the theme, the texture, the typeface and the home page's layout, all chosen in #customize, and light or dark (the sun).
// looks.js has the list of them and the page where you choose, and themes.css the fonts and colors.
// Loaded in the head, before anything shows, so the page never opens in the wrong colors.
// Until you choose, it is slate in dark ("blackboard") with Space Grotesk, as a list. Before 0.13.0 it was ocean in light, and only what you had picked was
// kept, so a choice from then without a theme or a mode still means those. The apps' js/theme.js reads it the same way.
// Kept on this device under "launchpad.look.v1": { theme, texture, font, mode, layout }. The layout is only for this page: the apps don't read it.
// "disconnect all" leaves it alone, like everything of the launchpad's own.
(function () {
  const KEY = "launchpad.look.v1", root = document.documentElement;
  let look;

  function read() {
    let chosen = null;
    try { chosen = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
    look = chosen ? { theme: "ocean", font: "space", mode: "light", ...chosen } : { theme: "slate", font: "space", mode: "dark" };
    show();
  }
  function change(part) {
    Object.assign(look, part);
    try { localStorage.setItem(KEY, JSON.stringify(look)); } catch (e) {}   // it still changes, until the page is closed
    show();
  }
  function show() {
    const theme = Looks.theme(look.theme) || "slate";
    root.dataset.theme = theme;
    root.dataset.texture = Looks.texture(look.texture, theme);
    root.dataset.font = Looks.font(look.font) || "space";
    root.dataset.mode = look.mode === "dark" ? "dark" : "light";
    root.dataset.layout = Looks.layout(look.layout) || "list";
    bar();
    const suns = document.querySelectorAll(".mode");
    if (!suns.length) return;   // still in the head
    for (const sun of suns) sun.setAttribute("aria-checked", look.mode === "dark");
    document.getElementById("look").textContent = `${Looks.name(host)}, ${root.dataset.layout}`;
  }
  // What looks.js asks, to show the choices and make one.
  const host = { kinds: ["theme", "texture", "font", "layout"], follows: false, own: kind => root.dataset[kind], pick: (kind, id) => change({ [kind]: id }) };

  // The bar around the page on a phone: the paper's color, or the darker or lighter one behind the stripes or tiles.
  function bar() {
    const home = document.getElementById("home");
    let color = getComputedStyle(root).getPropertyValue("--paper").trim();
    if (root.dataset.layout !== "list" && home && !home.hidden) {
      const ground = getComputedStyle(home, "::before").backgroundColor, mixed = ground.match(/^color\(srgb ([\d.]+) ([\d.]+) ([\d.]+)\)$/);   // how a browser gives a color-mix
      color = mixed ? `rgb(${mixed.slice(1).map(v => Math.round(v * 255)).join(", ")})` : ground;
    }
    document.querySelector("meta[name=theme-color]").content = color;
  }

  read();
  addEventListener("storage", read);
  document.addEventListener("DOMContentLoaded", () => {
    // At the top right of every other page: the name, which goes home, and the home page's sun.
    const sun = document.querySelector(".mode");
    for (const header of document.querySelectorAll("main header")) {
      header.insertAdjacentHTML("beforeend", `<a class="app-mark" href="#" aria-label="launchpad, home"><em>launch</em>pad<span>.</span></a>`);
      header.append(sun.cloneNode(true));
    }
    for (const each of document.querySelectorAll(".mode")) each.onclick = () => change({ mode: root.dataset.mode === "dark" ? "light" : "dark" });
    new MutationObserver(bar).observe(document.getElementById("home"), { attributes: true, attributeFilter: ["hidden"] });
    const route = () => {
      for (const id of ["settings", "customize"]) document.getElementById(id).hidden = location.hash !== "#" + id;
      if (location.hash === "#customize") Looks.show(document.getElementById("looks"), host);
    };
    addEventListener("hashchange", route);
    route();
    show();
  });
})();
