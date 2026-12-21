# Alf Tools

Adds a few features to make texture creation and snap to face easier.

## Snap to Face

Select a mesh, activate the Alf Tools tool in the left toolbar, and click a face of another mesh: it snaps flush against that face, with its inclination corrected and upright relative to the world. Optionally select a face of the moving mesh first to use it as the contact face.

Options in the top bar while the tool is active:

- **Anchor**: Base, Center or Pivot — which part touches the clicked point
- **Align to Face**: toggle inclination correction
- **Offset**: distance from the face; at minimum it is fully flush, without entering the object
- **Spin**: rotate in the plane of the face without losing its angle (single undo action)
- **Drag on Surface**: after snapping, the mesh stays anchored; hold and drag it across the surface keeping offset, spin and inclination

Shortcuts: Shift+click only moves, Alt+click spins 15°.

## UV Border

Creates a layer on top of each texture marking the border pixels of every UV in magenta, so you can see where each face lands even on a black or empty texture. It updates when the UV changes and stays on top of new layers. Turning it off removes the layer without touching the original texture.

## Create Texture + Connected UV

Creates a texture at any width/height with 8x, 16x, 32x, 64x or custom pixels per unit, and organizes the UV right away using a connected unwrap: faces that share an edge stay together in the same island instead of being scattered individually.
