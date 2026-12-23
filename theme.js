// The theme (autumn, ocean or simple) and the typeface (Lora or Space Grotesk), both chosen in #settings, and light or dark (the sun).
// The fonts and colors are in themes.css.
// Loaded in the head, before anything shows, so the page never opens in the wrong colors.
// Until you choose, it is ocean in light ("shore") with Space Grotesk.
// Kept on this device under "launchpad.look.v1": { theme, font, mode }. "disconnect all" leaves it alone, like everything of the launchpad's own.
(function () {
  const KEY = "launchpad.look.v1", THEMES = ["autumn", "ocean", "simple"], FONTS = ["lora", "space"], root = document.documentElement;
  let look = {};

  function read() {
    try { look = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) {}
    show();
  }
  function change(part) {
    Object.assign(look, part);
    try { localStorage.setItem(KEY, JSON.stringify(look)); } catch (e) {}   // it still changes, until the page is closed
    show();
  }
  function show() {
    const theme = THEMES.includes(look.theme) ? look.theme : "ocean";
    const font = FONTS.includes(look.font) ? look.font : "space";
    const dark = look.mode === "dark";
    root.dataset.theme = theme;
    root.dataset.font = font;
    root.dataset.mode = dark ? "dark" : "light";
    // The bar around the page on a phone.
    document.querySelector("meta[name=theme-color]").content = getComputedStyle(root).getPropertyValue("--paper").trim();
    const button = document.getElementById("mode");
    if (!button) return;   // still in the head
    button.setAttribute("aria-checked", dark);
    for (const b of document.querySelectorAll("[data-pick]")) b.setAttribute("aria-checked", b.dataset.pick === theme);
    for (const b of document.querySelectorAll("[data-font-pick]")) b.setAttribute("aria-checked", b.dataset.fontPick === font);
  }

  read();
  addEventListener("storage", read);
  document.addEventListener("DOMContentLoaded", () => {
    document.getElementById("mode").onclick = () => change({ mode: root.dataset.mode === "dark" ? "light" : "dark" });
    for (const b of document.querySelectorAll("[data-pick]")) b.onclick = () => change({ theme: b.dataset.pick });
    for (const b of document.querySelectorAll("[data-font-pick]")) b.onclick = () => change({ font: b.dataset.fontPick });
    const page = document.getElementById("settings"), route = () => { page.hidden = location.hash !== "#settings"; };
    addEventListener("hashchange", route);
    route();
    show();
  });
})();
