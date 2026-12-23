import { $t } from "./langue.js?v=1.2.0";
// Menu F4 commun aux mods « Sons d'armes réalistes » et « Sons d'environnement réalistes ».
// Même fichier dans les deux mods : le premier chargé crée le menu, l'autre y ajoute son onglet.
// Utilise les composants d'interface du jeu (ui-panel, ui-tabs, ui-toggle, ui-slider…) : même apparence que les menus du jeu.
// Un onglet dont le mod n'est pas installé est grisé, avec le lien pour l'ajouter.

const CONNUS = [
  { id: "armes", onglet: $t("Armes"), nom: $t("Sons d'armes réalistes"), lien: "https://mk83-fr.github.io/dropnauts-sons-armes-realistes/mod.json" },
  { id: "environnement", onglet: $t("Environnement"), nom: $t("Sons d'environnement réalistes"), lien: "https://mk83-fr.github.io/dropnauts-sons-environnement/mod.json" },
];
const CLE_ONGLET = "menu-sons.onglet";

// --- petits éléments au style du jeu, pour les sections des mods
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
export const ui = {
  esc,
  // interrupteur : <button data-ATTR="cle">, sa propriété .checked suit l'état et il émet « change »
  inter: (attr, cle, label, on, aide) => `<button type="button" class="ui-toggle${on ? " is-on" : ""}" role="switch" aria-checked="${!!on}" data-${attr}="${esc(cle)}"${aide ? ` data-tip="${esc(aide)}" title="${esc(aide)}"` : ""} style="display:flex;width:100%;margin:3px 0;text-align:left"><i></i><span>${label}</span></button>`,
  section: (t) => `<div class="ui-section">${t}</div>`,
  curseur: (attr, cle, label, pct, max = 150) => `<div style="margin:6px 0 2px"><div style="display:flex;justify-content:space-between;gap:8px"><span class="ui-label">${label}</span><b class="ui-data" data-v="${esc(cle)}">${Math.round(pct)} %</b></div><input type="range" class="ui-slider" min="0" max="${max}" step="5" value="${Math.round(pct)}" data-${attr}="${esc(cle)}" style="width:100%;--v:${(Math.min(pct, max) / max).toFixed(3)}"></div>`,
  info: (t) => `<div class="ui-muted" style="margin:0 0 6px">${t}</div>`,
  bouton: (t, attrs = "", genre = "") => `<button type="button" class="ui-btn ui-btn--sm${genre ? " ui-btn--" + genre : ""}" ${attrs}>${t}</button>`,
};

function creerMenu() {
  const sections = new Map();
  let actif = null; try { actif = localStorage.getItem(CLE_ONGLET); } catch (_) {}
  const panneau = document.createElement("section");
  panneau.id = "menu-sons-mk";
  panneau.className = "ui-panel ui-panel--accent";
  panneau.style.cssText = "position:fixed;top:64px;right:14px;width:330px;max-height:calc(100vh - 90px);z-index:100000;display:none";
  document.body.appendChild(panneau);
  const st = document.createElement("style"); st.id = "menu-sons-style";
  st.textContent = `#menu-sons-mk .ui-toggle{justify-content:space-between;gap:12px}
#menu-sons-mk .ui-toggle>span{order:-1;font:400 13px/1.3 var(--font-body,Barlow,sans-serif);text-transform:none;letter-spacing:0;color:var(--text-2,#c0cad0)}
#menu-sons-mk .ui-toggle.is-on>span{color:var(--text-1,#eef2f3)}`;
  panneau.appendChild(st);
  for (const t of ["keydown", "keyup", "keypress", "wheel", "pointerdown", "mousedown"]) panneau.addEventListener(t, (e) => e.stopPropagation());
  // interrupteurs et curseurs du jeu : comportement commun
  panneau.addEventListener("click", (e) => {
    const b = e.target.closest(".ui-toggle"); if (!b || !panneau.contains(b) || b.disabled) return;
    const on = !b.classList.contains("is-on"); b.classList.toggle("is-on", on); b.setAttribute("aria-checked", on); b.checked = on;
    b.dispatchEvent(new Event("change", { bubbles: true }));
  });
  panneau.addEventListener("input", (e) => { const s = e.target; if (s.classList?.contains("ui-slider")) s.style.setProperty("--v", (s.value / s.max).toFixed(3)); });

  const ouvert = () => panneau.style.display !== "none";
  const fermer = () => { panneau.style.display = "none"; };
  function dessiner() {
    if (!actif || !CONNUS.some((c) => c.id === actif)) actif = (CONNUS.find((c) => sections.has(c.id)) || CONNUS[0]).id;
    const c = CONNUS.find((x) => x.id === actif), s = sections.get(actif);
    panneau.innerHTML = `<header class="ui-panel__head"><h3 class="ui-panel__title">${$t("Sons réalistes")}</h3><span class="ui-kbd" style="margin-left:auto">F4</span><button type="button" class="ui-btn ui-btn--ghost ui-btn--sm ui-btn--icon" data-fermer title="${$t("Fermer (F4)")}" style="margin-left:4px">✕</button></header>
      <nav class="ui-tabs" role="tablist">${CONNUS.map((x) => `<button type="button" class="ui-tab${x.id === actif ? " is-active" : ""}" role="tab" data-onglet="${x.id}"${sections.has(x.id) ? "" : ` style="opacity:.5" title="${$t("Mod non installé")}"`}><span>${x.onglet}</span></button>`).join("")}</nav>`;
    panneau.appendChild(st);
    const corps = document.createElement("div"); corps.className = "ui-panel__body"; panneau.appendChild(corps);
    if (!s) {
      corps.innerHTML = `<div style="opacity:.5;filter:grayscale(1)"><div style="display:flex;gap:6px;align-items:center;margin-bottom:6px"><b class="ui-strong">${c.nom}</b><span class="ui-tag ui-tag--muted">${$t("non installé")}</span></div>
        <div class="ui-muted">${$t("Ce mod n'est pas installé. Pour l'ajouter, colle ce lien dans le menu Mods du jeu :")}</div>
        <code style="display:block;margin-top:6px;font-size:11px;word-break:break-all;user-select:all">${c.lien}</code></div>`;
    } else {
      try { s.dessiner(corps, dessiner); } catch (e) { corps.textContent = $t("Erreur : ") + e.message; }
      if (s.pied) { const pied = document.createElement("footer"); pied.className = "ui-panel__foot"; panneau.appendChild(pied); try { s.pied(pied, dessiner); } catch (_) {} }
    }
  }
  panneau.addEventListener("click", (e) => {
    if (e.target.closest("[data-fermer]")) { fermer(); return; }
    const o = e.target.closest("[data-onglet]"); if (!o) return;
    actif = o.dataset.onglet; try { localStorage.setItem(CLE_ONGLET, actif); } catch (_) {} dessiner();
  });
  const touche = (e) => {
    if (e.key === "Escape" && ouvert()) { fermer(); return; }
    if (e.key !== "F4" || e.repeat) return;
    e.preventDefault(); e.stopPropagation();
    if (ouvert()) fermer(); else { dessiner(); panneau.style.display = "flex"; }
  };
  window.addEventListener("keydown", touche, true);

  const menu = {
    version: 2,
    inscrire(section) {
      sections.set(section.id, section);
      if (ouvert()) dessiner();
      return () => {
        if (sections.get(section.id) !== section) return;
        sections.delete(section.id);
        if (!sections.size) { window.removeEventListener("keydown", touche, true); panneau.remove(); if (globalThis.__menuSonsMK === menu) delete globalThis.__menuSonsMK; }
        else if (ouvert()) dessiner();
      };
    },
    redessiner() { if (ouvert()) dessiner(); },
  };
  return menu;
}

// Ajoute l'onglet d'un mod au menu F4 commun. Renvoie la fonction qui l'enlève.
// section = { id: "armes" | "environnement", version, dessiner(corps, toutRedessiner), pied?(pied, toutRedessiner) }
export function inscrireMenuSons(section) {
  let m = globalThis.__menuSonsMK;
  // un ancien menu (version 1, d'un mod pas encore mis à jour) est remplacé par celui-ci
  if (!m || (m.version || 1) < 2 || !document.getElementById("menu-sons-mk")) {
    document.getElementById("menu-sons-mk")?.remove();
    m = globalThis.__menuSonsMK = creerMenu();
  }
  return m.inscrire(section);
}
