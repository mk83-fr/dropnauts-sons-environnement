// Sons d'environnement réalistes — moteur d'ambiance
// Vrais enregistrements CC0 (voir LICENCES.md) mélangés selon ce qui se passe autour de la caméra :
// terrain, météo, jour/nuit, base, grottes, vaisseau, combats proches ou lointains.

export const FICHIERS_AMBIANCE = {
  vent1: "vent-1", vent2: "vent-2", pluieLegere: "pluie-legere", pluieForte: "pluie-forte", pluieToit: "pluie-toit",
  tempete: "tempete", tonnerre: "tonnerre-1", oiseaux: "oiseaux", grillons: "grillons", feu: "feu",
  gouttes: "grotte-gouttes", grotteFond: "grotte-fond", chien: "chien", generateur: "generateur", vaisseau: "vaisseau",
  ventilation: "ventilation", pompe: "pompe", baseMachines: "base-machines", alarme: "alarme",
};

// Boucles continues : réglage de filtre et de côté pour chacune
const BOUCLES = {
  vent1: { pan: -0.3 }, vent2: { pan: 0.3 }, pluieLegere: {}, pluieForte: {}, pluieToit: { pan: 0.2 }, tempete: {},
  oiseaux: { pan: -0.15 }, grillons: { pan: 0.15 }, feu: { pan: 0.35 }, gouttes: {}, grotteFond: {},
  vaisseau: {}, ventilation: { lp: 4000 }, generateur: { pan: -0.4 }, pompe: { pan: 0.5, lp: 3000 }, baseMachines: { pan: 0.35 },
};

const alea = (a, b) => a + Math.random() * (b - a);
const borne = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));

// ctx, sortie (nœud), B (tampons), env() : contexte du jeu calculé par audio.js, opts : { volume() }
export function creerAmbiance(ctx, sortie, B, env, opts = {}) {
  const couches = {};
  const general = ctx.createGain(); general.gain.value = 0; general.connect(sortie);
  for (const [nom, o] of Object.entries(BOUCLES)) {
    const b = B[nom]; if (!b) continue;
    const s = ctx.createBufferSource(); s.buffer = b; s.loop = true;
    const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = o.lp || 18000;
    const g = ctx.createGain(); g.gain.value = 0;
    const p = ctx.createStereoPanner?.(); if (p) p.pan.value = o.pan || 0;
    s.connect(lp); lp.connect(g); (p ? (g.connect(p), p) : g).connect(general);
    s.start(ctx.currentTime + 0.05, Math.random() * b.duration);
    couches[nom] = { s, g, lp, o, v: 0 };
  }
  const regler = (nom, v, lp = null, tc = 1.2) => {
    const c = couches[nom]; if (!c) return;
    c.v = v; c.g.gain.setTargetAtTime(v, ctx.currentTime, tc);
    if (lp) c.lp.frequency.setTargetAtTime(lp, ctx.currentTime, 0.8);
  };
  const ponctuel = (nom, { v = 0.3, lp = 20000, pan = 0, rate = 1 } = {}) => {
    const b = B[nom]; if (!b) return;
    const s = ctx.createBufferSource(); s.buffer = b; s.playbackRate.value = rate;
    const f = ctx.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = lp;
    const g = ctx.createGain(); g.gain.value = v; const p = ctx.createStereoPanner?.();
    s.connect(f); f.connect(g); if (p) { p.pan.value = pan; g.connect(p); p.connect(general); } else g.connect(general);
    s.start(); s.onended = () => { try { s.disconnect(); f.disconnect(); g.disconnect(); p?.disconnect(); } catch (_) {} };
  };
  const prochains = { tonnerre: 0, chien: 0, alarme: 0, bataille: 0 };

  // appelé ~2 fois par seconde
  function maj() {
    const E = env(); const now = performance.now() / 1000;
    if (!E || !E.actif) { general.gain.setTargetAtTime(0, ctx.currentTime, 0.6); return; }
    general.gain.setTargetAtTime(opts.volume ? opts.volume() : 0.6, ctx.currentTime, 0.8);
    const z = Object.fromEntries(Object.keys(couches).map((k) => [k, 0]));
    const dehors = E.lieu !== "indoor" && E.lieu !== "cave" && E.lieu !== "vaisseau";
    const calme = borne(1 - E.combat);                                 // les animaux se taisent pendant les combats
    if (E.lieu === "vaisseau") { z.vaisseau = 0.55; z.ventilation = 0.25; z.generateur = 0.12; }
    else if (E.lieu === "cave") { z.grotteFond = 0.5; z.gouttes = 0.55; }
    else {
      const k = E.lieu === "indoor" ? 0.35 : 1;                         // à l'intérieur, l'extérieur est atténué
      // vent selon le terrain
      const vent = (E.terrain === "montagne" ? 0.6 : E.terrain === "neige" ? 0.5 : E.terrain === "foret" ? 0.3 : 0.35) + 0.4 * E.tempete;
      z.vent1 = vent * 0.8 * k; z.vent2 = vent * 0.6 * k;
      regler("vent2", z.vent2, E.terrain === "neige" ? 650 : E.terrain === "montagne" ? 1000 : E.terrain === "foret" ? 6000 : 3000);
      regler("vent1", z.vent1, E.terrain === "neige" ? 500 : 12000);
      // pluie et tempête
      z.pluieLegere = borne(E.pluie * 1.6) * 0.55 * (1 - E.pluie * 0.6) * k;
      z.pluieForte = borne((E.pluie - 0.35) * 1.6) * 0.75 * k;
      z.pluieToit = E.base && E.pluie > 0.1 ? 0.45 * borne(E.pluie * 2) : 0;
      z.tempete = borne(E.tempete * 1.5) * 0.65 * k;
      // faune : oiseaux le jour, grillons la nuit, silence pendant les combats
      if (E.terrain !== "neige" && E.pluie < 0.5) { z.oiseaux = (1 - E.nuit) * 0.4 * calme * k * (E.terrain === "foret" ? 1.4 : 1); z.grillons = E.nuit * 0.45 * calme * k; }
      // base : machines, générateur, pompe
      if (E.base) { z.generateur = 0.3; z.baseMachines = 0.22; z.pompe = 0.12; }
      // après la bataille : feux qui crépitent
      if (E.apresBataille > 0) z.feu = 0.45 * E.apresBataille * k;
      // orage : tonnerre de temps en temps
      if (E.tempete > 0.35 && now > prochains.tonnerre) { prochains.tonnerre = now + alea(14, 40); ponctuel("tonnerre", { v: 0.8 * k, lp: 2500 + 3000 * Math.random(), pan: alea(-0.7, 0.7), rate: alea(0.9, 1.05) }); }
      // chiens au loin (colonie, ville, ou la nuit)
      if (dehors && (E.terrain === "urban" || E.colonie || E.nuit > 0.5) && calme > 0.5 && now > prochains.chien) { prochains.chien = now + alea(18, 50); ponctuel("chien", { v: 0.15, lp: 1500, pan: alea(-1, 1), rate: alea(0.93, 1.05) }); }
      // bataille lointaine hors de l'écran
      if (E.batailleLoin && now > prochains.bataille && opts.batailleLoin) { prochains.bataille = now + alea(0.8, 2.5); opts.batailleLoin(); }
    }
    if (E.base && now > prochains.alarme) { prochains.alarme = now + alea(60, 180); ponctuel("alarme", { v: 0.08, lp: 2000, pan: alea(-0.8, 0.8) }); }
    for (const [k, v] of Object.entries(z)) if (k !== "vent1" && k !== "vent2") regler(k, v);
  }
  const iv = setInterval(() => { try { maj(); } catch (err) { console.warn("[tirs réalistes] ambiance", err); } }, 500);
  return {
    detruire() { clearInterval(iv); const t = ctx.currentTime; general.gain.setTargetAtTime(0, t, 0.3); setTimeout(() => { for (const c of Object.values(couches)) try { c.s.stop(); c.s.disconnect(); c.g.disconnect(); } catch (_) {} try { general.disconnect(); } catch (_) {} }, 1500); },
  };
}

