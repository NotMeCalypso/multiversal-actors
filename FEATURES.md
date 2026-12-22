# Multiversal Actors – Features

Current version: 1.5.1

- System-agnostic: works in any game system on Foundry VTT v14.
- Adds a new actor type, **Descriptive**, available in the Create Actor dialog.
- The actor holds only a name, a portrait and one description field.
- The description is a rich text editor (formatting, links, images, enrichers, secrets).
- Click the portrait to change the image, as on any other actor.
- Players with Observer permission can read the description; Owners can edit it.
- Dedicated sheet with a compact layout that resizes with the window.
- **Convert to another actor type** (GM only): from a button on the sheet, the sheet's header menu, or the Actors directory right-click menu.
  - Choose the target type from the current system's actor types.
  - *Convert* changes the actor in place (same ID, tokens and ownership are kept); *Create Copy* leaves the original and makes a converted copy.
  - The description moves into the field chosen for that type; plain-text target fields receive the text with formatting removed.
- **Transfer settings page** (Configure Settings > Multiversal Actors > Configure Targets, GM only): for every actor type in the current system, pick which text field receives the description.
- **Import to Descriptive actor** (GM only): right-click any non-Descriptive actor in the Actors directory > *Import to Descriptive Actor*.
  - Creates a new Descriptive actor with the source actor's name and portrait; the original is left untouched.
  - The description is read from a field you choose; the dialog is pre-filled with the default field set for that actor type in the settings (plain-text fields are converted to paragraphs).
  - Optionally appends the actor's items as a bullet list at the bottom of the description, and optionally keeps the items as embedded items on the Descriptive actor.
- The transfer settings page now has two columns per actor type: the field that receives the description when converting, and the field read by default when importing.
- **Items on Descriptive actors**: items held by a Descriptive actor are shown in a list on its sheet (click to open, trash icon to delete).
- **Shared library across worlds**:
  - Every Descriptive actor is saved automatically (on create and on edit) to a library folder, `multiversal-actors-library`, in your Foundry user data folder. It is outside the module and outside any world, so uninstalling the module or deleting a world keeps it, and reinstalling the module makes everything available again.
  - Portraits are copied into the library, so they still show in other worlds even if the original lived in a world folder.
  - **Descriptive Library** window (button in the Actors directory, or module settings): browse all saved actors, import one, import all missing, update an actor when the library copy is newer, save all world actors to the library, or remove entries.
  - Items travel with the actor: item data is stored in the library together with the game system it came from. When an actor is imported into another world, its items are listed as a bullet list at the bottom of the description in every case, and are also restored as real items when that world uses the same game system.
  - Removing an entry hides it from the library; it never deletes actors in any world.
  - Optional settings: turn automatic saving off, and automatically import missing library actors when a world loads.
- Macro/API access: `game.modules.get("multiversal-actors").api` provides `convertActor`, `convertActorDialog`, `importToDescriptive`, `importToDescriptiveDialog`, `openLibrary`, `importMissing` and `syncWorldToLibrary`.
