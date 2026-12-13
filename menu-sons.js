// Menu F4 commun aux mods « Sons d'armes réalistes » et « Sons d'environnement réalistes ».
// Le même fichier est dans les deux mods : le premier chargé crée le menu, l'autre y ajoute sa section.
// Une section dont le mod n'est pas installé est affichée grisée.

const CONNUS = [
  { id: "armes", titre: "SONS D'ARMES RÉALISTES", couleur: "#e4b21e", lien: "https://mk83-fr.github.io/dropnauts-sons-armes-realistes/mod.json" },
  { id: "environnement", titre: "SONS D'ENVIRONNEMENT", couleur: "#8fd0a0", lien: "https://mk83-fr.github.io/dropnauts-sons-environnement/mod.json" },
];
const CLE_PLIES = "menu-sons.plies";

function creerMenu() {
  const sections = new Map();
  let plies = {}; try { plies = JSON.parse(localStorage.getItem(CLE_PLIES) || "{}") || {}; } catch (_) {}
  const panneau = document.createElement("div");
  panneau.id = "menu-sons-mk";
  panneau.style.cssText = "position:fixed;top:70px;right:20px;width:340px;max-height:82vh;overflow:auto;z-index:100000;display:none;background:rgba(14,17,20,.96);border:1px solid #6a6450;color:#e6e2cf;font:13px 'Barlow Condensed','Arial Narrow',sans-serif;padding:10px 14px 12px;box-shadow:0 8px 30px rgba(0,0,0,.5)";
  document.body.appendChild(panneau);
  for (const t of ["keydown", "keyup", "keypress", "wheel", "pointerdown", "mousedown"]) panneau.addEventListener(t, (e) => e.stopPropagation());

  const ouvert = () => panneau.style.display !== "none";
  function dessiner() {
    panneau.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px"><b style="font-size:17px;letter-spacing:1px">SONS RÉALISTES</b><span style="opacity:.6">F4 · fermer</span></div>`;
    for (const c of CONNUS) {
      const s = sections.get(c.id), bloc = document.createElement("div");
      bloc.style.cssText = `border:1px solid ${s ? c.couleur + "66" : "#33332c"};margin:8px 0;padding:8px 10px`;
      const tete = document.createElement("div");
      tete.style.cssText = "display:flex;justify-content:space-between;align-items:center;cursor:" + (s ? "pointer" : "default");
      tete.innerHTML = `<b style="font-size:15px;letter-spacing:1px;color:${s ? c.couleur : "#77756a"}">${s ? (plies[c.id] ? "▸ " : "▾ ") : ""}${c.titre}</b><span style="opacity:.6">${s ? "v" + s.version : "non installé"}</span>`;
      bloc.appendChild(tete);
      if (!s) {
        bloc.style.opacity = "0.45"; bloc.style.filter = "grayscale(1)";
        const aide = document.createElement("div");
        aide.style.cssText = "margin-top:5px;line-height:1.35;user-select:text";
        aide.innerHTML = `Ce mod n'est pas installé. Pour l'ajouter (menu Mods du jeu) :<br><code style="font-size:11px;word-break:break-all;color:#cfcab4">${c.lien}</code>`;
        bloc.appendChild(aide);
      } else {
        tete.addEventListener("click", () => { plies[c.id] = !plies[c.id]; try { localStorage.setItem(CLE_PLIES, JSON.stringify(plies)); } catch (_) {} dessiner(); });
        if (!plies[c.id]) { const corps = document.createElement("div"); corps.style.marginTop = "6px"; bloc.appendChild(corps); try { s.dessiner(corps, dessiner); } catch (e) { corps.textContent = "Erreur : " + e.message; } }
      }
      panneau.appendChild(bloc);
    }
  }
  const touche = (e) => {
    if (e.key !== "F4" || e.repeat) return;
    e.preventDefault(); e.stopPropagation();
    if (ouvert()) panneau.style.display = "none"; else { dessiner(); panneau.style.display = "block"; }
  };
  window.addEventListener("keydown", touche, true);

  const menu = {
    version: 1,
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

// Ajoute la section d'un mod au menu F4 commun. Renvoie la fonction qui l'enlève.
// section = { id: "armes" | "environnement", version, dessiner(conteneur, redessinerTout) }
export function inscrireMenuSons(section) {
  const m = globalThis.__menuSonsMK && document.body.contains(document.getElementById("menu-sons-mk")) ? globalThis.__menuSonsMK : (globalThis.__menuSonsMK = creerMenu());
  return m.inscrire(section);
}
