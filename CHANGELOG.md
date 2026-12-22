# Changelog

## 1.5.1
- Fixed the Descriptive Library window and the Configure Targets settings window not opening.

## 1.5.0
- Module ID renamed to `multiversal-actors` (repository, manifest and download URLs, zip name, library folder `multiversal-actors-library`, and the actor type ID all follow the new name).

## 1.4.1
- Module renamed to "Multiversal Actors". The Descriptive actor type, library and all existing data are unchanged.

## 1.4.0
- Descriptive actors can hold items; they are listed on the sheet.
- The library now stores items and their game system. Importing into another world always lists the items as a bullet list at the bottom of the description, and restores them as items when the game system is the same.
- "Import to Descriptive Actor" can now also keep the items on the new Descriptive actor.
- Item changes on a Descriptive actor are saved to the library automatically.

## 1.3.0
- Added "Import to Descriptive Actor": creates a Descriptive actor from any other actor, copying its name, portrait and the content of a chosen field.
- Added a per-actor-type default import field in the settings page.
- Items can be appended as a bullet list at the bottom of the description.

## 1.2.0
- Added a world-independent library: Descriptive actors are saved to a `multiversal-actors-library` folder in the Foundry user data folder, so they survive module removal and are available in every world.
- Added the Descriptive Library window (Actors directory button and module settings) to import, update, save and remove entries.
- Portraits are copied into the library so they remain available in other worlds.
- Added settings for automatic saving and automatic import on world load.

## 1.1.0
- Added conversion of a Descriptive actor into any other actor type of the current system (in place or as a copy).
- Added a settings page to choose, per actor type, which field receives the description text.
- Added convert entry points: sheet button, sheet header menu, Actors directory context menu, and a small API.

## 1.0.0
- Initial release.
- New "Descriptive" actor type with name, portrait and a single rich text description.
- Dedicated actor sheet for Foundry VTT v14.
