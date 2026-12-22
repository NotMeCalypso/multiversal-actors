import { MODULE_ID, TYPE } from "./constants.js";
import { registerSettings } from "./settings.js";
import { convertActor, convertActorDialog } from "./convert.js";
import { openLibrary } from "./library-app.js";
import { importToDescriptive, importToDescriptiveDialog } from "./import.js";
import { registerLibraryHooks, runStartup, importMissing, syncWorldToLibrary } from "./library.js";

class DescriptiveData extends foundry.abstract.TypeDataModel {
  static defineSchema() {
    const { HTMLField } = foundry.data.fields;
    return {
      description: new HTMLField({ required: false, blank: true, initial: "" })
    };
  }
}

class DescriptiveSheet extends foundry.applications.api.HandlebarsApplicationMixin(
  foundry.applications.sheets.ActorSheetV2
) {
  static DEFAULT_OPTIONS = {
    classes: ["multiversal-actors"],
    position: { width: 520, height: 600 },
    window: { resizable: true },
    form: { submitOnChange: true },
    actions: { convert: DescriptiveSheet.onConvert, openItem: DescriptiveSheet.onOpenItem, deleteItem: DescriptiveSheet.onDeleteItem }
  };

  static PARTS = {
    body: { template: `modules/${MODULE_ID}/templates/sheet.hbs` }
  };

  static onConvert() {
    return convertActorDialog(this.document);
  }

  static onOpenItem(event, target) {
    return this.document.items.get(target.dataset.itemId)?.sheet?.render(true);
  }

  static onDeleteItem(event, target) {
    if (!this.isEditable) return;
    return this.document.items.get(target.dataset.itemId)?.delete();
  }

  _getHeaderControls() {
    const controls = super._getHeaderControls();
    if (game.user.isGM) {
      controls.push({ icon: "fa-solid fa-right-left", label: "DESCRIPTIVE_ACTOR.Convert", action: "convert" });
    }
    return controls;
  }

  async _prepareContext(options) {
    const context = await super._prepareContext(options);
    const actor = this.document;
    context.actor = actor;
    context.system = actor.system;
    context.editable = this.isEditable;
    context.isGM = game.user.isGM;
    context.items = actor.items.contents
      .map(i => ({ id: i.id, name: i.name, img: i.img }))
      .sort((a, b) => a.name.localeCompare(b.name));
    context.enriched = await foundry.applications.ux.TextEditor.implementation.enrichHTML(
      actor.system.description ?? "",
      { secrets: actor.isOwner, relativeTo: actor }
    );
    return context;
  }
}

Hooks.once("init", () => {
  CONFIG.Actor.dataModels[TYPE] = DescriptiveData;
  foundry.applications.apps.DocumentSheetConfig.registerSheet(Actor, MODULE_ID, DescriptiveSheet, {
    types: [TYPE],
    makeDefault: true,
    label: "DESCRIPTIVE_ACTOR.SheetLabel"
  });
  registerSettings();
  registerLibraryHooks();
});

Hooks.once("ready", async () => {
  const module = game.modules.get(MODULE_ID);
  if (module) module.api = { convertActor, convertActorDialog, importToDescriptive, importToDescriptiveDialog, openLibrary, importMissing, syncWorldToLibrary };
  if (game.users.activeGM?.isSelf) {
    try { await runStartup(); } catch (e) { console.warn(`${MODULE_ID} | library startup`, e); }
  }
});

Hooks.on("renderActorDirectory", (app, html) => {
  if (!game.user.isGM) return;
  const root = html instanceof HTMLElement ? html : html?.[0];
  if (!root || root.querySelector(".da-library-button")) return;
  const button = document.createElement("button");
  button.type = "button";
  button.className = "da-library-button";
  button.innerHTML = `<i class="fa-solid fa-book-atlas"></i> ${game.i18n.localize("DESCRIPTIVE_ACTOR.Library.Title")}`;
  button.addEventListener("click", () => openLibrary());
  (root.querySelector(".header-actions") ?? root.querySelector("header"))?.append(button);
});

Hooks.on("getActorContextOptions", (app, options) => {
  const resolve = li => {
    const el = li instanceof HTMLElement ? li : li?.[0];
    return game.actors.get(el?.dataset?.entryId ?? el?.dataset?.documentId);
  };
  options.push({
    name: "DESCRIPTIVE_ACTOR.Convert",
    icon: '<i class="fa-solid fa-right-left"></i>',
    condition: li => game.user.isGM && resolve(li)?.type === TYPE,
    callback: li => convertActorDialog(resolve(li))
  });
  options.push({
    name: "DESCRIPTIVE_ACTOR.Import.Menu",
    icon: '<i class="fa-solid fa-file-import"></i>',
    condition: li => {
      const a = resolve(li);
      return game.user.isGM && !!a && a.type !== TYPE;
    },
    callback: li => importToDescriptiveDialog(resolve(li))
  });
});
