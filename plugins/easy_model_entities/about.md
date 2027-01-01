# Easy Model Entities

> **Note:** This is an early release. Settings, file formats and the export output can still
> change. Please report problems and ideas on the
> [issue tracker](https://github.com/MarkusBordihn/BOs-Easy-Model-Entities/issues).

Turn your Blockbench model into a Minecraft entity you can spawn in game. You do not need to write
a mod for it. The plugin exports a Data Pack and a Resource Pack for the **Easy Model Entities** mod
on **Minecraft: Java Edition**.

The plugin only creates the pack files. To use them, the **Easy Model Entities mod must be
installed**, version 2.7.0 or newer. Models with add-ons need version 2.8.0 or newer. In
multiplayer, the server needs the mod too.

- [CurseForge](https://www.curseforge.com/minecraft/mc-mods/easy-model-entities)
- [Modrinth](https://modrinth.com/mod/easy-model-entities)

## What you get

Your model becomes an entity or a block entity. You find its spawn item in the creative inventory.

Size, movement and behavior come from **presets** built into the mod, for example wandering,
swimming, flying or standing still. You pick one preset. You cannot write your own AI.

Animations come from your Blockbench clips. These names play on their own:

| Clip     | When it plays        |
|----------|----------------------|
| `idle`   | standing still       |
| `walk`   | moving on the ground |
| `swim`   | moving in water      |
| `fly`    | flying               |
| `attack` | attacking            |
| `sit`    | sitting or riding    |
| `hurt`   | taking damage        |
| `death`  | dying                |

- `shoulder` plays while the model sits on a player's shoulder. Without it, `sit` or `idle` is used.
- Numbered clips like `idle_2` or `walk 3` are variants. The mod picks one of them each time.
- Clips with other names only play by command (`/easy_model_entities animation`) or from another
  mod.
- A model without any of these clips is shown without animation.

## How to use

1. Open or create your model in Blockbench with the **Easy Model Entity** format (File > New > Easy
   Model Entity). The **Modded Entity** format works too. Block and item formats
   do not.
2. Click **File > Export > Export Easy Model Entity**.
3. Choose the **Export Type**:

- **Complete: Data Pack + Resource Pack (ZIP)**: both packs and a README in one file. Use this
  the first time and when you share your model.
- **Update: Resource Pack only (ZIP)**: after you changed the model, texture or animations.
- **Update: Data Pack only (ZIP)**: after you changed entity data like size or movement.
- **Standalone: write into mod project**: writes all files into a `src/main/resources` folder.
- **Model only: mod integration (no data pack)**: writes only the model, texture and render
  profile. For mods that bring their own entities.

4. Choose the **Type** (not shown for *Model only*):

- **Entity**: a mob that moves on its own.
- **Block Entity**: a block that can play animations.

5. Pick a **Preset**. The plugin suggests one based on your group names, so most models need
   nothing else.
6. Set the **Namespace (mod id)**, the **Profile ID** and the Minecraft version.
7. **Include external textures**: if your model uses textures from another mod, they are copied into
   the pack. Turn it off to only point to them. Then the other mod has to be installed. Vanilla
   `minecraft:` textures are never copied.

Changed only a small thing? Use one of the update exports. The new pack still fits the one you
already installed. If you changed the model **and** the entity data, export both packs again.

Your export settings are saved in the `.bbmodel` file and come back on the next export.

## Warnings

The plugin checks your model while you work. When the mod cannot show something, a warning or error
appears in the status bar at the bottom. Click it for details. Some problems have a button that
fixes them. Errors block the export, because the mod would not show the model.

The mod supports one texture per cube. If a cube needs two textures, split it into two cubes, or
click **Keep one texture per cube**.

## Examples

**File > New > Easy Model Entity** has an **Examples** button. It shows the example models
sorted by body type, each with a preview, its preset and its animations. The selected one opens as a
new project. Use it as a template: the group names, clips and textures already fit a preset.

The examples are licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Use and
change them freely, also in your own mods. If you use one unchanged or only slightly changed, give
credit, for example "Scarecrow model by Markus Bordihn (Easy Model Entities)". Models you have
clearly made your own need no credit.

## Linked models

Clothes, backpacks or other gear can be separate models that the mod adds to a base model (`add_ons`
in the render profile). The plugin shows the other parts as a transparent preview, so you can see if
everything fits. The preview moves with the animations. You cannot edit it, and it is not saved in
your model.

To link two models:

1. Save both models, best in the same folder.
2. Open the base model and click **View > Linked Models...**.
3. Choose the other file under **Add-on 1** and confirm.
4. Save the base model again to keep the link.

It also works the other way round: open the add-on and choose its **Base Model**. Models inside a mod
project or resource pack (`assets/<namespace>/easy_model_entities/models/`) are linked automatically
when a render profile lists them.

The **Linked Models** panel on the right lists the linked models. Click a name to open the model in
its own tab. The plugin links it back to this one. When you switch back, you see your changes, even
unsaved ones. **View > Show Linked Models** turns the preview on and off.

Groups with the same name are joined. They use the pivot point and rotation of the base model. The
plugin warns you when an add-on does not match its base model.

If an add-on texture has no file of its own, the mod uses the base model's texture with the same
name. The texture list shows this as **Also in ...** or **Taken from ...**.

The **Patchwork Traveller** example shows a base model with an add-on.

Export the base model to get both. An add-on exported alone does not contain its base model.

## Inherited animations

Several models with the same bones can share their animations with one parent model.

1. Save the child model, then click **Animation > Inherit Animations...** in the Animate tab and
   choose the parent `.bbmodel`.
2. The parent's animations are copied into a group named after the parent. They are saved in the
   child file, so the mod reads them like any other animation.
3. When the parent changes, the child offers a sync the next time you open it or switch to its tab.
   **Animation > Sync Inherited Animations...** shows each animation's status. Only the checked
   animations are replaced.

You can still edit inherited animations. Blockbench warns you once, and the sync dialog does not
check them by default. A sync never touches your own animations. When you link a parent, Blockbench
asks before it replaces your animations with the same name as a parent animation. To unlink the
parent, clear the field in **Inherit Animations...**.

## Blockbench settings

Two optional settings under **File > Preferences > Settings > Export**:

- **Show advanced customization**: adds *Customize settings* to the export dialog. There you can
  change size, movement, behavior, attributes, rendering, animation and the shoulder pose.
- **Show experimental presets**: adds the *Custom* preset and presets that are not finished yet.
  Off by default.

Two settings for linked models under **File > Preferences > Settings > Preview**:

- **Opacity of linked models**: how visible the preview is, in percent.
- **Always show the Linked Models panel**: shows the panel even when nothing is linked yet. Off by
  default.

## Web app

The plugin also runs in the Blockbench web app, with these limits:

- The web app cannot read other files next to your model. Open linked models in other tabs to see and
  export them.
- Inherited animations need the desktop app.
- Exports into a folder are saved as a ZIP file that you unpack yourself.
