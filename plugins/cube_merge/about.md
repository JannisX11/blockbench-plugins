# Cube Merge

Made for Minecraft modders (Java Block/Item, GeckoLib Modded Entity and other formats with cubes).

## Merge into one object

Select cubes or folders with cubes and press **Merge into one object** (right-click the selection or use the Outliner toolbar button). All cubes in the selection (including cubes inside selected, nested and multiple folders) are replaced with one object that keeps the same look, textures, geometry and UV; it stays in the folder of the first cube (in rigged models, in the nearest common parent of the original cubes).

The original cubes are stored inside with their folders, order, UUIDs, names, position, size, rotation, pivot, Box UV and per-face UV.

## Split back and export

In the editor the merged object is a temporary Mesh container that preserves geometry, Box UV and per-face UV exactly. Right-click the merged object and choose **Split back into cubes** to restore all cubes to their original folders with their previous settings and UUIDs, so animations and bindings keep working. On export the plugin temporarily substitutes the original cubes automatically, so the exported model is the same as before merging and contains no meshes.

If you move, rotate or resize the merged object, the changes are applied to the original cubes on split and export. Positions are preserved with high precision, including decimal values.

In animated rigs the merged object is attached to the nearest common parent of the original cubes, so it does not follow an unrelated bone when scrubbing the timeline.
