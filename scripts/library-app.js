import { MODULE_ID, TYPE } from "./constants.js";
import { LIB_DIR, importEntry, importMissing, libId, listEntries, removeEntry, syncWorldToLibrary, worldActorFor } from "./library.js";

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;
const APP_ID = `${MODULE_ID}-library`;

function plain(html) {
  const div = document.createElement("div");
  div.innerHTML = String(html ?? "");
  return div.textContent.replace(/\s+/g, " ").trim();
}

export class LibraryApp extends HandlebarsApplicationMixin(ApplicationV2) {
  static DEFAULT_OPTIONS = {
    id: APP_ID,
    classes: ["multiversal-actors-library"],
    position: { width: 620, height: 560 },
    window: { title: "DESCRIPTIVE_ACTOR.Library.Title", icon: "fa-solid fa-book-atlas", resizable: true },
    actions: {
      refresh: LibraryApp.onRefresh,
      importMissing: LibraryApp.onImportMissing,
      syncWorld: LibraryApp.onSyncWorld,
      importEntry: LibraryApp.onImportEntry,
      removeEntry: LibraryApp.onRemoveEntry
    }
  };

  static PARTS = {
    body: { template: `modules/${MODULE_ID}/templates/library.hbs`, scrollable: [".da-lib-list"] }
  };

  async _prepareContext(options) {
    const context = await super._prepareContext(options);
    const loc = k => game.i18n.localize(`DESCRIPTIVE_ACTOR.Library.${k}`);
    const all = await listEntries();
    context.entries = all.filter(e => !e.deleted)
      .sort((a, b) => (a.name ?? "").localeCompare(b.name ?? ""))
      .map(e => {
        const actor = worldActorFor(e.id);
        let state = "missing";
        if (actor) state = e.updated > (actor.getFlag(MODULE_ID, "libraryUpdated") ?? 0) ? "newer" : "synced";
        const text = plain(e.description);
        return {
          id: e.id,
          name: e.name,
          img: /^https?:/i.test(e.img ?? "") ? e.img : foundry.utils.getRoute(e.img ?? "icons/svg/mystery-man.svg"),
          excerpt: text.length > 140 ? `${text.slice(0, 140)}…` : text,
          state,
          stateLabel: loc(`State.${state}`),
          canImport: state !== "synced",
          importLabel: state === "newer" ? loc("Update") : loc("Import")
        };
      });
    context.folder = `${LIB_DIR}/`;
    return context;
  }

  static async onRefresh() { return this.render(); }

  static async onImportMissing() {
    const n = await importMissing();
    ui.notifications.info(game.i18n.format("DESCRIPTIVE_ACTOR.Library.Imported", { n }));
    return this.render();
  }

  static async onSyncWorld() {
    const n = await syncWorldToLibrary();
    ui.notifications.info(game.i18n.format("DESCRIPTIVE_ACTOR.Library.Saved", { n }));
    return this.render();
  }

  static async onImportEntry(event, target) {
    const entry = (await listEntries()).find(e => e.id === target.dataset.id);
    if (entry && !entry.deleted) await importEntry(entry);
    return this.render();
  }

  static async onRemoveEntry(event, target) {
    const ok = await foundry.applications.api.DialogV2.confirm({
      window: { title: game.i18n.localize("DESCRIPTIVE_ACTOR.Library.Remove") },
      content: `<p>${game.i18n.localize("DESCRIPTIVE_ACTOR.Library.RemoveConfirm")}</p>`,
      rejectClose: false
    });
    if (!ok) return;
    await removeEntry(target.dataset.id);
    return this.render();
  }
}

export function openLibrary() {
  const open = foundry.applications.instances.get(APP_ID);
  return open ? open.bringToFront() : new LibraryApp().render(true);
}
