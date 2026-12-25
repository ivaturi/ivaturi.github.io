// The looks to choose from, one list for the launchpad and every app: the themes, the textures and the typefaces, their names and notes,
// and the page where you choose ("customize", in settings). The apps load this file as /looks.js, before their own js/theme.js.
// The colors are in themes.css, and the strip of each theme in settings.css. For another theme, add it there and here, and every app has it.
//
//   Looks.theme(id), Looks.texture(id), Looks.font(id)   the id if there is such a one, else null
//   Looks.show(el, host, lang)   fills el with the choices. The host is a js/theme.js:
//       kinds             what to show, in this order: "theme", "texture", "font", "layout" (the launchpad only)
//       follows           true in an app, which can have the "same as launchpad"
//       own(kind)         the id in use, or null for the same as the launchpad
//       pick(kind, id)    choose one, or null for the same as the launchpad
//   Looks.name(host, lang)   the theme in use, for the row in settings that opens the page
window.Looks = (function () {
  // Per language: name, note. Two themes for each season (Abhi, 2026-12-24).
  const CHOICES = {
    theme: {
      slate: { en: ["slate", "pebble in light, blackboard in dark"], sv: ["skiffer", "småsten i ljust, griffeltavla i mörkt"] },
      ocean: { en: ["ocean", "shore in light, deep in dark"], sv: ["hav", "strand i ljust, djup i mörkt"] },
      simple: { en: ["simple", "plain paper, in light or dark"], sv: ["enkelt", "vanligt papper, i ljust eller mörkt"] },
      aurora: { en: ["aurora", "winter: night blue to green"], sv: ["norrsken", "vinter: nattblått till grönt"] },
      dusk: { en: ["dusk", "winter: a blue-violet afternoon"], sv: ["skymning", "vinter: en blåviolett eftermiddag"] },
      blossom: { en: ["blossom", "spring: dusty pink"], sv: ["blomning", "vår: dämpat rosa"] },
      leaf: { en: ["leaf", "spring: fresh green"], sv: ["löv", "vår: friskt grönt"] },
      lupin: { en: ["lupin", "summer: blue to violet to pink"], sv: ["lupin", "sommar: blått till violett till rosa"] },
      sea: { en: ["sea", "summer: deep blue to turquoise"], sv: ["bad", "sommar: djupblått till turkost"] },
      moss: { en: ["moss", "autumn: olive to beige"], sv: ["mossa", "höst: olivgrönt till beige"] },
      mushroom: { en: ["mushroom", "autumn: soft brown-gray"], sv: ["svamp", "höst: mjukt brungrått"] },
    },
    texture: {
      blackboard: { en: ["blackboard", "fine chalk dust"], sv: ["griffeltavla", "fint kritdamm"] },
      paper: { en: ["paper", "handmade, with loose fibers"], sv: ["papper", "handgjort, med lösa fibrer"] },
      linen: { en: ["linen", "a soft weave"], sv: ["linne", "en mjuk väv"] },
      stone: { en: ["stone", "split slate"], sv: ["sten", "kluven skiffer"] },
      wood: { en: ["wood", "long, quiet grain"], sv: ["trä", "långa, lugna ådror"] },
      dots: { en: ["dots", "like a dotted notebook"], sv: ["prickar", "som en prickad anteckningsbok"] },
      plain: { en: ["plain", "smooth"], sv: ["slät", "ingen struktur"] },
    },
    font: {
      lora: { en: ["lora", "a soft serif"], sv: ["lora", "en mjuk antikva"] },
      space: { en: ["space", "a crisp sans"], sv: ["space", "en stram sanserif"] },
    },
    layout: {
      list: { en: ["list", "names, grouped by subject"] },
      stripes: { en: ["stripes", "a band across the page for each app"] },
      tiles: { en: ["tiles", "an icon and a name for each app"] },
    },
  };
  const WORDS = {
    en: { theme: "theme", texture: "texture", font: "typeface", layout: "layout", inUse: "in use", same: "same as launchpad", follows: { theme: "follows the theme you pick there", texture: "follows the texture you pick there", font: "follows the typeface you pick there" } },
    sv: { theme: "tema", texture: "struktur", font: "typsnitt", inUse: "används", same: "samma som launchpad", follows: { theme: "följer temat du väljer där", texture: "följer strukturen du väljer där", font: "följer typsnittet du väljer där" } },
  };
  const GONE = { autumn: "mushroom", bento: "stripes" };   // what took the place of one that has been removed
  const known = kind => id => { const now = Object.hasOwn(GONE, id) ? GONE[id] : id; return Object.hasOwn(CHOICES[kind], now) ? now : null; };
  const find = Object.fromEntries(Object.keys(CHOICES).map(kind => [kind, known(kind)]));

  function rows(kind, host, lang) {
    const w = WORDS[lang], row = (id, [name, note]) =>
      `<button class="s-row s-${id || "same"}" type="button" role="radio" data-kind="${kind}" data-id="${id}"><span><b>${name}</b> <em>${w.inUse}</em><small>${note}</small></span>${kind === "theme" && id ? `<i aria-hidden="true"></i>` : ""}</button>`;
    return `<p class="s-label">${w[kind]}</p><div role="radiogroup" aria-label="${w[kind]}">${host.follows ? row("", [w.same, w.follows[kind]]) : ""}${Object.entries(CHOICES[kind]).map(([id, text]) => row(id, text[lang])).join("")}</div>`;
  }
  function show(el, host, lang = "en") {
    const mark = () => { for (const b of el.querySelectorAll("[data-kind]")) b.setAttribute("aria-checked", (b.dataset.id || null) === host.own(b.dataset.kind)); };
    el.innerHTML = host.kinds.map(kind => rows(kind, host, lang)).join("");
    el.onclick = e => {
      const b = e.target.closest("[data-kind]");
      if (b) { host.pick(b.dataset.kind, b.dataset.id || null); mark(); }
    };
    mark();
  }
  const name = (host, lang = "en") => host.own("theme") ? CHOICES.theme[host.own("theme")][lang][0] : WORDS[lang].same;

  return {
    theme: find.theme, font: find.font, layout: find.layout, show, name,
    // Until you choose a texture, simple stays plain and every other theme has the blackboard's.
    texture: (id, theme) => find.texture(id) || (theme ? theme === "simple" ? "plain" : "blackboard" : null),
  };
})();
