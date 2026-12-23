// The theme (autumn or ocean, chosen in #settings) and light or dark (the switch by the title). The fonts and colors are in themes.css.
// Loaded in the head, before anything shows, so the page never opens in the wrong colors.
// Until the switch is used, light or dark follows the device. After that, it stays as you left it.
// Kept on this device under "launchpad.look.v1": { theme, mode }. "disconnect all" leaves it alone, like everything of the launchpad's own.
(function () {
  const KEY = "launchpad.look.v1", THEMES = ["autumn", "ocean"], root = document.documentElement;
  const device = matchMedia("(prefers-color-scheme: dark)");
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
    const theme = THEMES.includes(look.theme) ? look.theme : THEMES[0];
    const dark = look.mode ? look.mode === "dark" : device.matches;
    root.dataset.theme = theme;
    root.dataset.mode = dark ? "dark" : "light";
    // The bar around the page on a phone.
    document.querySelector("meta[name=theme-color]").content = getComputedStyle(root).getPropertyValue("--paper").trim();
    const button = document.getElementById("mode");
    if (!button) return;   // still in the head
    button.setAttribute("aria-checked", dark);
    document.getElementById("theme").textContent = theme;
    for (const b of document.querySelectorAll("[data-pick]")) b.setAttribute("aria-checked", b.dataset.pick === theme);
  }

  read();
  device.addEventListener("change", show);
  addEventListener("storage", read);
  document.addEventListener("DOMContentLoaded", () => {
    document.getElementById("mode").onclick = () => change({ mode: root.dataset.mode === "dark" ? "light" : "dark" });
    for (const b of document.querySelectorAll("[data-pick]")) b.onclick = () => change({ theme: b.dataset.pick });
    const page = document.getElementById("settings"), route = () => { page.hidden = location.hash !== "#settings"; };
    addEventListener("hashchange", route);
    route();
    show();
  });
})();
