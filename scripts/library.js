import { MODULE_ID, TYPE, SETTING_AUTOSYNC, SETTING_AUTOIMPORT } from "./constants.js";

/**
 * The library lives in the user data folder (Data/multiversal-actors-library), NOT inside the module
 * or a world, so it survives uninstalling the module and is shared by every world.
 */
export const LIB_DIR = "multiversal-actors-library";
const IMG_DIR = `${LIB_DIR}/images`;

const FP = () => foundry.applications.apps.FilePicker.implementation;
const source = () => (typeof ForgeVTT !== "undefined" && ForgeVTT.usingTheForge ? "forgevtt" : "data");
const route = path => (/^https?:/i.test(path) ? path : foundry.utils.getRoute(path));

let dirsReady = false;
let warned = false;

const esc = s => foundry.utils.escapeHTML(String(s ?? ""));

export function itemListHtml(names) {
  const title = esc(game.i18n.localize("DESCRIPTIVE_ACTOR.Import.Items"));
  return `<p><strong>${title}</strong></p><ul>${names.map(n => `<li>${esc(n)}</li>`).join("")}</ul>`;
}

/** Append a bullet list of item names to a description, unless it already lists them all. */
export function withItemList(description, names) {
  const text = description ?? "";
  if (!names?.length) return text;
  if (names.every(n => text.includes(`<li>${esc(n)}</li>`))) return text;
  return text + itemListHtml(names);
}

/** Item data safe to store: no IDs, ownership, folders or stats. */
export function cleanItemData(item) {
  const data = item.toObject();
  for (const key of ["_id", "_stats", "ownership", "folder", "sort"]) delete data[key];
  return data;
}

export const itemNamesOf = actor => actor.items.contents.map(i => i.name).sort((a, b) => a.localeCompare(b));

export const libId = actor => actor?.getFlag(MODULE_ID, "libraryId") ?? null;
export const worldActorFor = id => game.actors.find(a => a.type === TYPE && libId(a) === id);

function canWrite() {
  if (game.user.can("FILES_UPLOAD")) return true;
  if (!warned) {
    warned = true;
    ui.notifications.warn(game.i18n.localize("DESCRIPTIVE_ACTOR.Library.NoUpload"));
  }
  return false;
}

async function ensureDirs() {
  if (dirsReady) return;
  for (const dir of [LIB_DIR, IMG_DIR]) {
    try {
      await FP().browse(source(), dir);
    } catch {
      try { await FP().createDirectory(source(), dir); } catch (e) { console.warn(`${MODULE_ID} | createDirectory`, e); }
    }
  }
  dirsReady = true;
}

async function writeEntry(entry) {
  await ensureDirs();
  const file = new File([JSON.stringify(entry, null, 2)], `${entry.id}.json`, { type: "application/json" });
  await FP().upload(source(), LIB_DIR, file, {}, { notify: false });
}

export async function readEntry(id) {
  try {
    const res = await fetch(route(`${LIB_DIR}/${id}.json`), { cache: "no-store" });
    return res.ok ? await res.json() : null;
  } catch {
    return null;
  }
}

/** All entries in the library, including removed ones (tombstones). */
export async function listEntries() {
  let files = [];
  try {
    files = (await FP().browse(source(), LIB_DIR)).files ?? [];
  } catch {
    return [];
  }
  const out = await Promise.all(files.filter(f => f.toLowerCase().endsWith(".json")).map(async f => {
    try {
      const res = await fetch(route(f), { cache: "no-store" });
      return res.ok ? await res.json() : null;
    } catch {
      return null;
    }
  }));
  return out.filter(e => e?.id);
}

async function copyImage(path, id) {
  try {
    if (/^https?:/i.test(path)) return null;
    const res = await fetch(route(path));
    if (!res.ok) return null;
    const blob = await res.blob();
    let ext = path.split("?")[0].split(".").pop().toLowerCase();
    if (!/^[a-z0-9]{2,5}$/.test(ext)) ext = "webp";
    await ensureDirs();
    await FP().upload(source(), IMG_DIR, new File([blob], `${id}.${ext}`, { type: blob.type }), {}, { notify: false });
    return `${IMG_DIR}/${id}.${ext}`;
  } catch (e) {
    console.warn(`${MODULE_ID} | image copy failed`, e);
    return null;
  }
}

/** Save (create or overwrite) a world actor's entry in the library. */
export async function saveActor(actor) {
  if (!canWrite()) return null;
  let id = libId(actor);
  if (!id) {
    id = foundry.utils.randomID(16);
    await actor.setFlag(MODULE_ID, "libraryId", id);
  }
  const existing = await readEntry(id);
  let img = actor.img;
  if (img && !img.startsWith("icons/") && !img.startsWith(IMG_DIR)) {
    if (existing?.sourceImg === img && existing.img) img = existing.img;
    else img = (await copyImage(img, id)) ?? img;
  }
  const entry = {
    id,
    version: 1,
    name: actor.name,
    img,
    sourceImg: actor.img,
    description: actor.system.description ?? "",
    systemId: game.system.id,
    itemNames: itemNamesOf(actor),
    items: actor.items.map(cleanItemData),
    updated: Date.now(),
    deleted: false
  };
  await writeEntry(entry);
  if (actor.getFlag(MODULE_ID, "libraryUpdated") !== entry.updated) {
    await actor.setFlag(MODULE_ID, "libraryUpdated", entry.updated);
  }
  return entry;
}

/** Mark an entry as removed. Files cannot be deleted from Foundry, so a tombstone is written. */
export async function removeEntry(id) {
  if (!canWrite()) return;
  await writeEntry({ id, version: 1, deleted: true, updated: Date.now() });
}

/**
 * Create or update the world actor for a library entry.
 * Items are listed at the bottom of the description in every world, and are also kept as
 * embedded items when the entry comes from the same game system.
 */
export async function importEntry(entry) {
  const names = entry.itemNames ?? (entry.items ?? []).map(i => i.name);
  const system = { description: withItemList(entry.description ?? "", names) };
  const keepItems = entry.systemId === game.system.id && entry.items?.length;
  const existing = worldActorFor(entry.id);
  const opts = { descriptiveImport: true };
  let actor = existing;

  if (existing) {
    await existing.update({
      name: entry.name,
      img: entry.img,
      system,
      [`flags.${MODULE_ID}.libraryUpdated`]: entry.updated
    }, opts);
    if (keepItems) {
      const ids = existing.items.map(i => i.id);
      if (ids.length) await existing.deleteEmbeddedDocuments("Item", ids, opts);
    }
  } else {
    actor = await Actor.create({
      name: entry.name,
      img: entry.img,
      type: TYPE,
      system,
      flags: { [MODULE_ID]: { libraryId: entry.id, libraryUpdated: entry.updated } }
    }, opts);
  }

  if (actor && keepItems) {
    try {
      await actor.createEmbeddedDocuments("Item", foundry.utils.deepClone(entry.items), opts);
    } catch (e) {
      console.warn(`${MODULE_ID} | could not restore items`, e);
      ui.notifications.warn(game.i18n.format("DESCRIPTIVE_ACTOR.Library.ItemsFailed", { name: entry.name }));
    }
  }
  return actor;
}

export async function importMissing() {
  const entries = (await listEntries()).filter(e => !e.deleted && !worldActorFor(e.id));
  for (const e of entries) await importEntry(e);
  return entries.length;
}

/** Save every Descriptive actor of this world to the library (or only those not yet in it). */
export async function syncWorldToLibrary({ onlyMissing = false } = {}) {
  let n = 0;
  for (const actor of game.actors.filter(a => a.type === TYPE)) {
    if (onlyMissing) {
      const id = libId(actor);
      if (id && (await readEntry(id))) continue;
    }
    if (await saveActor(actor)) n++;
  }
  return n;
}

export async function runStartup() {
  if (game.settings.get(MODULE_ID, SETTING_AUTOSYNC)) await syncWorldToLibrary({ onlyMissing: true });
  if (game.settings.get(MODULE_ID, SETTING_AUTOIMPORT)) await importMissing();
}

/* ---------- Hooks ---------- */

const timers = new Map();
const isActiveGM = () => game.users.activeGM?.isSelf;

function scheduleSave(actor) {
  clearTimeout(timers.get(actor.id));
  timers.set(actor.id, setTimeout(() => { timers.delete(actor.id); saveActor(actor); }, 1500));
}

export function registerLibraryHooks() {
  Hooks.on("createActor", async (actor, options) => {
    if (actor.type !== TYPE || options?.descriptiveImport || !isActiveGM()) return;
    const id = libId(actor);
    if (id && game.actors.some(a => a.id !== actor.id && a.type === TYPE && libId(a) === id)) {
      await actor.unsetFlag(MODULE_ID, "libraryId"); // a duplicate gets its own library entry
      await actor.unsetFlag(MODULE_ID, "libraryUpdated");
    }
    if (game.settings.get(MODULE_ID, SETTING_AUTOSYNC)) await saveActor(actor);
  });

  Hooks.on("updateActor", (actor, changed, options) => {
    if (actor.type !== TYPE || options?.descriptiveImport || !isActiveGM()) return;
    if (!game.settings.get(MODULE_ID, SETTING_AUTOSYNC)) return;
    const relevant = "name" in changed || "img" in changed || changed.system?.description !== undefined;
    if (relevant) scheduleSave(actor);
  });

  for (const hook of ["createItem", "updateItem", "deleteItem"]) {
    Hooks.on(hook, (item, ...args) => {
      const options = hook === "updateItem" ? args[1] : args[0];
      const actor = item.parent;
      if (actor?.documentName !== "Actor" || actor.type !== TYPE || options?.descriptiveImport || !isActiveGM()) return;
      if (game.settings.get(MODULE_ID, SETTING_AUTOSYNC)) scheduleSave(actor);
    });
  }
}
