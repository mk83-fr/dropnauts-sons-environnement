// Sons d'environnement réalistes — Dropnauts
// Vent, pluie, orage, neige, faune, base, colonie, grottes, vaisseau, bataille lointaine, après la bataille, nuit.
// Vrais enregistrements CC0 (voir LICENCES.md). Menu : touche F9.

import { creerAmbiance, FICHIERS_AMBIANCE } from "./ambiance.js?v=1.0.1";

const VERSION = "1.0.1";
const CLE = "sons-environnement.reglages";
const DEFAUT = { actif: true, volume: 1, reduireJeu: true, bataille: true, faune: true, meteo: true };
const BATAILLE = ["fusil-1", "fusil-2", "fusil-3", "explosion-1", "explosion-2"];

export default async function setup() {
  const R = (() => { try { return { ...DEFAUT, ...(JSON.parse(localStorage.getItem(CLE) || "null") || {}) }; } catch (_) { return { ...DEFAUT }; } })();
  const sauver = () => { try { localStorage.setItem(CLE, JSON.stringify(R)); } catch (_) {} };
  const M = { mix: null, ecoute: null, batiments: null };
  let ctx = null, amb = null, sortie = null, fini = false, reduit = null;
  const B = {}, BAT = [];

  // --- moteur du jeu : mélange audio (bus « ambiance »), position de la caméra, bâtiments
  async function trouverMoteur() {
    const urls = performance.getEntriesByType("resource").map((e) => e.name);
    try {
      const u = urls.find((n) => /\/assets\/boot-[^/?#]+\.js$/.test(n));
      if (u) { const X = await import(u); for (const v of Object.values(X)) {
        if (v && typeof v === "object" && !M.mix && "muffle" in v && "bus" in v && v.bus?.ambient) M.mix = v;
        else if (v && typeof v === "object" && !M.ecoute && "range" in v && "yaw" in v && "space" in v && "x" in v && "z" in v) M.ecoute = v;
      } }
      const ug = urls.find((n) => /\/assets\/garrison-occupy-[^/?#]+\.js$/.test(n));
      if (ug) { const G = await import(ug); if (typeof G.buildings === "function") M.batiments = G.buildings; }
    } catch (_) {}
  }
  const ecouteur = () => {
    const E = M.ecoute; if (E && Number.isFinite(E.x)) return E;
    const r = globalThis.__game?.pr?.rig; return r && Number.isFinite(r.x) ? { x: r.x, z: r.z, range: Math.max(40, (r.zoom || 50) * 1.3), space: "open" } : null;
  };
  const vue = () => { const d = globalThis.__director; if (!d || (!d.tr && !d.active)) return "tactical"; return (d.tr ? d.tr.to?.name : d.active?.name) || "ship"; };

  // --- état des combats : intensité près de la caméra, bataille hors de l'écran, après la bataille
  const C = { combat: 0, pic: 0, finT: -1e9, loin: false };
  function combats(g, L) {
    let pres = 0, loin = 0;
    for (const e of g?.enemies || []) {
      if (!e || e.alive === false || e.dead || !e.pos || !e.target || e.calm || e.neutral) continue;
      const d = Math.hypot(e.pos.x - L.x, e.pos.z - L.z);
      if (d < L.range * 1.1) pres++; else if (d < L.range * 4) loin++;
    }
    const cible = Math.min(1, pres / 6);
    C.combat += (cible - C.combat) * (cible > C.combat ? 0.6 : 0.08);
    if (C.combat > 0.35) C.pic = Math.max(C.pic, C.combat);
    if (C.pic > 0.35 && C.combat < 0.1) { C.finT = performance.now(); C.pic = 0; }
    C.loin = loin > 2 && pres < 2;
  }

  // --- contexte lu par le moteur d'ambiance
  const T = { v: "open", t: -1e9 };
  function terrain(g) {
    const now = performance.now(); if (now - T.t < 1500) return T.v; T.t = now;
    const mots = [g?.site?.sub, g?.site?.biome, g?.site?.type, g?.planet?.biome, g?.planet?.sub, g?.planet?.kind].filter(Boolean).join(" ").toLowerCase();
    T.v = (g?.atmos?.snow > 0.35 || /frozen|snow|ice|tundra|arctic|glacier/.test(mots)) ? "neige"
      : /canyon|crevasse|mountain|cliff|ravine|highland|gorge|mesa/.test(mots) ? "montagne"
      : /forest|jungle|wood|temperate|swamp|grass|bloom|marsh/.test(mots) ? "foret" : "open";
    return T.v;
  }
  function pres_base(g, L) {
    for (const st of g?.fob?.structures || []) { if (!st?.built || st.wrecked) continue; const x = st.x ?? st.pos?.x, z = st.z ?? st.pos?.z; if (Number.isFinite(x) && Math.hypot(x - L.x, z - L.z) < 45) return true; }
    return false;
  }
  function env() {
    const g = globalThis.__game, L = ecouteur();
    if (!R.actif || !g || !L) return null;
    const v = vue();
    if (v !== "tactical") return { actif: true, lieu: "vaisseau", terrain: "open", pluie: 0, tempete: 0, nuit: 0, combat: 0, apresBataille: 0 };
    combats(g, L);
    const a = g.atmos || {};
    const sp = L.space;
    const urb = sp === "street";
    return {
      actif: true,
      lieu: sp === "cave" ? "cave" : sp === "ship" ? "vaisseau" : sp === "building" ? "indoor" : "dehors",
      terrain: urb ? "urban" : terrain(g),
      pluie: R.meteo ? Math.min(1, +a.wet || 0) : 0, tempete: R.meteo ? Math.min(1, +a.stormCut || 0) : 0,
      nuit: Math.min(1, (+a.night || 0) / 0.85),
      combat: R.faune ? C.combat : 0,
      apresBataille: Math.max(0, 1 - (performance.now() - C.finT) / 45000),
      base: pres_base(g, L),
      colonie: !!(g.site?.colony || /colony|town|city|outpost/i.test(String(g.site?.type || ""))),
      batailleLoin: R.bataille && C.loin,
    };
  }

  // --- bataille lointaine : vrais tirs et explosions, très filtrés, à l'horizon
  function batailleLoin() {
    if (!BAT.length || !ctx) return;
    const n = Math.random() < 0.75 ? Math.floor(1 + Math.random() * 5) : 1, cote = Math.random() < 0.5 ? -0.7 : 0.7;
    for (let i = 0; i < n; i++) {
      const expl = i === 0 && Math.random() < 0.25;
      const b = expl ? BAT[3 + Math.floor(Math.random() * 2)] : BAT[Math.floor(Math.random() * 3)]; if (!b) continue;
      const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), p = ctx.createStereoPanner?.();
      s.buffer = b; s.playbackRate.value = 0.94 + Math.random() * 0.1; f.type = "lowpass"; f.frequency.value = expl ? 500 : 900;
      g.gain.value = (expl ? 0.45 : 0.2) * (0.6 + Math.random() * 0.4);
      s.connect(f); f.connect(g); if (p) { p.pan.value = cote + (Math.random() - 0.5) * 0.4; g.connect(p); p.connect(sortie); } else g.connect(sortie);
      s.start(ctx.currentTime + i * (0.09 + Math.random() * 0.15));
      s.onended = () => { try { s.disconnect(); f.disconnect(); g.disconnect(); p?.disconnect(); } catch (_) {} };
    }
  }

  // --- ambiance du jeu réduite (sans toucher à tes réglages de volume)
  function reduireAmbianceJeu() {
    const n = M.mix?.evDuck?.ambient?.gain || M.mix?.duckNode?.ambient?.gain; if (!n || !ctx) return;
    const voulu = R.actif && R.reduireJeu ? 0.35 : 1;
    if (reduit !== voulu) { reduit = voulu; try { n.setTargetAtTime(voulu, ctx.currentTime, 1); } catch (_) {} }
  }

  async function demarrer() {
    ctx = M.mix?.ctx || globalThis.__game?.sound?.ctx; if (!ctx) return false;
    const bus = M.mix?.bus?.ambient && M.mix.ctx === ctx ? M.mix.bus.ambient : null;
    sortie = ctx.createGain(); sortie.gain.value = bus ? 1.6 : 0.7; sortie.connect(bus || ctx.destination);
    const charger = async (p) => { try { const r = await fetch(new URL(p, import.meta.url)); return r.ok ? await ctx.decodeAudioData(await r.arrayBuffer()) : null; } catch (_) { return null; } };
    await Promise.all(Object.entries(FICHIERS_AMBIANCE).map(async ([k, f]) => { const b = await charger("./sons/ambiance/" + f + ".mp3"); if (b) B[k] = b; }));
    for (const f of BATAILLE) BAT.push(await charger("./sons/bataille/" + f + ".mp3"));
    if (fini) return true;
    amb = creerAmbiance(ctx, sortie, B, env, { volume: () => 0.6 * R.volume, batailleLoin });
    return true;
  }

  // --- menu F6
  const panneau = document.createElement("div");
  panneau.style.cssText = "position:fixed;top:70px;right:20px;width:300px;z-index:100000;display:none;background:rgba(14,17,20,.96);border:1px solid #5a9a6a;color:#e6e2cf;font:13px 'Barlow Condensed','Arial Narrow',sans-serif;padding:12px 14px;box-shadow:0 8px 30px rgba(0,0,0,.5)";
  document.body.appendChild(panneau);
  const ligne = (k, t) => `<label style="display:flex;gap:8px;margin:5px 0;cursor:pointer"><input type="checkbox" data-k="${k}" ${R[k] ? "checked" : ""}> ${t}</label>`;
  const dessiner = () => { panneau.innerHTML = `<div style="display:flex;justify-content:space-between;margin-bottom:8px"><b style="font-size:16px;color:#8fd0a0">SONS D'ENVIRONNEMENT</b><span style="opacity:.6">v${VERSION} · F9</span></div>
    ${ligne("actif", "Ambiances activées")}${ligne("reduireJeu", "Baisser l'ambiance d'origine du jeu")}${ligne("meteo", "Pluie, orage, tempête")}${ligne("faune", "Les animaux se taisent pendant les combats")}${ligne("bataille", "Bataille lointaine (combats hors de l'écran)")}
    <div style="margin:8px 0 2px">Volume : <b data-v>${Math.round(R.volume * 100)} %</b></div><input type="range" min="0" max="200" step="5" value="${Math.round(R.volume * 100)}" data-vol style="width:100%">`; };
  panneau.addEventListener("change", (e) => { const k = e.target.dataset.k; if (k) { R[k] = e.target.checked; sauver(); reduireAmbianceJeu(); } });
  panneau.addEventListener("input", (e) => { if (e.target.dataset.vol !== undefined) { R.volume = +e.target.value / 100; panneau.querySelector("[data-v]").textContent = e.target.value + " %"; sauver(); } });
  for (const t of ["keydown", "keyup", "wheel", "pointerdown", "mousedown"]) panneau.addEventListener(t, (e) => e.stopPropagation());
  const touche = (e) => { if (e.key !== "F9" || e.repeat) return; e.preventDefault(); e.stopPropagation(); if (panneau.style.display === "none") { dessiner(); panneau.style.display = "block"; } else panneau.style.display = "none"; };
  window.addEventListener("keydown", touche, true);

  await trouverMoteur();
  (async () => { for (let i = 0; i < 120 && !fini; i++) { if (await demarrer()) break; await new Promise((r) => setTimeout(r, 500)); } })();
  const iv = setInterval(reduireAmbianceJeu, 2000);
  globalThis.__sonsEnvironnement = { version: VERSION, reglages: R, env, sons: () => Object.keys(B) };

  return () => {
    fini = true; clearInterval(iv); amb?.detruire(); window.removeEventListener("keydown", touche, true); panneau.remove();
    R.actif = false; reduireAmbianceJeu(); try { sortie?.disconnect(); } catch (_) {}
    delete globalThis.__sonsEnvironnement;
  };
}
