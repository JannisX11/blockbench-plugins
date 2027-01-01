/**
 * AzureLib Animator — Invert Faces
 * --------------------------------
 * A per-cube "Invert Faces" switch that turns a cube inside out without giving
 * it negative dimensions: every face is wound the other way and its normal
 * points inward, so the cube is seen from inside and culled from outside
 * (rooms, skyboxes, shells, glow halos, mouths and other cavities).
 *
 * © 2026 AzureDoom — MIT License
 */

export const PROP_INVERT_FACES = 'azure_invert_faces';
export const EXT_INVERT_FACES = 'azurelib:invert_faces';

const FORMAT_ID = 'azure_model';
const ACTION_ID = 'azurelib_invert_faces';
const SETTING_ID = 'azurelib_preview_back_faces';

const BACK_FACE_MODES = {
  auto: 'Cull while the model has inverted cubes',
  cull: 'Always cull (matches in-game entity rendering)',
  double: 'Never cull (Blockbench default)',
};

const FACE_NORMALS = [
  [1, 0, 0],   // east
  [-1, 0, 0],  // west
  [0, 1, 0],   // up
  [0, -1, 0],  // down
  [0, 0, 1],   // south
  [0, 0, -1],  // north
];

let property = null;
let action = null;
let setting = null;
let wrapped = null;
let listeners = [];
let pendingImport = null;
let previousRenderSides;

function isAzureFormat() {
  return typeof Format !== 'undefined' && Format?.id === FORMAT_ID;
}

export function isInverted(cube) {
  return cube?.[PROP_INVERT_FACES] === true;
}

function projectHasInvertedCubes() {
  return typeof Cube !== 'undefined' && Cube.all.some(isInverted);
}

function backFaceMode() {
  const value = setting?.value ?? globalThis.settings?.[SETTING_ID]?.value;
  return BACK_FACE_MODES[value] ? value : 'auto';
}

function azureRenderSides() {
  if (!isAzureFormat()) return 'double';
  switch (backFaceMode()) {
    case 'cull': return 'front';
    case 'double': return 'double';
    default: return projectHasInvertedCubes() ? 'front' : 'double';
  }
}

function refreshRenderSides() {
  if (typeof Canvas === 'undefined') return;
  if (typeof Canvas.updateRenderSides === 'function') {
    Canvas.updateRenderSides();
    return;
  }
  const side = typeof Canvas.getRenderSide === 'function' ? Canvas.getRenderSide() : THREE.DoubleSide;
  for (const texture of globalThis.Texture?.all || []) {
    const material = texture.getMaterial?.();
    if (material) material.side = typeof Canvas.getRenderSide === 'function' ? Canvas.getRenderSide(texture) : side;
  }
}

function applyPreview(element) {
  const geometry = element?.mesh?.geometry;
  if (!geometry) return;

  const inverted = isInverted(element) && isAzureFormat();
  const userData = geometry.userData || (geometry.userData = {});
  if (!inverted && !userData.azureInverted) return;

  const normal = geometry.attributes?.normal;
  if (normal && normal.count >= 24) {
    const sign = inverted ? -1 : 1;
    for (let face = 0; face < 6; face++) {
      const [x, y, z] = FACE_NORMALS[face];
      for (let v = 0; v < 4; v++) {
        normal.setXYZ(face * 4 + v, x * sign, y * sign, z * sign);
      }
    }
    normal.needsUpdate = true;
  }

  const index = geometry.index;
  if (index && userData.azureIndexInverted !== inverted) {
    const array = index.array;
    for (let i = 0; i + 2 < array.length; i += 3) {
      const b = array[i + 1];
      array[i + 1] = array[i + 2];
      array[i + 2] = b;
    }
    index.needsUpdate = true;
    userData.azureIndexInverted = inverted;
  }

  userData.azureInverted = inverted;
}

function wrapPreviewController() {
  const controller = globalThis.Cube?.preview_controller;
  if (!controller || wrapped) return;

  const originalFaces = controller.updateFaces;
  const originalGeometry = controller.updateGeometry;

  const updateFaces = function (element, ...rest) {
    const result = originalFaces.call(this, element, ...rest);
    const userData = element?.mesh?.geometry?.userData;
    if (userData) userData.azureIndexInverted = false;
    applyPreview(element);
    return result;
  };
  const updateGeometry = function (element, ...rest) {
    const result = originalGeometry.call(this, element, ...rest);
    applyPreview(element);
    return result;
  };

  controller.updateFaces = updateFaces;
  controller.updateGeometry = updateGeometry;
  wrapped = { controller, originalFaces, originalGeometry, updateFaces, updateGeometry };
}

function unwrapPreviewController() {
  if (!wrapped) return;
  const { controller, originalFaces, originalGeometry, updateFaces, updateGeometry } = wrapped;
  if (controller.updateFaces === updateFaces) controller.updateFaces = originalFaces;
  if (controller.updateGeometry === updateGeometry) controller.updateGeometry = originalGeometry;
  wrapped = null;
}

function refreshCubes(cubes) {
  for (const cube of cubes) {
    if (!cube?.mesh) continue;
    Cube.preview_controller.updateFaces(cube);
    Cube.preview_controller.updateUV?.(cube);
  }
  refreshRenderSides();
}

function refreshAllCubes() {
  if (typeof Cube === 'undefined') return;
  refreshCubes(Cube.all.filter(cube => isInverted(cube) || cube.mesh?.geometry?.userData?.azureInverted));
}

function toggleSelected() {
  const cubes = Cube.selected.slice();
  if (!cubes.length) return;

  const value = !cubes.every(isInverted);
  Undo.initEdit({ elements: cubes });
  for (const cube of cubes) cube[PROP_INVERT_FACES] = value;
  Undo.finishEdit(value ? 'Invert cube faces' : 'Restore cube faces');

  refreshCubes(cubes);
  globalThis.updateSelection?.();
}

function registerProperty() {
  property = new Property(Cube, 'boolean', PROP_INVERT_FACES, {
    default: false,
    condition: { formats: [FORMAT_ID] },
    inputs: {
      element_panel: {
        input: {
          label: 'Invert Faces',
          description: 'Turn the cube inside out: faces point inward, so it is visible from inside and culled from outside. Exported as "azurelib:invert_faces".',
          type: 'checkbox',
        },
        onChange(value, elements) {
          refreshCubes((elements || []).filter(element => element instanceof Cube));
        },
      },
    },
  });
}

function registerAction() {
  action = new Action(ACTION_ID, {
    name: 'Invert Faces',
    description: 'Turn the selected cubes inside out (AzureLib). Run again to restore them.',
    icon: 'flip_to_back',
    category: 'edit',
    condition: () => isAzureFormat() && Cube.selected.length > 0,
    click: toggleSelected,
  });

  try {
    Cube.prototype.menu?.addAction?.(action);
  } catch (error) {
    console.warn('[AzureLib] Could not add Invert Faces to the cube menu', error);
  }
}

function registerSetting(category) {
  if (typeof Setting === 'undefined') return;
  try {
    setting = new Setting(SETTING_ID, {
      name: 'Preview back faces',
      description: 'Whether AzureLib models cull back faces in the preview. In game, entities and armor cull them, so inverted cubes only look right with culling on.',
      category,
      type: 'select',
      value: 'auto',
      options: BACK_FACE_MODES,
      onChange: refreshRenderSides,
    });
  } catch (error) {
    console.warn('[AzureLib] Could not register the back-face setting', error);
    setting = null;
  }
}

export function geometryUsesInvertFaces(model) {
  return Array.isArray(model?.bones) && model.bones.some(bone =>
    Array.isArray(bone?.cubes) && bone.cubes.some(cube => cube?.[EXT_INVERT_FACES] === true)
  );
}

export function injectInvertFaces(geometry) {
  if (!Array.isArray(geometry?.bones) || !projectHasInvertedCubes()) return;

  const groupsByName = new Map();
  for (const group of Group.all) {
    if (!groupsByName.has(group.name)) groupsByName.set(group.name, []);
    groupsByName.get(group.name).push(group);
  }
  const exportedCubes = children => children.filter(child => child instanceof Cube && child.export);

  let marked = 0;
  let skipped = 0;
  for (const bone of geometry.bones) {
    if (!Array.isArray(bone.cubes) || !bone.cubes.length) continue;

    const candidates = (groupsByName.get(bone.name) || []).map(group => exportedCubes(group.children));
    if (!candidates.length) candidates.push(exportedCubes(Outliner.root));

    const cubes = candidates.find(list => list.length === bone.cubes.length);
    if (!cubes) {
      skipped += (candidates[0] || []).filter(isInverted).length;
      continue;
    }

    cubes.forEach((cube, index) => {
      if (isInverted(cube)) {
        bone.cubes[index][EXT_INVERT_FACES] = true;
        marked++;
      }
    });
  }

  if (skipped) {
    console.warn(`[AzureLib] ${skipped} inverted cube(s) could not be matched to their exported bone and were written without Invert Faces.`);
  }
  if (marked) console.debug(`[AzureLib] Exported ${marked} inverted cube(s)`);
}

function handleGeometryParse() {
  pendingImport = typeof Cube !== 'undefined' ? new Set(Cube.all) : null;
}

function handleGeometryParsed(event) {
  const before = pendingImport;
  pendingImport = null;
  if (!before || !isAzureFormat()) return;

  const model = event?.model;
  if (!geometryUsesInvertFaces(model)) return;

  const fileCubes = model.bones.flatMap(bone => (Array.isArray(bone?.cubes) ? bone.cubes : []));
  const created = Cube.all.filter(cube => !before.has(cube));

  if (created.length !== fileCubes.length) {
    console.warn(`[AzureLib] Could not restore Invert Faces: the file has ${fileCubes.length} cubes but ${created.length} were created.`);
    return;
  }

  const inverted = [];
  created.forEach((cube, index) => {
    if (fileCubes[index]?.[EXT_INVERT_FACES] === true) {
      cube[PROP_INVERT_FACES] = true;
      inverted.push(cube);
    }
  });
  refreshCubes(inverted);
}

function listen(target, event, callback) {
  if (!target?.on) return;
  target.on(event, callback);
  listeners.push({ target, event, callback });
}

export function registerInvertFaces(format, settingsCategory) {
  if (property || typeof Cube === 'undefined' || typeof Property === 'undefined') return;

  registerProperty();
  registerAction();
  registerSetting(settingsCategory);
  wrapPreviewController();

  if (format) {
    previousRenderSides = format.render_sides;
    format.render_sides = azureRenderSides;
  }

  const bedrock = Codecs?.bedrock;
  listen(bedrock, 'parse', handleGeometryParse);
  listen(bedrock, 'parsed', handleGeometryParsed);
  listen(Codecs?.project, 'parsed', () => setTimeout(refreshAllCubes, 0));
  for (const event of ['undo', 'redo', 'select_project']) {
    listen(Blockbench, event, () => setTimeout(refreshAllCubes, 0));
  }

  refreshAllCubes();
}

export function unregisterInvertFaces(format) {
  if (!property) return;

  for (const { target, event, callback } of listeners) {
    if (typeof target.removeListener === 'function') target.removeListener(event, callback);
    else target.events?.[event]?.remove?.(callback);
  }
  listeners = [];
  pendingImport = null;

  if (format && format.render_sides === azureRenderSides) {
    format.render_sides = previousRenderSides;
  }
  previousRenderSides = undefined;

  // Put every inverted cube back to Blockbench's own winding before unhooking.
  for (const cube of Cube.all) {
    if (cube.mesh?.geometry?.userData?.azureInverted) {
      const value = cube[PROP_INVERT_FACES];
      cube[PROP_INVERT_FACES] = false;
      applyPreview(cube);
      cube[PROP_INVERT_FACES] = value;
    }
  }
  unwrapPreviewController();

  try {
    if (action) Cube.prototype.menu?.removeAction?.(action);
  } catch {}
  action?.delete();
  action = null;

  setting?.delete?.();
  setting = null;

  property.delete();
  property = null;

  refreshRenderSides();
}
