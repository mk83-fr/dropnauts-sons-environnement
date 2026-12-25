// Adresse des fichiers du jeu (« three », « boot ») : leur nom change à chaque version. La liste des téléchargements du navigateur
// est parfois encore vide au démarrage d'une partie ; on suit donc aussi les fichiers eux-mêmes, de la page jusqu'au moteur.
const vus = {}, textes = {};
const lire = (u) => (textes[u] ||= fetch(u).then((r) => (r.ok ? r.text() : "")).catch(() => ""));
const chercher = (nom, L) => L.find((u) => new RegExp("/assets/" + nom + "-[\\w-]+\\.js$").test(u));
async function trouver(nom, pile) {
  const page = [...document.querySelectorAll("script[src],link[href]")].map((e) => e.src || e.href);
  const u = chercher(nom, performance.getEntriesByType("resource").map((e) => e.name)) || chercher(nom, page) || chercher(nom, pile.match(/[a-z]+:\/\/[^\s():]+(?::\d+)?\/assets\/[\w-]+\.js/g) || []); if (u) return u;
  const file = [...new Set([...page.filter((x) => /\/assets\/[\w-]+\.js$/.test(x)), ...(pile.match(/[a-z]+:\/\/[^\s():]+(?::\d+)?\/assets\/[\w-]+\.js/g) || [])])], faits = new Set(), cible = new RegExp("[\"'`]\\./(" + nom + "-[\\w-]+\\.js)[\"'`]");
  while (file.length && faits.size < 12) {
    const f = file.shift(); if (faits.has(f)) continue; faits.add(f); const t = await lire(f), m = cible.exec(t); if (m) return new URL("./" + m[1], f).href;
    for (const s of t.matchAll(/["'`]\.\/((?:main|boot|index)-[\w-]+\.js)["'`]/g)) file.unshift(new URL("./" + s[1], f).href);
  }
  throw new Error("fichier du jeu introuvable : " + nom);
}
export const adresse = (nom) => (vus[nom] ||= trouver(nom, String(new Error().stack)).catch((e) => { delete vus[nom]; throw e; }));
