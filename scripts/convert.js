import { MODULE_ID, TYPE, SETTING_TARGETS } from "./constants.js";

/** Actor types of the current system that the Descriptive actor can be converted into. */
export function getActorTypes() {
  return (Actor.TYPES ?? []).filter(t => t !== "base" && t !== TYPE);
}

export function getTypeLabel(type) {
  const key = CONFIG.Actor.typeLabels?.[type] ?? `TYPES.Actor.${type}`;
  const label = game.i18n.localize(key);
  return label === key ? type : label;
}

/** Text fields of an actor type that can receive the description. */
export function getFieldOptions(type) {
  const out = [];
  const { SchemaField, StringField, HTMLField } = foundry.data.fields;
  const model = CONFIG.Actor.dataModels?.[type];

  if (model?.schema) {
    const walk = (fields, prefix) => {
      for (const [name, field] of Object.entries(fields)) {
        const path = `${prefix}.${name}`;
        if (field instanceof SchemaField) walk(field.fields, path);
        else if (field instanceof StringField && !field.choices) {
          const label = field.label ? game.i18n.localize(field.label) : "";
          const html = field instanceof HTMLField;
          out.push({ path, html, label: `${label ? label + " – " : ""}${path}${html ? " (rich text)" : ""}` });
        }
      }
    };
    walk(model.schema.fields, "system");
  } else {
    // Legacy template.json systems
    const walk = (obj, prefix) => {
      for (const [name, value] of Object.entries(obj ?? {})) {
        const path = `${prefix}.${name}`;
        if (typeof value === "string") out.push({ path, html: true, label: path });
        else if (value && typeof value === "object" && !Array.isArray(value)) walk(value, path);
      }
    };
    walk(game.model.Actor?.[type], "system");
  }
  return out;
}

export function getTargets() {
  return game.settings.get(MODULE_ID, SETTING_TARGETS) ?? {};
}

function htmlToText(html) {
  const div = document.createElement("div");
  div.innerHTML = String(html ?? "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|h[1-6]|li|blockquote)>/gi, "\n");
  return div.textContent.replace(/\n{3,}/g, "\n\n").trim();
}

/**
 * Convert a Descriptive actor into another actor type.
 * @param {Actor} actor
 * @param {string} targetType
 * @param {{copy?: boolean}} [options] copy: keep the original and create a converted copy
 */
export async function convertActor(actor, targetType, { copy = false } = {}) {
  if (actor.type !== TYPE) return null;
  const path = getTargets()[targetType];
  if (!path) {
    ui.notifications.warn(game.i18n.format("DESCRIPTIVE_ACTOR.Notify.NoTarget", { type: getTypeLabel(targetType) }));
    return null;
  }
  const option = getFieldOptions(targetType).find(o => o.path === path);
  const description = actor.system.description ?? "";
  const value = option && option.html === false ? htmlToText(description) : description;
  const system = foundry.utils.expandObject({ [path]: value }).system;

  if (copy) {
    const data = actor.toObject();
    delete data._id;
    data.type = targetType;
    data.system = system;
    data.name = `${actor.name} (${game.i18n.localize("DESCRIPTIVE_ACTOR.Converted")})`;
    const created = await Actor.create(data);
    created?.sheet?.render(true);
    return created;
  }

  const wasOpen = actor.sheet?.rendered;
  await actor.sheet?.close();
  await actor.update({ type: targetType, "==system": system });
  actor._sheet = null;
  if (wasOpen) actor.sheet?.render(true);
  return actor;
}

/** Ask which type to convert to, then convert. */
export async function convertActorDialog(actor) {
  if (!game.user.isGM) return null;
  const targets = getTargets();
  const types = getActorTypes();
  if (!types.some(t => targets[t])) {
    ui.notifications.warn(game.i18n.localize("DESCRIPTIVE_ACTOR.Notify.NoneConfigured"));
    return null;
  }
  const options = types.map(t => {
    const ok = !!targets[t];
    const suffix = ok ? "" : ` (${game.i18n.localize("DESCRIPTIVE_ACTOR.Settings.NotSet")})`;
    return `<option value="${t}" ${ok ? "" : "disabled"}>${foundry.utils.escapeHTML(getTypeLabel(t))}${suffix}</option>`;
  }).join("");
  const content = `<p>${game.i18n.localize("DESCRIPTIVE_ACTOR.Dialog.Hint")}</p>
    <div class="form-group"><label>${game.i18n.localize("DESCRIPTIVE_ACTOR.Dialog.Type")}</label>
    <div class="form-fields"><select name="type">${options}</select></div></div>`;
  const pick = mode => (event, button) => ({ mode, type: button.form.elements.type.value });
  const result = await foundry.applications.api.DialogV2.wait({
    window: { title: game.i18n.localize("DESCRIPTIVE_ACTOR.Convert"), icon: "fa-solid fa-right-left" },
    content,
    rejectClose: false,
    buttons: [
      { action: "convert", label: game.i18n.localize("DESCRIPTIVE_ACTOR.Dialog.Convert"), icon: "fa-solid fa-right-left", default: true, callback: pick("convert") },
      { action: "copy", label: game.i18n.localize("DESCRIPTIVE_ACTOR.Dialog.Copy"), icon: "fa-solid fa-copy", callback: pick("copy") },
      { action: "cancel", label: game.i18n.localize("Cancel"), icon: "fa-solid fa-xmark", callback: () => null }
    ]
  });
  if (!result?.type) return null;
  return convertActor(actor, result.type, { copy: result.mode === "copy" });
}
