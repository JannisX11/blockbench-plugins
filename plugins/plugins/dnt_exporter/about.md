# DNT Model Exporter

Export the current model as a single **`.dnt`** file, and import it back later.

A `.dnt` file is just a ZIP archive with **no folders**. It contains:

- the model JSON, produced by the normal exporter of the current format
- every texture PNG used by the model, named exactly as referenced in the JSON

## Export

`File → Export → Export DNT Model (.dnt)`

Options:

- **Model JSON file name** — name of the JSON inside the archive
- **Flatten texture references** — strip namespaces and paths from texture
  names, so `"modid:textures/foo"` becomes `"foo"`

All textures are packed, including the ones not referenced by the model.

## Import

`File → Import → Import DNT Model (.dnt)`

The format is detected automatically from the JSON structure:

- Bedrock geometry → Bedrock codec
- bbmodel project → project codec
- anything else with `elements` / `textures` → Java Block/Item

A new project tab is created, and the PNG files from the archive are applied
to the matching textures by name.

## Notes

- Uses the JSZip build bundled with Blockbench, no extra dependency.
- Works on both the desktop and the web app, Blockbench 4.8+.
- Textures are matched **by file name**, so keep the PNG names in sync with
  the `textures` field of the model JSON when editing the archive manually.

## License

MIT
