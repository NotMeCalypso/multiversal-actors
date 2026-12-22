import { MODULE_ID, SETTING_TARGETS, SETTING_AUTOSYNC, SETTING_AUTOIMPORT, SETTING_IMPORT } from "./constants.js";
import { LibraryApp } from "./library-app.js";
import { getActorTypes, getFieldOptions, getTargets, getTypeLabel } from "./convert.js";

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;

export class TransferSettings extends HandlebarsApplicationMixin(ApplicationV2) {
  static DEFAULT_OPTIONS = {
    id: `${MODULE_ID}-transfer-settings`,
    tag: "form",
    classes: ["multiversal-actors-settings"],
    position: { width: 600, height: "auto" },
    window: { title: "DESCRIPTIVE_ACTOR.Settings.Title", icon: "fa-solid fa-right-left", contentClasses: ["standard-form"] },
    form: { handler: TransferSettings.onSubmit, closeOnSubmit: true }
  };

  static PARTS = {
    form: { template: `modules/${MODULE_ID}/templates/settings.hbs` }
  };

  async _prepareContext(options) {
    const context = await super._prepareContext(options);
    const targets = getTargets();
    const imports = game.settings.get(MODULE_ID, SETTING_IMPORT) ?? {};
    context.rows = getActorTypes().map(type => ({
      type,
      label: getTypeLabel(type),
      options: getFieldOptions(type).map(o => ({ path: o.path, label: o.label, selected: o.path === targets[type] })),
      importOptions: getFieldOptions(type).map(o => ({ path: o.path, label: o.label, selected: o.path === imports[type] }))
    }));
    context.system = game.system.title;
    return context;
  }

  static async onSubmit(event, form, formData) {
    const result = {};
    for (const select of form.querySelectorAll("select[data-type]")) {
      if (select.value) result[select.dataset.type] = select.value;
    }
    const imports = {};
    for (const select of form.querySelectorAll("select[data-import-type]")) {
      if (select.value) imports[select.dataset.importType] = select.value;
    }
    await game.settings.set(MODULE_ID, SETTING_TARGETS, result);
    await game.settings.set(MODULE_ID, SETTING_IMPORT, imports);
  }
}

export function registerSettings() {
  game.settings.register(MODULE_ID, SETTING_TARGETS, {
    scope: "world",
    config: false,
    type: Object,
    default: {}
  });
  game.settings.register(MODULE_ID, SETTING_IMPORT, {
    scope: "world",
    config: false,
    type: Object,
    default: {}
  });
  game.settings.registerMenu(MODULE_ID, "targetsMenu", {
    name: "DESCRIPTIVE_ACTOR.Settings.MenuName",
    label: "DESCRIPTIVE_ACTOR.Settings.MenuLabel",
    hint: "DESCRIPTIVE_ACTOR.Settings.MenuHint",
    icon: "fa-solid fa-right-left",
    type: TransferSettings,
    restricted: true
  });
  game.settings.register(MODULE_ID, SETTING_AUTOSYNC, {
    name: "DESCRIPTIVE_ACTOR.Settings.AutoSyncName",
    hint: "DESCRIPTIVE_ACTOR.Settings.AutoSyncHint",
    scope: "world",
    config: true,
    type: Boolean,
    default: true
  });
  game.settings.register(MODULE_ID, SETTING_AUTOIMPORT, {
    name: "DESCRIPTIVE_ACTOR.Settings.AutoImportName",
    hint: "DESCRIPTIVE_ACTOR.Settings.AutoImportHint",
    scope: "world",
    config: true,
    type: Boolean,
    default: false
  });
  game.settings.registerMenu(MODULE_ID, "libraryMenu", {
    name: "DESCRIPTIVE_ACTOR.Library.Title",
    label: "DESCRIPTIVE_ACTOR.Library.Open",
    hint: "DESCRIPTIVE_ACTOR.Library.MenuHint",
    icon: "fa-solid fa-book-atlas",
    type: LibraryApp,
    restricted: true
  });
}
