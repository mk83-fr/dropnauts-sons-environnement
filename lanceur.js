// Version du mod : changer ce numéro force le navigateur à recharger environnement.js.
const VERSION = "1.1.1";

export default async function setup(api) {
  const mod = await import(new URL("./environnement.js?v=" + VERSION, import.meta.url).href);
  return mod.default(api);
}
