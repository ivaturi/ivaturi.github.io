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
//   Looks.icons              each app's drawing, by repository
// It also puts the app's own drawing behind its home screen, large and faint; the end of themes.css says how it looks and when it shows.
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
      dots: { en: ["dots", "a faint dotted notebook"], sv: ["prickar", "som en svagt prickad anteckningsbok"] },
      plain: { en: ["plain", "smooth"], sv: ["slät", "ingen struktur"] },
    },
    font: {
      lora: { en: ["lora", "a soft serif"], sv: ["lora", "en mjuk antikva"] },
      space: { en: ["space", "a crisp sans"], sv: ["space", "en stram sanserif"] },
    },
    layout: {
      list: { en: ["list", "names, grouped by subject"] },
      stripes: { en: ["stripes", "a row for each app, down one gradient"] },
      tiles: { en: ["tiles", "an icon and a name for each app"] },
    },
  };
  const WORDS = {
    en: { theme: "theme", texture: "texture", font: "typeface", layout: "layout", inUse: "in use", same: "same as launchpad", follows: { theme: "follows the theme you pick there", texture: "follows the texture you pick there", font: "follows the typeface you pick there" } },
    sv: { theme: "tema", texture: "struktur", font: "typsnitt", inUse: "används", same: "samma som launchpad", follows: { theme: "följer temat du väljer där", texture: "följer strukturen du väljer där", font: "följer typsnittet du väljer där" } },
  };
  // Each app's drawing, on a 512 square: the lines of its own icon.svg. Fika and Fairbairn have no icon file, so theirs were drawn for the launchpad.
  const ICONS = {
    fika: '<path d="M212 112 222 142C262 156 282 188 290 224C322 236 352 226 384 232C410 238 416 262 412 292L406 396H354L350 336C326 324 300 324 276 336L270 396H220L216 322C206 296 208 270 208 246C194 254 172 258 158 250L146 224C160 194 176 162 194 142ZM300 228C300 288 362 288 364 229M210 270C240 270 272 254 288 222M172 188 192 252M202 172V174M232 146C228 160 234 168 246 170M256 164C250 178 256 188 268 190"/>',
    bora: '<path d="M176 118V278H336V118M176 196H336M256 278V376M112 376H400"/>',
    fala: '<path d="M196 88C330 180 330 332 196 424M196 88V424M286 316C300 268 392 276 392 336S300 404 262 372M104 208 236 248"/>',
    agora: '<path d="M112 200 256 120 400 200ZM160 200V360M256 200V360M352 200V360M112 372H400"/>',
    flux: '<path class="dots" d="M112 384H400"/><path d="M112 120C140 270 220 344 400 356"/>',
    circuits: '<path d="M236 136H128V376H384V320M384 192V136H276M236 100V172M276 80V192M340 206H428L384 290ZM340 300H428"/>',
    fairbairn: '<path d="M256 172C216 144 164 136 112 144V356C164 348 216 356 256 384C296 356 348 348 400 356V144C348 136 296 144 256 172ZV384"/>',
    rasoi: '<path d="M116 232H396V312A72 72 0 0 1 324 384H188A72 72 0 0 1 116 312ZM116 268H76M396 268H436M206 176C206 150 230 150 230 124M282 176C282 150 306 150 306 124"/>',
    raaga: '<path d="M102 402A77 77 0 1 1 218 298A77 77 0 1 1 102 402ZM197 283L353 143M230 320L386 180M353 143C405 96 463 148 428 185M353 143L386 180M235 249L268 286M274 214L307 251M314 179L347 215M311 247A40 40 0 1 0 364 200M124 349L157 386"/>',
    taala: '<path d="M113 302A44 84 -18 1 1 197 275A44 84 -18 1 1 113 302ZM129 209C182 143 264 138 376 158M181 369C262 391 332 347 410 265M376 158C406 182 421 228 410 265M190 256C237 218 306 204 402 192M203 298C264 300 328 270 412 222"/><ellipse cx="155" cy="289" rx="17" ry="36" transform="rotate(-18 155 289)" style="fill:currentColor;stroke:none"/>',
    varv: '<g style="stroke-width:44"><path d="M168 241L212 187H290L336 237H392M286 195L236 291L306 335L280 413M210 347L184 385H112"/><path d="M338 117h.01" style="stroke-width:84"/></g>',   // bold on purpose (Abhi, 2027-01-01); inside the g, the launchpad's fixed line width doesn't reach it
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

  // Behind the home screen: outside #app, which every screen redraws. The launchpad has no drawing of its own here, so it gets none.
  // Without the end of themes.css, such as an older copy that a phone has kept, it has no size and doesn't show.
  document.addEventListener("DOMContentLoaded", () => {
    const app = decodeURIComponent(location.pathname.split("/")[1]);
    if (Object.hasOwn(ICONS, app)) document.body.insertAdjacentHTML("beforeend", `<svg id="home-icon" viewBox="72 72 368 368" width="0" height="0" style="position: fixed" aria-hidden="true">${ICONS[app]}</svg>`);
  });

  return {
    icons: ICONS,
    theme: find.theme, font: find.font, layout: find.layout, show, name,
    // Until you choose a texture, simple stays plain and every other theme has the blackboard's.
    texture: (id, theme) => find.texture(id) || (theme ? theme === "simple" ? "plain" : "blackboard" : null),
  };
})();
