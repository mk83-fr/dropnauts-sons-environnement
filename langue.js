// Langue du mod / Mod language: Sons d'environnement.
// Français si le jeu est en français, anglais sinon. / French if the game is in French, English otherwise.
// Pour corriger un texte anglais : modifier la partie droite des lignes ci-dessous. / To fix an English text, edit the right-hand side below.
const langueDuJeu = () => { try { return JSON.parse(localStorage.getItem("megaship.settings") || "{}").gameplay?.language || "en"; } catch (_) { return "en"; } };
export const LANGUE = String(langueDuJeu()).startsWith("fr") ? "fr" : "en";

const EN = {
 "Sons d'environnement réalistes": "Realistic Environment Sounds",
 " chargés": " loaded",
 "Ambiances activées": "Ambient sounds enabled",
 "Baisser l'ambiance d'origine du jeu": "Lower the game's own ambience",
 "Évite d'entendre deux vents ou deux pluies en même temps": "Avoids hearing two winds or two rains at once",
 "Ambiances": "Ambient sounds",
 "Pluie, orage, tempête": "Rain, thunder, storms",
 "Les animaux se taisent pendant les combats": "Animals go quiet during combat",
 "Bataille lointaine (combats hors de l'écran)": "Distant battle (off-screen fighting)",
 "Volume des ambiances": "Ambient volume",
 "Armes": "Weapons",
 "Sons d'armes réalistes": "Realistic Weapon Sounds",
 "Environnement": "Environment",
 "Sons réalistes": "Realistic sounds",
 "Fermer (F4)": "Close (F4)",
 "Mod non installé": "Mod not installed",
 "non installé": "not installed",
 "Ce mod n'est pas installé. Pour l'ajouter, colle ce lien dans le menu Mods du jeu :": "This mod is not installed. To add it, paste this link in the game's Mods menu:",
 "Erreur : ": "Error: "
};

export const $t = (s) => (LANGUE === "en" ? EN[s] ?? s : s);
