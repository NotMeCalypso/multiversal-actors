import { MODULE_ID, TYPE, SETTING_IMPORT } from "./constants.js";
import { getFieldOptions, getTypeLabel } from "./convert.js";
import { cleanItemData, itemListHtml, itemNamesOf } from "./library.js";

const esc = s => foundry.utils.escapeHTML(String(s ?? ""));

export function getImportSources() {
  return game.settings.get(MODULE_ID, SETTING_IMPORT) ?? {};
}

function textToHtml(text) {
  return String(text ?? "").split(/\n{2,}/).map(p => `<p>${esc(p.trim()).replace(/\n/g, "<br>")}</p>`).join("");
}

/**
 * Create a Descriptive actor from another actor: name, portrait, the chosen field and its items.
 * @param {Actor} actor
 * @param {{path?: string, items?: boolean, keepItems?: boolean}} [options]
 *   path: field to read the description from; items: append items as a bullet list;
 *   keepItems: also keep the items as embedded items on the Descriptive actor
 */
export async function importToDescriptive(actor, { path = "", items = true, keepItems = true } = {}) {
  if (!actor || actor.type === TYPE) return null;
  let description = "";

  if (path) {
    const value = foundry.utils.getProperty(actor, path);
    if (typeof value === "string" && value.trim()) {
      const option = getFieldOptions(actor.type).find(o => o.path === path);
      description = option && option.html === false ? textToHtml(value) : value;
    }
  }

  if (items && actor.items?.size) description += itemListHtml(itemNamesOf(actor));

  const data = { name: actor.name, img: actor.img, type: TYPE, system: { description } };
  if (keepItems && actor.items?.size) data.items = actor.items.map(cleanItemData);

  const created = await Actor.create(data);
  created?.sheet?.render(true);
  return created;
}

/** Ask for the field and options, then import. */
export async function importToDescriptiveDialog(actor) {
  if (!game.user.isGM || !actor || actor.type === TYPE) return null;
  const fields = getFieldOptions(actor.type);
  const preset = getImportSources()[actor.type] ?? "";
  const options = [`<option value="">${esc(game.i18n.localize("DESCRIPTIVE_ACTOR.Import.NoField"))}</option>`]
    .concat(fields.map(f => `<option value="${esc(f.path)}" ${f.path === preset ? "selected" : ""}>${esc(f.label)}</option>`))
    .join("");
  const hasItems = !!actor.items?.size;
  const box = name => `<input type="checkbox" name="${name}" ${hasItems ? "checked" : "disabled"}>`;
  const content = `<p>${esc(game.i18n.format("DESCRIPTIVE_ACTOR.Import.Hint", { name: actor.name, type: getTypeLabel(actor.type) }))}</p>
    <div class="form-group"><label>${esc(game.i18n.localize("DESCRIPTIVE_ACTOR.Import.Field"))}</label>
      <div class="form-fields"><select name="path">${options}</select></div></div>
    <div class="form-group"><label>${esc(game.i18n.localize("DESCRIPTIVE_ACTOR.Import.IncludeItems"))}</label>
      <div class="form-fields">${box("items")}</div></div>
    <div class="form-group"><label>${esc(game.i18n.localize("DESCRIPTIVE_ACTOR.Import.KeepItems"))}</label>
      <div class="form-fields">${box("keepItems")}</div></div>`;
  const result = await foundry.applications.api.DialogV2.wait({
    window: { title: game.i18n.localize("DESCRIPTIVE_ACTOR.Import.Title"), icon: "fa-solid fa-file-import" },
    content,
    rejectClose: false,
    buttons: [
      {
        action: "import",
        label: game.i18n.localize("DESCRIPTIVE_ACTOR.Import.Button"),
        icon: "fa-solid fa-file-import",
        default: true,
        callback: (event, button) => ({
          path: button.form.elements.path.value,
          items: button.form.elements.items.checked,
          keepItems: button.form.elements.keepItems.checked
        })
      },
      { action: "cancel", label: game.i18n.localize("Cancel"), icon: "fa-solid fa-xmark", callback: () => null }
    ]
  });
  if (!result) return null;
  return importToDescriptive(actor, result);
}
