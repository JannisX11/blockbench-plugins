/******/ (() => { // webpackBootstrap
/******/ 	var __webpack_modules__ = ({

/***/ 8833
(module, __unused_webpack_exports, __webpack_require__) {

/*
 * Copyright 2026 Markus Bordihn
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy of this software and
 * associated documentation files (the "Software"), to deal in the Software without restriction,
 * including without limitation the rights to use, copy, modify, merge, publish, distribute,
 * sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all copies or
 * substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT
 * NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND
 * NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM,
 * DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
 */

const {Validator} = __webpack_require__(5229);
const {normalizeName} = __webpack_require__(151);
const {parseExternalLocation} = __webpack_require__(1834);
const {LocalizedError, t} = __webpack_require__(3016);

class BlockbenchAdapter {
  static PROJECT_PROPERTY = 'eme_export';

  static #base64ToBytes(base64) {
    const clean = String(base64).replace(/^data:[^,]*,/, '');
    const binary =
        typeof atob === 'function' ? atob(clean) : Buffer.from(clean,
            'base64').toString('binary');
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.codePointAt(i) & 0xff;
    }

    return bytes;
  }

  static #allOf(typeName) {
    return globalThis[typeName]?.all || [];
  }

  static #firstTexture() {
    if (typeof Texture === 'undefined') {
      return null;
    }

    return Texture.getDefault?.() || Texture.all?.[0] || null;
  }

  static #describeTexture(texture, position) {
    return {
      index: position,
      name: texture.name || '',
      namespace: texture.namespace || '',
      folder: texture.folder || '',
      path: texture.path || ''
    };
  }

  static collectTextureLocations() {
    return BlockbenchAdapter.#allOf('Texture').map((texture, position) =>
        BlockbenchAdapter.#describeTexture(texture, position));
  }

  static collectTextures() {
    return BlockbenchAdapter.#allOf('Texture').map((texture, position) => ({
      ...BlockbenchAdapter.#describeTexture(texture, position),
      bytes: BlockbenchAdapter.#base64ToBytes(texture.getBase64())
    }));
  }

  static #externalTextureLocations() {
    return BlockbenchAdapter.collectTextureLocations()
    .map(parseExternalLocation)
    .filter((location) => location && !location.startsWith('minecraft:'));
  }

  static #isNumericValue(value) {
    if (typeof value === 'number') {
      return Number.isFinite(value);
    }

    return typeof value === 'string' && value.trim() !== ''
        && Number.isFinite(Number(value));
  }

  static #summarizeAnimation(animation) {
    const channels = new Set();
    let hasExpression = false;

    Object.values(animation.animators || {}).forEach((animator) => {
      (animator.keyframes || []).forEach((keyframe) => {
        if (keyframe.channel) {
          channels.add(keyframe.channel);
        }
        (keyframe.data_points || []).forEach((point) => {
          ['x', 'y', 'z'].forEach((axis) => {
            const value = point?.[axis];
            if (value !== undefined && value !== null
                && !BlockbenchAdapter.#isNumericValue(value)) {
              hasExpression = true;
            }
          });
        });
      });
    });

    return {
      name: animation.name || '',
      channels: [...channels],
      hasExpression: hasExpression
    };
  }

  static #outlinerList(key) {
    return typeof Outliner !== 'undefined' && Outliner[key] ? Outliner[key]
        : [];
  }

  static #hasUnsupportedFaceRotation(cube) {
    return Object.values(cube.faces || {}).some(
        (face) => !!face?.rotation && face.rotation % 90 !== 0);
  }

  static #hasMixedFaceTextures(cube) {
    const faceTextures = Object.values(cube.faces || {})
    .map((face) => face?.texture)
    .filter((faceTexture) => faceTexture !== null && faceTexture !== undefined
        && faceTexture !== false);

    return new Set(faceTextures).size > 1;
  }

  static #hasCustomUvSize(texture) {
    return typeof Format !== 'undefined' && !!Format?.per_texture_uv_size
        && ((texture.uv_width ?? Project.texture_width)
            !== Project.texture_width
            || (texture.uv_height ?? Project.texture_height)
            !== Project.texture_height);
  }

  static #collectGeometry() {
    const elements = BlockbenchAdapter.#outlinerList('elements');
    const rootNodes = BlockbenchAdapter.#outlinerList('root');
    const groups = BlockbenchAdapter.#allOf('Group');
    const textures = BlockbenchAdapter.#allOf('Texture');
    const cubes = elements.filter((element) => element.type === 'cube');
    const names = (list) => list.map((node) => node.name || '');

    return {
      formatId: typeof Format !== 'undefined' && Format ? Format.id : '',
      unsupportedElements: elements
      .filter((element) => element.type !== 'cube')
      .map((element) => `${element.name || ''} (${element.type})`),
      rootCubes: names(rootNodes.filter((node) => node.type === 'cube')),
      rotatedFaceCubes: names(cubes.filter(
          (cube) => BlockbenchAdapter.#hasUnsupportedFaceRotation(cube))),
      mixedTextureCubes: names(cubes.filter(
          (cube) => BlockbenchAdapter.#hasMixedFaceTextures(cube))),
      customUvSizeTextures: names(textures.filter(
          (texture) => BlockbenchAdapter.#hasCustomUvSize(texture))),
      hiddenNodes: names([...groups, ...elements].filter(
          (node) => node.visibility === false)),
      exportedGroupNames: names(groups.filter(
          (group) => BlockbenchAdapter.#isExported(group)))
    };
  }

  static #isExported(node) {
    for (let current = node; current && typeof current === 'object';
        current = current.parent) {
      if (current.export === false) {
        return false;
      }
    }

    return true;
  }

  static getModelFileSize() {
    if (typeof Codecs === 'undefined' || !Codecs.project) {
      return undefined;
    }

    return String(BlockbenchAdapter.getModelBytes()).length;
  }

  static getModelLoadStats() {
    const cubes = BlockbenchAdapter.#allOf('Cube');
    const groups = BlockbenchAdapter.#allOf('Group');
    const animations = BlockbenchAdapter.#allOf('Animation');
    const geometry = BlockbenchAdapter.#collectGeometry();

    return {
      hasModel: cubes.length > 0 || groups.length > 0,
      hasTexture: !!BlockbenchAdapter.#firstTexture(),
      animationCount: animations.length,
      boneNames: geometry.exportedGroupNames,
      geometry: geometry
    };
  }

  static getModelStats() {
    const cubes = BlockbenchAdapter.#allOf('Cube');
    const groups = BlockbenchAdapter.#allOf('Group');
    const animations = BlockbenchAdapter.#allOf('Animation');
    const texture = BlockbenchAdapter.#firstTexture();

    let maxDepth = 0;
    groups.forEach((group) => {
      let depth = 1;
      let parent = group.parent;
      while (parent && parent !== 'root' && typeof parent === 'object') {
        depth += 1;
        parent = parent.parent;
      }
      if (depth > maxDepth) {
        maxDepth = depth;
      }
    });

    return {
      ...BlockbenchAdapter.getModelLoadStats(),
      cubeCount: cubes.length,
      boneCount: groups.length,
      animations: animations.map(
          (animation) => BlockbenchAdapter.#summarizeAnimation(animation)),
      hierarchyDepth: maxDepth,
      externalTextures: BlockbenchAdapter.#externalTextureLocations(),
      textureWidth: texture ? texture.width : undefined,
      textureHeight: texture ? texture.height : undefined
    };
  }

  static wrapInRootBone(undoLabel) {
    const rootNodes = [...BlockbenchAdapter.#outlinerList('root')];
    Undo.initEdit({outliner: true});
    const root = rootNodes.find(
            (node) => node.type === 'group' && normalizeName(node.name) === 'root')
        || new Group({name: 'root', origin: [0, 0, 0]}).init();
    rootNodes
    .filter((node) => node !== root)
    .forEach((node) => node.addTo(root));
    Canvas.updateAll();
    Undo.finishEdit(undoLabel);
  }

  static getModelBytes() {
    return Codecs.project.compile({raw: false});
  }

  static getModelBounds() {
    const cubes = BlockbenchAdapter.#allOf('Cube');
    if (cubes.length === 0) {
      return null;
    }

    const bounds = {
      minX: Infinity,
      minY: Infinity,
      minZ: Infinity,
      maxX: -Infinity,
      maxY: -Infinity,
      maxZ: -Infinity
    };
    cubes.forEach((cube) => {
      const from = cube.from || [0, 0, 0];
      const to = cube.to || [0, 0, 0];
      bounds.minX = Math.min(bounds.minX, from[0], to[0]);
      bounds.minY = Math.min(bounds.minY, from[1], to[1]);
      bounds.minZ = Math.min(bounds.minZ, from[2], to[2]);
      bounds.maxX = Math.max(bounds.maxX, from[0], to[0]);
      bounds.maxY = Math.max(bounds.maxY, from[1], to[1]);
      bounds.maxZ = Math.max(bounds.maxZ, from[2], to[2]);
    });

    return bounds;
  }

  static getModelCubes() {
    return BlockbenchAdapter.#allOf('Cube').map((cube) => ({
      from: (cube.from || [0, 0, 0]).slice(),
      to: (cube.to || [0, 0, 0]).slice()
    }));
  }

  static getProjectName() {
    if (typeof Project === 'undefined' || !Project) {
      return '';
    }

    if (Project.geometry_name) {
      return Project.geometry_name;
    }

    if (Project.name) {
      return Project.name;
    }

    if (typeof Project.getDisplayName === 'function') {
      return Project.getDisplayName(false);
    }
    return '';
  }

  static loadSettings() {
    if (typeof Project === 'undefined' || !Project) {
      return null;
    }

    const stored = Project[BlockbenchAdapter.PROJECT_PROPERTY];
    if (stored && typeof stored === 'object' && Object.keys(stored).length
        > 0) {
      return structuredClone(stored);
    }

    return null;
  }

  static saveSettings(settings) {
    if (typeof Project !== 'undefined' && Project) {
      Project[BlockbenchAdapter.PROJECT_PROPERTY] = structuredClone(
          settings);
      if (typeof Canvas !== 'undefined' && Canvas.updateRenderSides) {
        Canvas.updateRenderSides();
      }
    }
  }

  static #zipTo(files, outputType) {
    const zip = new JSZip();
    files.forEach((file) => {
      zip.file(file.path, file.content);
    });

    return zip.generateAsync({type: outputType});
  }

  static #bundleBlob(bundle) {
    if (!bundle.datapack) {
      return BlockbenchAdapter.#zipTo(bundle.resourcepack, 'blob');
    }

    if (!bundle.resourcepack) {
      return BlockbenchAdapter.#zipTo(bundle.datapack, 'blob');
    }

    return Promise.all([
      BlockbenchAdapter.#zipTo(bundle.datapack, 'uint8array'),
      BlockbenchAdapter.#zipTo(bundle.resourcepack, 'uint8array')
    ]).then(([datapackZip, resourcepackZip]) => {
      const outer = new JSZip();
      outer.file(bundle.readme.path, bundle.readme.content);
      outer.file(bundle.datapackFileName || 'datapack.zip', datapackZip);
      outer.file(bundle.resourcepackFileName || 'resourcepack.zip',
          resourcepackZip);
      return outer.generateAsync({type: 'blob'});
    });
  }

  static exportPackBundle(bundle, name) {
    return BlockbenchAdapter.#bundleBlob(bundle).then((content) => {
      return new Promise((resolve) => {
        Blockbench.export(
            {
              type: 'Zip Archive',
              extensions: ['zip'],
              name: name,
              content: content,
              savetype: 'zip'
            },
            (path) => resolve(path)
        );
      });
    });
  }

  static listExistingFiles(rootDir, files) {
    const fs = __webpack_require__(9896);
    const path = __webpack_require__(6928);

    return files
    .map((file) => path.join(rootDir, file.path))
    .filter((fullPath) => fs.existsSync(fullPath));
  }

  static writeToDirectory(rootDir, files) {
    const fs = __webpack_require__(9896);
    const path = __webpack_require__(6928);
    files.forEach((file) => {
      const result = Validator.validateOutputPath(file.path);
      if (!result.valid) {
        throw new LocalizedError(`eme.validation.${result.code}`, file.path);
      }
      const fullPath = path.join(rootDir, file.path);
      fs.mkdirSync(path.dirname(fullPath), {recursive: true});
      const data =
          file.binary && file.content instanceof Uint8Array ? Buffer.from(
              file.content) : file.content;
      fs.writeFileSync(fullPath, data);
    });
  }

  static confirm(title, message, confirmLabel, onConfirm) {
    Blockbench.showMessageBox(
        {
          title: title,
          message: message,
          buttons: [confirmLabel, t('eme.button.cancel')],
          confirm: 0,
          cancel: 1
        },
        (button) => {
          if (button === 0) {
            onConfirm();
          }
        }
    );
  }

  static pickDirectory(title) {
    return Blockbench.pickDirectory(
        {title: title, resource_id: 'eme_mod_project'});
  }

  static registerValidatorCheck(id, name, formatIds, collectErrors) {
    const check = new ValidatorCheck(id, {
      update_triggers: ['update_selection', 'add_texture'],
      condition: {formats: formatIds},
      run() {
        collectErrors().forEach((issue) => this.fail({message: issue.message}));
      }
    });
    check.name = name;

    return check;
  }
}

module.exports = {BlockbenchAdapter};


/***/ },

/***/ 9044
(module, __unused_webpack_exports, __webpack_require__) {

/*
 * Copyright 2026 Markus Bordihn
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy of this software and
 * associated documentation files (the "Software"), to deal in the Software without restriction,
 * including without limitation the rights to use, copy, modify, merge, publish, distribute,
 * sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all copies or
 * substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT
 * NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND
 * NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM,
 * DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
 */

const {normalizeName} = __webpack_require__(151);
const {hashString} = __webpack_require__(2803);

const PARENT_FINGERPRINT = 'eme_parent_fingerprint';

const STATUS = Object.freeze({
  CURRENT: 'current',
  PARENT_CHANGED: 'parentChanged',
  LOCAL_CHANGED: 'localChanged',
  BOTH_CHANGED: 'bothChanged',
  NEW_IN_PARENT: 'newInParent',
  REMOVED_LOCALLY: 'removedLocally',
  MISSING_IN_PARENT: 'missingInParent'
});

const PRESELECTED_STATUSES = new Set(
    [STATUS.PARENT_CHANGED, STATUS.NEW_IN_PARENT]);
const PARENT_UPDATE_STATUSES = new Set(
    [STATUS.PARENT_CHANGED, STATUS.BOTH_CHANGED, STATUS.NEW_IN_PARENT]);
const LOCAL_CHANGE_STATUSES = new Set(
    [STATUS.LOCAL_CHANGED, STATUS.BOTH_CHANGED]);

const BEZIER_FIELDS = ['bezier_linked', 'bezier_left_time',
  'bezier_left_value', 'bezier_right_time', 'bezier_right_value'];
const MOLANG_FIELDS = ['anim_time_update', 'blend_weight', 'start_delay',
  'loop_delay'];

function canonicalValue(value) {
  if (typeof value === 'number') {
    return Number(value.toFixed(4));
  }

  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (trimmed !== '' && Number.isFinite(Number(trimmed))) {
      return Number(Number(trimmed).toFixed(4));
    }

    return trimmed;
  }

  if (Array.isArray(value)) {
    return value.map(canonicalValue);
  }

  return value ?? '';
}

function canonicalObject(object) {
  return Object.fromEntries(Object.keys(object || {}).sort()
  .map((key) => [key, canonicalValue(object[key])]));
}

function canonicalKeyframe(keyframe) {
  const interpolation = keyframe.interpolation || 'linear';
  const canonical = {
    channel: keyframe.channel,
    time: canonicalValue(keyframe.time),
    interpolation: interpolation,
    data_points: (keyframe.data_points || []).map(canonicalObject)
  };
  if (interpolation === 'bezier') {
    BEZIER_FIELDS.forEach((field) => {
      canonical[field] = canonicalValue(keyframe[field]);
    });
  }

  return canonical;
}

function compareKeyframes(first, second) {
  if (first.channel !== second.channel) {
    return first.channel < second.channel ? -1 : 1;
  }

  return first.time - second.time;
}

function isBone(animator) {
  return !animator.type || animator.type === 'bone';
}

function isKnownBone(animator, boneNames) {
  return !boneNames || !isBone(animator)
      || boneNames.has(normalizeName(animator.name));
}

function animatedAnimators(animation) {
  return Object.values(animation.animators || {})
  .filter((animator) => (animator.keyframes || []).length > 0);
}

function canonicalAnimators(animation, boneNames) {
  const animators = {};
  animatedAnimators(animation)
  .filter((animator) => isKnownBone(animator, boneNames))
  .forEach((animator) => {
    animators[`${animator.type || 'bone'}:${normalizeName(animator.name)}`] =
        JSON.stringify({
          rotation_global: !!animator.rotation_global,
          quaternion_interpolation: !!animator.quaternion_interpolation,
          keyframes: animator.keyframes.map(canonicalKeyframe).sort(
              compareKeyframes)
        });
  });

  return animators;
}

function canonicalSettings(animation) {
  const settings = {
    length: canonicalValue(animation.length),
    loop: animation.loop || 'once',
    override: !!animation.override
  };
  MOLANG_FIELDS.forEach((field) => {
    settings[field] = canonicalValue(animation[field]);
  });

  return settings;
}

function fingerprintAnimation(animation, boneNames) {
  const animators = canonicalAnimators(animation, boneNames);

  return hashString(JSON.stringify({
    settings: canonicalSettings(animation),
    animators: Object.keys(animators).sort().map(
        (key) => [key, animators[key]])
  }));
}

function boneNameSet(bones) {
  return new Set(bones.map((bone) => normalizeName(bone.name)));
}

function describeDifferences(parentAnimation, childAnimation, boneNames) {
  const parentAnimators = canonicalAnimators(parentAnimation, boneNames);
  const childAnimators = canonicalAnimators(childAnimation, boneNames);
  const keys = new Set(
      [...Object.keys(parentAnimators), ...Object.keys(childAnimators)]);
  const bones = [...keys]
  .filter((key) => parentAnimators[key] !== childAnimators[key])
  .map((key) => key.slice(key.indexOf(':') + 1))
  .sort();
  const parentSettings = canonicalSettings(parentAnimation);
  const childSettings = canonicalSettings(childAnimation);
  const settings = Object.keys(parentSettings)
  .filter((field) => parentSettings[field] !== childSettings[field])
  .map((field) => ({
    field: field,
    local: childSettings[field],
    parent: parentSettings[field]
  }));

  return {bones, settings};
}

function missingBones(parentAnimation, bones) {
  const boneNames = boneNameSet(bones);

  return animatedAnimators(parentAnimation)
  .filter((animator) => !isKnownBone(animator, boneNames))
  .map((animator) => String(animator.name || ''));
}

function isInherited(animation, groupName) {
  return !!animation[PARENT_FINGERPRINT]
      && (animation.group_name || '') === groupName;
}

function inheritedStatus(parent, child, boneNames) {
  const parentFingerprint = fingerprintAnimation(parent, boneNames);
  const childFingerprint = fingerprintAnimation(child, boneNames);
  if (parentFingerprint === childFingerprint) {
    return STATUS.CURRENT;
  }

  if (parentFingerprint === child[PARENT_FINGERPRINT]) {
    return STATUS.LOCAL_CHANGED;
  }

  return childFingerprint === child[PARENT_FINGERPRINT]
      ? STATUS.PARENT_CHANGED : STATUS.BOTH_CHANGED;
}

function compareWithParent(
    {parentAnimations, childAnimations, knownNames, groupName, bones}) {
  const boneNames = boneNameSet(bones);
  const known = new Set(knownNames || []);
  const childrenByName = new Map(
      childAnimations.map((animation) => [animation.name, animation]));
  const parentNames = new Set(parentAnimations.map((parent) => parent.name));

  const entries = parentAnimations
  .map((parent) => ({parent, child: childrenByName.get(parent.name)}))
  .filter(({child}) => !child || isInherited(child, groupName))
  .map(({parent, child}) => {
    const entry = {
      name: parent.name,
      parent: parent,
      child: child,
      missingBones: missingBones(parent, bones)
    };
    if (!child) {
      return {
        ...entry,
        status: known.has(parent.name) ? STATUS.REMOVED_LOCALLY
            : STATUS.NEW_IN_PARENT
      };
    }

    const status = inheritedStatus(parent, child, boneNames);

    return {
      ...entry,
      status: status,
      differences: status === STATUS.CURRENT ? null
          : describeDifferences(parent, child, boneNames)
    };
  });

  childAnimations
  .filter((child) => isInherited(child, groupName)
      && !parentNames.has(child.name))
  .forEach((child) => entries.push({
    name: child.name,
    child: child,
    missingBones: [],
    status: STATUS.MISSING_IN_PARENT
  }));

  return entries;
}

function remapAnimators(animators, bones) {
  const byUuid = new Map(bones.map((bone) => [bone.uuid, bone]));
  const byName = new Map(bones.map((bone) => [normalizeName(bone.name), bone]));
  const remapped = {};
  Object.entries(animators || {}).forEach(([key, animator]) => {
    if (!isBone(animator)) {
      remapped[key] = animator;
      return;
    }

    const bone = byUuid.get(key) || byName.get(normalizeName(animator.name));
    if (bone) {
      remapped[bone.uuid] = {...animator, name: bone.name};
    }
  });

  return remapped;
}

function createInheritedAnimation(parentAnimation, groupName, bones) {
  const data = structuredClone(parentAnimation);
  delete data.uuid;
  delete data.selected;
  data.animators = remapAnimators(data.animators, bones);
  data.group_name = groupName;
  data[PARENT_FINGERPRINT] = fingerprintAnimation(parentAnimation,
      boneNameSet(bones));

  return data;
}

function needsParentUpdate(entries) {
  return entries.some((entry) => PARENT_UPDATE_STATUSES.has(entry.status));
}

module.exports = {
  PARENT_FINGERPRINT,
  STATUS,
  PRESELECTED_STATUSES,
  LOCAL_CHANGE_STATUSES,
  fingerprintAnimation,
  boneNameSet,
  missingBones,
  isInherited,
  compareWithParent,
  remapAnimators,
  createInheritedAnimation,
  needsParentUpdate
};


/***/ },

/***/ 1982
(module, __unused_webpack_exports, __webpack_require__) {

/*
 * Copyright 2026 Markus Bordihn
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy of this software and
 * associated documentation files (the "Software"), to deal in the Software without restriction,
 * including without limitation the rights to use, copy, modify, merge, publish, distribute,
 * sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all copies or
 * substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT
 * NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND
 * NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM,
 * DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
 */

const path = __webpack_require__(6928);
const {BlockbenchAdapter} = __webpack_require__(8833);
const {FORMAT_ID} = __webpack_require__(1995);
const {t} = __webpack_require__(3016);
const {
  PARENT_FINGERPRINT,
  STATUS,
  PRESELECTED_STATUSES,
  LOCAL_CHANGE_STATUSES,
  fingerprintAnimation,
  boneNameSet,
  missingBones,
  isInherited,
  compareWithParent,
  createInheritedAnimation,
  needsParentUpdate
} = __webpack_require__(9044);

const LINK_KEY = 'emeAnimationParent';
const PROJECT_LINK = 'eme_animation_parent';
const MESSAGE_DURATION = 4000;

const checkedParentTimes = new WeakMap();
const savedStates = new WeakMap();
const warnedAnimations = new Set();
const registrations = [];
let fingerprintProperty;
let parentAction;
let syncAction;
let animationMenuItem;
let groupMenuItem;
let nativeFileSystem;

function getFileSystem(askPermission) {
  if (!nativeFileSystem) {
    nativeFileSystem = requireNativeModule('fs', askPermission
        ? {message: t('eme.inherit.permission')}
        : {show_permission_dialog: false});
  }

  return nativeFileSystem;
}

function isEmeFormat() {
  return typeof Format !== 'undefined' && Format?.id === FORMAT_ID;
}

function getLink(project = Project) {
  return project?.[PROJECT_LINK] || null;
}

function isLinked() {
  return isEmeFormat() && !!getLink();
}

function parentPathOf(project) {
  const link = getLink(project);
  if (!link || !project.save_path) {
    return null;
  }

  return path.resolve(path.dirname(project.save_path), link.path);
}

function groupNameOf(parentPath) {
  return path.basename(parentPath, path.extname(parentPath));
}

function samePath(first, second) {
  const normalize = (file) => SystemInfo.platform === 'win32'
      ? path.resolve(file).toLowerCase() : path.resolve(file);

  return normalize(first) === normalize(second);
}

function showMessage(key, ...params) {
  Blockbench.showQuickMessage(t(key, ...params), MESSAGE_DURATION);
}

function readParentAnimations(parentPath) {
  const model = JSON.parse(
      getFileSystem(true).readFileSync(parentPath, 'utf-8'));

  return Array.isArray(model.animations) ? model.animations : [];
}

function projectBones() {
  return Group.all.map((group) => ({uuid: group.uuid, name: group.name}));
}

function compareProjectWithParent(userStarted) {
  const parentPath = isEmeFormat() && parentPathOf(Project);
  const fs = parentPath && getFileSystem(userStarted);
  if (!fs) {
    return null;
  }

  if (!fs.existsSync(parentPath)) {
    if (userStarted) {
      showMessage('eme.inherit.parentMissing', getLink().path);
    }
    return null;
  }

  const modified = fs.statSync(parentPath).mtimeMs;
  if (!userStarted && checkedParentTimes.get(Project) === modified) {
    return null;
  }

  checkedParentTimes.set(Project, modified);
  try {
    return {
      parentPath: parentPath,
      entries: compareWithParent({
        parentAnimations: readParentAnimations(parentPath),
        childAnimations: Animation.all.map(
            (animation) => animation.getUndoCopy({}, true)),
        knownNames: getLink().known,
        groupName: groupNameOf(parentPath),
        bones: projectBones()
      })
    };
  } catch (error) {
    console.error(error);
    showMessage('eme.inherit.parentUnreadable', groupNameOf(parentPath));
    return null;
  }
}

function moveAnimation(animation, index) {
  const animations = Animation.all;
  animations.splice(animations.indexOf(animation), 1);
  animations.splice(index, 0, animation);
}

function applyEntries(entries, parentPath) {
  const groupName = groupNameOf(parentPath);
  const bones = projectBones();
  const replaced = entries.map((entry) => entry.child && Animation.all.find(
      (animation) => animation.uuid === entry.child.uuid));
  const selectedName = Animation.selected?.name;

  Undo.initEdit({animations: replaced.filter(Boolean)});
  const added = entries.map((entry, index) => {
    const existing = replaced[index];
    const position = existing ? Animation.all.indexOf(existing) : -1;
    existing?.remove(false, false);
    const animation = new Animation(
        createInheritedAnimation(entry.parent, groupName, bones)).add(false);
    if (position >= 0) {
      moveAnimation(animation, position);
    }

    return animation;
  });
  Undo.finishEdit(t('eme.inherit.undoSync'), {animations: added});
  added.find((animation) => animation.name === selectedName)?.select();

  const link = getLink();
  link.known = [...new Set([...link.known,
    ...entries.map((entry) => entry.name)])];
}

function applyWithConfirmation(entries, parentPath) {
  const overwritten = entries
  .filter((entry) => LOCAL_CHANGE_STATUSES.has(entry.status))
  .map((entry) => entry.name);
  const apply = () => {
    applyEntries(entries, parentPath);
    showMessage('eme.inherit.updated', entries.length);
  };

  if (overwritten.length > 0) {
    BlockbenchAdapter.confirm(t('eme.inherit.title'),
        t('eme.inherit.overwriteLocal', overwritten.join(', ')),
        t('eme.inherit.button.replace'), apply);
  } else {
    apply();
  }
}

function describeEntry(entry) {
  const parts = [];
  if (entry.differences?.bones.length) {
    parts.push(t('eme.inherit.detail.bones',
        entry.differences.bones.join(', ')));
  }
  (entry.differences?.settings || []).forEach((setting) => {
    parts.push(t('eme.inherit.detail.setting', setting.field,
        setting.local, setting.parent));
  });
  if (entry.missingBones.length) {
    parts.push(t('eme.inherit.detail.missingBones',
        entry.missingBones.join(', ')));
  }

  return parts.join('. ');
}

function syncFormField(entry) {
  const label = `${entry.name}: ${t(`eme.inherit.status.${entry.status}`)}`;
  if (entry.status === STATUS.MISSING_IN_PARENT) {
    return {type: 'info', text: label};
  }

  return {
    label: label,
    type: 'checkbox',
    value: PRESELECTED_STATUSES.has(entry.status),
    description: describeEntry(entry) || undefined
  };
}

function showSyncDialog({parentPath, entries}) {
  const groupName = groupNameOf(parentPath);
  const changed = entries.filter((entry) => entry.status !== STATUS.CURRENT);
  if (changed.length === 0) {
    showMessage('eme.inherit.upToDate', groupName);
    return;
  }

  const form = {intro: {type: 'info', text: t('eme.inherit.syncInfo')}};
  changed.forEach((entry, index) => {
    form[`animation_${index}`] = syncFormField(entry);
  });
  new Dialog({
    id: 'eme_animation_sync',
    title: t('eme.inherit.syncTitle', groupName),
    width: 600,
    form: form,
    buttons: [t('eme.inherit.button.apply'), t('eme.button.cancel')],
    onConfirm(result) {
      const chosen = changed.filter(
          (entry, index) => result[`animation_${index}`] === true);
      if (chosen.length > 0) {
        applyWithConfirmation(chosen, parentPath);
      }
    }
  }).show();
}

function openSyncDialog() {
  const comparison = compareProjectWithParent(true);
  if (comparison) {
    showSyncDialog(comparison);
  }
}

function takeFromParent(animation) {
  const comparison = compareProjectWithParent(true);
  if (!comparison) {
    return;
  }

  const {parentPath, entries} = comparison;
  const entry = entries.find(
      (candidate) => candidate.child?.uuid === animation.uuid);
  if (!entry || entry.status === STATUS.MISSING_IN_PARENT) {
    showMessage('eme.inherit.notInParent', animation.name,
        groupNameOf(parentPath));
  } else if (entry.status === STATUS.CURRENT) {
    showMessage('eme.inherit.animationUpToDate', animation.name);
  } else {
    applyWithConfirmation([entry], parentPath);
  }
}

function checkParent(project, userStarted) {
  if (project !== Project) {
    return;
  }

  const comparison = compareProjectWithParent(userStarted);
  if (!comparison || !needsParentUpdate(comparison.entries)) {
    return;
  }

  const countOf = (...statuses) => comparison.entries.filter(
      (entry) => statuses.includes(entry.status)).length;
  Blockbench.showMessageBox({
    title: t('eme.inherit.title'),
    message: t('eme.inherit.parentUpdated',
        groupNameOf(comparison.parentPath),
        countOf(STATUS.PARENT_CHANGED, STATUS.BOTH_CHANGED),
        countOf(STATUS.NEW_IN_PARENT)),
    buttons: [t('eme.inherit.button.openSync'), t('eme.inherit.button.later')],
    confirm: 0,
    cancel: 1
  }, (button) => {
    if (button === 0) {
      showSyncDialog(comparison);
    }
  });
}

function reportLinked(entries, parentPath) {
  const bones = projectBones();
  const missing = [...new Set(
      entries.flatMap((entry) => missingBones(entry.parent, bones)))];
  if (missing.length > 0) {
    Blockbench.showMessageBox({
      title: t('eme.inherit.title'),
      message: t('eme.inherit.linkedMissingBones', entries.length,
          groupNameOf(parentPath), missing.join(', '))
    });
  } else {
    showMessage('eme.inherit.linked', entries.length, groupNameOf(parentPath));
  }
}

function linkParent(parentPath) {
  if (samePath(parentPath, Project.save_path)) {
    showMessage('eme.inherit.linkSelf');
    return;
  }

  const fs = getFileSystem(true);
  if (!fs) {
    return;
  }

  let parentAnimations;
  try {
    parentAnimations = readParentAnimations(parentPath);
  } catch (error) {
    console.error(error);
    showMessage('eme.inherit.parentUnreadable', groupNameOf(parentPath));
    return;
  }
  if (parentAnimations.length === 0) {
    showMessage('eme.inherit.parentEmpty', groupNameOf(parentPath));
    return;
  }

  const boneNames = boneNameSet(projectBones());
  const entries = parentAnimations.map((parent) => ({
    name: parent.name,
    parent: parent,
    child: Animation.all.find((animation) => animation.name === parent.name)
  }));
  const replaced = entries
  .filter((entry) => entry.child
      && fingerprintAnimation(entry.child.getUndoCopy(), boneNames)
      !== fingerprintAnimation(entry.parent, boneNames))
  .map((entry) => entry.name);
  const link = () => {
    Project[PROJECT_LINK] = {
      path: path.relative(path.dirname(Project.save_path), parentPath)
      .split(path.sep).join('/'),
      known: []
    };
    applyEntries(entries, parentPath);
    checkedParentTimes.set(Project, fs.statSync(parentPath).mtimeMs);
    reportLinked(entries, parentPath);
  };

  if (replaced.length > 0) {
    BlockbenchAdapter.confirm(t('eme.inherit.title'),
        t('eme.inherit.linkReplaces', groupNameOf(parentPath),
            replaced.join(', ')),
        t('eme.inherit.button.replace'), link);
  } else {
    link();
  }
}

function unlinkParent() {
  const groupName = groupNameOf(getLink().path);
  BlockbenchAdapter.confirm(t('eme.inherit.title'),
      t('eme.inherit.unlinkConfirm', groupName),
      t('eme.inherit.button.unlink'), () => {
        const inherited = Animation.all.filter(
            (animation) => isInherited(animation, groupName));
        Undo.initEdit({animations: inherited});
        inherited.forEach((animation) => {
          animation[PARENT_FINGERPRINT] = '';
          animation.group_name = '';
        });
        Undo.finishEdit(t('eme.inherit.button.unlink'),
            {animations: inherited});
        delete Project[PROJECT_LINK];
        Project.saved = false;
        showMessage('eme.inherit.unlinked', groupName);
      });
}

function openParentDialog() {
  if (!Project?.save_path) {
    showMessage('eme.inherit.saveFirst');
    return;
  }

  const currentParent = parentPathOf(Project) || '';
  new Dialog({
    id: 'eme_animation_parent',
    title: t('eme.inherit.parentDialogTitle'),
    width: 560,
    form: {
      info: {type: 'info', text: t('eme.inherit.parentDialogInfo')},
      parent: {
        label: t('eme.inherit.parentModel'),
        type: 'file',
        extensions: ['bbmodel'],
        filetype: 'Blockbench Model',
        value: currentParent
      }
    },
    onConfirm(result) {
      const chosen = String(result.parent || '').trim();
      if (!chosen) {
        if (getLink()) {
          unlinkParent();
        }
      } else if (currentParent && samePath(chosen, currentParent)) {
        openSyncDialog();
      } else {
        linkParent(chosen);
      }
    }
  }).show();
}

function findChildModels(parentPath) {
  const fs = getFileSystem(false);
  if (!fs) {
    return [];
  }

  const folder = path.dirname(parentPath);

  return fs.readdirSync(folder)
  .filter((file) => file.endsWith('.bbmodel'))
  .map((file) => path.join(folder, file))
  .filter((file) => !samePath(file, parentPath))
  .filter((file) => {
    try {
      const text = fs.readFileSync(file, 'utf-8');
      if (!text.includes(LINK_KEY)) {
        return false;
      }

      const linkPath = JSON.parse(text)[LINK_KEY]?.path;
      return typeof linkPath === 'string'
          && samePath(path.resolve(folder, linkPath), parentPath);
    } catch (error) {
      console.warn(`[Easy Model Entities] Skipped unreadable ${file}:`, error);
      return false;
    }
  })
  .map((file) => path.basename(file, '.bbmodel'));
}

function notifyChildModels(project) {
  try {
    const children = findChildModels(project.save_path);
    if (children.length > 0) {
      Blockbench.showToastNotification({
        text: t('eme.inherit.childrenNotified', children.join(', ')),
        icon: 'sync',
        expire: 6000
      });
    }
  } catch (error) {
    console.error(error);
  }
}

function handleSavedStateChanged({project, saved}) {
  const wasUnsaved = savedStates.get(project) === false;
  savedStates.set(project, saved);
  if (saved && wasUnsaved && project.save_path
      && project.format?.id === FORMAT_ID) {
    notifyChildModels(project);
  }
}

function editedAnimations(aspects) {
  const before = Undo.current_save?.aspects?.animations || [];
  const edited = (aspects?.animations || []).filter(
      (animation) => before.includes(animation));
  if (aspects?.keyframes?.length && Animation.selected) {
    edited.push(Animation.selected);
  }

  return edited;
}

function handleFinishEdit({aspects}) {
  if (!isLinked()) {
    return;
  }

  const groupName = groupNameOf(getLink().path);
  const animation = editedAnimations(aspects).find(
      (candidate) => isInherited(candidate, groupName)
          && !warnedAnimations.has(candidate.uuid));
  if (animation) {
    warnedAnimations.add(animation.uuid);
    showMessage('eme.inherit.editWarning', animation.name, groupName);
  }
}

function handleCompile({model}) {
  if (isLinked()) {
    model[LINK_KEY] = getLink();
  }
}

function handleParse({model}) {
  const link = model?.[LINK_KEY];
  if (typeof link?.path === 'string' && link.path) {
    Project[PROJECT_LINK] = {
      path: link.path,
      known: Array.isArray(link.known) ? link.known : []
    };
  }
}

function handleParsed() {
  const project = Project;
  setTimeout(() => checkParent(project, true), 0);
}

function registerAnimationInheritance() {
  fingerprintProperty = new Property(Animation, 'string', PARENT_FINGERPRINT, {
    condition: (animation) => !!animation?.[PARENT_FINGERPRINT],
    merge(animation, data) {
      animation[PARENT_FINGERPRINT] =
          typeof data[PARENT_FINGERPRINT] === 'string'
              ? data[PARENT_FINGERPRINT] : '';
    }
  });

  parentAction = new Action('eme_animation_parent', {
    name: t('eme.inherit.action.parent'),
    description: t('eme.inherit.action.parentDescription'),
    icon: 'account_tree',
    condition: isEmeFormat,
    click: openParentDialog
  });
  syncAction = new Action('eme_animation_sync', {
    name: t('eme.inherit.action.sync'),
    description: t('eme.inherit.action.syncDescription'),
    icon: 'sync',
    condition: isLinked,
    click: openSyncDialog
  });
  MenuBar.addAction(parentAction, 'animation.#file');
  MenuBar.addAction(syncAction, 'animation.#file');

  animationMenuItem = {
    id: 'eme_animation_take_parent',
    name: t('eme.inherit.action.takeFromParent'),
    icon: 'sync',
    condition: (animation) => isLinked() && !!animation
        && isInherited(animation, groupNameOf(getLink().path)),
    click: takeFromParent
  };
  groupMenuItem = {
    id: 'eme_animation_sync_group',
    name: t('eme.inherit.action.sync'),
    icon: 'sync',
    condition: (groupName) => isLinked()
        && groupName === groupNameOf(getLink().path),
    click: openSyncDialog
  };
  Animation.prototype.menu.addAction(animationMenuItem);
  Animation.prototype.group_menu?.addAction(groupMenuItem);

  registrations.push(
      Codecs.project.on('compile', handleCompile),
      Codecs.project.on('parse', handleParse),
      Codecs.project.on('parsed', handleParsed),
      Blockbench.on('select_project',
          ({project}) => checkParent(project, false)),
      Blockbench.on('finish_edit', handleFinishEdit),
      Blockbench.on('saved_state_changed', handleSavedStateChanged));
}

function unregisterAnimationInheritance() {
  registrations.splice(0).forEach((registration) => registration?.delete?.());
  if (animationMenuItem) {
    Animation.prototype.menu.removeAction(animationMenuItem);
    Animation.prototype.group_menu?.removeAction(groupMenuItem);
  }
  parentAction?.delete();
  syncAction?.delete();
  fingerprintProperty?.delete();
  parentAction = null;
  syncAction = null;
  animationMenuItem = null;
  groupMenuItem = null;
  fingerprintProperty = null;
}

module.exports = {
  registerAnimationInheritance,
  unregisterAnimationInheritance
};


/***/ },

/***/ 1869
(module, __unused_webpack_exports, __webpack_require__) {

/*
 * Copyright 2026 Markus Bordihn
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy of this software and
 * associated documentation files (the "Software"), to deal in the Software without restriction,
 * including without limitation the rights to use, copy, modify, merge, publish, distribute,
 * sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all copies or
 * substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT
 * NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND
 * NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM,
 * DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
 */

const {buildServerProfile} = __webpack_require__(1790);
const {buildRenderProfile} = __webpack_require__(5255);
const {buildDataPackMcmeta, buildResourcePackMcmeta} = __webpack_require__(600);
const {buildReadme} = __webpack_require__(7250);
const {hashString} = __webpack_require__(2803);
const {MODEL_TYPE_ENTITY} = __webpack_require__(151);
const {
  EXPORT_TYPE_PACKS,
  EXPORT_TYPE_MODEL_ONLY,
  includesDataPack,
  includesResourcePack,
  isSinglePackExport
} = __webpack_require__(5984);

function toJson(value) {
  return JSON.stringify(value, null, 2) + '\n';
}

function jsonFile(path, value) {
  return {path: path, content: toJson(value), binary: false};
}

function pairingVersion(settings, serverProfile) {
  if (isSinglePackExport(settings.exportType) && settings.lastExportedVersion) {
    return settings.lastExportedVersion;
  }

  return hashString(toJson(serverProfile || buildServerProfile(settings)));
}

function stampVersion(settings, serverProfile, renderProfile) {
  if (!serverProfile) {
    return;
  }

  const version = pairingVersion(settings, serverProfile);
  serverProfile.version = version;
  renderProfile.version = version;
}

function buildProfiles(settings, textureResolution) {
  const serverProfile = buildServerProfile(settings);
  const renderProfile = buildRenderProfile(settings, textureResolution);
  stampVersion(settings, serverProfile, renderProfile);

  return {serverProfile, renderProfile};
}

function dataPaths(settings) {
  const namespace = settings.namespace;
  const id = settings.profileId;
  const modelType = settings.modelType || MODEL_TYPE_ENTITY;

  return {
    profile: `data/${namespace}/easy_model_entities/profiles/${modelType}/${id}.json`,
    renderProfile:
        `assets/${namespace}/easy_model_entities/render_profiles/${modelType}/${id}.json`,
    model: `assets/${namespace}/easy_model_entities/models/${id}.bbmodel`
  };
}

function textureFiles(textureResolution) {
  const packed = (textureResolution && textureResolution.packed) || [];

  return packed.map((entry) => ({
    path: entry.path,
    content: entry.bytes,
    binary: true
  }));
}

function datapackFiles(settings, serverProfile) {
  return [
    jsonFile('pack.mcmeta', buildDataPackMcmeta(settings)),
    jsonFile(dataPaths(settings).profile, serverProfile)
  ];
}

function resourcepackFiles(settings, renderProfile, options) {
  const paths = dataPaths(settings);
  return [
    jsonFile('pack.mcmeta', buildResourcePackMcmeta(settings)),
    jsonFile(paths.renderProfile, renderProfile),
    {path: paths.model, content: options.modelBytes, binary: true},
    ...textureFiles(options.textureResolution)
  ];
}

function packFileNames(settings) {
  return {
    datapack: `${settings.profileId}_datapack.zip`,
    resourcepack: `${settings.profileId}_resourcepack.zip`
  };
}

function buildPackBundle(settings, options) {
  const {serverProfile, renderProfile} = buildProfiles(settings,
      options.textureResolution);
  const exportType = settings.exportType || EXPORT_TYPE_PACKS;
  const fileNames = packFileNames(settings);
  const withDataPack = includesDataPack(exportType);
  const withResourcePack = includesResourcePack(exportType);

  return {
    readme: withDataPack && withResourcePack ? {
      path: 'README.md', content: buildReadme(settings, fileNames),
      binary: false
    } : null,
    datapack: withDataPack ? datapackFiles(settings, serverProfile) : null,
    resourcepack: withResourcePack
        ? resourcepackFiles(settings, renderProfile, options) : null,
    datapackFileName: fileNames.datapack,
    resourcepackFileName: fileNames.resourcepack,
    serverProfile,
    renderProfile
  };
}

function buildModProjectFiles(settings, options) {
  const renderProfile = buildRenderProfile(settings,
      options.textureResolution);
  const paths = dataPaths(settings);

  const files = [];
  const serverProfile = settings.exportType === EXPORT_TYPE_MODEL_ONLY
      ? null : buildServerProfile(settings);
  stampVersion(settings, serverProfile, renderProfile);
  if (serverProfile) {
    files.push(jsonFile(paths.profile, serverProfile));
  }

  files.push(
      jsonFile(paths.renderProfile, renderProfile),
      {path: paths.model, content: options.modelBytes, binary: true},
      ...textureFiles(options.textureResolution));

  return {files, serverProfile, renderProfile};
}

module.exports = {
  buildPackBundle,
  buildModProjectFiles,
  pairingVersion
};


/***/ },

/***/ 600
(module, __unused_webpack_exports, __webpack_require__) {

/*
 * Copyright 2026 Markus Bordihn
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy of this software and
 * associated documentation files (the "Software"), to deal in the Software without restriction,
 * including without limitation the rights to use, copy, modify, merge, publish, distribute,
 * sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all copies or
 * substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT
 * NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND
 * NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM,
 * DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
 */

const {getPackFormats} = __webpack_require__(4954);
const {LocalizedError} = __webpack_require__(3016);

function buildPack(descriptor, description) {
  const pack = {pack_format: descriptor.packFormat};
  if (descriptor.minFormat) {
    pack.min_format = descriptor.minFormat;
  }
  if (descriptor.maxFormat) {
    pack.max_format = descriptor.maxFormat;
  }
  pack.description = description;

  return {pack};
}

function buildMcmeta(settings, kind, description) {
  const formats = getPackFormats(settings.targetVersion);
  if (!formats) {
    throw new LocalizedError('eme.message.unsupportedTargetVersion',
        settings.targetVersion);
  }
  return buildPack(formats[kind], description);
}

function buildDataPackMcmeta(settings) {
  return buildMcmeta(settings, 'data',
      'Easy Model Entities server profiles');
}

function buildResourcePackMcmeta(settings) {
  return buildMcmeta(settings, 'resource',
      'Easy Model Entities render assets');
}

module.exports = {buildDataPackMcmeta, buildResourcePackMcmeta};


/***/ },

/***/ 3640
(module) {

/*
 * Copyright 2026 Markus Bordihn
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy of this software and
 * associated documentation files (the "Software"), to deal in the Software without restriction,
 * including without limitation the rights to use, copy, modify, merge, publish, distribute,
 * sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all copies or
 * substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT
 * NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND
 * NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM,
 * DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
 */

function valuesDiffer(a, b) {
  if (Array.isArray(a) || Array.isArray(b)) {
    return JSON.stringify(a) !== JSON.stringify(b);
  }

  return a !== b;
}

function diffFlat(values, defaults) {
  const result = {};
  Object.keys(values).forEach((key) => {
    if (valuesDiffer(values[key], defaults[key])) {
      result[key] = values[key];
    }
  });

  return result;
}

function isEmpty(object) {
  return !object || Object.keys(object).length === 0;
}

function assignIfPresent(target, key, section) {
  if (!isEmpty(section)) {
    target[key] = section;
  }
}

module.exports = {diffFlat, assignIfPresent};


/***/ },

/***/ 7250
(module, __unused_webpack_exports, __webpack_require__) {

/*
 * Copyright 2026 Markus Bordihn
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy of this software and
 * associated documentation files (the "Software"), to deal in the Software without restriction,
 * including without limitation the rights to use, copy, modify, merge, publish, distribute,
 * sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all copies or
 * substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT
 * NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND
 * NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM,
 * DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
 */

const {ResourceLocation} = __webpack_require__(9020);
const {MIN_MOD_VERSION} = __webpack_require__(4954);
const {MODEL_TYPE_ENTITY} = __webpack_require__(151);
const TEMPLATE = __webpack_require__(1377);

function buildReadme(settings, fileNames) {
  const id = ResourceLocation.buildResourceLocation(settings.namespace,
      settings.profileId);
  const modelType = settings.modelType || MODEL_TYPE_ENTITY;
  const serverProfileId = ResourceLocation.buildResourceLocation(
      settings.namespace, `${modelType}/${settings.profileId}`);
  return TEMPLATE
  .replaceAll('{{id}}', id)
  .replaceAll('{{serverProfileId}}', serverProfileId)
  .replaceAll('{{mcVersion}}',
      `Minecraft: Java Edition ${settings.targetVersion}`)
  .replaceAll('{{modVersion}}', MIN_MOD_VERSION)
  .replaceAll('{{datapackFile}}', fileNames.datapack)
  .replaceAll('{{resourcepackFile}}', fileNames.resourcepack);
}

module.exports = {buildReadme};


/***/ },

/***/ 5255
(module, __unused_webpack_exports, __webpack_require__) {

/*
 * Copyright 2026 Markus Bordihn
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy of this software and
 * associated documentation files (the "Software"), to deal in the Software without restriction,
 * including without limitation the rights to use, copy, modify, merge, publish, distribute,
 * sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all copies or
 * substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT
 * NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND
 * NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM,
 * DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
 */

const {
  bodyType,
  animationMode,
  defaultRenderingSettings,
  defaultAnimationSettings,
  defaultShoulderSettings,
  normalizeName,
  isCustomEntity,
  SCHEMA_VERSION,
  MODEL_TYPE_BLOCK_ENTITY
} = __webpack_require__(151);
const {diffFlat, assignIfPresent} = __webpack_require__(3640);

function renderPresetType(settings) {
  return settings.modelType === MODEL_TYPE_BLOCK_ENTITY
      ? 'static' : settings.presetType;
}

function toRenderingJson(values) {
  return {
    scale: values.scale,
    shadow_radius: values.shadowRadius,
    visible_bounds_width: values.visibleBoundsWidth,
    visible_bounds_height: values.visibleBoundsHeight,
    visible_bounds_offset: values.visibleBoundsOffset,
    opacity: values.opacity
  };
}

function buildRendering(settings) {
  return diffFlat(toRenderingJson(settings.rendering),
      toRenderingJson(defaultRenderingSettings(renderPresetType(settings))));
}

function toAnimationJson(values) {
  return {
    mode: values.mode,
    swing_speed: values.swingSpeed,
    walk_speed_multiplier: values.walkSpeedMultiplier,
    idle_strength: values.idleStrength,
    gait: values.gait,
    variant_mode: values.variantMode
  };
}

function variantWeightsJson(variantWeights) {
  return Object.fromEntries(Object.entries(variantWeights)
  .map(([clipName, weight]) => [normalizeName(clipName), weight])
  .filter(([clipName, weight]) => clipName.length > 0 && weight !== 1));
}

function buildAnimation(settings) {
  const defaults = defaultAnimationSettings(
      animationMode(renderPresetType(settings)));
  const animation = diffFlat(toAnimationJson(settings.animation),
      toAnimationJson(defaults));

  if (settings.animation.mode === 'none') {
    delete animation.swing_speed;
    delete animation.walk_speed_multiplier;
    delete animation.idle_strength;
    delete animation.gait;
  }
  if (settings.animation.variantMode !== 'none') {
    assignIfPresent(animation, 'variant_weights',
        variantWeightsJson(settings.animation.variantWeights));
  }

  return animation;
}

function buildShoulder(settings) {
  if (settings.modelType === MODEL_TYPE_BLOCK_ENTITY) {
    return {};
  }

  return diffFlat(settings.shoulder, defaultShoulderSettings());
}

function buildRenderProfile(settings, textureResolution) {
  const renderPreset = renderPresetType(settings);
  const custom = isCustomEntity(settings.modelType, settings.presetType);
  const profile = {
    schema_version: SCHEMA_VERSION,
    preset_type: renderPreset
  };

  if (custom || settings.host.bodyType !== bodyType(renderPreset)) {
    profile.body_type = settings.host.bodyType;
  }

  profile.model =
      `${settings.namespace}:easy_model_entities/models/${settings.profileId}`;

  if (textureResolution && textureResolution.texture) {
    profile.texture = textureResolution.texture;
  }
  assignIfPresent(profile, 'textures',
      textureResolution && textureResolution.textures);

  assignIfPresent(profile, 'rendering', buildRendering(settings));
  assignIfPresent(profile, 'animation', buildAnimation(settings));
  assignIfPresent(profile, 'shoulder', buildShoulder(settings));

  return profile;
}

module.exports = {
  buildRenderProfile
};


/***/ },

/***/ 1790
(module, __unused_webpack_exports, __webpack_require__) {

/*
 * Copyright 2026 Markus Bordihn
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy of this software and
 * associated documentation files (the "Software"), to deal in the Software without restriction,
 * including without limitation the rights to use, copy, modify, merge, publish, distribute,
 * sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all copies or
 * substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT
 * NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND
 * NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM,
 * DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
 */

const {
  presetDefaults,
  movementDefaults,
  behaviorDefaults,
  isCustomEntity,
  SCHEMA_VERSION,
  DEFAULT_MAX_HEALTH,
  DEFAULT_FOLLOW_RANGE,
  MODEL_TYPE_BLOCK_ENTITY,
  MODEL_TYPE_ENTITY
} = __webpack_require__(151);
const {diffFlat, assignIfPresent} = __webpack_require__(3640);

function toDimensionsJson(values) {
  return {
    width: values.width,
    height: values.height,
    eye_height: values.eyeHeight
  };
}

function toMovementJson(values) {
  return {
    speed: values.speed,
    step_height: values.stepHeight,
    gravity: values.gravity
  };
}

function toBehaviorJson(values) {
  return {
    mode: values.mode,
    look_at_players: values.lookAtPlayers,
    random_stroll: values.randomStroll,
    invulnerable: values.invulnerable === true,
    silent: values.silent === true
  };
}

function toAttributesJson(values) {
  return {
    max_health: values.maxHealth,
    movement_speed: values.movementSpeed,
    follow_range: values.followRange
  };
}

function effectiveDefaults(settings) {
  const preset = settings.presetType;
  const movementType = settings.host.movementType;

  return {
    movement: toMovementJson(movementDefaults(preset, movementType)),
    behavior: toBehaviorJson(behaviorDefaults(preset, movementType)),
    attributes: toAttributesJson({
      maxHealth: DEFAULT_MAX_HEALTH,
      movementSpeed: settings.movement.speed,
      followRange: DEFAULT_FOLLOW_RANGE
    }),
    dimensions: toDimensionsJson(
        presetDefaults(preset, settings.modelType).dimensions)
  };
}

function buildEntity(settings, custom) {
  if (!custom) {
    return {};
  }

  const host = settings.host;

  return {
    type: host.entityType,
    movement_type: host.movementType,
    body_type: host.bodyType
  };
}

function buildDimensions(settings, defaults, custom) {
  const values = toDimensionsJson(settings.dimensions);
  if (custom) {
    return values;
  }

  return diffFlat(values, defaults.dimensions);
}

function buildServerProfile(settings) {
  const modelType = settings.modelType || MODEL_TYPE_ENTITY;
  const blockEntity = modelType === MODEL_TYPE_BLOCK_ENTITY;
  const custom = isCustomEntity(modelType, settings.presetType);
  const defaults = effectiveDefaults(settings);

  const profile = {
    schema_version: SCHEMA_VERSION,
    model_type: modelType,
    preset_type: settings.presetType
  };

  if (!blockEntity) {
    assignIfPresent(profile, 'entity', buildEntity(settings, custom));
  }

  assignIfPresent(profile, 'dimensions',
      buildDimensions(settings, defaults, custom));

  if (!blockEntity) {
    assignIfPresent(profile, 'movement', diffFlat(
        toMovementJson(settings.movement), defaults.movement));
    assignIfPresent(profile, 'behavior', diffFlat(
        toBehaviorJson(settings.behavior), defaults.behavior));
    assignIfPresent(profile, 'attributes', diffFlat(
        toAttributesJson(settings.attributes), defaults.attributes));
  }

  return profile;
}

module.exports = {buildServerProfile};


/***/ },

/***/ 9579
(module, __unused_webpack_exports, __webpack_require__) {

/*
 * Copyright 2026 Markus Bordihn
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy of this software and
 * associated documentation files (the "Software"), to deal in the Software without restriction,
 * including without limitation the rights to use, copy, modify, merge, publish, distribute,
 * sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all copies or
 * substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT
 * NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND
 * NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM,
 * DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
 */

const {BlockbenchAdapter} = __webpack_require__(8833);
const {
  buildPackBundle,
  buildModProjectFiles,
  pairingVersion
} = __webpack_require__(1869);
const {
  EXPORT_TYPE_RESOURCE_PACK,
  EXPORT_TYPE_DATA_PACK,
  isZipExport
} = __webpack_require__(5984);
const {LocalizedError, t} = __webpack_require__(3016);

const FILE_SYSTEM_ERROR_KEYS = {
  EACCES: 'eme.error.noPermission',
  EPERM: 'eme.error.noPermission',
  EBUSY: 'eme.error.fileInUse',
  ENOSPC: 'eme.error.diskFull',
  EROFS: 'eme.error.readOnly',
  ENOENT: 'eme.error.notFound'
};

function describeExportError(error) {
  if (error instanceof LocalizedError) {
    return error.message;
  }

  const fileSystemKey = FILE_SYSTEM_ERROR_KEYS[error?.code];
  if (fileSystemKey && error.path) {
    return t(fileSystemKey, error.path) + '\n\n'
        + t('eme.message.errorDetails', error.message);
  }

  return t('eme.message.unexpectedError', error?.message || String(error));
}

function showExportError(error) {
  console.error('[Easy Model Entities] Export failed:', error);
  Blockbench.showMessageBox({
    title: t('eme.message.exportFailed'),
    message: describeExportError(error)
  });
}

function zipExportName(settings) {
  const base = `${settings.namespace}_${settings.profileId}`;
  if (settings.exportType === EXPORT_TYPE_RESOURCE_PACK) {
    return `${base}_resourcepack`;
  }

  if (settings.exportType === EXPORT_TYPE_DATA_PACK) {
    return `${base}_datapack`;
  }

  return `${base}_eme`;
}

function exportToZip(settings, options, onWritten) {
  return Promise.resolve()
  .then(() => BlockbenchAdapter.exportPackBundle(
      buildPackBundle(settings, options), zipExportName(settings)))
  .then(() => {
    onWritten();
    Blockbench.showQuickMessage(t('eme.message.packsExported'), 1500);
  })
  .catch(showExportError);
}

function exportToModProject(settings, options, onWritten) {
  const rootDir = BlockbenchAdapter.pickDirectory(
      t('eme.message.selectResourcesDirectory'));
  if (!rootDir) {
    return;
  }

  let files;
  let existing;
  try {
    files = buildModProjectFiles(settings, options).files;
    existing = BlockbenchAdapter.listExistingFiles(rootDir, files);
  } catch (error) {
    showExportError(error);
    return;
  }

  const write = () => {
    try {
      BlockbenchAdapter.writeToDirectory(rootDir, files);
      onWritten();
      Blockbench.showQuickMessage(t('eme.message.modProjectWritten'), 1500);
    } catch (error) {
      showExportError(error);
    }
  };

  if (existing.length > 0) {
    BlockbenchAdapter.confirm(t('eme.message.overwriteTitle'),
        t('eme.message.overwriteFiles', existing.length) + '\n\n'
        + existing.map((file) => `- \`${file}\``).join('\n'),
        t('eme.button.overwrite'), write);
  } else {
    write();
  }
}

function performExport(settings, textureResolution) {
  const exportedSettings = {
    ...settings,
    lastExportedVersion: pairingVersion(settings),
    lastExportedTargetVersion: settings.targetVersion
  };
  // The exported model has to embed the pairing of this export, while the
  // project keeps it only once the files are written.
  BlockbenchAdapter.saveSettings(exportedSettings);
  const options = {
    modelBytes: BlockbenchAdapter.getModelBytes(),
    textureResolution
  };
  BlockbenchAdapter.saveSettings(settings);
  const onWritten = () => BlockbenchAdapter.saveSettings(exportedSettings);

  if (isZipExport(settings.exportType)) {
    return exportToZip(settings, options, onWritten);
  }

  return exportToModProject(settings, options, onWritten);
}

module.exports = {describeExportError, performExport, zipExportName};


/***/ },

/***/ 9670
(module, __unused_webpack_exports, __webpack_require__) {

/*
 * Copyright 2026 Markus Bordihn
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy of this software and
 * associated documentation files (the "Software"), to deal in the Software without restriction,
 * including without limitation the rights to use, copy, modify, merge, publish, distribute,
 * sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all copies or
 * substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT
 * NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND
 * NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM,
 * DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
 */

const {BlockbenchAdapter} = __webpack_require__(8833);
const {
  compactModelSettings,
  expandModelSettings
} = __webpack_require__(5668);

const {EXPORT_FORMAT_IDS} = __webpack_require__(1995);

const EME_SETTINGS_KEY = 'emeSettings';

const codecListeners = [];

function handleCompile(event) {
  const settings = BlockbenchAdapter.loadSettings();
  if (!settings) {
    return;
  }

  const compactSettings = compactModelSettings(settings);
  if (Object.keys(compactSettings).length > 0) {
    event.model[EME_SETTINGS_KEY] = compactSettings;
  }
}

function handleParse(event) {
  const settings = event.model?.[EME_SETTINGS_KEY];
  if (settings && typeof settings === 'object') {
    BlockbenchAdapter.saveSettings(expandModelSettings(settings));
  }

  const credit = event.model?.credit;
  if (typeof credit === 'string' && credit.trim()
      && EXPORT_FORMAT_IDS.includes(event.model?.meta?.model_format)) {
    Project.credit = credit;
  }
}

function registerEmeCodecHooks() {
  codecListeners.push(
      Codecs.project.on('compile', handleCompile),
      Codecs.project.on('parse', handleParse));
}

function unregisterEmeCodecHooks() {
  codecListeners.splice(0).forEach((listener) => listener?.delete());
}

module.exports = {registerEmeCodecHooks, unregisterEmeCodecHooks};


/***/ },

/***/ 1995
(module, __unused_webpack_exports, __webpack_require__) {

/*
 * Copyright 2026 Markus Bordihn
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy of this software and
 * associated documentation files (the "Software"), to deal in the Software without restriction,
 * including without limitation the rights to use, copy, modify, merge, publish, distribute,
 * sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all copies or
 * substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT
 * NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND
 * NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM,
 * DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
 */

const {BlockbenchAdapter} = __webpack_require__(8833);
const {t} = __webpack_require__(3016);
const {openExampleDialog} = __webpack_require__(7110);

const FORMAT_ID = 'eme_entity';
const EXPORT_FORMAT_IDS = [FORMAT_ID, 'modded_entity'];

let emeFormat = null;

function toModelIdentifier(name) {
  return name.trim().toLowerCase()
  .replace(/\s+/g, '_')
  .replace(/[^a-z0-9_]/g, '')
  .replace(/_+/g, '_')
  .replace(/^_|_$/g, '');
}

function renderSides() {
  const bodyType = BlockbenchAdapter.loadSettings()?.host?.bodyType || 'static';

  return bodyType === 'static' ? 'front' : 'double';
}

function addExamplesButton() {
  const projectDialog = Dialog.open;
  const buttonBar = projectDialog?.id === 'project'
      && projectDialog.object.querySelector('.button_bar');
  if (!buttonBar) {
    return;
  }

  const button = document.createElement('button');
  button.id = 'eme_project_examples_button';
  button.textContent = t('eme.example.button');
  button.style.float = 'left';
  button.style.marginRight = 'auto';
  button.addEventListener('click', () => {
    const emptyProject = Project;
    projectDialog.cancel();
    openExampleDialog(() => {
      if (emptyProject.elements.length === 0 && emptyProject.textures.length === 0) {
        emptyProject.saved = true;
        emptyProject.close(true);
      }
    }, () => {
      BarItems.project_window.click();
      addExamplesButton();
    });
  });
  buttonBar.prepend(button);
}

function newEmeProject() {
  if (!ModelFormat.prototype.new.call(emeFormat)) {
    return false;
  }

  addExamplesButton();
  return true;
}

function registerEmeFormat(icon) {
  if (emeFormat) {
    return;
  }

  emeFormat = new ModelFormat(FORMAT_ID, {
    name: 'Easy Model Entity',
    category: 'minecraft',
    description: 'Entity model for the Easy Model Entities mod (Minecraft: Java Edition).',
    icon: icon || 'pets',
    rotate_cubes: true,
    box_uv: true,
    optional_box_uv: true,
    uv_rotation: true,
    single_texture: false,
    texture_folder: true,
    bone_rig: true,
    centered_grid: true,
    animated_textures: false,
    animation_mode: true,
    animation_files: false,
    java_edition_mapping: false,
    model_identifier: true,
    locators: false,
    render_sides: renderSides,
    codec: Codecs.project,
    new: newEmeProject,
    onActivation() {
      if (Project && !Project.model_identifier && Project.name) {
        Project.model_identifier = toModelIdentifier(Project.name);
      }
    }
  });
}

function unregisterEmeFormat() {
  if (emeFormat) {
    emeFormat.delete();
    emeFormat = null;
  }
}

module.exports = {
  EXPORT_FORMAT_IDS,
  FORMAT_ID,
  renderSides,
  registerEmeFormat,
  unregisterEmeFormat
};


/***/ },

/***/ 3016
(module) {

/*
 * Copyright 2026 Markus Bordihn
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy of this software and
 * associated documentation files (the "Software"), to deal in the Software without restriction,
 * including without limitation the rights to use, copy, modify, merge, publish, distribute,
 * sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all copies or
 * substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT
 * NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND
 * NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM,
 * DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
 */

const EN = {
  'eme.dialog.title': 'Easy Model Entities Export',
  'eme.action.export': 'Export Easy Model Entity',
  'eme.action.exportDescription': 'Export the current project for Easy Model Entities.',
  'eme.example.button': 'Examples',
  'eme.example.title': 'Easy Model Entities Examples',
  'eme.example.load': 'Load Example',
  'eme.example.clips': 'Animations',
  'eme.example.noClips': 'none',
  'eme.example.group.block_entity': 'Block entities',
  'eme.example.group.helper': 'Helper and test models',
  'eme.example.description.little_explorer':
      'Small humanoid with head, arms and legs that walks around.',
  'eme.example.description.skybound_wanderer':
      'Humanoid with wings on its back. Shows how wings and arms work together.',
  'eme.example.description.acorn_trotter':
      'Four-legged animal with every automatic clip: attack, hurt, death, sit, shoulder '
      + 'and two idle variants.',
  'eme.example.description.stone_turtle':
      'Turtle with four legs that walks on land and swims in water.',
  'eme.example.description.dawn_sparrow': 'Small bird with wings that flies around.',
  'eme.example.description.dust_skitter':
      'Spider-like creature with eight legs that scuttles across the ground.',
  'eme.example.description.coral_drifter': 'Fish without legs that swims in water.',
  'eme.example.description.rune_cube':
      'Block-shaped body without legs that moves by hopping, like a slime.',
  'eme.example.description.wisp_lantern': 'Lantern that hovers in place without legs.',
  'eme.example.description.training_dummy':
      'Statue that stands still and never moves. A good start for decorations.',
  'eme.example.description.scarecrow':
      'Placeable block entity with several textures that stands still.',
  'eme.example.description.shrine':
      'Placeable block entity with two idle clips that take turns.',
  'eme.example.description.music_box':
      'Placeable block entity that plays a clip all the time, like a music box.',
  'eme.example.description.text_example':
      'Helper model with letters built from cubes, to check text and colors.',
  'eme.example.description.orientation_test':
      'Helper cube with labeled sides. Shows which side is the front in the game.',
  'eme.example.info':
      'The example opens as a new project. Use it as a template for your own model.',
  'eme.example.license':
      'Free to use and change under CC BY 4.0. If you use an example unchanged, credit it, '
      + 'for example "Scarecrow model by Markus Bordihn". Your own models need no credit.',
  'eme.field.preset': 'Preset',
  'eme.field.namespace': 'Namespace (mod id)',
  'eme.field.profileId': 'Profile ID',
  'eme.field.targetVersion': 'Minecraft Version',
  'eme.field.exportType': 'Export Type',
  'eme.field.modelType': 'Type',
  'eme.field.customize': 'Customize settings',
  'eme.field.includeExternalTextures': 'Include external textures',
  'eme.field.includeExternalTexturesDescription':
      'Copies textures from other mods into this export. Turn it off to only '
      + 'point to them. Vanilla minecraft: textures are never copied.',
  'eme.field.hostEntityType': 'Host Entity Type',
  'eme.field.movementType': 'Movement Type',
  'eme.field.bodyType': 'Body Type',
  'eme.field.width': 'Width',
  'eme.field.height': 'Height',
  'eme.field.eyeHeight': 'Eye Height',
  'eme.field.speed': 'Speed',
  'eme.field.stepHeight': 'Step Height',
  'eme.field.gravity': 'Gravity',
  'eme.field.behaviorMode': 'Behavior Mode',
  'eme.field.invulnerable': 'Invulnerable',
  'eme.field.silent': 'Silent',
  'eme.field.maxHealth': 'Max Health',
  'eme.field.movementSpeed': 'Movement Speed',
  'eme.field.followRange': 'Follow Range',
  'eme.field.scale': 'Scale',
  'eme.field.shadowRadius': 'Shadow Radius',
  'eme.field.visibleBoundsWidth': 'Visible Bounds Width (0 = auto)',
  'eme.field.visibleBoundsHeight': 'Visible Bounds Height (0 = auto)',
  'eme.field.visibleBoundsOffsetX': 'Visible Bounds Offset X',
  'eme.field.visibleBoundsOffsetY': 'Visible Bounds Offset Y',
  'eme.field.visibleBoundsOffsetZ': 'Visible Bounds Offset Z',
  'eme.field.opacity': 'Opacity (0 - 1)',
  'eme.field.animationMode': 'Animation Mode',
  'eme.field.swingSpeed': 'Swing Speed',
  'eme.field.walkSpeedMultiplier': 'Walk Speed Multiplier',
  'eme.field.idleStrength': 'Idle Strength',
  'eme.field.gait': 'Gait',
  'eme.field.variantMode': 'Animation Variants',
  'eme.field.variantWeight': 'Weight of %0',
  'eme.field.shoulderOffsetX': 'Shoulder Offset X',
  'eme.field.shoulderOffsetY': 'Shoulder Offset Y',
  'eme.field.shoulderOffsetZ': 'Shoulder Offset Z',
  'eme.field.shoulderScale': 'Shoulder Scale',
  'eme.section.host': 'Host',
  'eme.section.dimensions': 'Dimensions',
  'eme.section.movement': 'Movement',
  'eme.section.behavior': 'Behavior',
  'eme.section.attributes': 'Attributes',
  'eme.section.rendering': 'Rendering',
  'eme.section.animation': 'Animation',
  'eme.section.variantWeights': 'Animation Variant Weights',
  'eme.section.shoulder': 'Shoulder',
  'eme.setting.enable_customization': 'Show advanced customization (Easy Model Entities)',
  'eme.setting.enable_customization.description':
      'Shows more settings in the export dialog, like size, movement, '
      + 'behavior, rendering and animation.',
  'eme.setting.enable_experimental': 'Show experimental presets (Easy Model Entities)',
  'eme.setting.enable_experimental.description':
      'Adds the custom preset and presets that are not finished yet.',
  'eme.preset.custom': 'Custom (manual settings)',
  'eme.preset.static': 'Static (no animation, no movement)',
  'eme.preset.statue': 'Statue (display, no movement)',
  'eme.preset.ticking': 'Ticking (server + client tick)',
  'eme.preset.animated': 'Animated (continuous animation)',
  'eme.preset.animated_randomly': 'Animated randomly (moves now and then)',
  'eme.preset.humanoid_still': 'Humanoid (2 legs, standing)',
  'eme.preset.humanoid_wandering': 'Humanoid (2 legs, wandering)',
  'eme.preset.quadruped_still': 'Quadruped (4 legs, ground, standing)',
  'eme.preset.quadruped_wandering': 'Quadruped (4 legs, ground, wandering)',
  'eme.preset.aquatic_still': 'Aquatic (fish, still)',
  'eme.preset.aquatic_swimming': 'Aquatic (fish, swimming)',
  'eme.preset.amphibious_still': 'Amphibious (land/water, still)',
  'eme.preset.amphibious_wandering': 'Amphibious (land/water, wandering)',
  'eme.preset.winged_still': 'Winged (bird, perched)',
  'eme.preset.winged_wandering': 'Winged (bird, flying)',
  'eme.preset.winged_humanoid_still': 'Winged humanoid (standing)',
  'eme.preset.winged_humanoid_wandering': 'Winged humanoid (wandering)',
  'eme.preset.arthropod_still': 'Arthropod (insect/spider, still)',
  'eme.preset.arthropod_wandering': 'Arthropod (insect/spider, wandering)',
  'eme.preset.cuboid_still': 'Cuboid (block shape, still)',
  'eme.preset.cuboid_hopping': 'Cuboid (block shape, hopping)',
  'eme.preset.floating_still': 'Floating (hovering, still)',
  'eme.body.static': 'Static',
  'eme.body.biped': 'Biped (2 legs)',
  'eme.body.quadruped': 'Quadruped (4 legs)',
  'eme.body.aquatic': 'Aquatic',
  'eme.body.amphibious': 'Amphibious',
  'eme.body.winged': 'Winged',
  'eme.body.winged_humanoid': 'Winged humanoid',
  'eme.body.arthropod': 'Arthropod',
  'eme.body.cuboid': 'Cuboid',
  'eme.body.floating': 'Floating',
  'eme.movement.ground': 'Ground',
  'eme.movement.water': 'Water',
  'eme.movement.amphibious': 'Amphibious',
  'eme.movement.static': 'Static',
  'eme.gait.natural': 'Natural',
  'eme.gait.feline': 'Feline (light, quick)',
  'eme.gait.ungulate': 'Ungulate (heavy, slow)',
  'eme.behavior.idle_only': 'Idle only',
  'eme.behavior.ambient': 'Ambient (wanders)',
  'eme.behavior.static': 'Static',
  'eme.behavior.external_owner': 'External owner',
  'eme.animation.automatic': 'Automatic',
  'eme.animation.random_idle': 'Random idle',
  'eme.animation.none': 'None',
  'eme.variant.random': 'Random',
  'eme.variant.sequential': 'Sequential',
  'eme.variant.none': 'None (base clip only)',
  'eme.entity.ground_entity': 'Ground entity',
  'eme.entity.static_entity': 'Static entity',
  'eme.entity.aquatic_entity': 'Aquatic entity',
  'eme.entity.amphibious_entity': 'Amphibious entity',
  'eme.modelType.entity': 'Entity',
  'eme.modelType.block_entity': 'Block Entity',
  'eme.exportType.packs': 'Complete: Data Pack + Resource Pack (ZIP)',
  'eme.exportType.resource_pack': 'Update: Resource Pack only (ZIP)',
  'eme.exportType.data_pack': 'Update: Data Pack only (ZIP)',
  'eme.exportType.mod_project': 'Standalone: write into mod project',
  'eme.exportType.model_only': 'Model only: mod integration (no data pack)',
  'eme.dialog.blockingIssues': 'Blocks the export',
  'eme.dialog.warnings': 'Warnings',
  'eme.action.wrapInRootBone': 'Wrap in root bone',
  'eme.validator.modelLoad': 'Easy Model Entities: model loads in the mod',
  'eme.message.exportBlocked': 'The export is blocked. Please fix these problems first:',
  'eme.message.exportWarnings': 'Please check these warnings:',
  'eme.message.exportAnyway': 'Export anyway?',
  'eme.message.overwriteTitle': 'Overwrite existing files?',
  'eme.message.overwriteFiles': '%0 file(s) already exist and will be overwritten:',
  'eme.button.export': 'Export',
  'eme.button.cancel': 'Cancel',
  'eme.button.overwrite': 'Overwrite',
  'eme.validation.more': '%0 and %1 more',
  'eme.validation.UNSUPPORTED_ELEMENT':
      'The mod only loads cubes and skips these elements: %0',
  'eme.validation.CUBE_OUTSIDE_GROUP':
      'Cubes must be inside a group, or the mod does not load the model. Move '
      + 'them into a group or click "Wrap in root bone": %0',
  'eme.validation.MISSING_BODY_PART':
      'The body type %0 needs a group named "%1". Without it, the mod shows a '
      + 'pink box',
  'eme.validation.FACE_UV_ROTATION_IGNORED':
      'Face textures can only be rotated in 90 degree steps. These cubes show '
      + 'the texture unrotated: %0',
  'eme.validation.PER_TEXTURE_UV_SIZE':
      'The mod uses the UV size of the project for all textures. Check these '
      + 'textures: %0',
  'eme.validation.MIXED_TEXTURES_PER_CUBE':
      'The mod supports only one texture per cube. These cubes use more than '
      + 'one: %0',
  'eme.validation.HIDDEN_ELEMENT':
      'Hidden parts are still shown in game: %0',
  'eme.validation.DUPLICATE_GROUP_NAME':
      'Some groups have the same name. Upper and lower case and spaces at the '
      + 'start or end do not count. The mod cannot tell these groups apart in '
      + 'animations and for held items: %0',
  'eme.validation.DUPLICATE_ANIMATION_NAME':
      'Some animations have the same name. Upper and lower case and spaces at '
      + 'the start or end do not count. The mod only keeps the last one: %0',
  'eme.validation.TARGET_VERSION_CHANGED':
      'The last export was for Minecraft %0, this one is for Minecraft %1. '
      + 'Packs for different versions do not work together',
  'eme.validation.NO_PAIRED_EXPORT':
      'This project was never exported with both packs, so this pack may not '
      + 'fit the one you installed. Export both packs instead',
  'eme.validation.INVALID_NUMERIC': '%0 must be a number',
  'eme.validation.range': '%0 must be between %1 and %2',
  'eme.validation.positive': '%0 must be greater than 0',
  'eme.validation.choice': '%0 must be one of %1',
  'eme.validation.budget.textureSize': 'Texture larger than %0x%0',
  'eme.validation.budget.modelSize': 'Model file larger than %0 MB',
  'eme.validation.budget.cubeCount': 'More than %0 cubes',
  'eme.validation.budget.boneCount': 'More than %0 bones',
  'eme.validation.budget.hierarchyDepth':
      'Groups nested more than %0 levels deep',
  'eme.validation.INVALID_NAMESPACE': 'Invalid namespace "%0". Try "%1"',
  'eme.validation.INVALID_PROFILE_ID': 'Invalid profile ID "%0". Try "%1"',
  'eme.validation.INVALID_RESOURCE_LOCATION': 'Invalid host entity type: %0',
  'eme.validation.INVALID_PRESET_TYPE': 'Invalid preset type: %0',
  'eme.validation.MISSING_MODEL': 'The project has no model',
  'eme.validation.MISSING_TEXTURE': 'The project has no texture',
  'eme.validation.EXTERNAL_TEXTURE_REFERENCE':
      'These textures are not part of the export: %0. Install the mod or pack '
      + 'they come from, or turn on "%1"',
  'eme.validation.HIGH_ANIMATION_COUNT':
      'More than %0 animations. The mod does not load the model',
  'eme.validation.SOFT_ANIMATION_COUNT': 'More than %0 animations',
  'eme.validation.CUSTOM_ANIMATION_CLIP':
      'These animations never play on their own, only by command: %0. Names '
      + 'that play on their own: %1 and numbered variants like idle_2',
  'eme.validation.UNSUPPORTED_ANIMATION_EXPRESSION':
      'Animation "%0" uses formulas in keyframes. The mod only supports plain '
      + 'numbers and skips these keyframes',
  'eme.validation.UNSUPPORTED_ANIMATION_CHANNEL':
      'Animation "%0" uses the "%1" channel. The mod ignores it',
  'eme.validation.ANIMATIONS_NEVER_PLAYED':
      'The preset %0 has no animations, so these never play: %1. Pick an '
      + 'animated preset',
  'eme.validation.DUPLICATE_TEXTURE_INDEX':
      'Texture slot %0 is assigned more than once',
  'eme.validation.INVALID_TEXTURE_LOCATION':
      'Texture slot %0 points to the invalid location %1, check its namespace '
      + 'and folder',
  'eme.validation.MISSING_TEXTURE_INDEX':
      'Texture slot 0 is missing, the model has no primary texture',
  'eme.validation.INVALID_OUTPUT_PATH': 'A file to write has no path',
  'eme.validation.PATH_TRAVERSAL':
      'The path %0 leads outside the selected folder',
  'eme.validation.ABSOLUTE_PATH':
      'The path %0 must be relative to the selected folder',
  'eme.texture.custom': 'Custom Texture',
  'eme.message.openProjectFirst': 'Open a project first',
  'eme.message.packsExported': 'Easy Model Entities packs exported',
  'eme.message.modProjectWritten':
      'Easy Model Entities files written to mod project',
  'eme.message.exportFailed': 'Export failed',
  'eme.message.unsupportedTargetVersion':
      'Minecraft %0 is not supported as target version. Choose another one in '
      + 'the export dialog',
  'eme.message.unexpectedError':
      'Something unexpected went wrong. If this happens again, please report '
      + 'it with these details:\n\n%0',
  'eme.message.errorDetails': 'Details: %0',
  'eme.error.noPermission':
      'No permission to write %0. Choose another folder or check the folder '
      + 'permissions',
  'eme.error.fileInUse':
      '%0 is in use by another program. Close it and try again',
  'eme.error.diskFull': 'Not enough disk space to write %0',
  'eme.error.readOnly': '%0 is on a read-only drive',
  'eme.error.notFound':
      'The folder for %0 no longer exists. Choose the folder again',
  'eme.message.selectResourcesDirectory': 'Select src/main/resources directory',
  'eme.inherit.title': 'Inherited Animations',
  'eme.inherit.permission':
      'Reads the parent model to keep inherited animations in sync',
  'eme.inherit.action.parent': 'Inherit Animations...',
  'eme.inherit.action.parentDescription':
      'Takes over the animations of a parent model and keeps them in sync.',
  'eme.inherit.action.sync': 'Sync Inherited Animations...',
  'eme.inherit.action.syncDescription':
      'Compares the inherited animations with the parent model.',
  'eme.inherit.action.takeFromParent': 'Take From Parent',
  'eme.inherit.parentDialogTitle': 'Inherit Animations',
  'eme.inherit.parentDialogInfo':
      'Choose a parent model. Its animations are copied into this model as '
      + 'their own group and saved with it, so the mod still reads them. '
      + 'Clear the field to unlink the parent.',
  'eme.inherit.parentModel': 'Parent Model',
  'eme.inherit.syncTitle': 'Sync With %0',
  'eme.inherit.syncInfo':
      'Checked animations are replaced by the version of the parent model. '
      + 'Unchecked animations stay as they are.',
  'eme.inherit.status.parentChanged': 'changed in parent',
  'eme.inherit.status.localChanged': 'changed here',
  'eme.inherit.status.bothChanged': 'changed here and in parent',
  'eme.inherit.status.newInParent': 'new in parent',
  'eme.inherit.status.removedLocally': 'deleted here',
  'eme.inherit.status.missingInParent': 'no longer in parent, stays here',
  'eme.inherit.detail.bones': 'Bones: %0',
  'eme.inherit.detail.setting': '%0: %1 here, %2 in parent',
  'eme.inherit.detail.missingBones': 'Bones missing in this model: %0',
  'eme.inherit.overwriteLocal':
      'Your changes to %0 will be replaced by the parent version.',
  'eme.inherit.linkReplaces':
      'These animations differ from %0 and will be replaced: %1',
  'eme.inherit.unlinkConfirm':
      'Unlink %0? The animations stay in this model as normal animations.',
  'eme.inherit.button.apply': 'Apply',
  'eme.inherit.button.replace': 'Replace',
  'eme.inherit.button.unlink': 'Unlink',
  'eme.inherit.button.openSync': 'Open Sync',
  'eme.inherit.button.later': 'Later',
  'eme.inherit.undoSync': 'Sync inherited animations',
  'eme.inherit.saveFirst': 'Save the model first, the parent is stored '
      + 'relative to it',
  'eme.inherit.linkSelf': 'A model cannot be its own parent',
  'eme.inherit.parentMissing': 'Parent model %0 not found',
  'eme.inherit.parentUnreadable': 'Parent model %0 could not be read',
  'eme.inherit.parentEmpty': 'Parent model %0 has no animations',
  'eme.inherit.linked': '%0 animations inherited from %1',
  'eme.inherit.linkedMissingBones':
      '%0 animations inherited from %1. These bones do not exist in this '
      + 'model and are skipped: %2',
  'eme.inherit.unlinked': '%0 unlinked',
  'eme.inherit.upToDate': 'All animations match %0',
  'eme.inherit.animationUpToDate': '%0 already matches the parent',
  'eme.inherit.notInParent': '%0 does not exist in %1',
  'eme.inherit.updated': '%0 animations updated',
  'eme.inherit.parentUpdated':
      'The parent model %0 has changed: %1 changed and %2 new animations.',
  'eme.inherit.childrenNotified':
      'These models inherit animations from this one and will offer the '
      + 'update when opened: %0',
  'eme.inherit.editWarning':
      '%0 is inherited from %1, a sync can replace this change',
};

const DE = {
  'eme.dialog.title': 'Easy Model Entities Export',
  'eme.action.export': 'Easy Model Entity exportieren',
  'eme.action.exportDescription': 'Exportiert das aktuelle Projekt für Easy Model Entities.',
  'eme.example.button': 'Beispiele',
  'eme.example.title': 'Easy Model Entities Beispiele',
  'eme.example.load': 'Beispiel laden',
  'eme.example.clips': 'Animationen',
  'eme.example.noClips': 'keine',
  'eme.example.group.block_entity': 'Block-Entities',
  'eme.example.group.helper': 'Hilfs- und Testmodelle',
  'eme.example.description.little_explorer':
      'Kleiner Humanoid mit Kopf, Armen und Beinen, der umherläuft.',
  'eme.example.description.skybound_wanderer':
      'Humanoid mit Flügeln auf dem Rücken. Zeigt, wie Flügel und Arme zusammenspielen.',
  'eme.example.description.acorn_trotter':
      'Vierbeiner mit allen automatischen Clips: Angriff, Schaden, Tod, Sitzen, Schulter '
      + 'und zwei Idle-Varianten.',
  'eme.example.description.stone_turtle':
      'Schildkröte mit vier Beinen, die an Land läuft und im Wasser schwimmt.',
  'eme.example.description.dawn_sparrow': 'Kleiner Vogel mit Flügeln, der umherfliegt.',
  'eme.example.description.dust_skitter':
      'Spinnenartiges Wesen mit acht Beinen, das über den Boden huscht.',
  'eme.example.description.coral_drifter': 'Fisch ohne Beine, der im Wasser schwimmt.',
  'eme.example.description.rune_cube':
      'Würfelförmiger Körper ohne Beine, der sich hüpfend bewegt wie ein Schleim.',
  'eme.example.description.wisp_lantern': 'Laterne, die ohne Beine an einer Stelle schwebt.',
  'eme.example.description.training_dummy':
      'Statue, die still steht und sich nie bewegt. Ein guter Start für Dekoration.',
  'eme.example.description.scarecrow':
      'Platzierbare Block-Entity mit mehreren Texturen, die still steht.',
  'eme.example.description.shrine':
      'Platzierbare Block-Entity mit zwei Idle-Clips, die sich abwechseln.',
  'eme.example.description.music_box':
      'Platzierbare Block-Entity, die ständig einen Clip spielt, wie eine Spieluhr.',
  'eme.example.description.text_example':
      'Hilfsmodell mit Buchstaben aus Würfeln, zum Prüfen von Schrift und Farben.',
  'eme.example.description.orientation_test':
      'Hilfswürfel mit beschrifteten Seiten. Zeigt, welche Seite im Spiel vorne ist.',
  'eme.example.info':
      'Das Beispiel öffnet sich als neues Projekt. Nutze es als Vorlage für dein eigenes Modell.',
  'eme.example.license':
      'Frei nutzbar und änderbar unter CC BY 4.0. Nutzt du ein Beispiel unverändert, nenne den '
      + 'Urheber, etwa „Scarecrow model by Markus Bordihn“. Eigene Modelle brauchen keinen Hinweis.',
  'eme.field.preset': 'Vorlage',
  'eme.field.namespace': 'Namespace (Mod-ID)',
  'eme.field.profileId': 'Profil-ID',
  'eme.field.targetVersion': 'Minecraft-Version',
  'eme.field.exportType': 'Export-Typ',
  'eme.field.modelType': 'Typ',
  'eme.field.customize': 'Einstellungen anpassen',
  'eme.field.includeExternalTextures': 'Externe Texturen mitliefern',
  'eme.field.includeExternalTexturesDescription':
      'Kopiert Texturen aus anderen Mods in diesen Export. Ausgeschaltet wird '
      + 'nur auf sie verwiesen. Vanilla-Texturen (minecraft:) werden nie '
      + 'kopiert.',
  'eme.field.hostEntityType': 'Host-Entität',
  'eme.field.movementType': 'Bewegungsart',
  'eme.field.bodyType': 'Körpertyp',
  'eme.field.width': 'Breite',
  'eme.field.height': 'Höhe',
  'eme.field.eyeHeight': 'Augenhöhe',
  'eme.field.speed': 'Geschwindigkeit',
  'eme.field.stepHeight': 'Schritthöhe',
  'eme.field.gravity': 'Schwerkraft',
  'eme.field.behaviorMode': 'Verhaltensmodus',
  'eme.field.invulnerable': 'Unverwundbar',
  'eme.field.silent': 'Lautlos',
  'eme.field.maxHealth': 'Maximale Lebenspunkte',
  'eme.field.movementSpeed': 'Bewegungsgeschwindigkeit',
  'eme.field.followRange': 'Folgereichweite',
  'eme.field.scale': 'Skalierung',
  'eme.field.shadowRadius': 'Schattenradius',
  'eme.field.visibleBoundsWidth': 'Sichtbarkeitsbox-Breite (0 = auto)',
  'eme.field.visibleBoundsHeight': 'Sichtbarkeitsbox-Höhe (0 = auto)',
  'eme.field.visibleBoundsOffsetX': 'Sichtbarkeitsbox-Versatz X',
  'eme.field.visibleBoundsOffsetY': 'Sichtbarkeitsbox-Versatz Y',
  'eme.field.visibleBoundsOffsetZ': 'Sichtbarkeitsbox-Versatz Z',
  'eme.field.opacity': 'Deckkraft (0 - 1)',
  'eme.field.animationMode': 'Animationsmodus',
  'eme.field.swingSpeed': 'Schwunggeschwindigkeit',
  'eme.field.walkSpeedMultiplier': 'Geh-Geschwindigkeitsfaktor',
  'eme.field.idleStrength': 'Leerlauf-Intensität',
  'eme.field.gait': 'Gangart',
  'eme.field.variantMode': 'Animationsvarianten',
  'eme.field.variantWeight': 'Gewichtung von %0',
  'eme.field.shoulderOffsetX': 'Schulter-Versatz X',
  'eme.field.shoulderOffsetY': 'Schulter-Versatz Y',
  'eme.field.shoulderOffsetZ': 'Schulter-Versatz Z',
  'eme.field.shoulderScale': 'Schulter-Skalierung',
  'eme.section.host': 'Host',
  'eme.section.dimensions': 'Abmessungen',
  'eme.section.movement': 'Bewegung',
  'eme.section.behavior': 'Verhalten',
  'eme.section.attributes': 'Attribute',
  'eme.section.rendering': 'Darstellung',
  'eme.section.animation': 'Animation',
  'eme.section.variantWeights': 'Gewichtung der Animationsvarianten',
  'eme.section.shoulder': 'Schulter',
  'eme.setting.enable_customization': 'Erweiterte Anpassung anzeigen (Easy Model Entities)',
  'eme.setting.enable_customization.description':
      'Zeigt im Export-Dialog weitere Einstellungen, etwa Größe, Bewegung, '
      + 'Verhalten, Darstellung und Animation.',
  'eme.setting.enable_experimental': 'Experimentelle Vorlagen anzeigen (Easy Model Entities)',
  'eme.setting.enable_experimental.description':
      'Zeigt die benutzerdefinierte Vorlage und Vorlagen, die noch nicht '
      + 'fertig sind.',
  'eme.preset.custom': 'Benutzerdefiniert (manuelle Einstellungen)',
  'eme.preset.static': 'Statisch (keine Animation, keine Bewegung)',
  'eme.preset.statue': 'Statue (Anzeige, keine Bewegung)',
  'eme.preset.ticking': 'Tickend (Server- + Client-Tick)',
  'eme.preset.animated': 'Animiert (durchgehende Animation)',
  'eme.preset.animated_randomly': 'Zufällig animiert (bewegt sich ab und zu)',
  'eme.preset.humanoid_still': 'Humanoid (2 Beine, stehend)',
  'eme.preset.humanoid_wandering': 'Humanoid (2 Beine, umherlaufend)',
  'eme.preset.quadruped_still': 'Vierbeiner (4 Beine, Boden, stehend)',
  'eme.preset.quadruped_wandering': 'Vierbeiner (4 Beine, Boden, umherlaufend)',
  'eme.preset.aquatic_still': 'Wassertier (Fisch, ruhend)',
  'eme.preset.aquatic_swimming': 'Wassertier (Fisch, schwimmend)',
  'eme.preset.amphibious_still': 'Amphibie (Land/Wasser, ruhend)',
  'eme.preset.amphibious_wandering': 'Amphibie (Land/Wasser, umherlaufend)',
  'eme.preset.winged_still': 'Geflügelt (Vogel, sitzend)',
  'eme.preset.winged_wandering': 'Geflügelt (Vogel, fliegend)',
  'eme.preset.winged_humanoid_still': 'Geflügelter Humanoid (stehend)',
  'eme.preset.winged_humanoid_wandering': 'Geflügelter Humanoid (umherlaufend)',
  'eme.preset.arthropod_still': 'Gliederfüßer (Insekt/Spinne, ruhend)',
  'eme.preset.arthropod_wandering': 'Gliederfüßer (Insekt/Spinne, umherlaufend)',
  'eme.preset.cuboid_still': 'Quaderförmig (blockartig, ruhend)',
  'eme.preset.cuboid_hopping': 'Quaderförmig (blockartig, hüpfend)',
  'eme.preset.floating_still': 'Schwebend (ruhend)',
  'eme.body.static': 'Statisch',
  'eme.body.biped': 'Zweibeiner (2 Beine)',
  'eme.body.quadruped': 'Vierbeiner (4 Beine)',
  'eme.body.aquatic': 'Wassertier',
  'eme.body.amphibious': 'Amphibie',
  'eme.body.winged': 'Geflügelt',
  'eme.body.winged_humanoid': 'Geflügelter Humanoid',
  'eme.body.arthropod': 'Gliederfüßer',
  'eme.body.cuboid': 'Quaderförmig',
  'eme.body.floating': 'Schwebend',
  'eme.movement.ground': 'Boden',
  'eme.movement.water': 'Wasser',
  'eme.movement.amphibious': 'Amphibisch',
  'eme.movement.static': 'Statisch',
  'eme.gait.natural': 'Natürlich',
  'eme.gait.feline': 'Katzenartig (leicht, schnell)',
  'eme.gait.ungulate': 'Huftier (schwer, langsam)',
  'eme.behavior.idle_only': 'Nur Leerlauf',
  'eme.behavior.ambient': 'Umgebung (läuft umher)',
  'eme.behavior.static': 'Statisch',
  'eme.behavior.external_owner': 'Externer Besitzer',
  'eme.animation.automatic': 'Automatisch',
  'eme.animation.random_idle': 'Zufälliger Leerlauf',
  'eme.animation.none': 'Keine',
  'eme.variant.random': 'Zufällig',
  'eme.variant.sequential': 'Der Reihe nach',
  'eme.variant.none': 'Keine (nur Basis-Clip)',
  'eme.entity.ground_entity': 'Boden-Entität',
  'eme.entity.static_entity': 'Statische Entität',
  'eme.entity.aquatic_entity': 'Wasser-Entität',
  'eme.entity.amphibious_entity': 'Amphibien-Entität',
  'eme.modelType.entity': 'Entität',
  'eme.modelType.block_entity': 'Block-Entität',
  'eme.exportType.packs': 'Komplett: Data Pack + Resource Pack (ZIP)',
  'eme.exportType.resource_pack': 'Update: Nur Resource Pack (ZIP)',
  'eme.exportType.data_pack': 'Update: Nur Data Pack (ZIP)',
  'eme.exportType.mod_project': 'Standalone: in Mod-Projekt schreiben',
  'eme.exportType.model_only': 'Nur Modell: Mod-Integration (kein Data Pack)',
  'eme.dialog.blockingIssues': 'Blockiert den Export',
  'eme.dialog.warnings': 'Warnungen',
  'eme.action.wrapInRootBone': 'In Root-Bone einpacken',
  'eme.validator.modelLoad': 'Easy Model Entities: Modell lädt im Mod',
  'eme.message.exportBlocked': 'Der Export ist blockiert. Bitte behebe zuerst diese Probleme:',
  'eme.message.exportWarnings': 'Bitte prüfe diese Warnungen:',
  'eme.message.exportAnyway': 'Trotzdem exportieren?',
  'eme.message.overwriteTitle': 'Vorhandene Dateien überschreiben?',
  'eme.message.overwriteFiles': '%0 Datei(en) sind bereits vorhanden und werden überschrieben:',
  'eme.button.export': 'Exportieren',
  'eme.button.cancel': 'Abbrechen',
  'eme.button.overwrite': 'Überschreiben',
  'eme.validation.more': '%0 und %1 weitere',
  'eme.validation.UNSUPPORTED_ELEMENT':
      'Der Mod lädt nur Würfel und überspringt diese Elemente: %0',
  'eme.validation.CUBE_OUTSIDE_GROUP':
      'Würfel müssen in einer Gruppe liegen, sonst lädt der Mod das Modell '
      + 'nicht. Verschiebe sie in eine Gruppe oder klicke auf "In Root-Bone '
      + 'einpacken": %0',
  'eme.validation.MISSING_BODY_PART':
      'Der Körpertyp %0 braucht eine Gruppe mit dem Namen "%1". Ohne sie zeigt '
      + 'der Mod eine pinke Box',
  'eme.validation.FACE_UV_ROTATION_IGNORED':
      'Texturen auf Flächen lassen sich nur in 90-Grad-Schritten drehen. Diese '
      + 'Würfel zeigen die Textur ungedreht: %0',
  'eme.validation.PER_TEXTURE_UV_SIZE':
      'Der Mod nutzt für alle Texturen die UV-Größe des Projekts. Prüfe diese '
      + 'Texturen: %0',
  'eme.validation.MIXED_TEXTURES_PER_CUBE':
      'Der Mod kann nur eine Textur pro Würfel. Diese Würfel nutzen mehrere: %0',
  'eme.validation.HIDDEN_ELEMENT':
      'Ausgeblendete Teile sind im Spiel trotzdem zu sehen: %0',
  'eme.validation.DUPLICATE_GROUP_NAME':
      'Einige Gruppen haben denselben Namen. Groß- und Kleinschreibung und '
      + 'Leerzeichen am Anfang oder Ende zählen nicht. Der Mod kann diese '
      + 'Gruppen bei Animationen und gehaltenen Items nicht unterscheiden: %0',
  'eme.validation.DUPLICATE_ANIMATION_NAME':
      'Einige Animationen haben denselben Namen. Groß- und Kleinschreibung und '
      + 'Leerzeichen am Anfang oder Ende zählen nicht. Der Mod behält nur die '
      + 'letzte: %0',
  'eme.validation.TARGET_VERSION_CHANGED':
      'Der letzte Export war für Minecraft %0, dieser ist für Minecraft %1. '
      + 'Packs für verschiedene Versionen passen nicht zusammen',
  'eme.validation.NO_PAIRED_EXPORT':
      'Dieses Projekt wurde noch nie mit beiden Packs exportiert. Dieses Pack '
      + 'passt deshalb vielleicht nicht zum installierten. Exportiere lieber '
      + 'beide Packs',
  'eme.validation.INVALID_NUMERIC': '%0 muss eine Zahl sein',
  'eme.validation.range': '%0 muss zwischen %1 und %2 liegen',
  'eme.validation.positive': '%0 muss größer als 0 sein',
  'eme.validation.choice': '%0 muss einer dieser Werte sein: %1',
  'eme.validation.budget.textureSize': 'Textur größer als %0x%0',
  'eme.validation.budget.modelSize': 'Modelldatei größer als %0 MB',
  'eme.validation.budget.cubeCount': 'Mehr als %0 Würfel',
  'eme.validation.budget.boneCount': 'Mehr als %0 Bones',
  'eme.validation.budget.hierarchyDepth':
      'Gruppen sind mehr als %0 Ebenen tief verschachtelt',
  'eme.validation.INVALID_NAMESPACE':
      'Ungültiger Namespace "%0". Versuche "%1"',
  'eme.validation.INVALID_PROFILE_ID':
      'Ungültige Profil-ID "%0". Versuche "%1"',
  'eme.validation.INVALID_RESOURCE_LOCATION': 'Ungültige Host-Entität: %0',
  'eme.validation.INVALID_PRESET_TYPE': 'Ungültige Vorlage: %0',
  'eme.validation.MISSING_MODEL': 'Das Projekt hat kein Modell',
  'eme.validation.MISSING_TEXTURE': 'Das Projekt hat keine Textur',
  'eme.validation.EXTERNAL_TEXTURE_REFERENCE':
      'Diese Texturen sind nicht Teil des Exports: %0. Installiere den Mod '
      + 'oder das Pack, aus dem sie stammen, oder schalte "%1" ein',
  'eme.validation.HIGH_ANIMATION_COUNT':
      'Mehr als %0 Animationen. Der Mod lädt das Modell nicht',
  'eme.validation.SOFT_ANIMATION_COUNT': 'Mehr als %0 Animationen',
  'eme.validation.CUSTOM_ANIMATION_CLIP':
      'Diese Animationen starten nie von selbst, nur per Befehl: %0. Von '
      + 'selbst starten: %1 und nummerierte Varianten wie idle_2',
  'eme.validation.UNSUPPORTED_ANIMATION_EXPRESSION':
      'Die Animation "%0" nutzt Formeln in Keyframes. Der Mod unterstützt nur '
      + 'einfache Zahlen und überspringt diese Keyframes',
  'eme.validation.UNSUPPORTED_ANIMATION_CHANNEL':
      'Die Animation "%0" nutzt den Kanal "%1". Der Mod ignoriert ihn',
  'eme.validation.ANIMATIONS_NEVER_PLAYED':
      'Die Vorlage %0 hat keine Animationen, daher laufen diese nie: %1. '
      + 'Wähle eine animierte Vorlage',
  'eme.validation.DUPLICATE_TEXTURE_INDEX':
      'Textur-Slot %0 ist mehrfach belegt',
  'eme.validation.INVALID_TEXTURE_LOCATION':
      'Textur-Slot %0 verweist auf den ungültigen Ort %1. Prüfe Namespace und '
      + 'Ordner',
  'eme.validation.MISSING_TEXTURE_INDEX':
      'Textur-Slot 0 fehlt, das Modell hat keine Haupttextur',
  'eme.validation.INVALID_OUTPUT_PATH':
      'Eine zu schreibende Datei hat keinen Pfad',
  'eme.validation.PATH_TRAVERSAL':
      'Der Pfad %0 führt aus dem gewählten Ordner heraus',
  'eme.validation.ABSOLUTE_PATH':
      'Der Pfad %0 muss relativ zum gewählten Ordner sein',
  'eme.texture.custom': 'Eigene Textur',
  'eme.message.openProjectFirst': 'Öffne zuerst ein Projekt',
  'eme.message.packsExported': 'Easy Model Entities Packs exportiert',
  'eme.message.modProjectWritten':
      'Easy Model Entities Dateien in das Mod-Projekt geschrieben',
  'eme.message.exportFailed': 'Export fehlgeschlagen',
  'eme.message.unsupportedTargetVersion':
      'Minecraft %0 wird als Zielversion nicht unterstützt. Wähle im '
      + 'Export-Dialog eine andere',
  'eme.message.unexpectedError':
      'Etwas Unerwartetes ist schiefgelaufen. Wenn das erneut passiert, melde '
      + 'es bitte mit diesen Details:\n\n%0',
  'eme.message.errorDetails': 'Details: %0',
  'eme.error.noPermission':
      'Keine Berechtigung, %0 zu schreiben. Wähle einen anderen Ordner oder '
      + 'prüfe die Ordnerrechte',
  'eme.error.fileInUse':
      '%0 wird von einem anderen Programm verwendet. Schließe es und versuche '
      + 'es erneut',
  'eme.error.diskFull': 'Nicht genug Speicherplatz, um %0 zu schreiben',
  'eme.error.readOnly': '%0 liegt auf einem schreibgeschützten Laufwerk',
  'eme.error.notFound':
      'Der Ordner für %0 existiert nicht mehr. Wähle den Ordner erneut',
  'eme.message.selectResourcesDirectory': 'Ordner src/main/resources auswählen',
  'eme.inherit.title': 'Geerbte Animationen',
  'eme.inherit.permission':
      'Liest das Parent-Modell, um geerbte Animationen abzugleichen',
  'eme.inherit.action.parent': 'Animationen erben...',
  'eme.inherit.action.parentDescription':
      'Übernimmt die Animationen eines Parent-Modells und hält sie synchron.',
  'eme.inherit.action.sync': 'Geerbte Animationen abgleichen...',
  'eme.inherit.action.syncDescription':
      'Vergleicht die geerbten Animationen mit dem Parent-Modell.',
  'eme.inherit.action.takeFromParent': 'Vom Parent übernehmen',
  'eme.inherit.parentDialogTitle': 'Animationen erben',
  'eme.inherit.parentDialogInfo':
      'Wähle ein Parent-Modell. Seine Animationen werden als eigene Gruppe in '
      + 'dieses Modell kopiert und mitgespeichert, der Mod liest sie also '
      + 'weiterhin. Leere das Feld, um die Verknüpfung zu lösen.',
  'eme.inherit.parentModel': 'Parent-Modell',
  'eme.inherit.syncTitle': 'Abgleich mit %0',
  'eme.inherit.syncInfo':
      'Markierte Animationen werden durch die Version des Parent-Modells '
      + 'ersetzt. Nicht markierte bleiben unverändert.',
  'eme.inherit.status.parentChanged': 'im Parent geändert',
  'eme.inherit.status.localChanged': 'hier geändert',
  'eme.inherit.status.bothChanged': 'hier und im Parent geändert',
  'eme.inherit.status.newInParent': 'neu im Parent',
  'eme.inherit.status.removedLocally': 'hier gelöscht',
  'eme.inherit.status.missingInParent': 'nicht mehr im Parent, bleibt hier',
  'eme.inherit.detail.bones': 'Bones: %0',
  'eme.inherit.detail.setting': '%0: hier %1, im Parent %2',
  'eme.inherit.detail.missingBones': 'In diesem Modell fehlende Bones: %0',
  'eme.inherit.overwriteLocal':
      'Deine Änderungen an %0 werden durch die Parent-Version ersetzt.',
  'eme.inherit.linkReplaces':
      'Diese Animationen weichen von %0 ab und werden ersetzt: %1',
  'eme.inherit.unlinkConfirm':
      '%0 lösen? Die Animationen bleiben als normale Animationen in diesem '
      + 'Modell.',
  'eme.inherit.button.apply': 'Übernehmen',
  'eme.inherit.button.replace': 'Ersetzen',
  'eme.inherit.button.unlink': 'Lösen',
  'eme.inherit.button.openSync': 'Abgleich öffnen',
  'eme.inherit.button.later': 'Später',
  'eme.inherit.undoSync': 'Geerbte Animationen abgleichen',
  'eme.inherit.saveFirst': 'Speichere das Modell zuerst, der Parent wird '
      + 'relativ dazu gespeichert',
  'eme.inherit.linkSelf': 'Ein Modell kann nicht sein eigener Parent sein',
  'eme.inherit.parentMissing': 'Parent-Modell %0 nicht gefunden',
  'eme.inherit.parentUnreadable': 'Parent-Modell %0 konnte nicht gelesen '
      + 'werden',
  'eme.inherit.parentEmpty': 'Parent-Modell %0 hat keine Animationen',
  'eme.inherit.linked': '%0 Animationen von %1 geerbt',
  'eme.inherit.linkedMissingBones':
      '%0 Animationen von %1 geerbt. Diese Bones gibt es in diesem Modell '
      + 'nicht, sie werden übersprungen: %2',
  'eme.inherit.unlinked': '%0 gelöst',
  'eme.inherit.upToDate': 'Alle Animationen stimmen mit %0 überein',
  'eme.inherit.animationUpToDate': '%0 stimmt bereits mit dem Parent überein',
  'eme.inherit.notInParent': '%0 gibt es in %1 nicht',
  'eme.inherit.updated': '%0 Animationen aktualisiert',
  'eme.inherit.parentUpdated':
      'Das Parent-Modell %0 wurde geändert: %1 geänderte und %2 neue '
      + 'Animationen.',
  'eme.inherit.childrenNotified':
      'Diese Modelle erben Animationen von diesem und bieten das Update beim '
      + 'Öffnen an: %0',
  'eme.inherit.editWarning':
      '%0 ist von %1 geerbt, ein Abgleich kann diese Änderung ersetzen',
};

function registerTranslations() {
  if (typeof Language !== 'undefined' && typeof Language.addTranslations
      === 'function') {
    Language.addTranslations('en', EN);
    Language.addTranslations('de', DE);
  }
}

function translate(key) {
  if (typeof tl === 'function') {
    const translated = tl(key);
    if (translated && translated !== key) {
      return translated;
    }
  }

  return EN[key] || key;
}

function t(key, ...params) {
  return params.reduce(
      (text, param, index) => text.replaceAll(`%${index}`, String(param)),
      translate(key));
}

class LocalizedError extends Error {
  constructor(key, ...params) {
    super(t(key, ...params));
    this.name = 'LocalizedError';
  }
}

module.exports = {EN, DE, LocalizedError, registerTranslations, t};


/***/ },

/***/ 4763
(module) {

/*
 * Copyright 2026 Markus Bordihn
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy of this software and
 * associated documentation files (the "Software"), to deal in the Software without restriction,
 * including without limitation the rights to use, copy, modify, merge, publish, distribute,
 * sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all copies or
 * substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT
 * NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND
 * NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM,
 * DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
 */

class ModelDimensions {
  static PIXELS_PER_BLOCK = 16;
  static FALLBACK = {
    width: 0.6,
    height: 0.8,
    eyeHeight: 0.5
  };

  static #EYE_HEIGHT_FACTOR = {biped: 0.9, quadruped: 0.8, static: 0.85};

  static round(value) {
    return Math.round(value * 1000) / 1000;
  }

  static extentsOf(bounds) {
    if (!bounds) {
      return null;
    }

    if (!['minX', 'minY', 'minZ', 'maxX', 'maxY', 'maxZ'].every(
        (key) => Number.isFinite(bounds[key]))) {
      return null;
    }

    return {
      x: Math.max(0, bounds.maxX - bounds.minX),
      y: Math.max(0, bounds.maxY - bounds.minY),
      z: Math.max(0, bounds.maxZ - bounds.minZ)
    };
  }

  static deriveDimensions(bounds, bodyType) {
    const extents = ModelDimensions.extentsOf(bounds);
    if (!extents) {
      return {...ModelDimensions.FALLBACK};
    }

    const width = Math.max(extents.x, extents.z)
        / ModelDimensions.PIXELS_PER_BLOCK;
    const height = extents.y / ModelDimensions.PIXELS_PER_BLOCK;

    if (width <= 0 || height <= 0) {
      return {...ModelDimensions.FALLBACK};
    }

    const eyeHeightFactor = ModelDimensions.#EYE_HEIGHT_FACTOR[bodyType]
        ?? ModelDimensions.#EYE_HEIGHT_FACTOR.static;

    return {
      width: ModelDimensions.round(width),
      height: ModelDimensions.round(height),
      eyeHeight: ModelDimensions.round(height * eyeHeightFactor)
    };
  }

  static applyModelDimensions(settings, modelDimensions) {
    if (!modelDimensions) {
      return settings;
    }

    settings.dimensions.width = modelDimensions.width;
    settings.dimensions.height = modelDimensions.height;
    settings.dimensions.eyeHeight = modelDimensions.eyeHeight;
    return settings;
  }
}

module.exports = {ModelDimensions};


/***/ },

/***/ 6858
(module, __unused_webpack_exports, __webpack_require__) {

/*
 * Copyright 2026 Markus Bordihn
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy of this software and
 * associated documentation files (the "Software"), to deal in the Software without restriction,
 * including without limitation the rights to use, copy, modify, merge, publish, distribute,
 * sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all copies or
 * substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT
 * NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND
 * NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM,
 * DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
 */

const {bodyType, standardClipNames, normalizeName} = __webpack_require__(151);
const {Validator} = __webpack_require__(5229);
const {ModelDimensions} = __webpack_require__(4763);

class PresetDetector {
  static #CUBE_RATIO = 1.4;
  static #ANIMATED_FALLBACK_PRESET = 'floating_still';

  static #names(stats) {
    const boneNames = (stats && stats.boneNames) || [];
    return boneNames.map(normalizeName);
  }

  static #any(names, ...needles) {
    return names.some(
        (name) => needles.some((needle) => name.includes(needle)));
  }

  static #count(names, needle) {
    return names.filter((name) => name.includes(needle)).length;
  }

  static #hasRequiredParts(presetType, stats) {
    return Validator.getMissingBodyParts(bodyType(presetType),
        stats && stats.boneNames).length === 0;
  }

  static detect(stats, bounds) {
    const names = PresetDetector.#names(stats);
    const hasWings = PresetDetector.#any(names, 'wing');
    const hasArms = PresetDetector.#any(names, 'arm');
    const legCount = PresetDetector.#count(names, 'leg');
    const hasFrontBackLegs = names.some(
        (name) => name.includes('leg')
            && (name.includes('front') || name.includes('back')));

    if (hasWings) {
      return hasArms
          ? {presetType: 'winged_humanoid_still', reason: 'wings + arms'}
          : {presetType: 'winged_still', reason: 'wing bones'};
    }

    if (PresetDetector.#any(names, 'fin', 'fluke', 'fish')) {
      return {presetType: 'aquatic_still', reason: 'fin/fish bones'};
    }

    if (legCount >= 6 || PresetDetector.#any(names, 'spider', 'insect',
        'mandible')) {
      return {presetType: 'arthropod_still', reason: 'six or more legs'};
    }

    if (hasFrontBackLegs || legCount === 4) {
      return {presetType: 'quadruped_still', reason: 'four legs (front/back)'};
    }

    if (hasArms) {
      return {presetType: 'humanoid_still', reason: 'arm bones'};
    }

    const extents = ModelDimensions.extentsOf(bounds);
    if (extents && extents.x > 0 && extents.y > 0 && extents.z > 0) {
      if (Math.max(extents.x, extents.y, extents.z) / Math.min(extents.x,
          extents.y, extents.z) <= PresetDetector.#CUBE_RATIO
          && PresetDetector.#hasRequiredParts('cuboid_still', stats)) {
        return {presetType: 'cuboid_still', reason: 'cube-like proportions'};
      }
      if (extents.y < Math.max(extents.x, extents.z) * 0.5
          && PresetDetector.#hasRequiredParts('aquatic_still', stats)) {
        return {presetType: 'aquatic_still', reason: 'flat proportions'};
      }
    }

    if (standardClipNames(stats && stats.animations).length > 0
        && PresetDetector.#hasRequiredParts(
            PresetDetector.#ANIMATED_FALLBACK_PRESET, stats)) {
      return {
        presetType: PresetDetector.#ANIMATED_FALLBACK_PRESET,
        reason: 'animation clips without distinguishing limbs'
      };
    }

    return {presetType: 'statue', reason: 'no distinguishing limbs'};
  }

  static detectPresetType(stats, bounds) {
    return PresetDetector.detect(stats, bounds).presetType;
  }
}

module.exports = {PresetDetector};


/***/ },

/***/ 5229
(module, __unused_webpack_exports, __webpack_require__) {

/*
 * Copyright 2026 Markus Bordihn
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy of this software and
 * associated documentation files (the "Software"), to deal in the Software without restriction,
 * including without limitation the rights to use, copy, modify, merge, publish, distribute,
 * sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all copies or
 * substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT
 * NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND
 * NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM,
 * DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
 */

const {ResourceLocation} = __webpack_require__(9020);
const {
  PRESET_TYPES,
  BLOCK_ENTITY_PRESET_TYPES,
  ANIMATION_CLIPS,
  ANIMATION_MODES,
  ANIMATION_VARIANT_MODES,
  BEHAVIOR_MODES,
  BODY_TYPES,
  GAIT_TYPES,
  MOVEMENT_TYPES,
  SHOULDER_CLIP,
  MODEL_TYPE_BLOCK_ENTITY,
  normalizeName,
  isStandardClip,
  standardClipNames
} = __webpack_require__(151);
const {t} = __webpack_require__(3016);

const SUPPORTED_ANIMATION_CHANNELS = new Set(['rotation', 'position', 'scale']);
const ANY_FINITE = [-Number.MAX_VALUE, Number.MAX_VALUE];
const NON_NEGATIVE = [0, Number.MAX_VALUE];
const POSITIVE = 'positive';

class Validator {
  static BUDGETS = {
    maxTextureSize: 2048,
    softTextureSize: 128,
    maxModelFileSizeBytes: 2 * 1024 * 1024,
    softModelFileSizeBytes: 1024 * 1024,
    maxCubeCount: 512,
    softCubeCount: 384,
    maxBoneCount: 128,
    softBoneCount: 96,
    maxHierarchyDepth: 32,
    softHierarchyDepth: 24,
    maxAnimationCount: 64,
    softAnimationCount: 32
  };

  static LIMITS = {
    minDimension: 0.01,
    maxDimension: 8,
    maxMovementSpeed: 2,
    maxStepHeight: 2
  };

  static REQUIRED_BODY_PARTS = {
    biped: ['head', 'body', 'left_arm', 'right_arm', 'left_leg', 'right_leg'],
    quadruped: ['body', 'head', 'front_left_leg', 'front_right_leg',
      'back_left_leg', 'back_right_leg'],
    aquatic: ['body'],
    amphibious: ['body'],
    winged: ['body', 'head', 'left_wing', 'right_wing'],
    winged_humanoid: ['body', 'head', 'left_arm', 'right_arm', 'left_wing',
      'right_wing'],
    arthropod: ['body', 'head', 'front_left_leg', 'front_right_leg',
      'middle_front_left_leg', 'middle_front_right_leg',
      'middle_back_left_leg', 'middle_back_right_leg', 'back_left_leg',
      'back_right_leg'],
    cuboid: ['body'],
    floating: ['body'],
    static: []
  };

  static MAX_LISTED_NAMES = 5;

  static MODEL_LOAD_ERROR_CODES = new Set(['MISSING_TEXTURE',
    'INVALID_TEXTURE_LOCATION', 'DUPLICATE_TEXTURE_INDEX',
    'MISSING_TEXTURE_INDEX', 'HIGH_ANIMATION_COUNT', 'MISSING_BODY_PART',
    'CUBE_OUTSIDE_GROUP']);

  static #isFiniteNumber(value) {
    return typeof value === 'number' && Number.isFinite(value);
  }

  static #validateNumeric(errors, label, value) {
    if (!Validator.#isFiniteNumber(value)) {
      errors.push({
        code: 'INVALID_NUMERIC',
        message: t('eme.validation.INVALID_NUMERIC', label)
      });
      return false;
    }

    return true;
  }

  static #validateRange(errors, code, label, value, minimum, maximum) {
    if (!Validator.#validateNumeric(errors, label, value)
        || (value >= minimum && value <= maximum)) {
      return;
    }

    errors.push({
      code: code,
      message: t('eme.validation.range', label, minimum, maximum)
    });
  }

  static #validatePositive(errors, code, label, value) {
    if (!Validator.#validateNumeric(errors, label, value) || value > 0) {
      return;
    }

    errors.push({code: code, message: t('eme.validation.positive', label)});
  }

  static #choiceChecks(settings) {
    const {host, behavior, animation} = settings;

    return [
      ['INVALID_HOST_SETTINGS', 'entity.body_type', host.bodyType, BODY_TYPES],
      ['INVALID_HOST_SETTINGS', 'entity.movement_type', host.movementType,
        MOVEMENT_TYPES],
      ['INVALID_BEHAVIOR_SETTINGS', 'behavior.mode', behavior?.mode,
        BEHAVIOR_MODES],
      ['INVALID_ANIMATION_SETTINGS', 'animation.mode', animation.mode,
        ANIMATION_MODES],
      ['INVALID_ANIMATION_SETTINGS', 'animation.gait', animation.gait,
        GAIT_TYPES],
      ['INVALID_ANIMATION_SETTINGS', 'animation.variant_mode',
        animation.variantMode, ANIMATION_VARIANT_MODES]
    ];
  }

  static #numericChecks(settings) {
    const limits = Validator.LIMITS;
    const {dimensions, movement, attributes, rendering, animation} = settings;
    const dimensionRange = [limits.minDimension, limits.maxDimension];
    const maxEyeHeight = Number.isFinite(dimensions.height)
        ? dimensions.height : limits.maxDimension;

    return [
      ['INVALID_DIMENSIONS', 'dimensions.width', dimensions.width,
        dimensionRange],
      ['INVALID_DIMENSIONS', 'dimensions.height', dimensions.height,
        dimensionRange],
      ['INVALID_DIMENSIONS', 'dimensions.eye_height', dimensions.eyeHeight,
        [0, maxEyeHeight]],
      ['INVALID_MOVEMENT', 'movement.speed', movement.speed,
        [0, limits.maxMovementSpeed]],
      ['INVALID_MOVEMENT', 'movement.step_height', movement.stepHeight,
        [0, limits.maxStepHeight]],
      ['INVALID_ATTRIBUTES', 'attributes.max_health', attributes.maxHealth,
        NON_NEGATIVE],
      ['INVALID_ATTRIBUTES', 'attributes.movement_speed',
        attributes.movementSpeed, NON_NEGATIVE],
      ['INVALID_ATTRIBUTES', 'attributes.follow_range', attributes.followRange,
        NON_NEGATIVE],
      ['INVALID_RENDER_SETTINGS', 'rendering.scale', rendering.scale,
        POSITIVE],
      ['INVALID_RENDER_SETTINGS', 'rendering.shadow_radius',
        rendering.shadowRadius, NON_NEGATIVE],
      ['INVALID_RENDER_SETTINGS', 'rendering.visible_bounds_width',
        rendering.visibleBoundsWidth ?? 0, NON_NEGATIVE],
      ['INVALID_RENDER_SETTINGS', 'rendering.visible_bounds_height',
        rendering.visibleBoundsHeight ?? 0, NON_NEGATIVE],
      ['INVALID_ANIMATION_SETTINGS', 'animation.swing_speed',
        animation.swingSpeed, NON_NEGATIVE],
      ['INVALID_ANIMATION_SETTINGS', 'animation.walk_speed_multiplier',
        animation.walkSpeedMultiplier, NON_NEGATIVE],
      ['INVALID_ANIMATION_SETTINGS', 'animation.idle_strength',
        animation.idleStrength ?? 1, NON_NEGATIVE],
      ['INVALID_RENDER_SETTINGS', 'rendering.opacity', rendering.opacity ?? 1,
        [0, 1]],
      ...Validator.#variantWeightChecks(animation),
      ...Validator.#shoulderChecks(settings)
    ];
  }

  static #variantWeightChecks(animation) {
    if (animation.variantMode === 'none') {
      return [];
    }

    return Object.entries(animation.variantWeights || {}).map(
        ([clipName, weight]) => ['INVALID_ANIMATION_SETTINGS',
          `animation.variant_weights.${clipName}`, weight, POSITIVE]);
  }

  static #shoulderChecks(settings) {
    if (settings.modelType === MODEL_TYPE_BLOCK_ENTITY || !settings.shoulder) {
      return [];
    }

    const offset = settings.shoulder.offset || [0, 0, 0];

    return [
      ...['x', 'y', 'z'].map((axis, index) => ['INVALID_RENDER_SETTINGS',
        `shoulder.offset.${axis}`, offset[index], ANY_FINITE]),
      ['INVALID_RENDER_SETTINGS', 'shoulder.scale',
        settings.shoulder.scale ?? 1, POSITIVE]
    ];
  }

  static #budgetChecks(context) {
    const budgets = Validator.BUDGETS;
    const textureSize = Validator.#isFiniteNumber(context.textureWidth)
    && Validator.#isFiniteNumber(context.textureHeight)
        ? Math.max(context.textureWidth, context.textureHeight) : undefined;
    const bytesPerMegabyte = 1024 * 1024;

    return [
      [textureSize, budgets.softTextureSize, budgets.maxTextureSize,
        'SOFT_TEXTURE_SIZE', 'LARGE_TEXTURE',
        (limit) => t('eme.validation.budget.textureSize', limit)],
      [context.modelFileSize, budgets.softModelFileSizeBytes,
        budgets.maxModelFileSizeBytes, 'SOFT_MODEL_SIZE', 'LARGE_MODEL',
        (limit) => t('eme.validation.budget.modelSize',
            limit / bytesPerMegabyte)],
      [context.cubeCount, budgets.softCubeCount, budgets.maxCubeCount,
        'SOFT_CUBE_COUNT', 'HIGH_CUBE_COUNT',
        (limit) => t('eme.validation.budget.cubeCount', limit)],
      [context.boneCount, budgets.softBoneCount, budgets.maxBoneCount,
        'SOFT_BONE_COUNT', 'HIGH_BONE_COUNT',
        (limit) => t('eme.validation.budget.boneCount', limit)],
      [context.hierarchyDepth, budgets.softHierarchyDepth,
        budgets.maxHierarchyDepth, 'SOFT_HIERARCHY_DEPTH', 'DEEP_HIERARCHY',
        (limit) => t('eme.validation.budget.hierarchyDepth', limit)]
    ];
  }

  static #formatNames(names) {
    const listed = names.slice(0, Validator.MAX_LISTED_NAMES).join(', ');
    const remaining = names.length - Validator.MAX_LISTED_NAMES;

    return remaining > 0 ? t('eme.validation.more', listed, remaining)
        : listed;
  }

  static #pushNamed(issues, code, names, ...params) {
    if (names && names.length > 0) {
      issues.push({
        code: code,
        message: t(`eme.validation.${code}`, Validator.#formatNames(names),
            ...params)
      });
    }
  }

  static #duplicateNames(names) {
    const seen = new Set();
    const duplicates = new Set();
    (names || []).map(normalizeName).filter(Boolean).forEach((name) => {
      if (seen.has(name)) {
        duplicates.add(name);
      } else {
        seen.add(name);
      }
    });

    return [...duplicates];
  }

  static validateGeometry(geometry) {
    const errors = [];
    const warnings = [];

    Validator.#pushNamed(warnings, 'UNSUPPORTED_ELEMENT',
        geometry.unsupportedElements);
    Validator.#pushNamed(errors, 'CUBE_OUTSIDE_GROUP', geometry.rootCubes);
    Validator.#pushNamed(warnings, 'FACE_UV_ROTATION_IGNORED',
        geometry.rotatedFaceCubes);
    Validator.#pushNamed(warnings, 'PER_TEXTURE_UV_SIZE',
        geometry.customUvSizeTextures);
    // The mod binds every modded_entity cube to texture 0, so only eme_entity
    // keeps a texture per cube that a mix on its faces can contradict.
    if (geometry.formatId === 'eme_entity') {
      Validator.#pushNamed(warnings, 'MIXED_TEXTURES_PER_CUBE',
          geometry.mixedTextureCubes);
    }
    Validator.#pushNamed(warnings, 'HIDDEN_ELEMENT', geometry.hiddenNodes);
    Validator.#pushNamed(warnings, 'DUPLICATE_GROUP_NAME',
        Validator.#duplicateNames(geometry.exportedGroupNames));

    return {errors, warnings};
  }

  static validateSettings(settings, context) {
    const errors = [];
    const warnings = [];
    const ctx = context || {};

    if (!ResourceLocation.isValidNamespace(settings.namespace)) {
      errors.push({
        code: 'INVALID_NAMESPACE',
        message: t('eme.validation.INVALID_NAMESPACE', settings.namespace,
            ResourceLocation.sanitizeNamespace(settings.namespace))
      });
    }
    if (!ResourceLocation.isValidPath(settings.profileId)) {
      errors.push({
        code: 'INVALID_PROFILE_ID',
        message: t('eme.validation.INVALID_PROFILE_ID', settings.profileId,
            ResourceLocation.sanitizeProfileId(settings.profileId))
      });
    }
    const blockEntity = settings.modelType === MODEL_TYPE_BLOCK_ENTITY;
    if (!blockEntity
        && !ResourceLocation.isValidResourceLocation(
            settings.host.entityType)) {
      errors.push({
        code: 'INVALID_RESOURCE_LOCATION',
        message: t('eme.validation.INVALID_RESOURCE_LOCATION',
            settings.host.entityType)
      });
    }
    const validPresets = blockEntity ? BLOCK_ENTITY_PRESET_TYPES : PRESET_TYPES;
    if (!validPresets.includes(settings.presetType)) {
      errors.push({
        code: 'INVALID_PRESET_TYPE',
        message: t('eme.validation.INVALID_PRESET_TYPE', settings.presetType)
      });
    }

    for (const [code, label, value, range] of Validator.#numericChecks(
        settings)) {
      if (range === POSITIVE) {
        Validator.#validatePositive(errors, code, label, value);
      } else {
        Validator.#validateRange(errors, code, label, value, ...range);
      }
    }
    for (const [code, field, value, choices] of Validator.#choiceChecks(
        settings)) {
      if (value !== undefined && !choices.includes(value)) {
        errors.push({
          code: code,
          message: t('eme.validation.choice', field, choices.join(', '))
        });
      }
    }

    if (ctx.hasModel === false) {
      errors.push({
        code: 'MISSING_MODEL',
        message: t('eme.validation.MISSING_MODEL')
      });
    }
    if (ctx.hasTexture === false) {
      errors.push({
        code: 'MISSING_TEXTURE',
        message: t('eme.validation.MISSING_TEXTURE')
      });
    }
    (ctx.textureIssues || []).forEach((issue) => errors.push(issue));

    const referencedTextures = ctx.referencedTextures || [];
    if (referencedTextures.length > 0) {
      warnings.push({
        code: 'EXTERNAL_TEXTURE_REFERENCE',
        message: t('eme.validation.EXTERNAL_TEXTURE_REFERENCE',
            referencedTextures.join(', '),
            t('eme.field.includeExternalTextures'))
      });
    }

    for (const [value, soft, max, softCode, maxCode, describe]
        of Validator.#budgetChecks(ctx)) {
      if (!Validator.#isFiniteNumber(value)) {
        continue;
      }
      if (value > max) {
        warnings.push({code: maxCode, message: describe(max)});
      } else if (value > soft) {
        warnings.push({code: softCode, message: describe(soft)});
      }
    }
    const budgets = Validator.BUDGETS;
    if (Validator.#isFiniteNumber(ctx.animationCount)
        && ctx.animationCount > budgets.maxAnimationCount) {
      errors.push({
        code: 'HIGH_ANIMATION_COUNT',
        message: t('eme.validation.HIGH_ANIMATION_COUNT',
            budgets.maxAnimationCount)
      });
    } else if (Validator.#isFiniteNumber(ctx.animationCount)
        && ctx.animationCount > budgets.softAnimationCount) {
      warnings.push({
        code: 'SOFT_ANIMATION_COUNT',
        message: t('eme.validation.SOFT_ANIMATION_COUNT',
            budgets.softAnimationCount)
      });
    }

    Validator.#pushNamed(warnings, 'DUPLICATE_ANIMATION_NAME',
        Validator.#duplicateNames(
            (ctx.animations || []).map((animation) => animation.name)));
    Validator.#pushNamed(warnings, 'CUSTOM_ANIMATION_CLIP',
        (ctx.animations || []).filter((animation) => {
          const name = normalizeName(animation.name);
          const shoulderClip = !blockEntity && name === SHOULDER_CLIP;

          return !isStandardClip(name) && !shoulderClip;
        }).map((animation) => animation.name), ANIMATION_CLIPS.join(', '));
    (ctx.animations || []).forEach((animation) => {
      if (animation.hasExpression) {
        warnings.push({
          code: 'UNSUPPORTED_ANIMATION_EXPRESSION',
          message: t('eme.validation.UNSUPPORTED_ANIMATION_EXPRESSION',
              animation.name)
        });
      }
      (animation.channels || []).forEach((channel) => {
        if (!SUPPORTED_ANIMATION_CHANNELS.has(channel)) {
          warnings.push({
            code: 'UNSUPPORTED_ANIMATION_CHANNEL',
            message: t('eme.validation.UNSUPPORTED_ANIMATION_CHANNEL',
                animation.name, channel)
          });
        }
      });
    });

    const clipNames = standardClipNames(ctx.animations);
    if (!blockEntity && clipNames.length > 0
        && (settings.animation.mode === 'none'
            || settings.host.bodyType === 'static')) {
      warnings.push({
        code: 'ANIMATIONS_NEVER_PLAYED',
        message: t('eme.validation.ANIMATIONS_NEVER_PLAYED',
            settings.presetType, clipNames.join(', '))
      });
    }

    Validator.getMissingBodyParts(settings.host.bodyType,
        ctx.boneNames || []).forEach((part) => {
      errors.push({
        code: 'MISSING_BODY_PART',
        message: t('eme.validation.MISSING_BODY_PART', settings.host.bodyType,
            part)
      });
    });

    if (ctx.geometry) {
      const geometryResult = Validator.validateGeometry(ctx.geometry);
      errors.push(...geometryResult.errors);
      warnings.push(...geometryResult.warnings);
    }

    return {errors, warnings, valid: errors.length === 0};
  }

  static validateModelLoad(settings, context) {
    return Validator.validateSettings(settings, context).errors.filter(
        (issue) => Validator.MODEL_LOAD_ERROR_CODES.has(issue.code));
  }

  static getMissingBodyParts(bodyType, boneNames) {
    const required = Validator.REQUIRED_BODY_PARTS[bodyType] || [];
    const present = new Set((boneNames || []).map(normalizeName));

    return required.filter((part) => !present.has(part));
  }

  static validateOutputPath(relativePath) {
    if (typeof relativePath !== 'string' || relativePath.length === 0) {
      return {
        valid: false,
        code: 'INVALID_OUTPUT_PATH',
        message: t('eme.validation.INVALID_OUTPUT_PATH')
      };
    }

    const normalized = relativePath.replaceAll('\\', '/');
    if (normalized.includes('..')) {
      return {
        valid: false,
        code: 'PATH_TRAVERSAL',
        message: t('eme.validation.PATH_TRAVERSAL', relativePath)
      };
    }

    if (/^([a-zA-Z]:\/|\/)/.test(normalized)) {
      return {
        valid: false,
        code: 'ABSOLUTE_PATH',
        message: t('eme.validation.ABSOLUTE_PATH', relativePath)
      };
    }

    return {valid: true, path: normalized};
  }
}

module.exports = {Validator};


/***/ },

/***/ 6508
(module, __unused_webpack_exports, __webpack_require__) {

/*
 * Copyright 2026 Markus Bordihn
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy of this software and
 * associated documentation files (the "Software"), to deal in the Software without restriction,
 * including without limitation the rights to use, copy, modify, merge, publish, distribute,
 * sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all copies or
 * substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT
 * NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND
 * NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM,
 * DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
 */

const {ModelDimensions} = __webpack_require__(4763);

class VisibleBounds {
  static #empty() {
    return {width: 0, height: 0, offset: [0, 0, 0]};
  }

  static #usableCubes(cubes) {
    if (!Array.isArray(cubes)) {
      return [];
    }

    return cubes.filter((cube) =>
        cube && Array.isArray(cube.from) && Array.isArray(cube.to)
        && cube.from.length === 3 && cube.to.length === 3
        && [...cube.from, ...cube.to].every((value) => Number.isFinite(value)));
  }

  static #bounds(cubes) {
    const bounds = {
      min: [Infinity, Infinity, Infinity],
      max: [-Infinity, -Infinity, -Infinity]
    };
    cubes.forEach((cube) => {
      for (let axis = 0; axis < 3; axis++) {
        bounds.min[axis] = Math.min(bounds.min[axis], cube.from[axis],
            cube.to[axis]);
        bounds.max[axis] = Math.max(bounds.max[axis], cube.from[axis],
            cube.to[axis]);
      }
    });

    return bounds;
  }

  static derive(cubes) {
    const usable = VisibleBounds.#usableCubes(cubes);
    if (usable.length === 0) {
      return VisibleBounds.#empty();
    }

    const pixelsPerBlock = ModelDimensions.PIXELS_PER_BLOCK;
    const round = ModelDimensions.round;
    const bounds = VisibleBounds.#bounds(usable);
    const xExtent = bounds.max[0] - bounds.min[0];
    const yExtent = bounds.max[1] - bounds.min[1];
    const zExtent = bounds.max[2] - bounds.min[2];
    const width = Math.max(xExtent, zExtent) / pixelsPerBlock;
    const height = yExtent / pixelsPerBlock;

    if (width <= 0 || height <= 0) {
      return VisibleBounds.#empty();
    }

    return {
      width: round(width),
      height: round(height),
      offset: [
        round(((bounds.min[0] + bounds.max[0]) / 2) / pixelsPerBlock),
        round(bounds.min[1] / pixelsPerBlock),
        round(((bounds.min[2] + bounds.max[2]) / 2) / pixelsPerBlock)
      ]
    };
  }

  static #hasVisibleBounds(settings) {
    const rendering = settings && settings.rendering;
    return !!rendering && rendering.visibleBoundsWidth > 0
        && rendering.visibleBoundsHeight > 0;
  }

  static applyVisibleBounds(settings, derived, options) {
    if (!derived || !settings || !settings.rendering) {
      return settings;
    }
    if (options?.preserveExisting && VisibleBounds.#hasVisibleBounds(
        settings)) {
      return settings;
    }

    settings.rendering.visibleBoundsWidth = derived.width;
    settings.rendering.visibleBoundsHeight = derived.height;
    settings.rendering.visibleBoundsOffset = derived.offset.slice();
    return settings;
  }
}

module.exports = {VisibleBounds};


/***/ },

/***/ 5984
(module) {

/*
 * Copyright 2026 Markus Bordihn
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy of this software and
 * associated documentation files (the "Software"), to deal in the Software without restriction,
 * including without limitation the rights to use, copy, modify, merge, publish, distribute,
 * sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all copies or
 * substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT
 * NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND
 * NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM,
 * DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
 */

const EXPORT_TYPE_PACKS = 'packs';
const EXPORT_TYPE_RESOURCE_PACK = 'resource_pack';
const EXPORT_TYPE_DATA_PACK = 'data_pack';
const EXPORT_TYPE_MOD_PROJECT = 'mod_project';
const EXPORT_TYPE_MODEL_ONLY = 'model_only';

const ZIP_EXPORT_TYPES = [EXPORT_TYPE_PACKS, EXPORT_TYPE_RESOURCE_PACK,
  EXPORT_TYPE_DATA_PACK];

function isZipExport(exportType) {
  return ZIP_EXPORT_TYPES.includes(exportType);
}

function includesDataPack(exportType) {
  return exportType !== EXPORT_TYPE_RESOURCE_PACK;
}

function includesResourcePack(exportType) {
  return exportType !== EXPORT_TYPE_DATA_PACK;
}

function isSinglePackExport(exportType) {
  return exportType === EXPORT_TYPE_RESOURCE_PACK
      || exportType === EXPORT_TYPE_DATA_PACK;
}

module.exports = {
  EXPORT_TYPE_PACKS,
  EXPORT_TYPE_RESOURCE_PACK,
  EXPORT_TYPE_DATA_PACK,
  EXPORT_TYPE_MOD_PROJECT,
  EXPORT_TYPE_MODEL_ONLY,
  isZipExport,
  includesDataPack,
  includesResourcePack,
  isSinglePackExport
};


/***/ },

/***/ 151
(module) {

/*
 * Copyright 2026 Markus Bordihn
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy of this software and
 * associated documentation files (the "Software"), to deal in the Software without restriction,
 * including without limitation the rights to use, copy, modify, merge, publish, distribute,
 * sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all copies or
 * substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT
 * NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND
 * NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM,
 * DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
 */

const SCHEMA_VERSION = '0.2.0';

const MODEL_TYPE_ENTITY = 'entity';
const MODEL_TYPE_BLOCK_ENTITY = 'block_entity';
const MODEL_TYPES = [MODEL_TYPE_ENTITY, MODEL_TYPE_BLOCK_ENTITY];

const BODY_TYPES = [
  'static',
  'biped',
  'quadruped',
  'aquatic',
  'amphibious',
  'winged',
  'winged_humanoid',
  'arthropod',
  'cuboid',
  'floating'
];

const MOVEMENT_TYPES = ['ground', 'water', 'amphibious', 'static'];
const BEHAVIOR_MODES = ['idle_only', 'ambient', 'static', 'external_owner'];
const ANIMATION_MODES = ['automatic', 'random_idle', 'none'];
const ANIMATION_CLIPS = ['idle', 'walk', 'swim', 'fly', 'hurt', 'death',
  'attack', 'sit'];
const ANIMATION_VARIANT_MODES = ['random', 'sequential', 'none'];
const SHOULDER_CLIP = 'shoulder';
const CLIP_VARIANT_SUFFIX = /^(.+?)[_ ]([1-9][0-9]*)$/;
const GAIT_TYPES = ['natural', 'feline', 'ungulate'];

const GROUND_ENTITY = 'easy_model_entities:ground_entity';
const STATIC_ENTITY = 'easy_model_entities:static_entity';
const AQUATIC_ENTITY = 'easy_model_entities:aquatic_entity';
const AMPHIBIOUS_ENTITY = 'easy_model_entities:amphibious_entity';
const HOST_ENTITY_TYPES = [GROUND_ENTITY, STATIC_ENTITY, AQUATIC_ENTITY,
  AMPHIBIOUS_ENTITY];

const FALLBACK_DIMENSIONS = {width: 0.6, height: 1.8, eyeHeight: 1.62};
const BLOCK_ENTITY_DIMENSIONS = {width: 1.0, height: 1.0, eyeHeight: 0.5};

const STATIC_FAMILY = {
  bodyType: 'static',
  dimensions: FALLBACK_DIMENSIONS,
  shadowRadius: 0.3
};
const PRESET_FAMILIES = new Map([
  ['humanoid', {...STATIC_FAMILY, bodyType: 'biped'}],
  ['quadruped', {
    bodyType: 'quadruped',
    dimensions: {width: 0.9, height: 0.9, eyeHeight: 0.6},
    shadowRadius: 0.45
  }],
  ['aquatic', {
    bodyType: 'aquatic',
    dimensions: {width: 0.7, height: 0.4, eyeHeight: 0.25},
    shadowRadius: 0.25
  }],
  ['amphibious', {
    bodyType: 'amphibious',
    dimensions: {width: 0.9, height: 0.6, eyeHeight: 0.4},
    shadowRadius: 0.45
  }],
  ['winged', {
    bodyType: 'winged',
    dimensions: {width: 0.6, height: 0.9, eyeHeight: 0.6},
    shadowRadius: 0.25
  }],
  ['winged_humanoid', {
    bodyType: 'winged_humanoid',
    dimensions: {width: 0.6, height: 0.8, eyeHeight: 0.6},
    shadowRadius: 0.25
  }],
  ['arthropod', {
    bodyType: 'arthropod',
    dimensions: {width: 1.4, height: 0.9, eyeHeight: 0.45},
    shadowRadius: 0.7
  }],
  ['cuboid', {
    bodyType: 'cuboid',
    dimensions: BLOCK_ENTITY_DIMENSIONS,
    shadowRadius: 0.5
  }],
  ['floating', {
    bodyType: 'floating',
    dimensions: BLOCK_ENTITY_DIMENSIONS,
    shadowRadius: 0.5
  }]
]);
const PRESET_MOTION_SUFFIX = /_(still|wandering|swimming|hopping)$/;

const DEFAULT_SPEEDS = new Map([['ground', 0.22], ['amphibious', 0.15],
  ['water', 0.1]]);
const BLOCK_ENTITY_ANIMATION_MODES = new Map([['animated', 'automatic'],
  ['animated_randomly', 'random_idle']]);

const DEFAULT_MAX_HEALTH = 10;
const DEFAULT_FOLLOW_RANGE = 16;

const PRESET_TYPES = [
  'custom',
  'static',
  'statue',
  'humanoid_still',
  'humanoid_wandering',
  'quadruped_still',
  'quadruped_wandering',
  'aquatic_still',
  'aquatic_swimming',
  'amphibious_still',
  'amphibious_wandering',
  'winged_still',
  'winged_wandering',
  'winged_humanoid_still',
  'winged_humanoid_wandering',
  'arthropod_still',
  'arthropod_wandering',
  'cuboid_still',
  'cuboid_hopping',
  'floating_still'
];

const BLOCK_ENTITY_PRESET_TYPES = [
  'static',
  'ticking',
  'animated',
  'animated_randomly'
];

const EXPERIMENTAL_PRESET_TYPES = new Set(['custom', 'ticking']);

const SELECTABLE_PRESET_TYPES = PRESET_TYPES.filter((id) => id !== 'custom');

function normalizeName(name) {
  return String(name || '').trim().toLowerCase();
}

function clipBaseName(clipName) {
  const match = CLIP_VARIANT_SUFFIX.exec(clipName);

  return match ? match[1] : clipName;
}

function isStandardClip(name) {
  return ANIMATION_CLIPS.includes(clipBaseName(normalizeName(name)));
}

function standardClipNames(animations) {
  return (animations || [])
  .map((animation) => normalizeName(animation.name))
  .filter(isStandardClip);
}

function variantClipNames(animations) {
  const clipNames = [...new Set((animations || [])
  .map((animation) => normalizeName(animation.name))
  .filter((clipName) => clipName.length > 0))];
  const groupSizes = new Map();
  clipNames.forEach((clipName) => {
    const baseName = clipBaseName(clipName);
    groupSizes.set(baseName, (groupSizes.get(baseName) ?? 0) + 1);
  });

  return clipNames.filter(
      (clipName) => groupSizes.get(clipBaseName(clipName)) > 1);
}

function isStablePreset(presetType) {
  return !EXPERIMENTAL_PRESET_TYPES.has(presetType);
}

function isCustom(presetType) {
  return presetType === 'custom';
}

function isCustomEntity(modelType, presetType) {
  return modelType !== MODEL_TYPE_BLOCK_ENTITY && isCustom(presetType);
}

function isStill(presetType) {
  return String(presetType).endsWith('_still');
}

function isMoving(presetType) {
  return String(presetType).endsWith('_wandering')
      || presetType === 'aquatic_swimming'
      || presetType === 'cuboid_hopping';
}

function presetFamily(presetType) {
  if (!PRESET_TYPES.includes(presetType)) {
    return STATIC_FAMILY;
  }

  return PRESET_FAMILIES.get(presetType.replace(PRESET_MOTION_SUFFIX, ''))
      || STATIC_FAMILY;
}

function bodyType(presetType) {
  return presetFamily(presetType).bodyType;
}

function isAquatic(presetType) {
  return presetType === 'aquatic_still' || presetType === 'aquatic_swimming';
}

function isAmphibious(presetType) {
  return presetType === 'amphibious_still'
      || presetType === 'amphibious_wandering';
}

function movementType(presetType) {
  if (isAquatic(presetType)) {
    return 'water';
  }
  if (isAmphibious(presetType)) {
    return 'amphibious';
  }

  return isMoving(presetType) ? 'ground' : 'static';
}

function entityType(presetType) {
  if (isAquatic(presetType)) {
    return AQUATIC_ENTITY;
  }
  if (isAmphibious(presetType)) {
    return AMPHIBIOUS_ENTITY;
  }

  return isMoving(presetType) || presetType === 'static' ? GROUND_ENTITY
      : STATIC_ENTITY;
}

function presetDimensions(presetType) {
  return {...presetFamily(presetType).dimensions};
}

function behaviorModeFor(presetType, move) {
  if (isMoving(presetType)) {
    return 'ambient';
  }

  if (isStill(presetType)) {
    return 'idle_only';
  }

  if (presetType === 'custom') {
    return move === 'ground' || move === 'amphibious' ? 'idle_only' : 'static';
  }

  return 'static';
}

function wandersByMovement(move) {
  return move === 'ground' || move === 'amphibious' || move === 'water';
}

function behaviorForMode(mode, move) {
  return {
    mode: mode,
    lookAtPlayers: mode === 'idle_only' || mode === 'ambient',
    randomStroll: wandersByMovement(move) && mode === 'ambient',
    invulnerable: false,
    silent: false
  };
}

function behaviorDefaults(presetType, move) {
  return behaviorForMode(behaviorModeFor(presetType, move), move);
}

function movementDefaults(presetType, move) {
  return {
    speed: DEFAULT_SPEEDS.get(move) ?? 0,
    stepHeight: move === 'ground' || move === 'amphibious' ? 0.6 : 0,
    gravity: presetType === 'static' || move !== 'static'
  };
}

function animationMode(presetType) {
  return presetType === 'custom' || presetType === 'static'
  || presetType === 'statue' ? 'none' : 'automatic';
}

function defaultRenderingSettings(presetType) {
  return {
    scale: 1,
    shadowRadius: presetFamily(presetType).shadowRadius,
    visibleBoundsWidth: 0,
    visibleBoundsHeight: 0,
    visibleBoundsOffset: [0, 0, 0],
    opacity: 1
  };
}

function defaultAnimationSettings(mode) {
  return {
    mode: mode,
    swingSpeed: 1,
    walkSpeedMultiplier: 1,
    idleStrength: 1,
    gait: 'natural',
    variantMode: 'random',
    variantWeights: {}
  };
}

function defaultShoulderSettings() {
  return {offset: [0, 0, 0], scale: 1};
}

function blockEntityPresetDefaults(presetType) {
  return {
    modelType: MODEL_TYPE_BLOCK_ENTITY,
    presetType: presetType,
    host: {entityType: '', movementType: 'static', bodyType: 'static'},
    dimensions: {...BLOCK_ENTITY_DIMENSIONS},
    movement: {speed: 0, stepHeight: 0, gravity: false},
    behavior: {
      mode: 'static',
      lookAtPlayers: false,
      randomStroll: false,
      invulnerable: false,
      silent: false
    },
    attributes: {
      maxHealth: DEFAULT_MAX_HEALTH,
      movementSpeed: 0,
      followRange: DEFAULT_FOLLOW_RANGE
    },
    rendering: defaultRenderingSettings('cuboid_still'),
    animation: defaultAnimationSettings(
        BLOCK_ENTITY_ANIMATION_MODES.get(presetType) ?? 'none')
  };
}

function presetDefaults(presetType, modelType) {
  if (modelType === MODEL_TYPE_BLOCK_ENTITY) {
    return blockEntityPresetDefaults(presetType);
  }

  const move = movementType(presetType);
  const movement = movementDefaults(presetType, move);

  return {
    modelType: MODEL_TYPE_ENTITY,
    presetType: presetType,
    host: {
      entityType: entityType(presetType),
      movementType: move,
      bodyType: bodyType(presetType)
    },
    dimensions: presetDimensions(presetType),
    movement: movement,
    behavior: behaviorDefaults(presetType, move),
    attributes: {
      maxHealth: DEFAULT_MAX_HEALTH,
      movementSpeed: movement.speed,
      followRange: DEFAULT_FOLLOW_RANGE
    },
    rendering: defaultRenderingSettings(presetType),
    animation: defaultAnimationSettings(animationMode(presetType)),
    shoulder: defaultShoulderSettings()
  };
}

module.exports = {
  SCHEMA_VERSION,
  MODEL_TYPE_ENTITY,
  MODEL_TYPE_BLOCK_ENTITY,
  MODEL_TYPES,
  BODY_TYPES,
  MOVEMENT_TYPES,
  DEFAULT_MAX_HEALTH,
  DEFAULT_FOLLOW_RANGE,
  BEHAVIOR_MODES,
  PRESET_TYPES,
  BLOCK_ENTITY_PRESET_TYPES,
  ANIMATION_MODES,
  ANIMATION_CLIPS,
  ANIMATION_VARIANT_MODES,
  SHOULDER_CLIP,
  GAIT_TYPES,
  SELECTABLE_PRESET_TYPES,
  HOST_ENTITY_TYPES,
  normalizeName,
  isStandardClip,
  standardClipNames,
  variantClipNames,
  isStablePreset,
  isCustomEntity,
  bodyType,
  behaviorForMode,
  behaviorDefaults,
  movementDefaults,
  animationMode,
  presetDefaults,
  defaultRenderingSettings,
  defaultAnimationSettings,
  defaultShoulderSettings
};


/***/ },

/***/ 5668
(module, __unused_webpack_exports, __webpack_require__) {

/*
 * Copyright 2026 Markus Bordihn
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy of this software and
 * associated documentation files (the "Software"), to deal in the Software without restriction,
 * including without limitation the rights to use, copy, modify, merge, publish, distribute,
 * sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all copies or
 * substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT
 * NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND
 * NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM,
 * DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
 */

const {MODEL_TYPE_ENTITY, presetDefaults} = __webpack_require__(151);
const {getDefaultVersionId} = __webpack_require__(4954);

const DEFAULT_PRESET = 'statue';
const DEFAULT_PROFILE_ID = 'entity';

const IDENTITY_KEYS = [
  'modelType',
  'presetType',
  'namespace',
  'profileId',
  'targetVersion'
];

const MODEL_SETTING_KEYS = [
  ...IDENTITY_KEYS,
  'customize',
  'includeExternalTextures',
  'host',
  'dimensions',
  'movement',
  'behavior',
  'attributes',
  'rendering',
  'animation',
  'shoulder',
  'lastExportedVersion',
  'lastExportedTargetVersion'
];

function pickKeys(settings, keys) {
  return Object.fromEntries(keys
  .filter((key) => settings[key] !== undefined)
  .map((key) => [key, settings[key]]));
}

function deepMerge(target, source) {
  const result = Array.isArray(target) ? target.slice() : ({
    ...target
  });
  Object.keys(source).forEach((key) => {
    const value = source[key];
    if (isPlainObject(value)) {
      result[key] = deepMerge(result[key] || {}, value);
    } else if (Array.isArray(value)) {
      result[key] = value.slice();
    } else {
      result[key] = value;
    }
  });

  return result;
}

function getDefaults() {
  return deepMerge(presetDefaults(DEFAULT_PRESET), {
    namespace: 'example_org',
    profileId: DEFAULT_PROFILE_ID,
    targetVersion: getDefaultVersionId(),
    customize: false,
    includeExternalTextures: true
  });
}

function applyTemplate(presetType, modelType) {
  return deepMerge(getDefaults(),
      presetDefaults(presetType, modelType || MODEL_TYPE_ENTITY));
}

function isPlainObject(value) {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

function differenceFrom(template, value) {
  if (isPlainObject(value) && isPlainObject(template)) {
    const difference = {};
    Object.keys(value).forEach((key) => {
      const changed = differenceFrom(template[key], value[key]);
      if (changed !== undefined) {
        difference[key] = changed;
      }
    });

    return Object.keys(difference).length > 0 ? difference : undefined;
  }

  return JSON.stringify(value) === JSON.stringify(template)
      ? undefined : value;
}

function presetTemplate(settings) {
  return applyTemplate(settings.presetType || DEFAULT_PRESET,
      settings.modelType);
}

// Identity keys are kept even at their default, so a changed plugin default
// never retargets an existing project.
function compactModelSettings(settings) {
  const picked = pickKeys(settings, MODEL_SETTING_KEYS);

  return {
    ...pickKeys(picked, IDENTITY_KEYS),
    ...differenceFrom(presetTemplate(picked), picked)
  };
}

function expandModelSettings(storedSettings) {
  return deepMerge(presetTemplate(storedSettings), storedSettings);
}

module.exports = {
  DEFAULT_PRESET,
  DEFAULT_PROFILE_ID,
  getDefaults,
  applyTemplate,
  deepMerge,
  compactModelSettings,
  expandModelSettings
};


/***/ },

/***/ 4954
(module) {

/*
 * Copyright 2026 Markus Bordihn
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy of this software and
 * associated documentation files (the "Software"), to deal in the Software without restriction,
 * including without limitation the rights to use, copy, modify, merge, publish, distribute,
 * sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all copies or
 * substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT
 * NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND
 * NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM,
 * DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
 */

const DEFAULT_VERSION_ID = '1.21.1';
const MIN_MOD_VERSION = '2.7.0';

const VERSIONS = [
  {
    id: '1.20.1',
    label: 'Minecraft 1.20.1',
    data: {packFormat: 15},
    resource: {packFormat: 15},
    enabled: true
  },
  {
    id: '1.21.1',
    label: 'Minecraft 1.21.1',
    data: {packFormat: 48},
    resource: {packFormat: 34},
    enabled: true
  },
  {
    id: '1.21.11',
    label: 'Minecraft 1.21.11',
    data: {packFormat: 94, minFormat: [94, 1], maxFormat: [94, 1]},
    resource: {packFormat: 75, minFormat: [75, 0], maxFormat: [75, 0]},
    enabled: true
  },
  {
    id: '26.1.2',
    label: 'Minecraft 26.1.2',
    data: {packFormat: 101, minFormat: [101, 1], maxFormat: [101, 1]},
    resource: {packFormat: 84, minFormat: [84, 0], maxFormat: [84, 0]},
    enabled: true
  },
  {
    id: '26.2',
    label: 'Minecraft 26.2',
    data: {packFormat: 107, minFormat: [107, 1], maxFormat: [107, 1]},
    resource: {packFormat: 88, minFormat: [88, 0], maxFormat: [88, 0]},
    enabled: true
  },
  {
    id: '26.3',
    label: 'Minecraft 26.3',
    data: {packFormat: 121, minFormat: [121, 0], maxFormat: [121, 0]},
    resource: {packFormat: 97, minFormat: [97, 1], maxFormat: [97, 1]},
    enabled: true
  },
  {
    id: '26.4',
    label: 'Minecraft 26.4',
    data: {packFormat: 129, minFormat: [129, 0], maxFormat: [129, 0]},
    resource: {packFormat: 104, minFormat: [104, 0], maxFormat: [104, 0]},
    enabled: true
  }
];

function getVersions() {
  return VERSIONS.map((version) => ({...version}));
}

function getVersion(id) {
  return VERSIONS.find((version) => version.id === id) || null;
}

function getDefaultVersionId() {
  return DEFAULT_VERSION_ID;
}

function getPackFormats(id) {
  const version = getVersion(id);
  if (!version?.enabled || !version.data || !version.resource) {
    return null;
  }
  return {
    data: version.data,
    resource: version.resource
  };
}

module.exports = {
  MIN_MOD_VERSION,
  getVersions,
  getDefaultVersionId,
  getPackFormats
};


/***/ },

/***/ 6178
(module, __unused_webpack_exports, __webpack_require__) {

var map = {
	"./acorn_trotter.png": 2865,
	"./coral_drifter.png": 6329,
	"./dawn_sparrow.png": 4972,
	"./dust_skitter.png": 3172,
	"./little_explorer.png": 4097,
	"./music_box.png": 5380,
	"./orientation_test.png": 2170,
	"./rune_cube.png": 2419,
	"./scarecrow.png": 9894,
	"./shrine.png": 7766,
	"./skybound_wanderer.png": 7529,
	"./stone_turtle.png": 2415,
	"./text_example.png": 4977,
	"./training_dummy.png": 7436,
	"./wisp_lantern.png": 2819
};


function webpackContext(req) {
	var id = webpackContextResolve(req);
	return __webpack_require__(id);
}
function webpackContextResolve(req) {
	if(!__webpack_require__.o(map, req)) {
		var e = new Error("Cannot find module '" + req + "'");
		e.code = 'MODULE_NOT_FOUND';
		throw e;
	}
	return map[req];
}
webpackContext.keys = function webpackContextKeys() {
	return Object.keys(map);
};
webpackContext.resolve = webpackContextResolve;
module.exports = webpackContext;
webpackContext.id = 6178;

/***/ },

/***/ 9526
(module, __unused_webpack_exports, __webpack_require__) {

var map = {
	"./acorn_trotter.bbmodel": 6865,
	"./coral_drifter.bbmodel": 9437,
	"./dawn_sparrow.bbmodel": 268,
	"./dust_skitter.bbmodel": 1216,
	"./little_explorer.bbmodel": 6953,
	"./music_box.bbmodel": 788,
	"./orientation_test.bbmodel": 474,
	"./rune_cube.bbmodel": 4795,
	"./scarecrow.bbmodel": 3970,
	"./shrine.bbmodel": 9246,
	"./skybound_wanderer.bbmodel": 361,
	"./stone_turtle.bbmodel": 3899,
	"./text_example.bbmodel": 9625,
	"./training_dummy.bbmodel": 3008,
	"./wisp_lantern.bbmodel": 3651
};


function webpackContext(req) {
	var id = webpackContextResolve(req);
	return __webpack_require__(id);
}
function webpackContextResolve(req) {
	if(!__webpack_require__.o(map, req)) {
		var e = new Error("Cannot find module '" + req + "'");
		e.code = 'MODULE_NOT_FOUND';
		throw e;
	}
	return map[req];
}
webpackContext.keys = function webpackContextKeys() {
	return Object.keys(map);
};
webpackContext.resolve = webpackContextResolve;
module.exports = webpackContext;
webpackContext.id = 9526;

/***/ },

/***/ 7110
(module, __unused_webpack_exports, __webpack_require__) {

/*
 * Copyright 2026 Markus Bordihn
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy of this software and
 * associated documentation files (the "Software"), to deal in the Software without restriction,
 * including without limitation the rights to use, copy, modify, merge, publish, distribute,
 * sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all copies or
 * substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT
 * NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND
 * NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM,
 * DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
 */

const {BlockbenchAdapter} = __webpack_require__(8833);
const {t} = __webpack_require__(3016);
const {MODEL_TYPE_BLOCK_ENTITY, MODEL_TYPE_ENTITY} = __webpack_require__(151);
const {applyTemplate} = __webpack_require__(5668);

const EXAMPLE_MODELS = [
  {id: 'little_explorer', group: 'biped', preset: 'humanoid_wandering'},
  {id: 'skybound_wanderer', group: 'winged_humanoid', preset: 'winged_humanoid_wandering'},
  {id: 'acorn_trotter', group: 'quadruped', preset: 'quadruped_wandering'},
  {id: 'stone_turtle', group: 'amphibious', preset: 'amphibious_wandering'},
  {id: 'dawn_sparrow', group: 'winged', preset: 'winged_wandering'},
  {id: 'dust_skitter', group: 'arthropod', preset: 'arthropod_wandering'},
  {id: 'coral_drifter', group: 'aquatic', preset: 'aquatic_swimming'},
  {id: 'rune_cube', group: 'cuboid', preset: 'cuboid_hopping'},
  {id: 'wisp_lantern', group: 'floating', preset: 'floating_still'},
  {id: 'training_dummy', group: 'static', preset: 'statue'},
  {id: 'scarecrow', group: 'block_entity', preset: 'static'},
  {id: 'shrine', group: 'block_entity', preset: 'animated'},
  {id: 'music_box', group: 'block_entity', preset: 'animated'},
  {id: 'text_example', group: 'helper', preset: 'statue'},
  {id: 'orientation_test', group: 'helper', preset: 'statue'}
];

const EXAMPLE_STYLES = `
  #eme_example_dialog .eme_examples { display: flex; gap: 16px; height: 520px; }
  #eme_example_dialog .eme_examples_list { flex: 1; overflow-y: auto; display: flex;
    flex-wrap: wrap; align-content: flex-start; gap: 8px 16px; }
  #eme_example_dialog .eme_examples_list h4 { margin: 0 0 4px; font-size: 1em; }
  #eme_example_dialog .eme_examples_list ul { display: flex; gap: 6px; }
  #eme_example_dialog .eme_examples_list li { width: 104px; padding: 4px; cursor: pointer;
    text-align: center; border: 2px solid transparent; background-color: var(--color-back); }
  #eme_example_dialog .eme_examples_list li:hover { background-color: var(--color-button); }
  #eme_example_dialog .eme_examples_list li.selected { border-color: var(--color-accent); }
  #eme_example_dialog .eme_examples_list img { width: 96px; height: 96px; }
  #eme_example_dialog .eme_examples_list label { display: block; font-size: 0.9em; cursor: pointer; }
  #eme_example_dialog .eme_examples_details { width: 300px; overflow-y: auto; }
  #eme_example_dialog .eme_examples_details img { display: block; width: 192px; height: 192px;
    margin: 0 auto; }
  #eme_example_dialog .eme_examples_details th { text-align: left; padding-right: 8px;
    vertical-align: top; }
  #eme_example_dialog .eme_examples_note { font-size: 0.85em; opacity: 0.8; }
`;

let exampleStyles = null;

function exampleName(example) {
  return example.id.split('_')
  .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
  .join(' ');
}

function groupLabel(group) {
  return ['block_entity', 'helper'].includes(group)
      ? t(`eme.example.group.${group}`) : t(`eme.body.${group}`);
}

function exampleModel(id) {
  return EXAMPLE_MODELS.some((example) => example.id === id)
      ? JSON.parse(__webpack_require__(9526)(`./${id}.bbmodel`)) : null;
}

function examplePreview(id) {
  return __webpack_require__(6178)(`./${id}.png`);
}

function exampleDetails(id) {
  const example = EXAMPLE_MODELS.find((entry) => entry.id === id);
  if (!example) {
    return null;
  }

  const clips = (exampleModel(id).animations || []).map((animation) => animation.name);
  return {
    id,
    name: exampleName(example),
    preview: examplePreview(id),
    description: t(`eme.example.description.${id}`),
    type: groupLabel(example.group),
    preset: t(`eme.preset.${example.preset}`),
    clips: clips.length > 0 ? clips.join(', ') : t('eme.example.noClips')
  };
}

function exampleGroups() {
  const groups = [];
  EXAMPLE_MODELS.forEach((example) => {
    let group = groups.find((entry) => entry.id === example.group);
    if (!group) {
      group = {id: example.group, label: groupLabel(example.group), examples: []};
      groups.push(group);
    }
    group.examples.push({id: example.id, name: exampleName(example), preview: examplePreview(example.id)});
  });

  return groups;
}

function loadExample(id) {
  const example = EXAMPLE_MODELS.find((entry) => entry.id === id);
  if (!example) {
    return;
  }

  Codecs.project.load(exampleModel(id), {path: '', no_file: true});
  if (!Project.name) {
    Project.name = id;
  }
  const modelType = example.group === MODEL_TYPE_BLOCK_ENTITY
      ? MODEL_TYPE_BLOCK_ENTITY : MODEL_TYPE_ENTITY;
  BlockbenchAdapter.saveSettings({...applyTemplate(example.preset, modelType), profileId: id});
}

function openExampleDialog(onLoaded, onCancelled) {
  if (!exampleStyles) {
    exampleStyles = Blockbench.addCSS(EXAMPLE_STYLES);
  }

  const dialog = new Dialog({
    id: 'eme_example_dialog',
    title: t('eme.example.title'),
    width: 860,
    buttons: [t('eme.example.load'), 'dialog.cancel'],
    component: {
      data: () => ({
        groups: exampleGroups(),
        selected: EXAMPLE_MODELS[0].id,
        labels: {
          type: t('eme.field.bodyType'),
          preset: t('eme.field.preset'),
          clips: t('eme.example.clips'),
          info: t('eme.example.info'),
          license: t('eme.example.license')
        }
      }),
      computed: {
        details() {
          return exampleDetails(this.selected);
        }
      },
      methods: {
        open(id) {
          this.selected = id;
          dialog.confirm();
        }
      },
      template: `
        <div class="eme_examples">
          <div class="eme_examples_list">
            <section v-for="group in groups" :key="group.id">
              <h4>{{ group.label }}</h4>
              <ul>
                <li v-for="example in group.examples" :key="example.id"
                    :class="{selected: example.id === selected}"
                    @click="selected = example.id" @dblclick="open(example.id)">
                  <img :src="example.preview" alt="">
                  <label>{{ example.name }}</label>
                </li>
              </ul>
            </section>
          </div>
          <div class="eme_examples_details" v-if="details">
            <img :src="details.preview" alt="">
            <h2>{{ details.name }}</h2>
            <p>{{ details.description }}</p>
            <table>
              <tr><th>{{ labels.type }}</th><td>{{ details.type }}</td></tr>
              <tr><th>{{ labels.preset }}</th><td>{{ details.preset }}</td></tr>
              <tr><th>{{ labels.clips }}</th><td>{{ details.clips }}</td></tr>
            </table>
            <p class="eme_examples_note">{{ labels.info }}</p>
            <p class="eme_examples_note">{{ labels.license }}</p>
          </div>
        </div>`
    },
    onConfirm() {
      loadExample(this.content_vue.selected);
      if (onLoaded) {
        onLoaded();
      }
    },
    onCancel() {
      if (onCancelled) {
        onCancelled();
      }
    }
  });
  dialog.show();
}

function removeExampleStyles() {
  if (exampleStyles) {
    exampleStyles.delete();
    exampleStyles = null;
  }
}

module.exports = {
  EXAMPLE_MODELS,
  exampleDetails,
  exampleGroups,
  exampleModel,
  loadExample,
  openExampleDialog,
  removeExampleStyles
};


/***/ },

/***/ 6924
(module, __unused_webpack_exports, __webpack_require__) {

/*
 * Copyright 2026 Markus Bordihn
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy of this software and
 * associated documentation files (the "Software"), to deal in the Software without restriction,
 * including without limitation the rights to use, copy, modify, merge, publish, distribute,
 * sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all copies or
 * substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT
 * NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND
 * NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM,
 * DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
 */

const {
  MODEL_TYPE_ENTITY,
  MODEL_TYPE_BLOCK_ENTITY,
  isCustomEntity
} = __webpack_require__(151);
const {
  EXPORT_TYPE_PACKS,
  EXPORT_TYPE_DATA_PACK,
  EXPORT_TYPE_MODEL_ONLY
} = __webpack_require__(5984);
const {Validator} = __webpack_require__(5229);
const {t} = __webpack_require__(3016);
const {
  presetOptions,
  modelTypeOptions,
  exportTypeOptions,
  hostEntityTypeOptions,
  movementTypeOptions,
  bodyTypeOptions,
  gaitOptions,
  behaviorModeOptions,
  animationModeOptions,
  variantModeOptions,
  versionOptions
} = __webpack_require__(4664);
const {
  settingsToForm,
  variantWeightKey,
  activeModelType,
  activePreset,
  presetKey,
  presetFormValues,
  resolveExportSettings
} = __webpack_require__(8807);

function selectField(options) {
  return {type: 'select', options: options};
}

function numberField(step, min, max) {
  return Object.fromEntries(
      Object.entries({type: 'number', step: step, min: min, max: max})
      .filter(([, value]) => value !== undefined));
}

function advancedSections(limits, variantClips) {
  return [
    {
      name: 'host', visibility: 'entity', fields: {
        hostEntityType: selectField(hostEntityTypeOptions()),
        movementType: selectField(movementTypeOptions()),
        bodyType: selectField(bodyTypeOptions())
      }
    },
    {
      name: 'dimensions', visibility: 'server', fields: {
        width: numberField(0.1, limits.minDimension, limits.maxDimension),
        height: numberField(0.1, limits.minDimension, limits.maxDimension),
        eyeHeight: numberField(0.1, 0, limits.maxDimension)
      }
    },
    {
      name: 'movement', visibility: 'entity', fields: {
        speed: numberField(0.01, 0, limits.maxMovementSpeed),
        stepHeight: numberField(0.1, 0, limits.maxStepHeight),
        gravity: {type: 'checkbox'}
      }
    },
    {
      name: 'behavior', visibility: 'entity', fields: {
        behaviorMode: selectField(behaviorModeOptions()),
        invulnerable: {type: 'checkbox'},
        silent: {type: 'checkbox'}
      }
    },
    {
      name: 'attributes', visibility: 'entity', fields: {
        maxHealth: numberField(0.5, 0),
        movementSpeed: numberField(0.01, 0),
        followRange: numberField(1, 0)
      }
    },
    {
      name: 'rendering', visibility: 'render', fields: {
        scale: numberField(0.1, limits.minDimension),
        shadowRadius: numberField(0.1, 0),
        visibleBoundsWidth: numberField(0.1, 0),
        visibleBoundsHeight: numberField(0.1, 0),
        visibleBoundsOffsetX: numberField(0.1),
        visibleBoundsOffsetY: numberField(0.1),
        visibleBoundsOffsetZ: numberField(0.1),
        opacity: numberField(0.05, 0, 1)
      }
    },
    {
      name: 'animation', visibility: 'render', fields: {
        animationMode: selectField(animationModeOptions()),
        swingSpeed: numberField(0.1, 0),
        walkSpeedMultiplier: numberField(0.1, 0),
        idleStrength: numberField(0.1, 0),
        gait: selectField(gaitOptions()),
        variantMode: selectField(variantModeOptions())
      }
    },
    {
      name: 'variantWeights', visibility: 'render',
      when: (form) => form.variantMode !== 'none',
      fields: Object.fromEntries(variantClips.map((clipName, index) => [
        variantWeightKey(index),
        {label: t('eme.field.variantWeight', clipName), ...numberField(0.1, 0)}
      ]))
    },
    {
      name: 'shoulder', visibility: 'renderEntity', fields: {
        shoulderOffsetX: numberField(0.1),
        shoulderOffsetY: numberField(0.1),
        shoulderOffsetZ: numberField(0.1),
        shoulderScale: numberField(0.1, limits.minDimension)
      }
    }
  ].filter((section) => Object.keys(section.fields).length > 0);
}

function issueSection(title, issues) {
  if (!issues || issues.length === 0) {
    return [];
  }

  const lines = issues.map((issue) => `- ${issue.message}`).join('\n');

  return [`**${title}**\n\n${lines}`];
}

function issueFields(state) {
  const issues = state.geometryIssues || {};
  const sections = [
    ...issueSection(t('eme.dialog.blockingIssues'), issues.errors),
    ...issueSection(t('eme.dialog.warnings'), issues.warnings)
  ];
  const fields = {};
  if (sections.length > 0) {
    fields.geometry_issues = {type: 'info', text: sections.join('\n\n')};
  }
  if (state.onWrapInRootBone) {
    fields.wrap_in_root_bone = {
      type: 'buttons',
      buttons: [t('eme.action.wrapInRootBone')],
      click: () => state.onWrapInRootBone()
    };
  }

  return fields;
}

function buildFormConfig(settings, ui) {
  const limits = Validator.LIMITS;
  const state = ui || {};
  const variantClips = state.variantClips || [];
  const values = settingsToForm(settings, variantClips);
  const allowCustomize = !!state.showCustomization;

  const standalone = (form) => form.exportType !== EXPORT_TYPE_MODEL_ONLY;
  const blockEntitySelected = (form) =>
      standalone(form) && form.modelType === MODEL_TYPE_BLOCK_ENTITY;
  const customizeOn = (form) => allowCustomize && !!form.customize;
  const showServer = (form) => customizeOn(form) && standalone(form);
  const showEntity = (form) => showServer(form) && !blockEntitySelected(form);
  const showRender = customizeOn;

  const experimental = !!state.experimental;
  const entityValue = state.preset || 'statue';
  const blockValue = state.blockPreset || 'static';

  const config = {
    ...issueFields(state),
    exportType: {
      label: t('eme.field.exportType'),
      type: 'select',
      options: exportTypeOptions(),
      value: state.exportType || EXPORT_TYPE_PACKS
    },
    modelType: {
      label: t('eme.field.modelType'),
      type: 'select',
      options: modelTypeOptions(),
      value: state.modelType || MODEL_TYPE_ENTITY,
      condition: standalone
    },
    preset: {
      label: t('eme.field.preset'),
      type: 'select',
      options: presetOptions(MODEL_TYPE_ENTITY, experimental, entityValue),
      value: entityValue,
      condition: (form) => !blockEntitySelected(form)
    },
    blockPreset: {
      label: t('eme.field.preset'),
      type: 'select',
      options: presetOptions(MODEL_TYPE_BLOCK_ENTITY, experimental, blockValue),
      value: blockValue,
      condition: blockEntitySelected
    },
    namespace: {
      label: t('eme.field.namespace'),
      type: 'text',
      value: values.namespace,
      placeholder: 'your_mod_id'
    },
    profileId: {
      label: t('eme.field.profileId'), type: 'text',
      value: values.profileId
    },
    targetVersion: {
      label: t('eme.field.targetVersion'),
      type: 'select',
      options: versionOptions(),
      value: values.targetVersion
    }
  };

  if (state.hasExternalTextures) {
    config.includeExternalTextures = {
      label: t('eme.field.includeExternalTextures'),
      description: t('eme.field.includeExternalTexturesDescription'),
      type: 'checkbox',
      value: settings.includeExternalTextures !== false,
      condition: (form) => form.exportType !== EXPORT_TYPE_DATA_PACK
    };
  }

  if (allowCustomize) {
    config.customize = {
      label: t('eme.field.customize'),
      type: 'checkbox',
      value: !!state.customize
    };
  }

  const visibility = {
    entity: showEntity,
    server: showServer,
    render: showRender,
    renderEntity: (form) => showRender(form) && !blockEntitySelected(form)
  };
  for (const section of advancedSections(limits, variantClips)) {
    const sectionVisible = visibility[section.visibility];
    const condition = section.when
        ? (form) => sectionVisible(form) && section.when(form) : sectionVisible;
    config[`${section.name}_header`] = {
      type: 'info',
      text: `### ${t(`eme.section.${section.name}`)}`,
      condition: condition
    };
    for (const [key, field] of Object.entries(section.fields)) {
      config[key] = {
        label: t(`eme.field.${key}`),
        ...field,
        value: values[key],
        condition: condition
      };
    }
  }

  return config;
}

function openExportDialog(options) {
  const settings = options.settings;
  const modelDimensions = options.modelDimensions;
  const visibleBounds = options.visibleBounds;
  let lastKey = presetKey(options);

  const dialog = new Dialog({
    id: 'eme_export_dialog',
    title: t('eme.dialog.title'),
    width: 560,
    form: buildFormConfig(settings, {
      ...options,
      onWrapInRootBone: options.onWrapInRootBone ? () => {
        const form = dialog.getFormResult();
        dialog.hide();
        options.onWrapInRootBone(form);
      } : undefined
    }),
    onFormChange(form) {
      const key = presetKey(form);
      if (key !== lastKey) {
        lastKey = key;
        const modelType = activeModelType(form);
        const preset = activePreset(form);
        if (!isCustomEntity(modelType, preset)) {
          dialog.setFormValues(
              presetFormValues(preset, modelType, modelDimensions,
                  visibleBounds), false);
        }
      }
    },
    onConfirm(form) {
      const finalSettings = resolveExportSettings(form, settings,
          modelDimensions, visibleBounds, options.variantClips);
      options.onExport(finalSettings);
    }
  });
  dialog.show();
  if (options.formValues) {
    dialog.setFormValues(options.formValues, false);
    lastKey = presetKey(options.formValues);
  }

  return dialog;
}

module.exports = {
  buildFormConfig,
  openExportDialog
};


/***/ },

/***/ 4664
(module, __unused_webpack_exports, __webpack_require__) {

/*
 * Copyright 2026 Markus Bordihn
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy of this software and
 * associated documentation files (the "Software"), to deal in the Software without restriction,
 * including without limitation the rights to use, copy, modify, merge, publish, distribute,
 * sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all copies or
 * substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT
 * NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND
 * NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM,
 * DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
 */

const {getVersions} = __webpack_require__(4954);
const {
  SELECTABLE_PRESET_TYPES,
  BLOCK_ENTITY_PRESET_TYPES,
  MOVEMENT_TYPES,
  BODY_TYPES,
  GAIT_TYPES,
  BEHAVIOR_MODES,
  ANIMATION_MODES,
  ANIMATION_VARIANT_MODES,
  HOST_ENTITY_TYPES,
  MODEL_TYPES,
  isStablePreset,
  MODEL_TYPE_BLOCK_ENTITY
} = __webpack_require__(151);
const {
  EXPORT_TYPE_PACKS,
  EXPORT_TYPE_RESOURCE_PACK,
  EXPORT_TYPE_DATA_PACK,
  EXPORT_TYPE_MOD_PROJECT,
  EXPORT_TYPE_MODEL_ONLY
} = __webpack_require__(5984);
const {t} = __webpack_require__(3016);

function optionsFromEnum(values, prefix) {
  const options = {};
  values.forEach((id) => {
    options[id] = t(`${prefix}.${id.split(':').pop()}`);
  });

  return options;
}

function presetOptions(modelType, experimental, ensure) {
  const presetIds = modelType === MODEL_TYPE_BLOCK_ENTITY
      ? BLOCK_ENTITY_PRESET_TYPES : ['custom', ...SELECTABLE_PRESET_TYPES];
  const ids = presetIds.filter(
      (presetId) => experimental || isStablePreset(presetId));
  if (ensure && !ids.includes(ensure)) {
    ids.push(ensure);
  }

  return optionsFromEnum(ids, 'eme.preset');
}

function modelTypeOptions() {
  return optionsFromEnum(MODEL_TYPES, 'eme.modelType');
}

function exportTypeOptions() {
  return optionsFromEnum([EXPORT_TYPE_PACKS, EXPORT_TYPE_RESOURCE_PACK,
        EXPORT_TYPE_DATA_PACK, EXPORT_TYPE_MOD_PROJECT, EXPORT_TYPE_MODEL_ONLY],
      'eme.exportType');
}

function hostEntityTypeOptions() {
  return optionsFromEnum(HOST_ENTITY_TYPES, 'eme.entity');
}

function movementTypeOptions() {
  return optionsFromEnum(MOVEMENT_TYPES, 'eme.movement');
}

function bodyTypeOptions() {
  return optionsFromEnum(BODY_TYPES, 'eme.body');
}

function gaitOptions() {
  return optionsFromEnum(GAIT_TYPES, 'eme.gait');
}

function behaviorModeOptions() {
  return optionsFromEnum(BEHAVIOR_MODES, 'eme.behavior');
}

function animationModeOptions() {
  return optionsFromEnum(ANIMATION_MODES, 'eme.animation');
}

function variantModeOptions() {
  return optionsFromEnum(ANIMATION_VARIANT_MODES, 'eme.variant');
}

function versionOptions() {
  const options = {};
  getVersions().forEach((version) => {
    options[version.id] = version.enabled ? version.label
        : `${version.label} (coming soon)`;
  });

  return options;
}

module.exports = {
  presetOptions,
  modelTypeOptions,
  exportTypeOptions,
  hostEntityTypeOptions,
  movementTypeOptions,
  bodyTypeOptions,
  gaitOptions,
  behaviorModeOptions,
  animationModeOptions,
  variantModeOptions,
  versionOptions
};


/***/ },

/***/ 8807
(module, __unused_webpack_exports, __webpack_require__) {

/*
 * Copyright 2026 Markus Bordihn
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy of this software and
 * associated documentation files (the "Software"), to deal in the Software without restriction,
 * including without limitation the rights to use, copy, modify, merge, publish, distribute,
 * sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all copies or
 * substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT
 * NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND
 * NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM,
 * DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
 */

const {getDefaults, applyTemplate, deepMerge} = __webpack_require__(5668);
const {
  MODEL_TYPE_ENTITY,
  MODEL_TYPE_BLOCK_ENTITY,
  behaviorForMode,
  isCustomEntity
} = __webpack_require__(151);
const {
  EXPORT_TYPE_PACKS,
  EXPORT_TYPE_MODEL_ONLY
} = __webpack_require__(5984);
const {ModelDimensions} = __webpack_require__(4763);
const {VisibleBounds} = __webpack_require__(6508);

const keepValue = (value) => value;

const FORM_FIELDS = [
  ['hostEntityType', 'host.entityType', keepValue],
  ['movementType', 'host.movementType', keepValue],
  ['bodyType', 'host.bodyType', keepValue],
  ['width', 'dimensions.width', Number],
  ['height', 'dimensions.height', Number],
  ['eyeHeight', 'dimensions.eyeHeight', Number],
  ['speed', 'movement.speed', Number],
  ['stepHeight', 'movement.stepHeight', Number],
  ['gravity', 'movement.gravity', Boolean],
  ['behaviorMode', 'behavior.mode', keepValue],
  ['invulnerable', 'behavior.invulnerable', Boolean],
  ['silent', 'behavior.silent', Boolean],
  ['maxHealth', 'attributes.maxHealth', Number],
  ['movementSpeed', 'attributes.movementSpeed', Number],
  ['followRange', 'attributes.followRange', Number],
  ['scale', 'rendering.scale', Number],
  ['shadowRadius', 'rendering.shadowRadius', Number],
  ['visibleBoundsWidth', 'rendering.visibleBoundsWidth', Number],
  ['visibleBoundsHeight', 'rendering.visibleBoundsHeight', Number],
  ['opacity', 'rendering.opacity', Number],
  ['animationMode', 'animation.mode', keepValue],
  ['swingSpeed', 'animation.swingSpeed', Number],
  ['walkSpeedMultiplier', 'animation.walkSpeedMultiplier', Number],
  ['idleStrength', 'animation.idleStrength', Number],
  ['gait', 'animation.gait', keepValue],
  ['variantMode', 'animation.variantMode', keepValue],
  ['shoulderScale', 'shoulder.scale', Number]
];

const VECTOR_FIELDS = [
  ['rendering.visibleBoundsOffset',
    ['visibleBoundsOffsetX', 'visibleBoundsOffsetY', 'visibleBoundsOffsetZ']],
  ['shoulder.offset',
    ['shoulderOffsetX', 'shoulderOffsetY', 'shoulderOffsetZ']]
];

function variantWeightKey(index) {
  return `variantWeight${index}`;
}

function settingsToForm(settings, variantClips) {
  const form = {
    namespace: settings.namespace,
    profileId: settings.profileId,
    targetVersion: settings.targetVersion
  };
  for (const [key, path] of FORM_FIELDS) {
    const [section, field] = path.split('.');
    form[key] = settings[section][field];
  }
  for (const [path, keys] of VECTOR_FIELDS) {
    const [section, field] = path.split('.');
    keys.forEach((key, axis) => {
      form[key] = settings[section][field][axis];
    });
  }
  (variantClips || []).forEach((clipName, index) => {
    form[variantWeightKey(index)] =
        settings.animation.variantWeights[clipName] ?? 1;
  });

  return form;
}

function formToSettings(form, base, variantClips) {
  const settings = {
    modelType: base.modelType,
    presetType: base.presetType,
    namespace: String(form.namespace || '').trim(),
    profileId: String(form.profileId || '').trim(),
    targetVersion: base.targetVersion,
    host: {},
    dimensions: {},
    movement: {},
    behavior: {},
    attributes: {},
    rendering: {},
    animation: {},
    shoulder: {}
  };
  for (const [key, path, convert] of FORM_FIELDS) {
    const [section, field] = path.split('.');
    settings[section][field] = convert(form[key]);
  }
  for (const [path, keys] of VECTOR_FIELDS) {
    const [section, field] = path.split('.');
    settings[section][field] = keys.map((key) => Number(form[key]));
  }
  settings.behavior = {
    ...behaviorForMode(settings.behavior.mode, settings.host.movementType),
    invulnerable: settings.behavior.invulnerable,
    silent: settings.behavior.silent
  };
  settings.animation.variantWeights = Object.fromEntries(
      (variantClips || []).map((clipName, index) =>
          [clipName, Number(form[variantWeightKey(index)])]));

  return settings;
}

function activeModelType(form) {
  return form.exportType === EXPORT_TYPE_MODEL_ONLY
      ? MODEL_TYPE_ENTITY : (form.modelType || MODEL_TYPE_ENTITY);
}

function activePreset(form) {
  return activeModelType(form) === MODEL_TYPE_BLOCK_ENTITY
      ? (form.blockPreset || 'static') : (form.preset || 'custom');
}

function presetKey(form) {
  return `${activeModelType(form)}|${activePreset(form)}`;
}

function presetSettings(presetType, modelType, modelDimensions,
    visibleBounds) {
  const settings = ModelDimensions.applyModelDimensions(
      applyTemplate(presetType, modelType), modelDimensions);
  VisibleBounds.applyVisibleBounds(settings, visibleBounds);

  return settings;
}

function presetFormValues(presetType, modelType, modelDimensions,
    visibleBounds) {
  const form = settingsToForm(presetSettings(presetType, modelType,
      modelDimensions, visibleBounds));
  delete form.namespace;
  delete form.profileId;
  delete form.targetVersion;

  return form;
}

function resolveExportSettings(form, base, modelDimensions, visibleBounds,
    variantClips) {
  const modelType = activeModelType(form);
  const preset = activePreset(form);

  let settings = isCustomEntity(modelType, preset)
      ? deepMerge(getDefaults(), base)
      : presetSettings(preset, modelType, modelDimensions, visibleBounds);

  settings.modelType = modelType;
  settings.presetType = preset;
  settings.namespace = String(form.namespace || '').trim();
  settings.profileId = String(form.profileId || '').trim();
  settings.targetVersion = form.targetVersion;

  if (form.customize) {
    settings = formToSettings(form, settings, variantClips);
  }
  settings.customize = !!form.customize;
  settings.includeExternalTextures = form.includeExternalTextures !== false;
  settings.lastExportedVersion = base.lastExportedVersion;
  settings.lastExportedTargetVersion = base.lastExportedTargetVersion;
  settings.exportType = form.exportType || EXPORT_TYPE_PACKS;

  return settings;
}

module.exports = {
  variantWeightKey,
  settingsToForm,
  formToSettings,
  activeModelType,
  activePreset,
  presetKey,
  presetFormValues,
  resolveExportSettings
};


/***/ },

/***/ 4317
(module, __unused_webpack_exports, __webpack_require__) {

/*
 * Copyright 2026 Markus Bordihn
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy of this software and
 * associated documentation files (the "Software"), to deal in the Software without restriction,
 * including without limitation the rights to use, copy, modify, merge, publish, distribute,
 * sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all copies or
 * substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT
 * NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND
 * NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM,
 * DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
 */

const {describeTextureSource} = __webpack_require__(1834);

let patchedVue = null;
let originalGetDescription = null;

function texturesPanelVue() {
  const panel = (typeof Panels !== 'undefined' && Panels.textures)
      || (typeof Interface !== 'undefined' && Interface.Panels
          && Interface.Panels.textures);

  return (panel && panel.inside_vue) || null;
}

function patchTexturePanel(formatId) {
  const vue = texturesPanelVue();
  if (!vue || typeof vue.getDescription !== 'function'
      || originalGetDescription) {
    return;
  }

  const original = vue.getDescription.bind(vue);
  patchedVue = vue;
  originalGetDescription = original;
  vue.getDescription = function (texture) {
    const base = original(texture);
    try {
      if (typeof Format !== 'undefined' && Format && Format.id === formatId) {
        const {label} = describeTextureSource({
          namespace: texture.namespace,
          folder: texture.folder,
          name: texture.name,
          path: texture.path
        });

        return `${base} - ${label}`;
      }
    } catch (error) {
    }

    return base;
  };
}

function unpatchTexturePanel() {
  if (patchedVue && originalGetDescription) {
    patchedVue.getDescription = originalGetDescription;
  }
  patchedVue = null;
  originalGetDescription = null;
}

module.exports = {patchTexturePanel, unpatchTexturePanel};


/***/ },

/***/ 9020
(module, __unused_webpack_exports, __webpack_require__) {

/*
 * Copyright 2026 Markus Bordihn
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy of this software and
 * associated documentation files (the "Software"), to deal in the Software without restriction,
 * including without limitation the rights to use, copy, modify, merge, publish, distribute,
 * sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all copies or
 * substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT
 * NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND
 * NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM,
 * DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
 */

const {hashString} = __webpack_require__(2803);

class ResourceLocation {
  static #NAMESPACE_PATTERN = /^[a-z0-9_.-]+$/;
  static #PATH_PATTERN = /^[a-z0-9_./-]+$/;
  static #MODEL_EXTENSION_PATTERN = /\.(bbmodel|json|gltf|glb|obj|geo)$/i;
  static #COMBINING_MARK_PATTERN = /[\u0300-\u036f]/g;
  static #TRANSLITERATIONS = new Map(Object.entries({
    'ä': 'ae', 'ö': 'oe', 'ü': 'ue', 'ß': 'ss', 'å': 'aa', 'æ': 'ae',
    'ø': 'oe', 'œ': 'oe', 'þ': 'th', 'ð': 'dh', 'đ': 'd', 'ł': 'l',
    'ı': 'i', 'ĳ': 'ij', 'ŋ': 'ng', '&': '_and_', '+': '_plus_'
  }));

  static isValidNamespace(namespace) {
    return typeof namespace === 'string'
        && ResourceLocation.#NAMESPACE_PATTERN.test(namespace);
  }

  static isValidPath(path) {
    return typeof path === 'string' && ResourceLocation.#PATH_PATTERN.test(path)
        && !path.includes('..');
  }

  static isValidResourceLocation(value) {
    if (typeof value !== 'string' || !value.includes(':')) {
      return false;
    }
    const parts = value.split(':');
    if (parts.length !== 2) {
      return false;
    }
    return ResourceLocation.isValidNamespace(parts[0])
        && ResourceLocation.isValidPath(parts[1]);
  }

  static buildResourceLocation(namespace, path) {
    return `${namespace}:${path}`;
  }

  static transliterate(value) {
    let transliterated = '';
    for (const character of String(value ?? '').toLowerCase()) {
      const replacement = ResourceLocation.#TRANSLITERATIONS.get(character);
      transliterated += replacement ?? character;
    }

    return transliterated.normalize('NFKD')
    .replace(ResourceLocation.#COMBINING_MARK_PATTERN, '');
  }

  static sanitizeProfileId(name) {
    const rawName = String(name ?? '').trim();
    const base = ResourceLocation.transliterate(
        rawName.replace(ResourceLocation.#MODEL_EXTENSION_PATTERN, ''))
    .replace(/[^a-z0-9_./-]+/g, '_')
    .replace(/_{2,}/g, '_')
    .split('/')
    .filter((segment) => segment !== '' && segment !== '.' && segment !== '..')
    .join('/')
    .replace(/^[_./-]+|[_./-]+$/g, '');
    if (base.length > 0) {
      return base;
    }

    return rawName.length > 0 ? `model_${hashString(rawName)}` : 'entity';
  }

  static sanitizeNamespace(namespace) {
    const base = ResourceLocation.transliterate(namespace)
    .replace(/[^a-z0-9_.-]+/g, '_')
    .replace(/_{2,}/g, '_')
    .replace(/^[_.-]+|[_.-]+$/g, '');
    return base.length > 0 ? base : 'example_org';
  }
}

module.exports = {ResourceLocation};


/***/ },

/***/ 1834
(module, __unused_webpack_exports, __webpack_require__) {

/*
 * Copyright 2026 Markus Bordihn
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy of this software and
 * associated documentation files (the "Software"), to deal in the Software without restriction,
 * including without limitation the rights to use, copy, modify, merge, publish, distribute,
 * sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all copies or
 * substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT
 * NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND
 * NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM,
 * DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
 */

const {normalizeName} = __webpack_require__(151);
const {ResourceLocation} = __webpack_require__(9020);
const {t} = __webpack_require__(3016);

const ASSETS_PATTERN = /assets\/([a-z0-9_.-]+)\/textures\/(.+?)(?:\.png)?$/i;

function stripPng(value) {
  return value.replace(/\.png$/i, '');
}

function trimSlashes(value) {
  return value.replace(/^\/+|\/+$/g, '');
}

function customFileName(settings, index) {
  return index === 0
      ? `${settings.profileId}.png`
      : `${settings.profileId}_${index}.png`;
}

function customLocation(settings, index) {
  return `${settings.namespace}:textures/entity/${customFileName(settings,
      index)}`;
}

function parseExternalLocation(descriptor) {
  const namespace = normalizeName(descriptor.namespace);
  if (namespace) {
    const folder = trimSlashes(String(descriptor.folder || '').trim());
    const name = stripPng(String(descriptor.name || '').trim()).toLowerCase();
    if (!name) {
      return null;
    }
    const rest = folder ? `${folder.toLowerCase()}/${name}` : name;

    return `${namespace}:textures/${rest}.png`;
  }

  const path = String(descriptor.path || '').replace(/\\/g, '/');
  const match = path.match(ASSETS_PATTERN);
  if (match && match[1].toLowerCase() === 'minecraft') {
    return `minecraft:textures/${match[2].toLowerCase()}.png`;
  }

  return null;
}

function packPath(location) {
  const [namespace, resourcePath] = location.split(':');

  return `assets/${namespace}/${resourcePath}`;
}

function exportLocation(externalLocation, settings) {
  return `${settings.namespace}:${externalLocation.split(':')[1]}`;
}

function describeTextureSource(descriptor) {
  const location = parseExternalLocation(descriptor);
  return location
      ? {label: location.replace(':textures/', ':').replace(/\.png$/i, '')}
      : {label: t('eme.texture.custom')};
}

function resolveTextures(descriptors, settings) {
  const textures = {};
  const packed = [];
  const issues = [];
  const referencedOnly = [];
  const resolvedIndices = new Set();
  const includeExternal = settings.includeExternalTextures !== false;
  const slotIndex = (descriptor, position) =>
      Number.isInteger(descriptor.index) ? descriptor.index : position;
  const reservedPaths = new Set((descriptors || []).map(
      (descriptor, position) => packPath(
          customLocation(settings, slotIndex(descriptor, position)))));
  let texture = null;

  (descriptors || []).forEach((descriptor, position) => {
    const index = slotIndex(descriptor, position);
    if (resolvedIndices.has(index)) {
      issues.push({
        code: 'DUPLICATE_TEXTURE_INDEX',
        message: t('eme.validation.DUPLICATE_TEXTURE_INDEX', index)
      });
      return;
    }

    const externalLocation = parseExternalLocation(descriptor);
    if (externalLocation
        && !ResourceLocation.isValidResourceLocation(externalLocation)) {
      issues.push({
        code: 'INVALID_TEXTURE_LOCATION',
        message: t('eme.validation.INVALID_TEXTURE_LOCATION', index,
            externalLocation)
      });
      return;
    }

    resolvedIndices.add(index);
    const vanilla = Boolean(externalLocation)
        && externalLocation.startsWith('minecraft:');
    let location = externalLocation || customLocation(settings, index);
    if (externalLocation && includeExternal && !vanilla) {
      location = exportLocation(externalLocation, settings);
      if (reservedPaths.has(packPath(location))) {
        location = customLocation(settings, index);
      }
      reservedPaths.add(packPath(location));
    }
    if (!externalLocation || (includeExternal && !vanilla)) {
      packed.push({path: packPath(location), bytes: descriptor.bytes});
    } else if (!vanilla) {
      referencedOnly.push(location);
    }

    if (index === 0) {
      texture = location;
    } else {
      textures[index] = location;
    }
  });

  if (!texture && resolvedIndices.size > 0) {
    issues.push({
      code: 'MISSING_TEXTURE_INDEX',
      message: t('eme.validation.MISSING_TEXTURE_INDEX')
    });
  }

  return {texture, textures, packed, referencedOnly, issues};
}

module.exports = {
  resolveTextures,
  parseExternalLocation,
  describeTextureSource
};


/***/ },

/***/ 2803
(module) {

/*
 * Copyright 2026 Markus Bordihn
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy of this software and
 * associated documentation files (the "Software"), to deal in the Software without restriction,
 * including without limitation the rights to use, copy, modify, merge, publish, distribute,
 * sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all copies or
 * substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT
 * NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND
 * NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM,
 * DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
 */

function hashString(value) {
  let hash = 0x811c9dc5;
  const text = String(value);
  for (let i = 0; i < text.length; i++) {
    hash ^= text.codePointAt(i);
    hash = Math.imul(hash, 0x01000193);
  }

  return (hash >>> 0).toString(16).padStart(8, '0');
}

module.exports = {hashString};


/***/ },

/***/ 2865
(module) {

"use strict";
module.exports = "data:image/png;base64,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";

/***/ },

/***/ 6329
(module) {

"use strict";
module.exports = "data:image/png;base64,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";

/***/ },

/***/ 4972
(module) {

"use strict";
module.exports = "data:image/png;base64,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";

/***/ },

/***/ 3172
(module) {

"use strict";
module.exports = "data:image/png;base64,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";

/***/ },

/***/ 4097
(module) {

"use strict";
module.exports = "data:image/png;base64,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";

/***/ },

/***/ 5380
(module) {

"use strict";
module.exports = "data:image/png;base64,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";

/***/ },

/***/ 2170
(module) {

"use strict";
module.exports = "data:image/png;base64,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";

/***/ },

/***/ 2419
(module) {

"use strict";
module.exports = "data:image/png;base64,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";

/***/ },

/***/ 9894
(module) {

"use strict";
module.exports = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAMAAAADACAMAAABlApw1AAAC9FBMVEUAAABAMCM+MyRJPCucgzY0KRtHQiqcgzY/NSSulT0xJhswJBg5LiFGRS1kTTSTgVanjDxSQTUbGhadhDYzKhxPOygnIBkpJBynjDxMOCVfTDRTQjJmUUIzJxtTQi41MiNZRTQwJxtMOSVaRjVRQDCcgzZqWC+ylT6jiThhTDBwVDibgjVRPSuxlD40Kh64mkBeSDMWFh8aGhFgTDucgzY4OjxSQTVjUT5RPzSylT5UQjYsKCCcgzZKTVGcgzYpKB8lIBk1NCPLqkacgzaOg2vMq0cWFhNQQDBTPywXFhTFpUUsIxizlj9UPypMOiZiTzw/NCIZGRwZFxTPrUgiHh46MiI+MyLUsUpuVzXGpkVHRi1mTDMbFxGylT4eGxxXdZJuVTBkTzxSQDWylT7Mq0dqWCNXdZIXGCGcgzaFbEkkHhZwVDhnVSfduk3Mq0dHOS5uX0BqWCNtVT05OCWSgjmzlj/FpUVmTjqcgzY7Oibjv1CHfGXjv1B4ZSlmUUJHRi41NCNFNCJSQTWAZVNNOSYeHhRUPyoQERc1KBtcRS5gTjVzW0o3Oj1wVDgWFh89MSgbHCZcSTsuIhdcWTyFbElCQSopJxo+QUUpIRpJTVJwWz7Mq0dSVlxmTDOcgzZwKCIkJTOzlj9HOS5cIRs2KyEXFg+Og2tRHRhYVjkpKy5rWDt9aSwfGRJdSTE7ODVRQixAMyY7OiZDGBSZfFRGOi1WRDcvLCpQTzRIQz5XdZI5IhkSEhlwWUU0RVNyb0tPTUtUVVdQQC4nHhN8ZURMQDU6MyxfWUVDQkOXfjRHOSMxLx9qZ0VgUUJuWymSd1AzMzMjIRZEXHJ8eGpbWFFjMyliTydWJyB+aUbFpUVnSz1WSDlsWTBdOS94ZSk6SFTjv1BYSz5BPTl5Yi+HfGVUQy9tMypPT1JLTE9iXUVcVjpCOjFpVSQvKSQ+PDtNRSNNPyo+NyUwJRU4Mx4zJBqukTxSTDtZTiYkIyRiTz8cHSCAgECiizq5TKh/AAAAfnRSTlMABQsT/v4j+RoH57Vz3UshF/ptOqOOPjMN/Fkz/PTr23An3rh+sYJ0Ryv3w6VfRjr+/vHw7OHe2tGol4aDdW9gTPXt4d3TrE84/v339vLx5uPKubiblIFFOyr9/Pni3t3TzMO+hXEj9tXU1LOhlWf86+m/uZWN97Wb/vPd2rzVHs3OAAAVT0lEQVR42uyXz2sTQRTHZ7fBH1Witf4iiTGSIAiih5Q0hKIFEb0VoaKHUmhv7cFCEbzNYXKcQxjoYVGwkBR66UEW9lL2zwgrKbnmL+glR9+bmWQ22dRjdgP5HHJoCbzPd957MyFz5syZM2fOnDlJZ2GBzDBWtlgul2wym1jZwq5Ailkyg1jpYn6JMajfY5VXZMaA8KtMciHwc6k0U5NgZ3YhfMQTlCqD4swY2NlSFapHBFWgRm41TWYBO3O4QVX1fTrKRskiCQfCL+coICD8KLnaDZJoMsWyEIJOREiDnSS3kXVjRyCTqkf6so0yib3UsrVqDoPm9TofrR7nAdFtlMRtZC182IXFQ4G6xJTvMYk5mNxqNmmzbKUfqL1JES4NuG6dwTrl3HTTRiFJBhA+VK8QowZC1y98/Qef132BJKeN7HStMngx0D7zlIIyEMgFDkUYLjzWPEjI684uVEau3LFD6MPm0dUbuNdoNJos/4HEjb1eq5j3DtKJtBEfr55C/FKA5UvxXmr27cUnTRO+pB14Zt/Uo/j4bynAgKXdOAdhffEEaMj1YgRaQXiWo+FLmvBFNd2VGNvonoMCwueSoUCr1Z5sgNUP6nccRz+x8w9i26efHedEcIVPQwLHbc9MBR+EP6we+gcETihwgW308hqJBWvTcRrUxK/otEHguDccBCH4aPgNAAUuKaLaKE1i4d6i06RgoJ8N5gyOga5UwAo92gmFr7g8dwNuDPIFm8SA9Wj/IHzpDuigwKCNoEATvuY8cF23K7/D4U6QbRTPNrpWzEHBfsSghwa9LgvRNOW7p6dKoK7cpWP1YyyzbBdyZlD9sAHSlYWPVh+cIijAETPflZhed19XIwZIW7eRBzfuaPhKIOhQnw+hHkj+uR/PtfziRw4NrmgjBmWb8DVBt0MR7stPwBcNuFJuPSRxYD0vo4I2MEiD1rkJX9PG6g36JBga7D8jcWClQ23Ex9qoFZjqTfhRAS5OnLPtaQncHN9GO5O2Ud/rgUDLPXddLRCtng8QTefsbH9KU/D4+9oyGWHheVmWEzIQgNdrAS4wMXy5hNQQw6CDwCebTIXlldT1N2NtdBh6+BgD0dUCk8If/jxjDDfV1tb2WzId1lKpd4/HDmXvrx/5Ne8xIACBoEuj4SsolC8Fnm6u22Q63FxJpdaI5PUXPQ53946OflIkbMCQ4D/hd5jioJqxLTIt3qR+ryyr3N//ev8NJsAid/aOwCB0CL4+AyGuCp+jILJUrb2aRviDhO7+Y9bMYl6Iojh+UWtsQRAeEEuI2IVYYt8JsS8JsYYIQixB0LHUMmKduWMyjVJrMzraQVQ0CLW1DRF7iL0S+74EL865d6ajisepX/L52voe/r97zpy5M9NpnkBj3kEj/X7/rCJly83t3QgF5Pw2csjvfCv+xN6wAG5QqsGURgRoWDIQ6Ndz8siKpPRMv39Bg3KU0kUDIf6e04nTK3La6N+Lj7Rp34e4RrEZc/DKY6En8AlWvtuSmSN7+gPpUChGBfMdCKhqdG14U940ctI7i2+RaVXD1R1c0Rnjy1ev0DoQuA0CDx48GDovLUlSyEtN4a0sJ1RVFZNqJqeN2KTPaZ3sxVnG0LXZo4irFG0wZ2l9T+BiEAX8P2Zj/BgFvM+hAlF1jyYbon0gOKz/w+IbLy9d0rTZjYi7FJky596Bi4GLF2/7gyfTbPWRWOiuLF++nNmTkOVMAudproKz+BYZ8dK9A491fZDLArj1PAAGFy9+/37y5Mm0HV+SUODw5cu34FCO6s40wuPAOWNZbDFEUT9w4MBjURzk/iVAfc/FiwcuPk6nT6ZDAkBDEpJAgcOHL8u38EhgBnAGWI/b/C05N1UyzXVNFMW7IHBXFNu6fjFfGWZoMPhJfC5JNAXxpTQUggtohxEZBeDNFhCA+MguZ/FvvLyraToXuAe/JxCXKV3fgwJBFDAVhUJ8Rhp6JxmVsQbGHlWXZXHFFhRQ1T2wzd9lxYfGv3cX8iP37opAXeIuvAD+27dZBRTFlKQ0c8AKRMPRBDaRHtVk+fQmbHa8gxgOM4HTGUO8xPrmV2YQl+no4SeBZIwJCBIADvSDlrgVDYczl0EAwZG6C1cf86u7Vpy+8RLiPs4TaEDcpXRjLAAKUG/MFkCVlKZpIGDIl1EALKIqAAYosAdm/r1LlgBrIF0XObWJq+A2yOO3BLxeQbAEvMoHEBCjYVFmQCOhQFg9nYiGixuahjOTCVy6Aenhb7mAkalBXAQL4PE0njy0m98f+MIFvLEQjNGYkroBAkZStwUOy6dx7SNyQtcAu3WMCCy+phtHdr3aY4iRSKZmqUpViXtgATqR0qP7+f0XLQEAHBQlJWqQb63GBYDLGRAw4A0s911LIGKIunj26OaNQPyIAQJVB7eYOqwYcYnSsA9tXZGQ+cFgt8ZcgHoZgqLEnoOAugebKJG4jAqiii11S8eh/xjz3zn74uhmxkbkSOTtuaktNm5sMa6zWzcjGpcs2ZGQCmODwXY1xjgCvBah52IEGv80CGga6yINdRJ4zOKPpm/eiWzOsukrV9k8dXA14grVG3aEAjQZEBzQrGauAL6SJBRQoxoIYA1g9W9BB/Gpo2mWwGZLI5epw6q5d2HQLhicVLoYCJiCYHIBkwtIXjY7Yezg1khmaGz1EdHqHdsAX27mLvBrXAfXtkXVm7RrSIqMoV6KncOgoIICoSsqktQTmPwWCmD7aIzmkHMjwuPzlwyuNLgYcYvSpQmpJQB5Aj6fiuBmQlRPo4HIBXRdfIsLDavO4aOIdxUvRIs6xE3mCoLi8yn0dwHfmY/YRvotIxyO3uICumgYongEm2ezQ3zNmjXOJxvXxKsSN6nCBHz8OMZmcgSOo0EkGQ6f0W4xAZj4OQJ8ydcwASs+vI53IW5StlZXJoDQHIEdO9BAjZ4J74GjmefnAmCAYfG3JbDRjo8CnYmbFKnTZVhLEOAoCpwIsgK7D0EbvY2sjULz2wJGpDgmdwbRZi7AewlftqhE3KZYpelluAAEx32RLbAfDCLQ+HDwMoG3ycjnhw9PQfhfBSA4X34EzsgwSF2nSLXOc7taArgtSnGB3bv3H4/g/EcB420yeewacgyzo8Dra9euXoP8cRhLa7IC44ZVKkUKQLERtbqCQMoLwM4aBdj3JQwmAP2TBIFTKHDq4FFID8GvXb3KBNZAHzkCvUpVGtLF/SqgQtMOg1sqTEAK0f1cYMfTdSAgRrgA8OjgQRTAtOdtAQfw6lWEFKtarSAG2EtVYHPBJ9Hx6ygAbLcF6LFjkD5X4FhOfrQZAtkLSIlytoBPOb/+KX/QDQJvU4rPzArEmcCxC0e/5ebf+J8IxPgo/bxvJZYAvy9x8zi8p14m8MKOHY//1j9QmPjgOqSQoAASsgWwi/B45gLUfGeGpBgI5LMRWdPL9QmUL8ChXABxBOCawYT+Uv6W/5uv6/BipJA4AjCIlq/nAoduXncEoAKSuTeb2Z6gLP5RgVJarnNBFRwBSaLHnzKB41eOLNtkCwjQXwKWwDofOwJfvfwpQ9cRpDDkC/jO3GQCeIZWbAH8R9mLI4cRtwS+vgvhNgq3tPVIYcgXgOBbD1kClCpZAVNIpY6iwBqcO/jT14xJQChmCoLQfRYpHCjACYEAcuYQCmBupwICHAr0KyTnzf/VlHh8KgCX/P6ho0mhQAEb08cRBC7ALxmyt5JiJo5TiB/Dpwuse5A3QXj2OZK4T76AYAtANBPfA44AGMSOokDsJJCWMD4vAFSgNCkM+QKK3T40XwCL0Df+NSSls/EVn/Lytr9bwTooX0CgKS4AmW0BygUQqigKDB/LLeXb61OUD0MnE06FCu5XokLbUK4ALj4XwCtOwKS/CsCnEhd488Z35f3atcWV/s1mWodA/e5wD9BlKvTY9yyWI4DYAkpKsPBycGpaFVAuvdy+avmq1au7Tn6weGZ1fJLlCZSsT9wFBfY92fYXAcBqdOdj9nSBphTlzLpEYsP27evWrSsJ31/oOat0xWkB/EKPu3CB+ye22QKfY9mhmhVIsW0FYt9Yxf+Krtu+AVm3/NKDBzCJerbzBDz1XT8IKvxs58xiXYjCOD5F7UFiJ/Z9F0tExB77EiGEIIglEp7E8uBFZTQzMiKaUKLThJRoUCVNlaALVYT0WiP2LWrfefb/zjkzU7XFi5mKf0LvnXsf/r/vO9/3nemc27UAOHny5L1n+xjA2b2nnpvRLgJAFRhLiANsiKpEcFqX3+8EAPQpGKyGBPxlLZl3hQPs3fvsMAPAF4LAKGPWWkXoASIA3gNA1/HO0cubzP+uYLDKSulvCwDHjl3hAHvPlgIIWe/lFQMcUGQQeA/dPbefnuHehP+lf7sHCYBjl38HUIFMMIlEbANAxudTZN3reXlu/91zu25SAoZIf10C4PLle485wOFnj78HsOyjH1EGLlAGAAC9D+4KngMB/I+0IQECADp2hQGgST57bgGUin5DZGDbm+vkf/8uKHh3vw0VLNroFQ4AjpQxB34I8G59+gMAKAe0obj75ub9XS8953EGgwhwnqqDZIcwBx5fEQD3fgEQYyd1oxUAYIvqy839l3B+7dOnnRAVwLlznSU7BABqo78BeGf+PZC7zwUCuBAc37JWs2k7hVgFLHZJNggAfA78AgD2TYDN0xsQwJfxAxu5pB7j0T8pA+R/5vKOkg2qOuCxGGRXfgoQM/1DtaWerda1mDuqBn92vnoETwDOxVefb0cOqrbaelYMssdXfwWwG/Y5gFR9aKN6dAvTCdU7cNaiEeMpAXXpzxEWS39bAIDDvBhkvwCAfaYoAISaIAETAdJrLhLQQyJ1mSn9bQGAajJvAHx+/gMARJ8r5K6wHonVGzhxVye8DsGBtr+9Cy0FgM4+FluJK0dLAN7BPpcbXRQApjoPrMeOxVfp11myS67G06cQAMbT2c9iL2QkgduPYfmY9hmApRo8AVU6NJFsVPUGE/jG//jxiu82c2lj/Wdg3wKw1AR/GFINibBVzb58IIAPHyuOXCwB4O0ziuhzjRMAljp3wHEkm1W/2rkvVAoVFR9boBa+A8gY9vfsAUCpatS3OwEAwF6m5ZRtfUbXno5aeF4C4Lb8E4ADRQDBbm0GNarkGsTuvEoADPcOB3BJEAD4QZBSgD1cfYZKDhQHkEhDh3OC49e2FgHsEZozurEjPySpFzY1nxZKTI1b8dvI4zfuvMMrq2Ej+qN7OunDeb4BgASAq5bvAr+RV88zgNAB4f9NR0dG/wcAPuXDh20VX+6+AUBU2K94sz84RHKqek0sAdikq95HjwhArP225z7tws7NqWrSo0enVauKATZt8j66bgD0mdoIW38nA1iyAORH12k6U+dpVEkqT4CXmQvr+kxtLEE9JpYjwKWMLyPOYtXrjFXWSyoHVSIAVWcAPp+vulRmGju9JgGoqvySAbRr5tDZ9WNV7t60qSIA3jKA2bMHzCwXBNfYhi2byrIB4CGAjKrP7rrMuZ8S+W30J3m9cgmAT9XxHKnrfMdnAdGHfQLY7fsG4ExvAABhWR1HI1D0mXbHw9tNgLsA0HJniICy4FgEEX3o1sNwOF4EgAfxWU1LXjyxSWTBkbVQvXtLbv9Mzq/Fox6jBuTr+xVF8XiyhUDq6ianZsHV3Ij++od+/+vdHo8FcJADeGLJVOCpQ7PQxYz+a017GPNAFoD3NgGQdid27Hh6kWeh7wLHjDZEf3JTHn3Yj8A+B1AEgPxWAECxRGEHz4Kuz15TxxEfmkrRl2WK/kPYx+KBZBkAEAFAHEDmCCILOtR1he214GrD1j5M3kLpRjZz+17VKxOABwBAIwBxUSykQOoiAaAW2o21sxYQ/SkeNrdiEb9frH04hm+vVwB4OYDMLpoIqUDyDDulMrt3uzGSfWrNF086Hg6j84jom66LARiYDAmEZEF7fYtKQfVOsXEZtYZB9UwiH0bfhwQABVouBYBkEwCKZjV/6upG/GpbewHUTb0TeWFfIPBXcq1bAGZxW3qYegD/9gPgsBVslEgA6LoJ8L3kJ167AQY/YAC6DoRfAviKbBuvsti29rcTYEfyAQFA1CStNS4msQDAbtRyrcI0fcEBYhHNXoAdO1IXGQAwjDZjAeAnlICMT/EUt1jyzv5L5zTNdoAAppIKAIilwZLiwTUCMktYLBuvWDwJv99mgNoFAggUXt8CAENgBFZLBUDR94LAvOfxM4BWdgK4szkAwEYO2xuBYNmHdABYsuynI+EwA4hvr2krgKL0ThGAP5AyEWRztRvbh1L/txJ+jQFkcd9mN4CqPkgQQMBCUI39kKjZEvtp3PMQQDyC/uoEADUdixCAdbeiq7xajXIVORH2gUsAr0KK7QCDC9kQ74tnkgRgIuioZi6P+WLaJ4BcFtYB8P5V3uY2WnjAAGS1d2oHU5IQdJIxE6j34J+wT8q9kBUGkM07YA6kLqYJALWQJAC6sBH2rT0SG1tQGqVLyr+Q+ZyLvvY7YpAFEFAAQLcIgcr5FgAg5IbExxYrXYjsE8CruN/+QZYtkF/YiMG+QKBy1nK3NgIAF2SRgXiYSlfYx7VQnM8BLW5vFwplkwxAe/rARAAALqAWdAMgnUDXp9KFfaZYJI8rbI7Z3kblM09pkLEtEdeWFAFQLTAAOZ3z+wnAsC/vjmhamACyigPmANZ4LEIAQDCzAIe0lJIPVPZDAohnzehrEC68Ctk+ByoNauFmzTL6OhUoQvB6onkCQEm/hlkCeKXw6MdyGlP+FZsDvgm17H181mZQ26YssphkJNzh9AaAuAAADcLajyoKs/9QdNJsiOaAu0WDYba/R1p5xmQ+rc6kCICNNi+/8FQAYO0rBBDLiU6a5ZuIFrWquiQHqOqMtuSXHAMASj6I8gvZ3A4tHw/xNxqjGAQQoq+QfC0aOObUjav6jKZNZYbAh3FByxIAbG+OZzLvCcAd1/xMsE9qUauN7YunWFUbti1GwCo/kyYAtuVBn8LYIoBcRCG5azon+qaqt59sIdAcSCUEwPtYjs0BEX0qXWeeOKtuZiGhsTnwNBtSfJlXeT8bZPmIwlSzViPHRV/IVVVk4fzmiMbmQOHhqzyfA3T/QnJq9A1V5lmgJ2K8qYr7Fz623A6OvilkgQA8oqlqJD62EH3n2xdZAADVQoH1o4i4963VWCoTudrUnsLmQCiby8e38z1Pg0aOXvvfZ2FKUz4HIFr7jcti8RSrS/u2AsBJm4Y/zEJNNwAmTG0jlalcbWa0mtCgZ1mt/VJVKmv3//Vf//Vf//Vf//Wv6yvMbJQYr9d1SgAAAABJRU5ErkJggg==";

/***/ },

/***/ 7766
(module) {

"use strict";
module.exports = "data:image/png;base64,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";

/***/ },

/***/ 7529
(module) {

"use strict";
module.exports = "data:image/png;base64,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";

/***/ },

/***/ 2415
(module) {

"use strict";
module.exports = "data:image/png;base64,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";

/***/ },

/***/ 4977
(module) {

"use strict";
module.exports = "data:image/png;base64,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";

/***/ },

/***/ 7436
(module) {

"use strict";
module.exports = "data:image/png;base64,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";

/***/ },

/***/ 2819
(module) {

"use strict";
module.exports = "data:image/png;base64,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";

/***/ },

/***/ 734
(module) {

"use strict";
module.exports = "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"no\"?><!DOCTYPE svg PUBLIC \"-//W3C//DTD SVG 1.1//EN\" \"http://www.w3.org/Graphics/SVG/1.1/DTD/svg11.dtd\"><svg width=\"100%\" height=\"100%\" viewBox=\"0 0 100 100\" version=\"1.1\" xmlns=\"http://www.w3.org/2000/svg\" xmlns:xlink=\"http://www.w3.org/1999/xlink\" xml:space=\"preserve\" xmlns:serif=\"http://www.serif.com/\" style=\"fill-rule:evenodd;clip-rule:evenodd;stroke-linecap:round;stroke-linejoin:round;\"><g><g id=\"Area\"><path d=\"M49.867,41.792l32.433,-17.042l0,47.275l-32.433,16.492l0,-46.725Z\" style=\"fill:#8cc63f;fill-rule:nonzero;\"/></g></g><g id=\"Cube\"><g><path d=\"M49.867,8.258l32.433,16.492l0,47.275l-32.433,16.492\" style=\"fill:none;fill-rule:nonzero;stroke:#231f20;stroke-width:8.79px;\"/></g><g><path d=\"M17.433,24.75l32.433,17.042\" style=\"fill:none;fill-rule:nonzero;stroke:#231f20;stroke-width:8.79px;stroke-dasharray:12.092,12.092;\"/></g><g><path d=\"M17.433,24.75l0,47.275l32.433,16.492l-0,-46.725\" style=\"fill:none;fill-rule:nonzero;stroke:#231f20;stroke-width:8.79px;stroke-dasharray:12.092,12.092;\"/></g><g><path d=\"M17.792,23.913l32.075,-15.654\" style=\"fill:none;fill-rule:nonzero;stroke:#231f20;stroke-width:8.96px;\"/></g><g><path d=\"M48.913,40.679l32.075,-15.654\" style=\"fill:none;fill-rule:nonzero;stroke:#231f20;stroke-width:8.96px;\"/></g></g></svg>";

/***/ },

/***/ 6865
(module) {

"use strict";
module.exports = "{\"meta\":{\"format_version\":\"5.0\",\"model_format\":\"eme_entity\",\"box_uv\":true},\"name\":\"acorn_trotter\",\"credit\":\"Markus Bordihn\",\"model_identifier\":\"acorn_trotter\",\"visible_box\":[1,1,0],\"variable_placeholders\":\"\",\"multi_file_ruleset\":\"\",\"variable_placeholder_buttons\":[],\"timeline_setups\":[],\"unhandled_root_fields\":{},\"resolution\":{\"width\":32,\"height\":32},\"elements\":[{\"name\":\"body\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[-3,3,-3],\"to\":[3,8,4],\"autouv\":1,\"color\":0,\"origin\":[0,5,0],\"faces\":{\"north\":{\"uv\":[7,7,13,12],\"texture\":0},\"east\":{\"uv\":[0,7,7,12],\"texture\":0},\"south\":{\"uv\":[20,7,26,12],\"texture\":0},\"west\":{\"uv\":[13,7,20,12],\"texture\":0},\"up\":{\"uv\":[13,7,7,0],\"texture\":0},\"down\":{\"uv\":[19,0,13,7],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"d48cff72-c977-f862-55e5-0b8d06295aa4\"},{\"name\":\"cap\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[-3.5,7,-3.5],\"to\":[3.5,9,4.5],\"autouv\":1,\"color\":0,\"origin\":[0,5,0],\"uv_offset\":[0,12],\"faces\":{\"north\":{\"uv\":[8,20,15,22],\"texture\":0},\"east\":{\"uv\":[0,20,8,22],\"texture\":0},\"south\":{\"uv\":[23,20,30,22],\"texture\":0},\"west\":{\"uv\":[15,20,23,22],\"texture\":0},\"up\":{\"uv\":[15,20,8,12],\"texture\":0},\"down\":{\"uv\":[22,12,15,20],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"4807127d-6998-8855-12e9-d1368d506171\"},{\"name\":\"stem\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[-0.5,9,0],\"to\":[0.5,11,1],\"autouv\":1,\"color\":0,\"origin\":[0,5,0],\"uv_offset\":[26,4],\"faces\":{\"north\":{\"uv\":[27,5,28,7],\"texture\":0},\"east\":{\"uv\":[26,5,27,7],\"texture\":0},\"south\":{\"uv\":[29,5,30,7],\"texture\":0},\"west\":{\"uv\":[28,5,29,7],\"texture\":0},\"up\":{\"uv\":[28,5,27,4],\"texture\":0},\"down\":{\"uv\":[29,4,28,5],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"c6fd0613-39d9-a5d1-8df9-2d49a3c22f50\"},{\"name\":\"tail_leaf\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[-1,4,4],\"to\":[1,7,5],\"autouv\":1,\"color\":0,\"rotation\":[35,0,0],\"origin\":[0,4,4.5],\"uv_offset\":[26,0],\"faces\":{\"north\":{\"uv\":[27,1,29,4],\"texture\":0},\"east\":{\"uv\":[26,1,27,4],\"texture\":0},\"south\":{\"uv\":[30,1,32,4],\"texture\":0},\"west\":{\"uv\":[29,1,30,4],\"texture\":0},\"up\":{\"uv\":[29,1,27,0],\"texture\":0},\"down\":{\"uv\":[31,0,29,1],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"8c470a0d-59b9-dad5-ad51-9a97f149fe37\"},{\"name\":\"head\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[-2.5,2,-7],\"to\":[2.5,6,-3],\"autouv\":1,\"color\":0,\"origin\":[0,4,-3],\"uv_offset\":[0,22],\"faces\":{\"north\":{\"uv\":[4,26,9,30],\"texture\":0},\"east\":{\"uv\":[0,26,4,30],\"texture\":0},\"south\":{\"uv\":[13,26,18,30],\"texture\":0},\"west\":{\"uv\":[9,26,13,30],\"texture\":0},\"up\":{\"uv\":[9,26,4,22],\"texture\":0},\"down\":{\"uv\":[14,22,9,26],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"3fda494e-3d4a-1f5f-e65c-111be89f7294\"},{\"name\":\"nose\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[-0.5,3,-8],\"to\":[0.5,4,-7],\"autouv\":1,\"color\":0,\"origin\":[0,4,-3],\"uv_offset\":[22,27],\"faces\":{\"north\":{\"uv\":[23,28,24,29],\"texture\":0},\"east\":{\"uv\":[22,28,23,29],\"texture\":0},\"south\":{\"uv\":[25,28,26,29],\"texture\":0},\"west\":{\"uv\":[24,28,25,29],\"texture\":0},\"up\":{\"uv\":[24,28,23,27],\"texture\":0},\"down\":{\"uv\":[25,27,24,28],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"381570ac-2b53-8b60-b798-a9c1bea68c68\"},{\"name\":\"left_ear\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[1.5,6,-5],\"to\":[2.5,8,-4],\"autouv\":1,\"color\":0,\"mirror_uv\":true,\"origin\":[2,6,-4.5],\"uv_offset\":[18,27],\"faces\":{\"north\":{\"uv\":[20,28,19,30],\"texture\":0},\"east\":{\"uv\":[21,28,20,30],\"texture\":0},\"south\":{\"uv\":[22,28,21,30],\"texture\":0},\"west\":{\"uv\":[19,28,18,30],\"texture\":0},\"up\":{\"uv\":[19,28,20,27],\"texture\":0},\"down\":{\"uv\":[20,27,21,28],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"8bccd2e0-fa90-eaff-a1f5-6ee671893342\"},{\"name\":\"right_ear\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[-2.5,6,-5],\"to\":[-1.5,8,-4],\"autouv\":1,\"color\":0,\"origin\":[-2,6,-4.5],\"uv_offset\":[18,27],\"faces\":{\"north\":{\"uv\":[19,28,20,30],\"texture\":0},\"east\":{\"uv\":[18,28,19,30],\"texture\":0},\"south\":{\"uv\":[21,28,22,30],\"texture\":0},\"west\":{\"uv\":[20,28,21,30],\"texture\":0},\"up\":{\"uv\":[20,28,19,27],\"texture\":0},\"down\":{\"uv\":[21,27,20,28],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"f863fe28-8caf-45aa-c0e0-6c993e6a827c\"},{\"name\":\"front_left_leg\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[1,0,-2.5],\"to\":[3,3,-0.5],\"autouv\":1,\"color\":0,\"mirror_uv\":true,\"origin\":[2,3,-1.5],\"uv_offset\":[18,22],\"faces\":{\"north\":{\"uv\":[22,24,20,27],\"texture\":0},\"east\":{\"uv\":[24,24,22,27],\"texture\":0},\"south\":{\"uv\":[26,24,24,27],\"texture\":0},\"west\":{\"uv\":[20,24,18,27],\"texture\":0},\"up\":{\"uv\":[20,24,22,22],\"texture\":0},\"down\":{\"uv\":[22,22,24,24],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"13c9aad8-c89b-e329-f4e3-9d9cdda50bf1\"},{\"name\":\"front_right_leg\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[-3,0,-2.5],\"to\":[-1,3,-0.5],\"autouv\":1,\"color\":0,\"origin\":[-2,3,-1.5],\"uv_offset\":[18,22],\"faces\":{\"north\":{\"uv\":[20,24,22,27],\"texture\":0},\"east\":{\"uv\":[18,24,20,27],\"texture\":0},\"south\":{\"uv\":[24,24,26,27],\"texture\":0},\"west\":{\"uv\":[22,24,24,27],\"texture\":0},\"up\":{\"uv\":[22,24,20,22],\"texture\":0},\"down\":{\"uv\":[24,22,22,24],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"82493279-7e88-b57f-7882-bb6f253cd8ee\"},{\"name\":\"back_left_leg\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[1,0,2],\"to\":[3,3,4],\"autouv\":1,\"color\":0,\"mirror_uv\":true,\"origin\":[2,3,3],\"uv_offset\":[18,22],\"faces\":{\"north\":{\"uv\":[22,24,20,27],\"texture\":0},\"east\":{\"uv\":[24,24,22,27],\"texture\":0},\"south\":{\"uv\":[26,24,24,27],\"texture\":0},\"west\":{\"uv\":[20,24,18,27],\"texture\":0},\"up\":{\"uv\":[20,24,22,22],\"texture\":0},\"down\":{\"uv\":[22,22,24,24],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"40944db6-d0c1-e7b2-b692-8f1f3d98929e\"},{\"name\":\"back_right_leg\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[-3,0,2],\"to\":[-1,3,4],\"autouv\":1,\"color\":0,\"origin\":[-2,3,3],\"uv_offset\":[18,22],\"faces\":{\"north\":{\"uv\":[20,24,22,27],\"texture\":0},\"east\":{\"uv\":[18,24,20,27],\"texture\":0},\"south\":{\"uv\":[24,24,26,27],\"texture\":0},\"west\":{\"uv\":[22,24,24,27],\"texture\":0},\"up\":{\"uv\":[22,24,20,22],\"texture\":0},\"down\":{\"uv\":[24,22,22,24],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"17c49d0b-a8e1-39ff-63b1-17b2481fa044\"}],\"groups\":[{\"name\":\"root\",\"uuid\":\"9a791187-d749-7b49-9666-ec3bae4484e5\",\"export\":true,\"locked\":false,\"scope\":0,\"selected\":false,\"visibility\":true,\"_static\":{\"properties\":{},\"temp_data\":{}},\"origin\":[0,0,0],\"rotation\":[0,0,0],\"color\":0,\"children\":[],\"reset\":false,\"shade\":true,\"mirror_uv\":false,\"autouv\":0,\"isOpen\":true,\"primary_selected\":false},{\"name\":\"body\",\"uuid\":\"bdd26d42-2467-7f75-278c-c24d987c356b\",\"export\":true,\"locked\":false,\"scope\":0,\"selected\":false,\"visibility\":true,\"_static\":{\"properties\":{},\"temp_data\":{}},\"origin\":[0,5,0],\"rotation\":[0,0,0],\"color\":0,\"children\":[],\"reset\":false,\"shade\":true,\"mirror_uv\":false,\"autouv\":0,\"isOpen\":true,\"primary_selected\":false},{\"name\":\"tail\",\"uuid\":\"71e3ec4f-c29b-98e3-5df9-578292ba837b\",\"export\":true,\"locked\":false,\"scope\":0,\"selected\":false,\"visibility\":true,\"_static\":{\"properties\":{},\"temp_data\":{}},\"origin\":[0,4,4.5],\"rotation\":[0,0,0],\"color\":0,\"children\":[],\"reset\":false,\"shade\":true,\"mirror_uv\":false,\"autouv\":0,\"isOpen\":true,\"primary_selected\":false},{\"name\":\"head\",\"uuid\":\"2dfcb569-673b-725e-1b5a-a9968f229059\",\"export\":true,\"locked\":false,\"scope\":0,\"selected\":false,\"visibility\":true,\"_static\":{\"properties\":{},\"temp_data\":{}},\"origin\":[0,4,-3],\"rotation\":[0,0,0],\"color\":0,\"children\":[],\"reset\":false,\"shade\":true,\"mirror_uv\":false,\"autouv\":0,\"isOpen\":true,\"primary_selected\":false},{\"name\":\"left_ear\",\"uuid\":\"9f619c3c-f6a9-60af-2173-781ff515e114\",\"export\":true,\"locked\":false,\"scope\":0,\"selected\":false,\"visibility\":true,\"_static\":{\"properties\":{},\"temp_data\":{}},\"origin\":[2,6,-4.5],\"rotation\":[0,0,0],\"color\":0,\"children\":[],\"reset\":false,\"shade\":true,\"mirror_uv\":false,\"autouv\":0,\"isOpen\":true,\"primary_selected\":false},{\"name\":\"right_ear\",\"uuid\":\"068c358d-31a3-1bf4-ce5b-033e120a2e45\",\"export\":true,\"locked\":false,\"scope\":0,\"selected\":false,\"visibility\":true,\"_static\":{\"properties\":{},\"temp_data\":{}},\"origin\":[-2,6,-4.5],\"rotation\":[0,0,0],\"color\":0,\"children\":[],\"reset\":false,\"shade\":true,\"mirror_uv\":false,\"autouv\":0,\"isOpen\":true,\"primary_selected\":false},{\"name\":\"front_left_leg\",\"uuid\":\"a83ec225-b559-7096-5470-eba42ddfc207\",\"export\":true,\"locked\":false,\"scope\":0,\"selected\":false,\"visibility\":true,\"_static\":{\"properties\":{},\"temp_data\":{}},\"origin\":[2,3,-1.5],\"rotation\":[0,0,0],\"color\":0,\"children\":[],\"reset\":false,\"shade\":true,\"mirror_uv\":false,\"autouv\":0,\"isOpen\":true,\"primary_selected\":false},{\"name\":\"front_right_leg\",\"uuid\":\"b90a3aa8-bf2d-6b66-658e-e6baa851b194\",\"export\":true,\"locked\":false,\"scope\":0,\"selected\":false,\"visibility\":true,\"_static\":{\"properties\":{},\"temp_data\":{}},\"origin\":[-2,3,-1.5],\"rotation\":[0,0,0],\"color\":0,\"children\":[],\"reset\":false,\"shade\":true,\"mirror_uv\":false,\"autouv\":0,\"isOpen\":true,\"primary_selected\":false},{\"name\":\"back_left_leg\",\"uuid\":\"2a7d0498-4e17-e7d6-5187-8bc128100033\",\"export\":true,\"locked\":false,\"scope\":0,\"selected\":false,\"visibility\":true,\"_static\":{\"properties\":{},\"temp_data\":{}},\"origin\":[2,3,3],\"rotation\":[0,0,0],\"color\":0,\"children\":[],\"reset\":false,\"shade\":true,\"mirror_uv\":false,\"autouv\":0,\"isOpen\":true,\"primary_selected\":false},{\"name\":\"back_right_leg\",\"uuid\":\"658858d3-b096-0d8c-ef6e-a9af26182ed2\",\"export\":true,\"locked\":false,\"scope\":0,\"selected\":false,\"visibility\":true,\"_static\":{\"properties\":{},\"temp_data\":{}},\"origin\":[-2,3,3],\"rotation\":[0,0,0],\"color\":0,\"children\":[],\"reset\":false,\"shade\":true,\"mirror_uv\":false,\"autouv\":0,\"isOpen\":true,\"primary_selected\":false}],\"outliner\":[{\"uuid\":\"9a791187-d749-7b49-9666-ec3bae4484e5\",\"isOpen\":true,\"children\":[{\"uuid\":\"bdd26d42-2467-7f75-278c-c24d987c356b\",\"isOpen\":true,\"children\":[{\"uuid\":\"71e3ec4f-c29b-98e3-5df9-578292ba837b\",\"isOpen\":true,\"children\":[\"8c470a0d-59b9-dad5-ad51-9a97f149fe37\"]},\"d48cff72-c977-f862-55e5-0b8d06295aa4\",\"4807127d-6998-8855-12e9-d1368d506171\",\"c6fd0613-39d9-a5d1-8df9-2d49a3c22f50\"]},{\"uuid\":\"2dfcb569-673b-725e-1b5a-a9968f229059\",\"isOpen\":true,\"children\":[{\"uuid\":\"9f619c3c-f6a9-60af-2173-781ff515e114\",\"isOpen\":true,\"children\":[\"8bccd2e0-fa90-eaff-a1f5-6ee671893342\"]},{\"uuid\":\"068c358d-31a3-1bf4-ce5b-033e120a2e45\",\"isOpen\":true,\"children\":[\"f863fe28-8caf-45aa-c0e0-6c993e6a827c\"]},\"3fda494e-3d4a-1f5f-e65c-111be89f7294\",\"381570ac-2b53-8b60-b798-a9c1bea68c68\"]},{\"uuid\":\"a83ec225-b559-7096-5470-eba42ddfc207\",\"isOpen\":true,\"children\":[\"13c9aad8-c89b-e329-f4e3-9d9cdda50bf1\"]},{\"uuid\":\"b90a3aa8-bf2d-6b66-658e-e6baa851b194\",\"isOpen\":true,\"children\":[\"82493279-7e88-b57f-7882-bb6f253cd8ee\"]},{\"uuid\":\"2a7d0498-4e17-e7d6-5187-8bc128100033\",\"isOpen\":true,\"children\":[\"40944db6-d0c1-e7b2-b692-8f1f3d98929e\"]},{\"uuid\":\"658858d3-b096-0d8c-ef6e-a9af26182ed2\",\"isOpen\":true,\"children\":[\"17c49d0b-a8e1-39ff-63b1-17b2481fa044\"]}]}],\"textures\":[{\"name\":\"acorn_trotter.png\",\"relative_path\":\"../../textures/entity/acorn_trotter.png\",\"folder\":\"block\",\"namespace\":\"\",\"id\":\"0\",\"group\":\"\",\"scope\":0,\"width\":32,\"height\":32,\"uv_width\":32,\"uv_height\":32,\"particle\":false,\"use_as_default\":false,\"layers_enabled\":false,\"sync_to_project\":\"\",\"file_format\":\"png\",\"render_mode\":\"default\",\"render_sides\":\"auto\",\"wrap_mode\":\"limited\",\"pbr_channel\":\"color\",\"fps\":7,\"force_translucent\":false,\"frame_time\":1,\"frame_order_type\":\"loop\",\"frame_order\":\"\",\"frame_interpolate\":false,\"visible\":true,\"internal\":true,\"saved\":true,\"uuid\":\"7bd2bb9e-4c4e-1563-deb5-2ac5f4eb5bfa\",\"source\":\"data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAAC20lEQVR4AcSXPWgUQRTH3651TLxKUMwpEZNDFIP4kUIFEdFCVBBEIhYBG6uAjYXa+VGIjRZaWCgGxUZsVEIKLQLiF0i4KBG9SCKpTs+Uoqu/Je+YnZuZjZ45A/+8N//3n/fe3e7czMQS+Ht8qi9x4fKRUuJCIFUaujS8Nzl2ZUuy/UQpBWSwAQQ+7Dp6WEz4dMpT+M27qqxbU5Biz2LZt78ocLEK/pdtWQOV8W8CHtyvZGzLGnhytRxtq7XL95Ga4Cta1kD/ju7k49QXWbW0TfD1kf91A8O37ogJTeizH2ZmxYTqYtcyU05Fti11dogLOs9lR99ORyY0Z/0bKPYUfy+PLBBtHjgpJuB8WmJ/inoDlXHezix8yULa8uTXhmkuTkVxKOiKuThNFoqpxrbpN8BEFxBPTYyJCTiXFo4YwDcB50M8OFSOQrhwcUju3n4oxwevCf69VzWpxu3y8vNPwffBzultwBdQfuXyJTLy4lO6fuFYx4zhGTeL9BGEklCMohRUMIYPzZtvLLcBirmS+XiXNsTlNhCa/C9iuQ3w8+kq5ONd2hCX28DOjSvS33A2EgXF4UOJ5xvLbYCiFKMoSbGM4Rk3i5it8XT/1qSve1kGcMTMAhQ3x7yINGNy+HDMBeQxczOGRwdikrqWFBwxgI9YwRge4CuvFo4YwFceyxgeH8TmFol/9kCn2DjU2y420Lqguq62HwJcGjiKA+c7YG63iBYSzgbsgubxW31bo/cE5TesLgiweY2rdTZg7vcqXCjbcCRzFZp++khs2Meu1xNVCcGVF855IBm4XiYmatPB3D/2+Tk3Y24+n4nWn+uVyU0FwQfvZxcJwM+IjUH9EZjnvrFnN9JzoFqNGfMaXK5ZXL24duGz9lVk+sqpTRvQT6UnHw1iTU518Da49ZhgqZmw9Tqun4g6ug5Ga/ecSYGvMDk95ew+PxrZ0JuOWi2QZ9NvIE/UTDxv7i8AAAD//0vQrtkAAAAGSURBVAMASkSUX9uh9VAAAAAASUVORK5CYII=\"}],\"animations\":[{\"uuid\":\"d1c5b67f-4b78-ffe9-0edd-60b7422021f8\",\"name\":\"idle\",\"loop\":\"loop\",\"override\":false,\"length\":3,\"snapping\":24,\"selected\":false,\"group_name\":\"\",\"scope\":0,\"anim_time_update\":\"\",\"blend_weight\":\"\",\"start_delay\":\"\",\"loop_delay\":\"\",\"animators\":{\"2dfcb569-673b-725e-1b5a-a9968f229059\":{\"name\":\"head\",\"type\":\"bone\",\"rotation_global\":false,\"quaternion_interpolation\":false,\"keyframes\":[{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"0\",\"y\":\"0\",\"z\":\"0\"}],\"uuid\":\"1a9e997b-4fb4-f1e1-62cb-c573d7fc192d\",\"time\":0,\"color\":-1,\"interpolation\":\"catmullrom\"},{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"4\",\"y\":\"0\",\"z\":\"0\"}],\"uuid\":\"e7f0aef2-556b-f038-b250-6bc841e4421f\",\"time\":1.5,\"color\":-1,\"interpolation\":\"catmullrom\"},{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"0\",\"y\":\"0\",\"z\":\"0\"}],\"uuid\":\"ab6f4f72-9bdd-b855-d8f1-a4f691997d1c\",\"time\":3,\"color\":-1,\"interpolation\":\"catmullrom\"}]},\"bdd26d42-2467-7f75-278c-c24d987c356b\":{\"name\":\"body\",\"type\":\"bone\",\"rotation_global\":false,\"quaternion_interpolation\":false,\"keyframes\":[{\"channel\":\"scale\",\"data_points\":[{\"x\":\"1\",\"y\":\"1\",\"z\":\"1\"}],\"uuid\":\"033d6b9f-6fb9-31c1-5fa1-479cd3987784\",\"time\":0,\"color\":-1,\"uniform\":false,\"interpolation\":\"catmullrom\"},{\"channel\":\"scale\",\"data_points\":[{\"x\":\"1.03\",\"y\":\"1.05\",\"z\":\"1.03\"}],\"uuid\":\"b1ed283a-6521-c219-59b4-d23270d46ddf\",\"time\":1.5,\"color\":-1,\"uniform\":false,\"interpolation\":\"catmullrom\"},{\"channel\":\"scale\",\"data_points\":[{\"x\":\"1\",\"y\":\"1\",\"z\":\"1\"}],\"uuid\":\"94c7b5d4-5469-4145-01ce-0d8c5ed06460\",\"time\":3,\"color\":-1,\"uniform\":false,\"interpolation\":\"catmullrom\"}]}}},{\"uuid\":\"a23230f9-3d8c-4f77-ab55-ce2f316ddcde\",\"name\":\"idle_2\",\"loop\":\"loop\",\"override\":false,\"length\":2.5,\"snapping\":24,\"selected\":false,\"group_name\":\"\",\"scope\":0,\"anim_time_update\":\"\",\"blend_weight\":\"\",\"start_delay\":\"\",\"loop_delay\":\"\",\"animators\":{\"2dfcb569-673b-725e-1b5a-a9968f229059\":{\"name\":\"head\",\"type\":\"bone\",\"rotation_global\":false,\"quaternion_interpolation\":false,\"keyframes\":[{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"0\",\"y\":\"0\",\"z\":\"0\"}],\"uuid\":\"e94ba142-f250-f32e-3f97-dbabe31e98ac\",\"time\":0,\"color\":-1,\"interpolation\":\"catmullrom\"},{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"0\",\"y\":\"30\",\"z\":\"0\"}],\"uuid\":\"f0414c7d-03b5-99ec-b4da-e244cf80fcf0\",\"time\":0.5,\"color\":-1,\"interpolation\":\"catmullrom\"},{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"0\",\"y\":\"30\",\"z\":\"6\"}],\"uuid\":\"7502ad14-8b5f-aa2d-b0aa-430932a6c200\",\"time\":1,\"color\":-1,\"interpolation\":\"catmullrom\"},{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"0\",\"y\":\"-25\",\"z\":\"0\"}],\"uuid\":\"a35040f9-cd2c-4ad0-081d-7884ec6a44bb\",\"time\":1.5,\"color\":-1,\"interpolation\":\"catmullrom\"},{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"0\",\"y\":\"-25\",\"z\":\"-6\"}],\"uuid\":\"f6a86295-ab09-19eb-c800-66debce37e6e\",\"time\":2,\"color\":-1,\"interpolation\":\"catmullrom\"},{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"0\",\"y\":\"0\",\"z\":\"0\"}],\"uuid\":\"7ec4912e-fd9d-b1f5-d9b6-03ba3185fc29\",\"time\":2.5,\"color\":-1,\"interpolation\":\"catmullrom\"}]},\"9f619c3c-f6a9-60af-2173-781ff515e114\":{\"name\":\"left_ear\",\"type\":\"bone\",\"rotation_global\":false,\"quaternion_interpolation\":false,\"keyframes\":[{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"0\",\"y\":\"0\",\"z\":\"0\"}],\"uuid\":\"9cff91e3-fd88-0bc4-6611-cb23f11b9766\",\"time\":0.5,\"color\":-1,\"interpolation\":\"linear\"},{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"0\",\"y\":\"0\",\"z\":\"22\"}],\"uuid\":\"479521f3-8352-d6fd-c8a2-2ff04c87840f\",\"time\":0.625,\"color\":-1,\"interpolation\":\"linear\"},{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"0\",\"y\":\"0\",\"z\":\"0\"}],\"uuid\":\"e95457fc-c914-9cf3-d878-5ad9fcdbe5ac\",\"time\":0.75,\"color\":-1,\"interpolation\":\"linear\"}]},\"068c358d-31a3-1bf4-ce5b-033e120a2e45\":{\"name\":\"right_ear\",\"type\":\"bone\",\"rotation_global\":false,\"quaternion_interpolation\":false,\"keyframes\":[{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"0\",\"y\":\"0\",\"z\":\"0\"}],\"uuid\":\"b842900d-685e-ec0e-0ed8-485b35a6452b\",\"time\":1.5,\"color\":-1,\"interpolation\":\"linear\"},{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"0\",\"y\":\"0\",\"z\":\"-22\"}],\"uuid\":\"3d3c5c89-2534-57df-f249-c757f8f1eedc\",\"time\":1.625,\"color\":-1,\"interpolation\":\"linear\"},{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"0\",\"y\":\"0\",\"z\":\"0\"}],\"uuid\":\"da427aa4-14bd-6b44-9a38-f7f82b724783\",\"time\":1.75,\"color\":-1,\"interpolation\":\"linear\"}]}}},{\"uuid\":\"650c1b8b-3645-01ee-7403-f5788e64eb57\",\"name\":\"walk\",\"loop\":\"loop\",\"override\":false,\"length\":1,\"snapping\":24,\"selected\":false,\"group_name\":\"\",\"scope\":0,\"anim_time_update\":\"\",\"blend_weight\":\"\",\"start_delay\":\"\",\"loop_delay\":\"\",\"animators\":{\"a83ec225-b559-7096-5470-eba42ddfc207\":{\"name\":\"front_left_leg\",\"type\":\"bone\",\"rotation_global\":false,\"quaternion_interpolation\":false,\"keyframes\":[{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"28\",\"y\":\"0\",\"z\":\"0\"}],\"uuid\":\"daf91a7a-bf7f-615a-7134-5832a5d8af50\",\"time\":0,\"color\":-1,\"interpolation\":\"linear\"},{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"-28\",\"y\":\"0\",\"z\":\"0\"}],\"uuid\":\"b1e237f7-b220-bdd9-e31b-b9c493298b52\",\"time\":0.5,\"color\":-1,\"interpolation\":\"linear\"},{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"28\",\"y\":\"0\",\"z\":\"0\"}],\"uuid\":\"738da4b7-0a20-29c7-7009-ff8035df7a07\",\"time\":1,\"color\":-1,\"interpolation\":\"linear\"}]},\"658858d3-b096-0d8c-ef6e-a9af26182ed2\":{\"name\":\"back_right_leg\",\"type\":\"bone\",\"rotation_global\":false,\"quaternion_interpolation\":false,\"keyframes\":[{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"28\",\"y\":\"0\",\"z\":\"0\"}],\"uuid\":\"974f067a-dd6e-8b5f-885e-e35e3f75aeb7\",\"time\":0,\"color\":-1,\"interpolation\":\"linear\"},{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"-28\",\"y\":\"0\",\"z\":\"0\"}],\"uuid\":\"b1d11004-b8b2-e0a5-7e5a-85e8d39d7051\",\"time\":0.5,\"color\":-1,\"interpolation\":\"linear\"},{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"28\",\"y\":\"0\",\"z\":\"0\"}],\"uuid\":\"ab4d00e8-c46d-56f5-0ea9-d58c2be1d0b3\",\"time\":1,\"color\":-1,\"interpolation\":\"linear\"}]},\"b90a3aa8-bf2d-6b66-658e-e6baa851b194\":{\"name\":\"front_right_leg\",\"type\":\"bone\",\"rotation_global\":false,\"quaternion_interpolation\":false,\"keyframes\":[{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"-28\",\"y\":\"0\",\"z\":\"0\"}],\"uuid\":\"d3471b09-f654-841b-471c-5b806aa8457c\",\"time\":0,\"color\":-1,\"interpolation\":\"linear\"},{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"28\",\"y\":\"0\",\"z\":\"0\"}],\"uuid\":\"2dc9c56e-7c4e-b687-8f01-ca7d73d73348\",\"time\":0.5,\"color\":-1,\"interpolation\":\"linear\"},{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"-28\",\"y\":\"0\",\"z\":\"0\"}],\"uuid\":\"1eda4af5-c3bb-d8df-bec5-c74ee83993b2\",\"time\":1,\"color\":-1,\"interpolation\":\"linear\"}]},\"2a7d0498-4e17-e7d6-5187-8bc128100033\":{\"name\":\"back_left_leg\",\"type\":\"bone\",\"rotation_global\":false,\"quaternion_interpolation\":false,\"keyframes\":[{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"-28\",\"y\":\"0\",\"z\":\"0\"}],\"uuid\":\"d65af7d9-1d83-c835-3c44-52913a7a65b0\",\"time\":0,\"color\":-1,\"interpolation\":\"linear\"},{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"28\",\"y\":\"0\",\"z\":\"0\"}],\"uuid\":\"a08eeab7-6b86-a20a-7364-2980e99a5ed1\",\"time\":0.5,\"color\":-1,\"interpolation\":\"linear\"},{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"-28\",\"y\":\"0\",\"z\":\"0\"}],\"uuid\":\"b399cad4-7917-52d9-3850-76dc235613ce\",\"time\":1,\"color\":-1,\"interpolation\":\"linear\"}]}}},{\"uuid\":\"2844246d-a487-9a9b-0701-c9d4a87e23b0\",\"name\":\"attack\",\"loop\":\"once\",\"override\":false,\"length\":0.5,\"snapping\":24,\"selected\":false,\"group_name\":\"\",\"scope\":0,\"anim_time_update\":\"\",\"blend_weight\":\"\",\"start_delay\":\"\",\"loop_delay\":\"\",\"animators\":{\"2dfcb569-673b-725e-1b5a-a9968f229059\":{\"name\":\"head\",\"type\":\"bone\",\"rotation_global\":false,\"quaternion_interpolation\":false,\"keyframes\":[{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"0\",\"y\":\"0\",\"z\":\"0\"}],\"uuid\":\"e6472d74-2d40-0d1e-b040-3d9065cebf92\",\"time\":0,\"color\":-1,\"interpolation\":\"linear\"},{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"-18\",\"y\":\"0\",\"z\":\"0\"}],\"uuid\":\"7d79ff08-05cc-553f-de5f-a8dec674cdc4\",\"time\":0.125,\"color\":-1,\"interpolation\":\"linear\"},{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"28\",\"y\":\"0\",\"z\":\"0\"}],\"uuid\":\"a8c00d5c-529d-0f22-9ab1-11678e53cb80\",\"time\":0.25,\"color\":-1,\"interpolation\":\"linear\"},{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"0\",\"y\":\"0\",\"z\":\"0\"}],\"uuid\":\"395b0c7e-98da-7e9e-f14c-225b1bef63b5\",\"time\":0.5,\"color\":-1,\"interpolation\":\"linear\"},{\"channel\":\"position\",\"data_points\":[{\"x\":\"0\",\"y\":\"0\",\"z\":\"0\"}],\"uuid\":\"f30e496d-2049-11f4-e5f8-381ce1c29571\",\"time\":0,\"color\":-1,\"interpolation\":\"linear\"},{\"channel\":\"position\",\"data_points\":[{\"x\":\"0\",\"y\":\"0\",\"z\":\"0.5\"}],\"uuid\":\"5c93a2f2-eda2-cf7b-f250-b21804935083\",\"time\":0.125,\"color\":-1,\"interpolation\":\"linear\"},{\"channel\":\"position\",\"data_points\":[{\"x\":\"0\",\"y\":\"0\",\"z\":\"-1.5\"}],\"uuid\":\"b932451e-a77c-722a-833e-3beb783f9eec\",\"time\":0.25,\"color\":-1,\"interpolation\":\"linear\"},{\"channel\":\"position\",\"data_points\":[{\"x\":\"0\",\"y\":\"0\",\"z\":\"0\"}],\"uuid\":\"0ef0658d-0da8-fbfb-4117-8e225a5d2b2c\",\"time\":0.5,\"color\":-1,\"interpolation\":\"linear\"},{\"channel\":\"scale\",\"data_points\":[{\"x\":\"1\",\"y\":\"1\",\"z\":\"1\"}],\"uuid\":\"1ba5541a-3e07-7605-8671-ffbacdb1fcb7\",\"time\":0.125,\"color\":-1,\"uniform\":false,\"interpolation\":\"linear\"},{\"channel\":\"scale\",\"data_points\":[{\"x\":\"1.3\",\"y\":\"1.3\",\"z\":\"1.3\"}],\"uuid\":\"9913e3d4-9139-c090-8ff7-9dea41cd7842\",\"time\":0.25,\"color\":-1,\"uniform\":false,\"interpolation\":\"linear\"},{\"channel\":\"scale\",\"data_points\":[{\"x\":\"1\",\"y\":\"1\",\"z\":\"1\"}],\"uuid\":\"0e5839c3-0a26-4d05-7335-bf9d4ad4b14b\",\"time\":0.5,\"color\":-1,\"uniform\":false,\"interpolation\":\"linear\"}]},\"bdd26d42-2467-7f75-278c-c24d987c356b\":{\"name\":\"body\",\"type\":\"bone\",\"rotation_global\":false,\"quaternion_interpolation\":false,\"keyframes\":[{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"0\",\"y\":\"0\",\"z\":\"0\"}],\"uuid\":\"2e0ed764-a9c3-eb5b-21a0-e63aac645594\",\"time\":0,\"color\":-1,\"interpolation\":\"linear\"},{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"-6\",\"y\":\"0\",\"z\":\"0\"}],\"uuid\":\"874fd6eb-7afb-736b-77c9-5c90c15adfe4\",\"time\":0.125,\"color\":-1,\"interpolation\":\"linear\"},{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"8\",\"y\":\"0\",\"z\":\"0\"}],\"uuid\":\"90e1f323-7d77-b5bd-24d5-16cf7d9d7266\",\"time\":0.25,\"color\":-1,\"interpolation\":\"linear\"},{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"0\",\"y\":\"0\",\"z\":\"0\"}],\"uuid\":\"fc31e1c3-4f72-de36-2973-28d1ed4728c7\",\"time\":0.5,\"color\":-1,\"interpolation\":\"linear\"}]}}},{\"uuid\":\"ba51e15f-4df6-c338-c242-01dc5adf98c0\",\"name\":\"hurt\",\"loop\":\"once\",\"override\":false,\"length\":0.375,\"snapping\":24,\"selected\":false,\"group_name\":\"\",\"scope\":0,\"anim_time_update\":\"\",\"blend_weight\":\"\",\"start_delay\":\"\",\"loop_delay\":\"\",\"animators\":{\"9a791187-d749-7b49-9666-ec3bae4484e5\":{\"name\":\"root\",\"type\":\"bone\",\"rotation_global\":false,\"quaternion_interpolation\":false,\"keyframes\":[{\"channel\":\"position\",\"data_points\":[{\"x\":\"0\",\"y\":\"0\",\"z\":\"0\"}],\"uuid\":\"450aa063-1ba8-f947-72ba-201a0b89196e\",\"time\":0,\"color\":-1,\"interpolation\":\"linear\"},{\"channel\":\"position\",\"data_points\":[{\"x\":\"0\",\"y\":\"1.5\",\"z\":\"1.5\"}],\"uuid\":\"09844d08-75f1-7a4f-8ac7-dc9511dc9809\",\"time\":0.125,\"color\":-1,\"interpolation\":\"linear\"},{\"channel\":\"position\",\"data_points\":[{\"x\":\"0\",\"y\":\"0\",\"z\":\"0\"}],\"uuid\":\"912246f4-9ac3-a97f-444b-6b559c76aa6c\",\"time\":0.375,\"color\":-1,\"interpolation\":\"linear\"}]},\"2dfcb569-673b-725e-1b5a-a9968f229059\":{\"name\":\"head\",\"type\":\"bone\",\"rotation_global\":false,\"quaternion_interpolation\":false,\"keyframes\":[{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"0\",\"y\":\"0\",\"z\":\"0\"}],\"uuid\":\"a3fba797-2942-86a8-8773-d84c79b0fb92\",\"time\":0,\"color\":-1,\"interpolation\":\"linear\"},{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"-16\",\"y\":\"0\",\"z\":\"10\"}],\"uuid\":\"407ca685-8ce5-fdf2-258e-3231fef08caf\",\"time\":0.125,\"color\":-1,\"interpolation\":\"linear\"},{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"0\",\"y\":\"0\",\"z\":\"0\"}],\"uuid\":\"e18a4f5a-d462-36ac-1b1f-5ae1c7ab5c2a\",\"time\":0.375,\"color\":-1,\"interpolation\":\"linear\"}]}}},{\"uuid\":\"3910ba74-e83a-68e4-6d55-831903dfa70a\",\"name\":\"death\",\"loop\":\"hold\",\"override\":false,\"length\":1,\"snapping\":24,\"selected\":false,\"group_name\":\"\",\"scope\":0,\"anim_time_update\":\"\",\"blend_weight\":\"\",\"start_delay\":\"\",\"loop_delay\":\"\",\"animators\":{\"bdd26d42-2467-7f75-278c-c24d987c356b\":{\"name\":\"body\",\"type\":\"bone\",\"rotation_global\":false,\"quaternion_interpolation\":false,\"keyframes\":[{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"0\",\"y\":\"0\",\"z\":\"0\"}],\"uuid\":\"7a8394e9-ba69-adbd-0ded-d0113fe73b2c\",\"time\":0.25,\"color\":-1,\"interpolation\":\"linear\"},{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"0\",\"y\":\"0\",\"z\":\"8\"}],\"uuid\":\"e8894450-6305-1564-4f33-bab112337858\",\"time\":0.625,\"color\":-1,\"interpolation\":\"linear\"},{\"channel\":\"position\",\"data_points\":[{\"x\":\"0\",\"y\":\"0\",\"z\":\"0\"}],\"uuid\":\"10da02e7-7d14-edd4-25bb-762bbae0f628\",\"time\":0,\"color\":-1,\"interpolation\":\"linear\"},{\"channel\":\"position\",\"data_points\":[{\"x\":\"0\",\"y\":\"0.5\",\"z\":\"0\"}],\"uuid\":\"1d1b3510-2234-8dfd-b59d-3a7994587eed\",\"time\":0.25,\"color\":-1,\"interpolation\":\"linear\"},{\"channel\":\"position\",\"data_points\":[{\"x\":\"0\",\"y\":\"-1.5\",\"z\":\"0\"}],\"uuid\":\"4be04656-43cf-76e8-e7d2-2bff6ffde379\",\"time\":0.625,\"color\":-1,\"interpolation\":\"linear\"},{\"channel\":\"scale\",\"data_points\":[{\"x\":\"1\",\"y\":\"1\",\"z\":\"1\"}],\"uuid\":\"df933fe7-b9ab-89f9-89f2-dafbfaeb8a84\",\"time\":0.625,\"color\":-1,\"uniform\":false,\"interpolation\":\"linear\"},{\"channel\":\"scale\",\"data_points\":[{\"x\":\"1.1\",\"y\":\"0.8\",\"z\":\"1.1\"}],\"uuid\":\"533ec6f8-87cf-ccb6-0e2b-c9bc056a65b9\",\"time\":0.75,\"color\":-1,\"uniform\":false,\"interpolation\":\"linear\"},{\"channel\":\"scale\",\"data_points\":[{\"x\":\"1.05\",\"y\":\"0.9\",\"z\":\"1.05\"}],\"uuid\":\"3e44aed3-b8ba-13dd-9393-346d7613f4bb\",\"time\":1,\"color\":-1,\"uniform\":false,\"interpolation\":\"linear\"}]},\"2dfcb569-673b-725e-1b5a-a9968f229059\":{\"name\":\"head\",\"type\":\"bone\",\"rotation_global\":false,\"quaternion_interpolation\":false,\"keyframes\":[{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"0\",\"y\":\"0\",\"z\":\"0\"}],\"uuid\":\"034b29cc-83ad-874f-161d-4365d732878d\",\"time\":0,\"color\":-1,\"interpolation\":\"linear\"},{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"-12\",\"y\":\"0\",\"z\":\"0\"}],\"uuid\":\"cbd8c8a6-fd4a-2acb-5919-642bc7cf668d\",\"time\":0.25,\"color\":-1,\"interpolation\":\"linear\"},{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"22\",\"y\":\"0\",\"z\":\"-12\"}],\"uuid\":\"726767c7-14fb-03ab-93e7-429c52962593\",\"time\":0.75,\"color\":-1,\"interpolation\":\"linear\"},{\"channel\":\"position\",\"data_points\":[{\"x\":\"0\",\"y\":\"0\",\"z\":\"0\"}],\"uuid\":\"95b430bf-2a46-1b10-e9ea-1000fb52132e\",\"time\":0,\"color\":-1,\"interpolation\":\"linear\"},{\"channel\":\"position\",\"data_points\":[{\"x\":\"0\",\"y\":\"0.5\",\"z\":\"0\"}],\"uuid\":\"64b43eac-62fe-7589-6647-f134e8b1f254\",\"time\":0.25,\"color\":-1,\"interpolation\":\"linear\"},{\"channel\":\"position\",\"data_points\":[{\"x\":\"0\",\"y\":\"-1.5\",\"z\":\"0\"}],\"uuid\":\"3a162380-9fef-afe3-b988-c9858d7ecb61\",\"time\":0.625,\"color\":-1,\"interpolation\":\"linear\"}]},\"a83ec225-b559-7096-5470-eba42ddfc207\":{\"name\":\"front_left_leg\",\"type\":\"bone\",\"rotation_global\":false,\"quaternion_interpolation\":false,\"keyframes\":[{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"0\",\"y\":\"0\",\"z\":\"0\"}],\"uuid\":\"78dcedaf-8d5e-f921-4b55-868ce414f9ef\",\"time\":0.25,\"color\":-1,\"interpolation\":\"linear\"},{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"0\",\"y\":\"0\",\"z\":\"85\"}],\"uuid\":\"44b186bf-33fb-f13a-770d-f37b282f10d0\",\"time\":0.625,\"color\":-1,\"interpolation\":\"linear\"},{\"channel\":\"position\",\"data_points\":[{\"x\":\"0\",\"y\":\"0\",\"z\":\"0\"}],\"uuid\":\"a1ba4161-3c4f-ce13-4b03-a3f878bb2b26\",\"time\":0.25,\"color\":-1,\"interpolation\":\"linear\"},{\"channel\":\"position\",\"data_points\":[{\"x\":\"0\",\"y\":\"-2\",\"z\":\"0\"}],\"uuid\":\"3d9786b1-90cf-72c9-4816-1d19a0117e52\",\"time\":0.625,\"color\":-1,\"interpolation\":\"linear\"}]},\"2a7d0498-4e17-e7d6-5187-8bc128100033\":{\"name\":\"back_left_leg\",\"type\":\"bone\",\"rotation_global\":false,\"quaternion_interpolation\":false,\"keyframes\":[{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"0\",\"y\":\"0\",\"z\":\"0\"}],\"uuid\":\"c6b38534-7c63-fc18-d3de-8aa6f685d19c\",\"time\":0.25,\"color\":-1,\"interpolation\":\"linear\"},{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"0\",\"y\":\"0\",\"z\":\"85\"}],\"uuid\":\"d12e5edb-770c-88ea-9c83-04015e186402\",\"time\":0.625,\"color\":-1,\"interpolation\":\"linear\"},{\"channel\":\"position\",\"data_points\":[{\"x\":\"0\",\"y\":\"0\",\"z\":\"0\"}],\"uuid\":\"2e691614-089f-8f07-41ed-6b5f94912c19\",\"time\":0.25,\"color\":-1,\"interpolation\":\"linear\"},{\"channel\":\"position\",\"data_points\":[{\"x\":\"0\",\"y\":\"-2\",\"z\":\"0\"}],\"uuid\":\"98e3e325-4e6f-4f39-d769-cba9a7a2a76f\",\"time\":0.625,\"color\":-1,\"interpolation\":\"linear\"}]},\"b90a3aa8-bf2d-6b66-658e-e6baa851b194\":{\"name\":\"front_right_leg\",\"type\":\"bone\",\"rotation_global\":false,\"quaternion_interpolation\":false,\"keyframes\":[{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"0\",\"y\":\"0\",\"z\":\"0\"}],\"uuid\":\"45e4ac0f-3b0c-8423-907f-5cb84c74cff7\",\"time\":0.25,\"color\":-1,\"interpolation\":\"linear\"},{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"0\",\"y\":\"0\",\"z\":\"-85\"}],\"uuid\":\"6d887f7c-1161-7244-77cc-94011866a519\",\"time\":0.625,\"color\":-1,\"interpolation\":\"linear\"},{\"channel\":\"position\",\"data_points\":[{\"x\":\"0\",\"y\":\"0\",\"z\":\"0\"}],\"uuid\":\"c6439400-8fa6-59b4-c737-aa3de9f58605\",\"time\":0.25,\"color\":-1,\"interpolation\":\"linear\"},{\"channel\":\"position\",\"data_points\":[{\"x\":\"0\",\"y\":\"-2\",\"z\":\"0\"}],\"uuid\":\"2b3521ec-0183-38c1-b423-330d648e9174\",\"time\":0.625,\"color\":-1,\"interpolation\":\"linear\"}]},\"658858d3-b096-0d8c-ef6e-a9af26182ed2\":{\"name\":\"back_right_leg\",\"type\":\"bone\",\"rotation_global\":false,\"quaternion_interpolation\":false,\"keyframes\":[{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"0\",\"y\":\"0\",\"z\":\"0\"}],\"uuid\":\"38dc9f4e-7422-2544-00af-9c95e283b6b9\",\"time\":0.25,\"color\":-1,\"interpolation\":\"linear\"},{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"0\",\"y\":\"0\",\"z\":\"-85\"}],\"uuid\":\"f7dc3f64-7e06-65c2-3d56-a862eb3e54fd\",\"time\":0.625,\"color\":-1,\"interpolation\":\"linear\"},{\"channel\":\"position\",\"data_points\":[{\"x\":\"0\",\"y\":\"0\",\"z\":\"0\"}],\"uuid\":\"0f03fd72-a8fb-6ea4-4c10-0af48a90a071\",\"time\":0.25,\"color\":-1,\"interpolation\":\"linear\"},{\"channel\":\"position\",\"data_points\":[{\"x\":\"0\",\"y\":\"-2\",\"z\":\"0\"}],\"uuid\":\"a68248ff-e21f-c792-a22f-251f0d3bed37\",\"time\":0.625,\"color\":-1,\"interpolation\":\"linear\"}]},\"71e3ec4f-c29b-98e3-5df9-578292ba837b\":{\"name\":\"tail\",\"type\":\"bone\",\"rotation_global\":false,\"quaternion_interpolation\":false,\"keyframes\":[{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"0\",\"y\":\"0\",\"z\":\"0\"}],\"uuid\":\"805b960d-2dc3-29f3-5cb2-1ace9bed4c1e\",\"time\":0.25,\"color\":-1,\"interpolation\":\"linear\"},{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"-45\",\"y\":\"0\",\"z\":\"0\"}],\"uuid\":\"3508ba41-4126-6d8b-315c-d32e0bb8b912\",\"time\":0.75,\"color\":-1,\"interpolation\":\"linear\"}]}}},{\"uuid\":\"37a5d134-b11c-98a2-d5e4-d6f85cbdab97\",\"name\":\"sit\",\"loop\":\"hold\",\"override\":false,\"length\":0.5,\"snapping\":24,\"selected\":false,\"group_name\":\"\",\"scope\":0,\"anim_time_update\":\"\",\"blend_weight\":\"\",\"start_delay\":\"\",\"loop_delay\":\"\",\"animators\":{\"bdd26d42-2467-7f75-278c-c24d987c356b\":{\"name\":\"body\",\"type\":\"bone\",\"rotation_global\":false,\"quaternion_interpolation\":false,\"keyframes\":[{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"0\",\"y\":\"0\",\"z\":\"0\"}],\"uuid\":\"b86da6ba-2dec-bb97-7b5a-7fdb8e030af9\",\"time\":0,\"color\":-1,\"interpolation\":\"linear\"},{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"-20\",\"y\":\"0\",\"z\":\"0\"}],\"uuid\":\"54c32862-1320-6748-4041-36e4dd60e441\",\"time\":0.375,\"color\":-1,\"interpolation\":\"linear\"},{\"channel\":\"position\",\"data_points\":[{\"x\":\"0\",\"y\":\"0\",\"z\":\"0\"}],\"uuid\":\"624213c6-ae23-67e6-8ee0-e38cd7899190\",\"time\":0,\"color\":-1,\"interpolation\":\"linear\"},{\"channel\":\"position\",\"data_points\":[{\"x\":\"0\",\"y\":\"-1\",\"z\":\"0\"}],\"uuid\":\"c31e8336-af84-1ba8-4494-d3de4f93ae1f\",\"time\":0.375,\"color\":-1,\"interpolation\":\"linear\"}]},\"2dfcb569-673b-725e-1b5a-a9968f229059\":{\"name\":\"head\",\"type\":\"bone\",\"rotation_global\":false,\"quaternion_interpolation\":false,\"keyframes\":[{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"0\",\"y\":\"0\",\"z\":\"0\"}],\"uuid\":\"f6387c61-e80a-81ce-6e53-c63fc22410ae\",\"time\":0,\"color\":-1,\"interpolation\":\"linear\"},{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"-8\",\"y\":\"0\",\"z\":\"0\"}],\"uuid\":\"5494fa8e-059b-8cee-df4d-787c3164894a\",\"time\":0.375,\"color\":-1,\"interpolation\":\"linear\"}]},\"2a7d0498-4e17-e7d6-5187-8bc128100033\":{\"name\":\"back_left_leg\",\"type\":\"bone\",\"rotation_global\":false,\"quaternion_interpolation\":false,\"keyframes\":[{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"0\",\"y\":\"0\",\"z\":\"0\"}],\"uuid\":\"a3bd3616-7d2b-4246-b053-3047c9ec23bf\",\"time\":0,\"color\":-1,\"interpolation\":\"linear\"},{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"-80\",\"y\":\"0\",\"z\":\"0\"}],\"uuid\":\"94bf2b4e-ea93-5812-bfcf-5e6be1597686\",\"time\":0.375,\"color\":-1,\"interpolation\":\"linear\"},{\"channel\":\"position\",\"data_points\":[{\"x\":\"0\",\"y\":\"0\",\"z\":\"0\"}],\"uuid\":\"a0e2a08b-1cb5-776c-35a2-6581a564c16c\",\"time\":0,\"color\":-1,\"interpolation\":\"linear\"},{\"channel\":\"position\",\"data_points\":[{\"x\":\"0\",\"y\":\"-2\",\"z\":\"0\"}],\"uuid\":\"ae668c84-435e-9fbb-3aa6-d55ba87f7572\",\"time\":0.375,\"color\":-1,\"interpolation\":\"linear\"}]},\"658858d3-b096-0d8c-ef6e-a9af26182ed2\":{\"name\":\"back_right_leg\",\"type\":\"bone\",\"rotation_global\":false,\"quaternion_interpolation\":false,\"keyframes\":[{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"0\",\"y\":\"0\",\"z\":\"0\"}],\"uuid\":\"c5497a1d-c12f-0987-9b00-c1a4fb5c3496\",\"time\":0,\"color\":-1,\"interpolation\":\"linear\"},{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"-80\",\"y\":\"0\",\"z\":\"0\"}],\"uuid\":\"f57a32f7-e399-1007-47ac-6c1a79e222fd\",\"time\":0.375,\"color\":-1,\"interpolation\":\"linear\"},{\"channel\":\"position\",\"data_points\":[{\"x\":\"0\",\"y\":\"0\",\"z\":\"0\"}],\"uuid\":\"eec61724-f211-f047-27dc-696965d3c862\",\"time\":0,\"color\":-1,\"interpolation\":\"linear\"},{\"channel\":\"position\",\"data_points\":[{\"x\":\"0\",\"y\":\"-2\",\"z\":\"0\"}],\"uuid\":\"be3e7f3d-1980-afc0-350a-ab0d2ce4eeab\",\"time\":0.375,\"color\":-1,\"interpolation\":\"linear\"}]}}},{\"uuid\":\"10a92a5a-5cb7-b711-6838-387d5ead6b3b\",\"name\":\"shoulder\",\"loop\":\"loop\",\"override\":false,\"length\":2,\"snapping\":24,\"selected\":false,\"group_name\":\"\",\"scope\":0,\"anim_time_update\":\"\",\"blend_weight\":\"\",\"start_delay\":\"\",\"loop_delay\":\"\",\"animators\":{\"bdd26d42-2467-7f75-278c-c24d987c356b\":{\"name\":\"body\",\"type\":\"bone\",\"rotation_global\":false,\"quaternion_interpolation\":false,\"keyframes\":[{\"channel\":\"position\",\"data_points\":[{\"x\":\"0\",\"y\":\"-1\",\"z\":\"0\"}],\"uuid\":\"9f39a272-fb90-9e1e-f06c-7c34d2ca025c\",\"time\":0,\"color\":-1,\"interpolation\":\"linear\"}]},\"2dfcb569-673b-725e-1b5a-a9968f229059\":{\"name\":\"head\",\"type\":\"bone\",\"rotation_global\":false,\"quaternion_interpolation\":false,\"keyframes\":[{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"0\",\"y\":\"0\",\"z\":\"-7\"}],\"uuid\":\"52179016-896c-db6d-f7eb-297c46bdee5b\",\"time\":0,\"color\":-1,\"interpolation\":\"catmullrom\"},{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"0\",\"y\":\"0\",\"z\":\"7\"}],\"uuid\":\"6e58cdd2-b4a5-1041-85a2-ec5bd5ec44a2\",\"time\":1,\"color\":-1,\"interpolation\":\"catmullrom\"},{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"0\",\"y\":\"0\",\"z\":\"-7\"}],\"uuid\":\"5f81b1aa-8186-25e8-c87e-254ce608bf6a\",\"time\":2,\"color\":-1,\"interpolation\":\"catmullrom\"},{\"channel\":\"position\",\"data_points\":[{\"x\":\"0\",\"y\":\"-1\",\"z\":\"0\"}],\"uuid\":\"5a722605-1280-9151-e488-dc2ddb553183\",\"time\":0,\"color\":-1,\"interpolation\":\"linear\"}]},\"a83ec225-b559-7096-5470-eba42ddfc207\":{\"name\":\"front_left_leg\",\"type\":\"bone\",\"rotation_global\":false,\"quaternion_interpolation\":false,\"keyframes\":[{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"-80\",\"y\":\"0\",\"z\":\"0\"}],\"uuid\":\"be7fceb5-850a-b774-484b-b2229a2dae67\",\"time\":0,\"color\":-1,\"interpolation\":\"linear\"},{\"channel\":\"position\",\"data_points\":[{\"x\":\"0\",\"y\":\"-2\",\"z\":\"0\"}],\"uuid\":\"bd43b870-2414-6597-f7da-80bb30c4554d\",\"time\":0,\"color\":-1,\"interpolation\":\"linear\"}]},\"b90a3aa8-bf2d-6b66-658e-e6baa851b194\":{\"name\":\"front_right_leg\",\"type\":\"bone\",\"rotation_global\":false,\"quaternion_interpolation\":false,\"keyframes\":[{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"-80\",\"y\":\"0\",\"z\":\"0\"}],\"uuid\":\"40a4e4a1-69f7-7a25-db58-76e81bbd4f6e\",\"time\":0,\"color\":-1,\"interpolation\":\"linear\"},{\"channel\":\"position\",\"data_points\":[{\"x\":\"0\",\"y\":\"-2\",\"z\":\"0\"}],\"uuid\":\"616e0669-cc24-9635-a7dc-cdd2ea604ff8\",\"time\":0,\"color\":-1,\"interpolation\":\"linear\"}]},\"2a7d0498-4e17-e7d6-5187-8bc128100033\":{\"name\":\"back_left_leg\",\"type\":\"bone\",\"rotation_global\":false,\"quaternion_interpolation\":false,\"keyframes\":[{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"-80\",\"y\":\"0\",\"z\":\"0\"}],\"uuid\":\"cf72cca2-1f92-7a0d-db5d-372775f51cb8\",\"time\":0,\"color\":-1,\"interpolation\":\"linear\"},{\"channel\":\"position\",\"data_points\":[{\"x\":\"0\",\"y\":\"-2\",\"z\":\"0\"}],\"uuid\":\"1f280915-10a6-22a3-1e69-5114f58afe63\",\"time\":0,\"color\":-1,\"interpolation\":\"linear\"}]},\"658858d3-b096-0d8c-ef6e-a9af26182ed2\":{\"name\":\"back_right_leg\",\"type\":\"bone\",\"rotation_global\":false,\"quaternion_interpolation\":false,\"keyframes\":[{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"-80\",\"y\":\"0\",\"z\":\"0\"}],\"uuid\":\"f988e439-6bda-4f8e-1fd2-4bc89bf646e0\",\"time\":0,\"color\":-1,\"interpolation\":\"linear\"},{\"channel\":\"position\",\"data_points\":[{\"x\":\"0\",\"y\":\"-2\",\"z\":\"0\"}],\"uuid\":\"d4ff6132-9f36-bb46-429a-cd7e478d08e0\",\"time\":0,\"color\":-1,\"interpolation\":\"linear\"}]}}}]}";

/***/ },

/***/ 9437
(module) {

"use strict";
module.exports = "{\"meta\":{\"format_version\":\"5.0\",\"model_format\":\"eme_entity\",\"box_uv\":true},\"name\":\"coral_drifter\",\"credit\":\"Markus Bordihn\",\"model_identifier\":\"coral_drifter_converted\",\"visible_box\":[1,1,0],\"variable_placeholders\":\"\",\"multi_file_ruleset\":\"\",\"variable_placeholder_buttons\":[],\"timeline_setups\":[],\"unhandled_root_fields\":{},\"resolution\":{\"width\":32,\"height\":32},\"elements\":[{\"name\":\"body_main\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[-2.5,2,-6],\"to\":[2.5,6,1],\"autouv\":1,\"color\":8,\"origin\":[0,4,0],\"faces\":{\"north\":{\"uv\":[7,7,12,11],\"texture\":0},\"east\":{\"uv\":[0,7,7,11],\"texture\":0},\"south\":{\"uv\":[19,7,24,11],\"texture\":0},\"west\":{\"uv\":[12,7,19,11],\"texture\":0},\"up\":{\"uv\":[12,7,7,0],\"texture\":0},\"down\":{\"uv\":[17,0,12,7],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"888a7e21-b044-07e1-29ba-4ad3a9f80f20\"},{\"name\":\"head_snout\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[-2,2.5,-8],\"to\":[2,5.5,-6],\"autouv\":1,\"color\":6,\"origin\":[0,4,-6],\"uv_offset\":[16,11],\"faces\":{\"north\":{\"uv\":[18,13,22,16],\"texture\":0},\"east\":{\"uv\":[16,13,18,16],\"texture\":0},\"south\":{\"uv\":[24,13,28,16],\"texture\":0},\"west\":{\"uv\":[22,13,24,16],\"texture\":0},\"up\":{\"uv\":[22,13,18,11],\"texture\":0},\"down\":{\"uv\":[26,11,22,13],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"3133e0cb-e84e-d9b1-df79-54a8c8e44b13\"},{\"name\":\"belly_plate\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[-1.5,1.5,-4.5],\"to\":[1.5,2.5,0.5],\"autouv\":1,\"color\":7,\"origin\":[0,2,-2],\"uv_offset\":[0,11],\"faces\":{\"north\":{\"uv\":[5,16,8,17],\"texture\":0},\"east\":{\"uv\":[0,16,5,17],\"texture\":0},\"south\":{\"uv\":[13,16,16,17],\"texture\":0},\"west\":{\"uv\":[8,16,13,17],\"texture\":0},\"up\":{\"uv\":[8,16,5,11],\"texture\":0},\"down\":{\"uv\":[11,11,8,16],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"597b23c5-a93b-1ef4-3a3a-1b9eaaf6fec4\"},{\"name\":\"left_fin\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[2.5,3,-4],\"to\":[5.5,4,-1],\"autouv\":1,\"color\":0,\"mirror_uv\":true,\"rotation\":[0,0,15],\"origin\":[2.5,3.5,-2.5],\"uv_offset\":[16,16],\"faces\":{\"north\":{\"uv\":[22,19,19,20],\"texture\":0},\"east\":{\"uv\":[25,19,22,20],\"texture\":0},\"south\":{\"uv\":[28,19,25,20],\"texture\":0},\"west\":{\"uv\":[19,19,16,20],\"texture\":0},\"up\":{\"uv\":[19,19,22,16],\"texture\":0},\"down\":{\"uv\":[22,16,25,19],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"aa9a5b33-2e67-2b6d-73aa-c4f341c706eb\"},{\"name\":\"right_fin\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[-5.5,3,-4],\"to\":[-2.5,4,-1],\"autouv\":1,\"color\":8,\"rotation\":[0,0,-15],\"origin\":[-2.5,3.5,-2.5],\"uv_offset\":[16,16],\"faces\":{\"north\":{\"uv\":[19,19,22,20],\"texture\":0},\"east\":{\"uv\":[16,19,19,20],\"texture\":0},\"south\":{\"uv\":[25,19,28,20],\"texture\":0},\"west\":{\"uv\":[22,19,25,20],\"texture\":0},\"up\":{\"uv\":[22,19,19,16],\"texture\":0},\"down\":{\"uv\":[25,16,22,19],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"5211e832-b340-dc7f-b894-c68915b297cb\"},{\"name\":\"top_fin\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[-0.5,4.5,-3.75],\"to\":[0.5,7.5,-0.75],\"autouv\":1,\"color\":3,\"rotation\":[45,0,0],\"origin\":[0,4.5,-1.75],\"uv_offset\":[10,20],\"faces\":{\"north\":{\"uv\":[13,23,14,26],\"texture\":0},\"east\":{\"uv\":[10,23,13,26],\"texture\":0},\"south\":{\"uv\":[17,23,18,26],\"texture\":0},\"west\":{\"uv\":[14,23,17,26],\"texture\":0},\"up\":{\"uv\":[14,23,13,20],\"texture\":0},\"down\":{\"uv\":[15,20,14,23],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"b94b8125-b2bc-a011-3445-fbad2c879a8d\"},{\"name\":\"tail_stem\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[-1,3,1],\"to\":[1,5,4],\"autouv\":1,\"color\":8,\"origin\":[0,4,1],\"uv_offset\":[0,17],\"faces\":{\"north\":{\"uv\":[3,20,5,22],\"texture\":0},\"east\":{\"uv\":[0,20,3,22],\"texture\":0},\"south\":{\"uv\":[8,20,10,22],\"texture\":0},\"west\":{\"uv\":[5,20,8,22],\"texture\":0},\"up\":{\"uv\":[5,20,3,17],\"texture\":0},\"down\":{\"uv\":[7,17,5,20],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"77018462-35df-ff50-9930-21a005b096da\"},{\"name\":\"tail_fin_upper\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[-0.5,4.3,3.075],\"to\":[0.5,7.3,6.075],\"autouv\":1,\"color\":8,\"inflate\":0.01,\"rotation\":[45,0,0],\"origin\":[0,4.8,3.075],\"uv_offset\":[18,20],\"faces\":{\"north\":{\"uv\":[21,23,22,26],\"texture\":0},\"east\":{\"uv\":[18,23,21,26],\"texture\":0},\"south\":{\"uv\":[25,23,26,26],\"texture\":0},\"west\":{\"uv\":[22,23,25,26],\"texture\":0},\"up\":{\"uv\":[22,23,21,20],\"texture\":0},\"down\":{\"uv\":[23,20,22,23],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"da632c27-e5b9-85bb-c0b0-07d0ad101cc5\"},{\"name\":\"tail_fin_lower\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[-0.5,2.325,4.525],\"to\":[0.5,5.325,7.525],\"autouv\":1,\"color\":4,\"rotation\":[45,0,0],\"origin\":[0,4.825,4.525],\"uv_offset\":[0,22],\"faces\":{\"north\":{\"uv\":[3,25,4,28],\"texture\":0},\"east\":{\"uv\":[0,25,3,28],\"texture\":0},\"south\":{\"uv\":[7,25,8,28],\"texture\":0},\"west\":{\"uv\":[4,25,7,28],\"texture\":0},\"up\":{\"uv\":[4,25,3,22],\"texture\":0},\"down\":{\"uv\":[5,22,4,25],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"5d18bb3d-6d3f-0ff3-138c-5cbc4f25924d\"}],\"groups\":[{\"name\":\"root\",\"uuid\":\"18f79feb-7bc4-566b-d34e-3cd2e4e010d0\",\"export\":true,\"locked\":false,\"scope\":0,\"selected\":false,\"visibility\":true,\"_static\":{\"properties\":{},\"temp_data\":{}},\"origin\":[0,0,0],\"rotation\":[0,0,0],\"color\":0,\"children\":[],\"reset\":false,\"shade\":true,\"mirror_uv\":false,\"autouv\":0,\"isOpen\":false,\"primary_selected\":false},{\"name\":\"body\",\"uuid\":\"6a2d3580-2692-d8f9-1520-41f738d0fdc9\",\"export\":true,\"locked\":false,\"scope\":0,\"selected\":false,\"visibility\":true,\"_static\":{\"properties\":{},\"temp_data\":{}},\"origin\":[0,4,0],\"rotation\":[0,0,0],\"color\":0,\"children\":[],\"reset\":false,\"shade\":true,\"mirror_uv\":false,\"autouv\":0,\"isOpen\":false,\"primary_selected\":false},{\"name\":\"tail\",\"uuid\":\"c72b4a03-30c3-4f56-c711-9fddb57c2ad0\",\"export\":true,\"locked\":false,\"scope\":0,\"selected\":false,\"visibility\":true,\"_static\":{\"properties\":{},\"temp_data\":{}},\"origin\":[0,4,1],\"rotation\":[0,0,0],\"color\":0,\"children\":[],\"reset\":false,\"shade\":true,\"mirror_uv\":false,\"autouv\":0,\"isOpen\":false,\"primary_selected\":false}],\"outliner\":[{\"uuid\":\"18f79feb-7bc4-566b-d34e-3cd2e4e010d0\",\"isOpen\":false,\"children\":[{\"uuid\":\"6a2d3580-2692-d8f9-1520-41f738d0fdc9\",\"isOpen\":false,\"children\":[\"888a7e21-b044-07e1-29ba-4ad3a9f80f20\",\"3133e0cb-e84e-d9b1-df79-54a8c8e44b13\",\"597b23c5-a93b-1ef4-3a3a-1b9eaaf6fec4\",\"aa9a5b33-2e67-2b6d-73aa-c4f341c706eb\",\"5211e832-b340-dc7f-b894-c68915b297cb\",\"b94b8125-b2bc-a011-3445-fbad2c879a8d\",{\"uuid\":\"c72b4a03-30c3-4f56-c711-9fddb57c2ad0\",\"isOpen\":false,\"children\":[\"77018462-35df-ff50-9930-21a005b096da\",\"da632c27-e5b9-85bb-c0b0-07d0ad101cc5\",\"5d18bb3d-6d3f-0ff3-138c-5cbc4f25924d\"]}]}]}],\"textures\":[{\"name\":\"coral_drifter.png\",\"relative_path\":\"../../textures/entity/coral_drifter.png\",\"folder\":\"block\",\"namespace\":\"\",\"id\":\"2\",\"group\":\"\",\"scope\":0,\"width\":32,\"height\":32,\"uv_width\":32,\"uv_height\":32,\"particle\":false,\"use_as_default\":false,\"layers_enabled\":false,\"sync_to_project\":\"\",\"file_format\":\"png\",\"render_mode\":\"default\",\"render_sides\":\"auto\",\"wrap_mode\":\"limited\",\"pbr_channel\":\"color\",\"fps\":7,\"force_translucent\":false,\"frame_time\":1,\"frame_order_type\":\"loop\",\"frame_order\":\"\",\"frame_interpolate\":false,\"visible\":true,\"internal\":true,\"saved\":true,\"uuid\":\"1e078356-ffe9-6bf7-79f6-e71442112e34\",\"source\":\"data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAACfElEQVR4AeyWP2hUQRDG9x6Hh4ZgYqwUAlqlsLCyklgJFhYBUwha2oqFvYW9gtiJWGkneEWKgE28yk7BxkokoIUYohyXGJGc+S18y7y93benXFDEg9/tzOw3++b2373KNXzaR+eHc8s3Avhw4PjCUOA3DFHsaiygmD0BQbGA3W/bTkzgeSND/C/g75+BnfdvnNAC7u5sOaHY77YVxyjHuIPa/Omzy0NBvDSGX4KLDx87y+yFK04cXDjjhGJWi0289KBcvy8g10m8PXPECfwS0tKWtPT7AlauXXWWzdUnTvRfrjqhmNViE2cwGLzqOYFfovrxeb0Vk0uKddZXjjYnLTH2AWCn8DOQ6rjbWwvhjduLwZ60kS3gU397rGfx66AkRgOxrqGArVib9dc/vnMwNTPtABuUMHX6nAP5ts0W8OjypaCbu9ULdsqYP3bSweBL3wE2SDt4/cKBfNtWTEtM1TnkhBVLp3cB2tRGtDnYTZraKUAM7GD4/uHtyAlhMOICveBSOn/nvnet7QOZr+wSZPSNYe6E5zeve421fSDzVStAV25q+jP5jmVZ6vaGtE0a+iHWhD3AH4g6OydO+X87EoAHqI+W90RaYEm6S4u1pSLOEtAXQ58lzEDb3PnYVpSyKSwV/9VY2ISbKw9a4c7fs23l/EI78Ne1Z9ZN2uyBZEcUDDMQxUdcph3sL8cHxMQFPsinxU8xdgEbT++1eDu2g+Db2dARlIZ9IDvXhk3IRiMBqFjYRJYp9lkqYuR1Ds9i1iBeC0SOn4G48ti3OTxQ2Hh37ySA+mjxAdtqre0L4PJg0wh8K9pPO5wCqkyxnw9nbD8DGH+Kf7+A0sz+BAAA//8A7ns9AAAABklEQVQDAM969FDakQ31AAAAAElFTkSuQmCC\"}],\"animations\":[{\"uuid\":\"53d9fac3-f890-4357-9627-a86e5213efa3\",\"name\":\"idle\",\"loop\":\"loop\",\"override\":false,\"length\":4,\"snapping\":24,\"selected\":false,\"group_name\":\"\",\"scope\":0,\"anim_time_update\":\"\",\"blend_weight\":\"\",\"start_delay\":\"\",\"loop_delay\":\"\",\"animators\":{\"c72b4a03-30c3-4f56-c711-9fddb57c2ad0\":{\"name\":\"tail\",\"type\":\"bone\",\"rotation_global\":false,\"quaternion_interpolation\":false,\"keyframes\":[{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"0\",\"y\":\"-10\",\"z\":\"0\"}],\"uuid\":\"e95f1534-7c00-6981-8845-e92d64a4ec59\",\"time\":0,\"color\":-1,\"interpolation\":\"linear\"},{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"0\",\"y\":\"10\",\"z\":\"0\"}],\"uuid\":\"7309e223-b8c4-493a-02af-58a240f6f0ca\",\"time\":2,\"color\":-1,\"interpolation\":\"linear\"},{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"0\",\"y\":\"-10\",\"z\":\"0\"}],\"uuid\":\"788e3eba-ed7f-272b-22f0-a14aa43942af\",\"time\":4,\"color\":-1,\"interpolation\":\"linear\"}]},\"6a2d3580-2692-d8f9-1520-41f738d0fdc9\":{\"name\":\"body\",\"type\":\"bone\",\"rotation_global\":false,\"quaternion_interpolation\":false,\"keyframes\":[{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"0\",\"y\":\"0\",\"z\":\"-2\"}],\"uuid\":\"bad16db9-95e6-7045-407e-2603a8f02e58\",\"time\":0,\"color\":-1,\"interpolation\":\"linear\"},{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"0\",\"y\":\"0\",\"z\":\"2\"}],\"uuid\":\"c2af0c59-dea3-95ec-c8ab-c9a1b1fc56be\",\"time\":2,\"color\":-1,\"interpolation\":\"linear\"},{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"0\",\"y\":\"0\",\"z\":\"-2\"}],\"uuid\":\"5cd8bfc5-2b89-f140-a2cc-07280ddd2d54\",\"time\":4,\"color\":-1,\"interpolation\":\"linear\"}]}}},{\"uuid\":\"85151ee9-ebe7-4cd2-9baf-d24ce6cb7f16\",\"name\":\"swim\",\"loop\":\"loop\",\"override\":false,\"length\":1,\"snapping\":24,\"selected\":false,\"group_name\":\"\",\"scope\":0,\"anim_time_update\":\"\",\"blend_weight\":\"\",\"start_delay\":\"\",\"loop_delay\":\"\",\"animators\":{\"c72b4a03-30c3-4f56-c711-9fddb57c2ad0\":{\"name\":\"tail\",\"type\":\"bone\",\"rotation_global\":false,\"quaternion_interpolation\":false,\"keyframes\":[{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"0\",\"y\":\"-25\",\"z\":\"0\"}],\"uuid\":\"81bf51fa-1b30-3fae-26cc-14e1de73534f\",\"time\":0,\"color\":-1,\"interpolation\":\"linear\"},{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"0\",\"y\":\"25\",\"z\":\"0\"}],\"uuid\":\"40c2a58e-c116-df02-70c6-be27bd55a480\",\"time\":0.5,\"color\":-1,\"interpolation\":\"linear\"},{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"0\",\"y\":\"-25\",\"z\":\"0\"}],\"uuid\":\"911b3e2d-6249-21ae-198b-625b65362216\",\"time\":1,\"color\":-1,\"interpolation\":\"linear\"}]},\"6a2d3580-2692-d8f9-1520-41f738d0fdc9\":{\"name\":\"body\",\"type\":\"bone\",\"rotation_global\":false,\"quaternion_interpolation\":false,\"keyframes\":[{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"0\",\"y\":\"4\",\"z\":\"0\"}],\"uuid\":\"2e6fcfe0-c8b3-a82e-3cdd-483768fa9f72\",\"time\":0,\"color\":-1,\"interpolation\":\"linear\"},{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"0\",\"y\":\"-4\",\"z\":\"0\"}],\"uuid\":\"d458e8b1-734a-4e3f-2779-c6ebc92c260f\",\"time\":0.5,\"color\":-1,\"interpolation\":\"linear\"},{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"0\",\"y\":\"4\",\"z\":\"0\"}],\"uuid\":\"68e45f56-3188-bb96-e08f-46382dc71b6e\",\"time\":1,\"color\":-1,\"interpolation\":\"linear\"}]}}}]}";

/***/ },

/***/ 268
(module) {

"use strict";
module.exports = "{\"meta\":{\"format_version\":\"5.0\",\"model_format\":\"eme_entity\",\"box_uv\":true},\"name\":\"dawn_sparrow\",\"credit\":\"Markus Bordihn\",\"model_identifier\":\"dawn_sparrow\",\"visible_box\":[1,1,0],\"variable_placeholders\":\"\",\"multi_file_ruleset\":\"\",\"variable_placeholder_buttons\":[],\"timeline_setups\":[],\"unhandled_root_fields\":{},\"resolution\":{\"width\":32,\"height\":32},\"elements\":[{\"name\":\"body_main\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[-2,4.5,-1.5],\"to\":[2,9,3.5],\"autouv\":1,\"color\":2,\"origin\":[0,6,0],\"faces\":{\"north\":{\"uv\":[5,5,9,9],\"texture\":0},\"east\":{\"uv\":[0,5,5,9],\"texture\":0},\"south\":{\"uv\":[14,5,18,9],\"texture\":0},\"west\":{\"uv\":[9,5,14,9],\"texture\":0},\"up\":{\"uv\":[9,5,5,0],\"texture\":0},\"down\":{\"uv\":[13,0,9,5],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"5d775c6a-2904-1cb5-f6f1-28ee6c54a6d9\"},{\"name\":\"breast\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[-1.5,4.75,-2.5],\"to\":[1.5,7.75,-1],\"autouv\":1,\"color\":5,\"origin\":[0,6,-1.5],\"uv_offset\":[18,5],\"faces\":{\"north\":{\"uv\":[19,6,22,9],\"texture\":0},\"east\":{\"uv\":[18,6,19,9],\"texture\":0},\"south\":{\"uv\":[23,6,26,9],\"texture\":0},\"west\":{\"uv\":[22,6,23,9],\"texture\":0},\"up\":{\"uv\":[22,6,19,5],\"texture\":0},\"down\":{\"uv\":[25,5,22,6],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"7fefb6da-2fee-5f12-4293-d099c9f71215\"},{\"name\":\"left_leg\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[0.6,0,0],\"to\":[1.6,3.5,1],\"autouv\":1,\"color\":8,\"origin\":[0.85,1.5,0.25],\"uv_offset\":[16,19],\"faces\":{\"north\":{\"uv\":[17,20,18,23],\"texture\":0},\"east\":{\"uv\":[16,20,17,23],\"texture\":0},\"south\":{\"uv\":[19,20,20,23],\"texture\":0},\"west\":{\"uv\":[18,20,19,23],\"texture\":0},\"up\":{\"uv\":[18,20,17,19],\"texture\":0},\"down\":{\"uv\":[19,19,18,20],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"672690d2-1610-b314-9973-211365895429\"},{\"name\":\"right_leg\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[-1.6,0,0],\"to\":[-0.6,3.5,1],\"autouv\":1,\"color\":2,\"origin\":[-1.35,1.5,0.25],\"uv_offset\":[16,19],\"faces\":{\"north\":{\"uv\":[17,20,18,23],\"texture\":0},\"east\":{\"uv\":[16,20,17,23],\"texture\":0},\"south\":{\"uv\":[19,20,20,23],\"texture\":0},\"west\":{\"uv\":[18,20,19,23],\"texture\":0},\"up\":{\"uv\":[18,20,17,19],\"texture\":0},\"down\":{\"uv\":[19,19,18,20],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"12fdb2fa-3b1c-dac3-b102-5a6c15a16c25\"},{\"name\":\"head_main\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[-1.75,8.5,-3.5],\"to\":[1.75,12.5,-0.5],\"autouv\":1,\"color\":6,\"origin\":[0,9.5,-1],\"uv_offset\":[0,9],\"faces\":{\"north\":{\"uv\":[3,12,6,16],\"texture\":0},\"east\":{\"uv\":[0,12,3,16],\"texture\":0},\"south\":{\"uv\":[9,12,12,16],\"texture\":0},\"west\":{\"uv\":[6,12,9,16],\"texture\":0},\"up\":{\"uv\":[6,12,3,9],\"texture\":0},\"down\":{\"uv\":[9,9,6,12],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"afae637a-0158-0ee5-51a3-b6dcbc248e16\"},{\"name\":\"beak\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[-0.75,9.25,-5],\"to\":[0.75,10.25,-3],\"autouv\":1,\"color\":1,\"origin\":[0,9.75,-3.5],\"uv_offset\":[10,19],\"faces\":{\"north\":{\"uv\":[12,21,13,22],\"texture\":0},\"east\":{\"uv\":[10,21,12,22],\"texture\":0},\"south\":{\"uv\":[15,21,16,22],\"texture\":0},\"west\":{\"uv\":[13,21,15,22],\"texture\":0},\"up\":{\"uv\":[13,21,12,19],\"texture\":0},\"down\":{\"uv\":[14,19,13,21],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"97bc804b-03dc-7db4-ff2f-9fae6f6d7b70\"},{\"name\":\"left_wing_main\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[1,5.75,-0.5],\"to\":[6,9.75,0.5],\"autouv\":1,\"color\":3,\"mirror_uv\":true,\"rotation\":[-90,0,10],\"origin\":[2,8,0.5],\"uv_offset\":[12,14],\"faces\":{\"north\":{\"uv\":[18,15,13,19],\"texture\":0},\"east\":{\"uv\":[19,15,18,19],\"texture\":0},\"south\":{\"uv\":[24,15,19,19],\"texture\":0},\"west\":{\"uv\":[13,15,12,19],\"texture\":0},\"up\":{\"uv\":[13,15,18,14],\"texture\":0},\"down\":{\"uv\":[18,14,23,15],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"cd3d394e-267e-c3f0-af64-570d1f671a4e\"},{\"name\":\"right_wing_main\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[-6,5.75,-0.5],\"to\":[-1,9.75,0.5],\"autouv\":1,\"color\":8,\"rotation\":[-90,0,-10],\"origin\":[-2,8,0.5],\"uv_offset\":[12,14],\"faces\":{\"north\":{\"uv\":[13,15,18,19],\"texture\":0},\"east\":{\"uv\":[12,15,13,19],\"texture\":0},\"south\":{\"uv\":[19,15,24,19],\"texture\":0},\"west\":{\"uv\":[18,15,19,19],\"texture\":0},\"up\":{\"uv\":[18,15,13,14],\"texture\":0},\"down\":{\"uv\":[23,14,18,15],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"d5c61346-f531-00f1-9747-bf06e5366414\"},{\"name\":\"tail_base\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[-1.5,5.5,3.25],\"to\":[1.5,6.5,7.25],\"autouv\":1,\"color\":4,\"rotation\":[20,0,0],\"origin\":[0,6,3.25],\"uv_offset\":[12,9],\"faces\":{\"north\":{\"uv\":[16,13,19,14],\"texture\":0},\"east\":{\"uv\":[12,13,16,14],\"texture\":0},\"south\":{\"uv\":[23,13,26,14],\"texture\":0},\"west\":{\"uv\":[19,13,23,14],\"texture\":0},\"up\":{\"uv\":[19,13,16,9],\"texture\":0},\"down\":{\"uv\":[22,9,19,13],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"976dd684-ebe1-1127-84c7-45c1131e7493\"},{\"name\":\"tail_left_feather\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[0.15,3.8,6.8],\"to\":[1.15,5.8,9.8],\"autouv\":1,\"color\":6,\"rotation\":[-45,0,-70],\"origin\":[0.65,4.6,6.8],\"uv_offset\":[18,0],\"faces\":{\"north\":{\"uv\":[21,3,22,5],\"texture\":0},\"east\":{\"uv\":[18,3,21,5],\"texture\":0},\"south\":{\"uv\":[25,3,26,5],\"texture\":0},\"west\":{\"uv\":[22,3,25,5],\"texture\":0},\"up\":{\"uv\":[22,3,21,0],\"texture\":0},\"down\":{\"uv\":[23,0,22,3],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"582e04a6-6243-bcae-03c9-c9e794d8711a\"},{\"name\":\"tail_right_feather\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[-1.15,3.8,6.8],\"to\":[-0.15,5.8,9.8],\"autouv\":1,\"color\":1,\"rotation\":[-45,0,70],\"origin\":[-0.65,4.6,6.8],\"uv_offset\":[18,0],\"faces\":{\"north\":{\"uv\":[21,3,22,5],\"texture\":0},\"east\":{\"uv\":[18,3,21,5],\"texture\":0},\"south\":{\"uv\":[25,3,26,5],\"texture\":0},\"west\":{\"uv\":[22,3,25,5],\"texture\":0},\"up\":{\"uv\":[22,3,21,0],\"texture\":0},\"down\":{\"uv\":[23,0,22,3],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"1b30c10e-c981-db5b-1563-858b4eb2af49\"},{\"name\":\"body_sub\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[-1,3,-0.5],\"to\":[1,4.5,2.5],\"autouv\":1,\"color\":2,\"origin\":[0,1.5,0],\"uv_offset\":[0,16],\"faces\":{\"north\":{\"uv\":[3,19,5,20],\"texture\":0},\"east\":{\"uv\":[0,19,3,20],\"texture\":0},\"south\":{\"uv\":[8,19,10,20],\"texture\":0},\"west\":{\"uv\":[5,19,8,20],\"texture\":0},\"up\":{\"uv\":[5,19,3,16],\"texture\":0},\"down\":{\"uv\":[7,16,5,19],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"eb168a67-4214-7ea6-fbdc-5ec70dd2d05b\"},{\"name\":\"right_leg\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[-1.6,0,-1],\"to\":[-0.6,1,0],\"autouv\":0,\"color\":2,\"origin\":[-1.35,1.5,-0.75],\"uv_offset\":[16,21],\"faces\":{\"north\":{\"uv\":[17,22,18,23],\"texture\":0},\"east\":{\"uv\":[16,22,17,23],\"texture\":0},\"south\":{\"uv\":[19,22,20,23],\"texture\":0},\"west\":{\"uv\":[18,22,19,23],\"texture\":0},\"up\":{\"uv\":[18,22,17,21],\"texture\":0},\"down\":{\"uv\":[19,21,18,22],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"6eaf9578-4d4f-6525-4112-3388858c0236\"},{\"name\":\"left_leg\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[0.6,0,-1],\"to\":[1.6,1,0],\"autouv\":0,\"color\":8,\"origin\":[0.85,1.5,-0.75],\"uv_offset\":[16,21],\"faces\":{\"north\":{\"uv\":[17,22,18,23],\"texture\":0},\"east\":{\"uv\":[16,22,17,23],\"texture\":0},\"south\":{\"uv\":[19,22,20,23],\"texture\":0},\"west\":{\"uv\":[18,22,19,23],\"texture\":0},\"up\":{\"uv\":[18,22,17,21],\"texture\":0},\"down\":{\"uv\":[19,21,18,22],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"55cbb674-815c-cfef-b699-d06124bb3782\"}],\"groups\":[{\"name\":\"root\",\"uuid\":\"2f8f614e-23ce-d660-6051-c9bc38262140\",\"export\":true,\"locked\":false,\"scope\":0,\"selected\":false,\"visibility\":true,\"_static\":{\"properties\":{},\"temp_data\":{}},\"origin\":[0,0,0],\"rotation\":[0,0,0],\"color\":0,\"children\":[],\"reset\":false,\"shade\":true,\"mirror_uv\":false,\"autouv\":0,\"isOpen\":false,\"primary_selected\":false},{\"name\":\"body\",\"uuid\":\"8063e69b-82e0-e343-b55a-71595ea66cb0\",\"export\":true,\"locked\":false,\"scope\":0,\"selected\":false,\"visibility\":true,\"_static\":{\"properties\":{},\"temp_data\":{}},\"origin\":[0,6,0],\"rotation\":[0,0,0],\"color\":0,\"children\":[],\"reset\":false,\"shade\":true,\"mirror_uv\":false,\"autouv\":0,\"isOpen\":false,\"primary_selected\":false},{\"name\":\"head\",\"uuid\":\"94fd1f9c-93e4-217b-2cc5-ae033260d58c\",\"export\":true,\"locked\":false,\"scope\":0,\"selected\":false,\"visibility\":true,\"_static\":{\"properties\":{},\"temp_data\":{}},\"origin\":[0,9,-0.5],\"rotation\":[0,0,0],\"color\":0,\"children\":[],\"reset\":false,\"shade\":true,\"mirror_uv\":false,\"autouv\":0,\"isOpen\":false,\"primary_selected\":false},{\"name\":\"left_wing\",\"uuid\":\"ef181d3b-27c1-204a-fdcd-11cbd2fa4a73\",\"export\":true,\"locked\":false,\"scope\":0,\"selected\":false,\"visibility\":true,\"_static\":{\"properties\":{},\"temp_data\":{}},\"origin\":[2,7.5,1],\"rotation\":[0,0,0],\"color\":0,\"children\":[],\"reset\":false,\"shade\":true,\"mirror_uv\":false,\"autouv\":0,\"isOpen\":false,\"primary_selected\":false},{\"name\":\"right_wing\",\"uuid\":\"da8f2619-9e3c-4b10-104c-0e86e616911b\",\"export\":true,\"locked\":false,\"scope\":0,\"selected\":false,\"visibility\":true,\"_static\":{\"properties\":{},\"temp_data\":{}},\"origin\":[-2,7.5,1],\"rotation\":[0,0,0],\"color\":0,\"children\":[],\"reset\":false,\"shade\":true,\"mirror_uv\":false,\"autouv\":0,\"isOpen\":false,\"primary_selected\":false},{\"name\":\"tail\",\"uuid\":\"6351b4fa-41ca-e44f-5c58-ae4452c7a4a9\",\"export\":true,\"locked\":false,\"scope\":0,\"selected\":false,\"visibility\":true,\"_static\":{\"properties\":{},\"temp_data\":{}},\"origin\":[0,6,3.5],\"rotation\":[0,0,0],\"color\":0,\"children\":[],\"reset\":false,\"shade\":true,\"mirror_uv\":false,\"autouv\":0,\"isOpen\":false,\"primary_selected\":false},{\"name\":\"left_leg\",\"uuid\":\"517f6c2a-b744-8e44-dde1-0a92b1029682\",\"export\":true,\"locked\":false,\"scope\":0,\"selected\":false,\"visibility\":true,\"_static\":{\"properties\":{},\"temp_data\":{}},\"origin\":[1.1,3.125,0.5],\"rotation\":[0,0,0],\"color\":0,\"children\":[],\"reset\":false,\"shade\":true,\"mirror_uv\":false,\"autouv\":0,\"isOpen\":false,\"primary_selected\":false},{\"name\":\"right_leg\",\"uuid\":\"1ea783b4-ad9a-1834-c4a0-e1729dba1fd1\",\"export\":true,\"locked\":false,\"scope\":0,\"selected\":false,\"visibility\":true,\"_static\":{\"properties\":{},\"temp_data\":{}},\"origin\":[-1.1,3.125,0.5],\"rotation\":[0,0,0],\"color\":0,\"children\":[],\"reset\":false,\"shade\":true,\"mirror_uv\":false,\"autouv\":0,\"isOpen\":false,\"primary_selected\":false}],\"outliner\":[{\"uuid\":\"2f8f614e-23ce-d660-6051-c9bc38262140\",\"isOpen\":false,\"children\":[{\"uuid\":\"94fd1f9c-93e4-217b-2cc5-ae033260d58c\",\"isOpen\":false,\"children\":[\"afae637a-0158-0ee5-51a3-b6dcbc248e16\",\"97bc804b-03dc-7db4-ff2f-9fae6f6d7b70\"]},{\"uuid\":\"8063e69b-82e0-e343-b55a-71595ea66cb0\",\"isOpen\":false,\"children\":[\"5d775c6a-2904-1cb5-f6f1-28ee6c54a6d9\",\"eb168a67-4214-7ea6-fbdc-5ec70dd2d05b\",\"7fefb6da-2fee-5f12-4293-d099c9f71215\"]},{\"uuid\":\"6351b4fa-41ca-e44f-5c58-ae4452c7a4a9\",\"isOpen\":false,\"children\":[\"976dd684-ebe1-1127-84c7-45c1131e7493\",\"582e04a6-6243-bcae-03c9-c9e794d8711a\",\"1b30c10e-c981-db5b-1563-858b4eb2af49\"]},{\"uuid\":\"1ea783b4-ad9a-1834-c4a0-e1729dba1fd1\",\"isOpen\":false,\"children\":[\"12fdb2fa-3b1c-dac3-b102-5a6c15a16c25\",\"6eaf9578-4d4f-6525-4112-3388858c0236\"]},{\"uuid\":\"517f6c2a-b744-8e44-dde1-0a92b1029682\",\"isOpen\":false,\"children\":[\"672690d2-1610-b314-9973-211365895429\",\"55cbb674-815c-cfef-b699-d06124bb3782\"]},{\"uuid\":\"ef181d3b-27c1-204a-fdcd-11cbd2fa4a73\",\"isOpen\":false,\"children\":[\"cd3d394e-267e-c3f0-af64-570d1f671a4e\"]},{\"uuid\":\"da8f2619-9e3c-4b10-104c-0e86e616911b\",\"isOpen\":false,\"children\":[\"d5c61346-f531-00f1-9747-bf06e5366414\"]}]}],\"textures\":[{\"name\":\"dawn_sparrow.png\",\"relative_path\":\"../../textures/entity/dawn_sparrow.png\",\"folder\":\"block\",\"namespace\":\"\",\"id\":\"2\",\"group\":\"\",\"scope\":0,\"width\":32,\"height\":32,\"uv_width\":32,\"uv_height\":32,\"particle\":false,\"use_as_default\":false,\"layers_enabled\":false,\"sync_to_project\":\"\",\"file_format\":\"png\",\"render_mode\":\"default\",\"render_sides\":\"auto\",\"wrap_mode\":\"limited\",\"pbr_channel\":\"color\",\"fps\":7,\"force_translucent\":false,\"frame_time\":1,\"frame_order_type\":\"loop\",\"frame_order\":\"\",\"frame_interpolate\":false,\"visible\":true,\"internal\":true,\"saved\":true,\"uuid\":\"41da5220-c397-3988-f32b-564a24a749ee\",\"source\":\"data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAACz0lEQVR4AeyVT0gUYRTA30xQEtEhrMOilkuZlwRtMQgTi4i8hEWUeOkPRRYhgRHlwSCkLgnRpagIMoiIyIhOISEmHUKM6pAUVIdFImwPKab9YfI38IZvtm92p1o7Kfz2/f++t2/euK5Y/o40rvVMSpYt8UwsJSEXudtqK7yQM8KwNkBu9eqEAPps4kYdPjE5LRAVL5Q/soHxmQYg7kWMXaFm+MOYqI3EZ8PaQH11uVSULfVBP39gk5jYDqpZUSy5sNXgc81lQ7/dsdO6PAPP34tCXjYPnr1xWjZXiQ1iXGYjmMCJrlO2eMiXnbO3bZ8ASTRellonCr7j1x4L5H0EevDU9x/U+SQ3NPhSPzRGruoaM2VlTZ1p+vq9G2d8aftw05/Hpe1wh8/Yl69Bzrsn/YGOQszMo67r9EUBdHJgZHgQEWLHns6QbRouz0chcKvvpQCjU5rP3nU0J1uy7clEsT/qXa3n5E5PryCpSX/KOApn2wh2gODCoiJRsP8HoQb+9sKWQy1B6cfMRKDHUVz+ZzfXV3kwOJL2a5B1lSUCNTPvNzmKn5DjY3JqKkf095DLyLnw0sMBeZseFXQkNjpxs4xXysSMobMTSHJo+ljTeg+Jz4bLJQTWrEzKqpKEfHMWyPLScsHGDzShsFRMBbZUlQqvGFuODeqjjoW9cP+pv8DYNtxs53xvWkD9NGgS9W345tDaflAud1/1/y1H5erZSJdvpLQ3pQQIgPpNib+QhCbArx8U8oJ8Z4UauPLolUC+okLGXbZVyT5Y/UiNde5eLMCCXe974dQ2HnVe78/Iza0Z4VFh4ycOWhclQzvAAVHoAdXJRQJqj58U/+c7lRBRXWNxZOgR5CoY6k55P3sb/MvIw9bJDI2KAP4/JXYDqfYhZ972/gBspmVebOpxG4ndQNSBG3vEMYnKi/L/cwNRB8f1zzUwN4G5Ccz6BPK9jr8AAAD//5W3lV8AAAAGSURBVAMA6WOoUFoxd7AAAAAASUVORK5CYII=\"}],\"animations\":[{\"uuid\":\"204e7e0a-5a83-4ee1-9fcf-bbed55088c47\",\"name\":\"idle\",\"loop\":\"loop\",\"override\":false,\"length\":3,\"snapping\":24,\"selected\":false,\"group_name\":\"\",\"scope\":0,\"anim_time_update\":\"\",\"blend_weight\":\"\",\"start_delay\":\"\",\"loop_delay\":\"\",\"animators\":{\"94fd1f9c-93e4-217b-2cc5-ae033260d58c\":{\"name\":\"head\",\"type\":\"bone\",\"rotation_global\":false,\"quaternion_interpolation\":false,\"keyframes\":[{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"0\",\"y\":\"0\",\"z\":\"0\"}],\"uuid\":\"66ea2d3d-9090-fe17-f6d0-ecdabf5ad6fb\",\"time\":0,\"color\":-1,\"interpolation\":\"linear\"},{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"0\",\"y\":\"12\",\"z\":\"0\"}],\"uuid\":\"eb734202-7815-e84d-da38-b81fe4e8e897\",\"time\":0.8,\"color\":-1,\"interpolation\":\"linear\"},{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"0\",\"y\":\"-8\",\"z\":\"0\"}],\"uuid\":\"d5576e13-b84d-5d85-351d-27b7a8ed519d\",\"time\":1.8,\"color\":-1,\"interpolation\":\"linear\"},{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"0\",\"y\":\"0\",\"z\":\"0\"}],\"uuid\":\"91b750c6-a900-d09a-c387-b4bf87bd0a6e\",\"time\":3,\"color\":-1,\"interpolation\":\"linear\"}]},\"6351b4fa-41ca-e44f-5c58-ae4452c7a4a9\":{\"name\":\"tail\",\"type\":\"bone\",\"rotation_global\":false,\"quaternion_interpolation\":false,\"keyframes\":[{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"0\",\"y\":\"0\",\"z\":\"0\"}],\"uuid\":\"e1d13081-26ac-359d-c531-4f0d9c908840\",\"time\":0,\"color\":-1,\"interpolation\":\"linear\"},{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"-8\",\"y\":\"0\",\"z\":\"0\"}],\"uuid\":\"c2875379-4823-49ff-b067-ab231aa76236\",\"time\":1.5,\"color\":-1,\"interpolation\":\"linear\"},{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"0\",\"y\":\"0\",\"z\":\"0\"}],\"uuid\":\"93f442ee-f46d-cc96-e6eb-c70c89b840b9\",\"time\":3,\"color\":-1,\"interpolation\":\"linear\"}]}}},{\"uuid\":\"d8a7f3e1-f2e8-46f3-a161-b26401a2179e\",\"name\":\"fly\",\"loop\":\"loop\",\"override\":false,\"length\":0.6,\"snapping\":24,\"selected\":false,\"group_name\":\"\",\"scope\":0,\"anim_time_update\":\"\",\"blend_weight\":\"\",\"start_delay\":\"\",\"loop_delay\":\"\",\"animators\":{\"ef181d3b-27c1-204a-fdcd-11cbd2fa4a73\":{\"name\":\"left_wing\",\"type\":\"bone\",\"rotation_global\":false,\"quaternion_interpolation\":false,\"keyframes\":[{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"0\",\"y\":\"0\",\"z\":\"55\"}],\"uuid\":\"acd5189a-243b-7dec-d3e4-09c1eafca672\",\"time\":0,\"color\":-1,\"interpolation\":\"linear\"},{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"0\",\"y\":\"0\",\"z\":\"-35\"}],\"uuid\":\"f7469acc-bafe-d38b-ef81-76ae8438da87\",\"time\":0.3,\"color\":-1,\"interpolation\":\"linear\"},{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"0\",\"y\":\"0\",\"z\":\"55\"}],\"uuid\":\"93380b8e-a757-3767-45b0-d5e7875aed66\",\"time\":0.6,\"color\":-1,\"interpolation\":\"linear\"}]},\"da8f2619-9e3c-4b10-104c-0e86e616911b\":{\"name\":\"right_wing\",\"type\":\"bone\",\"rotation_global\":false,\"quaternion_interpolation\":false,\"keyframes\":[{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"0\",\"y\":\"0\",\"z\":\"-55\"}],\"uuid\":\"74f155ff-5159-a288-efd2-7e72b507cc7c\",\"time\":0,\"color\":-1,\"interpolation\":\"linear\"},{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"0\",\"y\":\"0\",\"z\":\"35\"}],\"uuid\":\"1dd7e9b5-92ae-7a10-8a51-3cc2afc30f4c\",\"time\":0.3,\"color\":-1,\"interpolation\":\"linear\"},{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"0\",\"y\":\"0\",\"z\":\"-55\"}],\"uuid\":\"a3b7c0a1-f6c1-3e8c-f1cb-e820244fe739\",\"time\":0.6,\"color\":-1,\"interpolation\":\"linear\"}]},\"8063e69b-82e0-e343-b55a-71595ea66cb0\":{\"name\":\"body\",\"type\":\"bone\",\"rotation_global\":false,\"quaternion_interpolation\":false,\"keyframes\":[{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"-5\",\"y\":\"0\",\"z\":\"0\"}],\"uuid\":\"2cbfb3a5-aba8-1ef3-f2b8-51b45da734c1\",\"time\":0,\"color\":-1,\"interpolation\":\"linear\"}]},\"6351b4fa-41ca-e44f-5c58-ae4452c7a4a9\":{\"name\":\"tail\",\"type\":\"bone\",\"rotation_global\":false,\"quaternion_interpolation\":false,\"keyframes\":[{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"8\",\"y\":\"0\",\"z\":\"0\"}],\"uuid\":\"554a70ae-ebdb-2a5e-641c-9bafe62523df\",\"time\":0,\"color\":-1,\"interpolation\":\"linear\"}]}}}]}";

/***/ },

/***/ 1216
(module) {

"use strict";
module.exports = "{\"meta\":{\"format_version\":\"5.0\",\"model_format\":\"eme_entity\",\"box_uv\":true},\"name\":\"dust_skitter\",\"credit\":\"Markus Bordihn\",\"model_identifier\":\"dust_skitter\",\"visible_box\":[1,1,0],\"resolution\":{\"width\":32,\"height\":32},\"elements\":[{\"name\":\"body\",\"box_uv\":true,\"from\":[-3,2,-4],\"to\":[3,6,4],\"autouv\":1,\"color\":6,\"origin\":[0,3,0],\"faces\":{\"north\":{\"uv\":[8,8,14,12],\"texture\":0},\"east\":{\"uv\":[0,8,8,12],\"texture\":0},\"south\":{\"uv\":[22,8,28,12],\"texture\":0},\"west\":{\"uv\":[14,8,22,12],\"texture\":0},\"up\":{\"uv\":[14,8,8,0],\"texture\":0},\"down\":{\"uv\":[20,0,14,8],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"c0c6db85-b36d-4ab4-a113-d797439f5276\"},{\"name\":\"head\",\"box_uv\":true,\"from\":[-2.5,3.5,-7],\"to\":[2.5,6.5,-4],\"autouv\":1,\"color\":5,\"origin\":[0,5,-4],\"uv_offset\":[0,12],\"faces\":{\"north\":{\"uv\":[3,15,8,18],\"texture\":0},\"east\":{\"uv\":[0,15,3,18],\"texture\":0},\"south\":{\"uv\":[11,15,16,18],\"texture\":0},\"west\":{\"uv\":[8,15,11,18],\"texture\":0},\"up\":{\"uv\":[8,15,3,12],\"texture\":0},\"down\":{\"uv\":[13,12,8,15],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"fe476c5d-9ccb-4057-a928-7381cebeed87\"},{\"name\":\"front_left_leg\",\"box_uv\":true,\"from\":[3,0,-3.5],\"to\":[4,3,-2.5],\"autouv\":1,\"color\":8,\"origin\":[2,3,-3],\"uv_offset\":[0,18],\"faces\":{\"north\":{\"uv\":[1,19,2,22],\"texture\":0},\"east\":{\"uv\":[0,19,1,22],\"texture\":0},\"south\":{\"uv\":[3,19,4,22],\"texture\":0},\"west\":{\"uv\":[2,19,3,22],\"texture\":0},\"up\":{\"uv\":[2,19,1,18],\"texture\":0},\"down\":{\"uv\":[3,18,2,19],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"b372b027-14f5-4aec-a735-b08fee2d2487\"},{\"name\":\"front_right_leg\",\"box_uv\":true,\"from\":[-4,0,-3.5],\"to\":[-3,3,-2.5],\"autouv\":1,\"color\":8,\"origin\":[-3,3,0],\"uv_offset\":[0,18],\"faces\":{\"north\":{\"uv\":[1,19,2,22],\"texture\":0},\"east\":{\"uv\":[0,19,1,22],\"texture\":0},\"south\":{\"uv\":[3,19,4,22],\"texture\":0},\"west\":{\"uv\":[2,19,3,22],\"texture\":0},\"up\":{\"uv\":[2,19,1,18],\"texture\":0},\"down\":{\"uv\":[3,18,2,19],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"51799c45-de68-46de-a90d-ef1ddb1647bc\"},{\"name\":\"middle_front_left_leg\",\"box_uv\":true,\"from\":[3,0,-1.5],\"to\":[4,3,-0.5],\"autouv\":1,\"color\":1,\"origin\":[2,3,-1],\"uv_offset\":[0,18],\"faces\":{\"north\":{\"uv\":[1,19,2,22],\"texture\":0},\"east\":{\"uv\":[0,19,1,22],\"texture\":0},\"south\":{\"uv\":[3,19,4,22],\"texture\":0},\"west\":{\"uv\":[2,19,3,22],\"texture\":0},\"up\":{\"uv\":[2,19,1,18],\"texture\":0},\"down\":{\"uv\":[3,18,2,19],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"c2b379e9-60cd-4ad0-a579-f3b641e72636\"},{\"name\":\"middle_front_right_leg\",\"box_uv\":true,\"from\":[-4,0,-1.5],\"to\":[-3,3,-0.5],\"autouv\":1,\"color\":9,\"origin\":[-3,3,0],\"uv_offset\":[0,18],\"faces\":{\"north\":{\"uv\":[1,19,2,22],\"texture\":0},\"east\":{\"uv\":[0,19,1,22],\"texture\":0},\"south\":{\"uv\":[3,19,4,22],\"texture\":0},\"west\":{\"uv\":[2,19,3,22],\"texture\":0},\"up\":{\"uv\":[2,19,1,18],\"texture\":0},\"down\":{\"uv\":[3,18,2,19],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"3b8d195e-a158-41ba-a38b-80ee1e0c168a\"},{\"name\":\"middle_back_left_leg\",\"box_uv\":true,\"from\":[3,0,0.5],\"to\":[4,3,1.5],\"autouv\":1,\"color\":4,\"origin\":[2,3,1],\"uv_offset\":[0,18],\"faces\":{\"north\":{\"uv\":[1,19,2,22],\"texture\":0},\"east\":{\"uv\":[0,19,1,22],\"texture\":0},\"south\":{\"uv\":[3,19,4,22],\"texture\":0},\"west\":{\"uv\":[2,19,3,22],\"texture\":0},\"up\":{\"uv\":[2,19,1,18],\"texture\":0},\"down\":{\"uv\":[3,18,2,19],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"262899a6-7478-47fa-a435-e7034a1778fe\"},{\"name\":\"middle_back_right_leg\",\"box_uv\":true,\"from\":[-4,0,0.5],\"to\":[-3,3,1.5],\"autouv\":1,\"color\":0,\"origin\":[-3,3,0],\"uv_offset\":[0,18],\"faces\":{\"north\":{\"uv\":[1,19,2,22],\"texture\":0},\"east\":{\"uv\":[0,19,1,22],\"texture\":0},\"south\":{\"uv\":[3,19,4,22],\"texture\":0},\"west\":{\"uv\":[2,19,3,22],\"texture\":0},\"up\":{\"uv\":[2,19,1,18],\"texture\":0},\"down\":{\"uv\":[3,18,2,19],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"c4ad2e76-941f-4eba-a05d-856bb9e657b7\"},{\"name\":\"back_left_leg\",\"box_uv\":true,\"from\":[3,0,2.5],\"to\":[4,3,3.5],\"autouv\":1,\"color\":1,\"origin\":[2,3,3],\"uv_offset\":[0,18],\"faces\":{\"north\":{\"uv\":[1,19,2,22],\"texture\":0},\"east\":{\"uv\":[0,19,1,22],\"texture\":0},\"south\":{\"uv\":[3,19,4,22],\"texture\":0},\"west\":{\"uv\":[2,19,3,22],\"texture\":0},\"up\":{\"uv\":[2,19,1,18],\"texture\":0},\"down\":{\"uv\":[3,18,2,19],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"649bc774-91f2-4a47-ace3-ccfff83c84be\"},{\"name\":\"back_right_leg\",\"box_uv\":true,\"from\":[-4,0,2.5],\"to\":[-3,3,3.5],\"autouv\":1,\"color\":4,\"origin\":[-3,3,0],\"uv_offset\":[0,18],\"faces\":{\"north\":{\"uv\":[1,19,2,22],\"texture\":0},\"east\":{\"uv\":[0,19,1,22],\"texture\":0},\"south\":{\"uv\":[3,19,4,22],\"texture\":0},\"west\":{\"uv\":[2,19,3,22],\"texture\":0},\"up\":{\"uv\":[2,19,1,18],\"texture\":0},\"down\":{\"uv\":[3,18,2,19],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"2401c300-ed8e-44d7-a41e-71dc57687927\"},{\"name\":\"right_mandible\",\"box_uv\":true,\"from\":[-1.3,3.2,-8.9],\"to\":[-0.3,4.2,-7],\"autouv\":1,\"color\":1,\"rotation\":[8,0,-18],\"origin\":[-0.8,3.8,-7.2],\"uv_offset\":[4,18],\"faces\":{\"north\":{\"uv\":[5,19,6,20],\"texture\":0},\"east\":{\"uv\":[4,19,5,20],\"texture\":0},\"south\":{\"uv\":[7,19,8,20],\"texture\":0},\"west\":{\"uv\":[6,19,7,20],\"texture\":0},\"up\":{\"uv\":[6,19,5,18],\"texture\":0},\"down\":{\"uv\":[7,18,6,19],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"9e66ec74-fa62-2a1a-ab68-6f47c379023b\"},{\"name\":\"left_mandible\",\"box_uv\":true,\"from\":[0.3,3.2,-8.9],\"to\":[1.3,4.2,-7],\"autouv\":1,\"color\":4,\"rotation\":[8,0,18],\"origin\":[0.8,3.8,-7.2],\"uv_offset\":[4,18],\"faces\":{\"north\":{\"uv\":[5,19,6,20],\"texture\":0},\"east\":{\"uv\":[4,19,5,20],\"texture\":0},\"south\":{\"uv\":[7,19,8,20],\"texture\":0},\"west\":{\"uv\":[6,19,7,20],\"texture\":0},\"up\":{\"uv\":[6,19,5,18],\"texture\":0},\"down\":{\"uv\":[7,18,6,19],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"41c1ef6e-bd79-9d24-32c4-03082be2d7e6\"},{\"name\":\"tail\",\"box_uv\":true,\"from\":[-2,2.8,2.6],\"to\":[2,5,7],\"autouv\":1,\"color\":2,\"rotation\":[-8,0,0],\"origin\":[0,4,3],\"uv_offset\":[16,12],\"faces\":{\"north\":{\"uv\":[20,16,24,18],\"texture\":0},\"east\":{\"uv\":[16,16,20,18],\"texture\":0},\"south\":{\"uv\":[28,16,32,18],\"texture\":0},\"west\":{\"uv\":[24,16,28,18],\"texture\":0},\"up\":{\"uv\":[24,16,20,12],\"texture\":0},\"down\":{\"uv\":[28,12,24,16],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"960ce6ca-7a51-ac6c-5661-ebee3755d92b\"}],\"groups\":[{\"name\":\"root\",\"uuid\":\"53f6d5cd-1553-4267-a0d9-48c436efe854\",\"origin\":[0,0,0]},{\"name\":\"body\",\"uuid\":\"6d12cb3f-d147-42bb-aa48-98faed9b41a9\",\"origin\":[0,4,0]},{\"name\":\"head\",\"uuid\":\"c609e018-1974-4c28-a0e9-b224751b3f66\",\"origin\":[0,5,-4]},{\"name\":\"front_left_leg\",\"uuid\":\"3a607853-612e-40ce-a3a4-74b609a87000\",\"origin\":[3,3,-4]},{\"name\":\"front_right_leg\",\"uuid\":\"8aacaef9-e696-4d9b-aed3-673fc855c80f\",\"origin\":[-3,3,-3]},{\"name\":\"middle_front_left_leg\",\"uuid\":\"d045c86c-1f36-4867-a1cf-ccd59be69b13\",\"origin\":[3,3,-2]},{\"name\":\"middle_front_right_leg\",\"uuid\":\"2af4aac1-f4f7-45a3-a09c-3f66134b940d\",\"origin\":[-3,3,-1]},{\"name\":\"middle_back_left_leg\",\"uuid\":\"dd667b45-ddeb-45d1-aa4b-6a8fa0010784\",\"origin\":[3,3,0]},{\"name\":\"middle_back_right_leg\",\"uuid\":\"174711b0-09d9-408b-a1cb-a9e2381f81e5\",\"origin\":[-3,3,1]},{\"name\":\"back_left_leg\",\"uuid\":\"4b07ca13-e10b-446d-a506-49b77150302b\",\"origin\":[3,3,3]},{\"name\":\"back_right_leg\",\"uuid\":\"9fd71d6b-3939-4f72-a959-5a41000ab88c\",\"origin\":[-3,3,3]},{\"name\":\"tail\",\"uuid\":\"a974f36d-ae41-9dae-bfc0-0c8d07375476\",\"origin\":[0,4,0]}],\"outliner\":[{\"uuid\":\"53f6d5cd-1553-4267-a0d9-48c436efe854\",\"children\":[{\"uuid\":\"c609e018-1974-4c28-a0e9-b224751b3f66\",\"children\":[\"fe476c5d-9ccb-4057-a928-7381cebeed87\",\"9e66ec74-fa62-2a1a-ab68-6f47c379023b\",\"41c1ef6e-bd79-9d24-32c4-03082be2d7e6\"]},{\"uuid\":\"6d12cb3f-d147-42bb-aa48-98faed9b41a9\",\"children\":[\"c0c6db85-b36d-4ab4-a113-d797439f5276\",{\"uuid\":\"a974f36d-ae41-9dae-bfc0-0c8d07375476\",\"children\":[\"960ce6ca-7a51-ac6c-5661-ebee3755d92b\"]}]},{\"uuid\":\"3a607853-612e-40ce-a3a4-74b609a87000\",\"children\":[\"b372b027-14f5-4aec-a735-b08fee2d2487\"]},{\"uuid\":\"8aacaef9-e696-4d9b-aed3-673fc855c80f\",\"children\":[\"51799c45-de68-46de-a90d-ef1ddb1647bc\"]},{\"uuid\":\"d045c86c-1f36-4867-a1cf-ccd59be69b13\",\"children\":[\"c2b379e9-60cd-4ad0-a579-f3b641e72636\"]},{\"uuid\":\"2af4aac1-f4f7-45a3-a09c-3f66134b940d\",\"children\":[\"3b8d195e-a158-41ba-a38b-80ee1e0c168a\"]},{\"uuid\":\"dd667b45-ddeb-45d1-aa4b-6a8fa0010784\",\"children\":[\"262899a6-7478-47fa-a435-e7034a1778fe\"]},{\"uuid\":\"174711b0-09d9-408b-a1cb-a9e2381f81e5\",\"children\":[\"c4ad2e76-941f-4eba-a05d-856bb9e657b7\"]},{\"uuid\":\"4b07ca13-e10b-446d-a506-49b77150302b\",\"children\":[\"649bc774-91f2-4a47-ace3-ccfff83c84be\"]},{\"uuid\":\"9fd71d6b-3939-4f72-a959-5a41000ab88c\",\"children\":[\"2401c300-ed8e-44d7-a41e-71dc57687927\"]}]}],\"textures\":[{\"name\":\"dust_skitter.png\",\"relative_path\":\"../../textures/entity/dust_skitter.png\",\"folder\":\"block\",\"namespace\":\"\",\"id\":\"2\",\"width\":32,\"height\":32,\"uv_width\":32,\"uv_height\":32,\"file_format\":\"png\",\"wrap_mode\":\"limited\",\"internal\":true,\"saved\":true,\"uuid\":\"9f2c3111-cb27-215c-20fa-5ae1171ea9e1\",\"source\":\"data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAACHUlEQVR4AeyUO0skQRCAaxrvOLnlHlx0j+BCD7xsDzxEEAMxMBDBRAMDQTQRBDEQQUwURBAEwT9gKmaCgYmIgmYqaKaJsY8Vnzj6DfRSO9PuDLsOiqzwbVdXVVdV91RpJObvy8cP/kxz1p/qbQxARvf9a8aH9h8ZH5AhJlzEHFtA5IRS/K8WaaitCUBWpsRiWQUkzlLE8fUXMFZfK7e/M/k7IKPLK8oUYl+AhOEcLl3YJ+k+toCkgUr1e/kCmGkNc25nnpWbTSxsigbdYEdW6lqz+f5YPb2Ty5s7eSoWcbFxVhN5gfH1XXl3mCtAH0AO2zmDPgx6Wzhy2M4+UgBKnDVNn6uEzgdkbUPmTKk4Cyg1mOscBYPLhs6cXFx5lpGuOglT/b4Kv4C13X3ZuBSx/q4VR14KkOkN1qeKSPQCJLXJCVYMEvN/ApCL+WIrKIDmQmnRe4qw+udcDaMGjAmBbdeysh/+VyOMnAZ/Cz4ampKzgIyNzwDIYQy3BJyha28n8GFlD9iBoGGYbc1oT4togmDqB18uC8iGBJD36e+UPz+/iTyuVocd7L7clX4C4hg6GYEuRZ5b3vK6f53L3+uDot2Or4uh2SVP4/JZPM55gM3wDBTAN0Keb/rkH53fo5LpgTY/EFL8KZgC8vStnnmTWzmPlZugSxPDrGrSTOaKbQZXtj2NyylNXeQTpJnMFbtSQOUFKi/w9l/ANfta9wAAAP//B+veJAAAAAZJREFUAwDsSX1QpHp17gAAAABJRU5ErkJggg==\"}]}";

/***/ },

/***/ 6953
(module) {

"use strict";
module.exports = "{\"meta\":{\"format_version\":\"5.0\",\"model_format\":\"modded_entity\",\"box_uv\":true},\"name\":\"little_explorer\",\"credit\":\"Markus Bordihn\",\"model_identifier\":\"\",\"modded_entity_entity_class\":\"\",\"modded_entity_version\":\"1.17\",\"modded_entity_flip_y\":true,\"visible_box\":[1,1,0],\"eme_export\":{\"schemaVersion\":\"0.1.0\",\"namespace\":\"example_org\",\"profileId\":\"entity_123\",\"displayName\":\"\",\"targetVersion\":\"1.20.1\",\"host\":{\"entityType\":\"easy_model_entities:ground_entity\",\"movementType\":\"ground\",\"bodyType\":\"biped\"},\"dimensions\":{\"width\":0.75,\"height\":1.75,\"eyeHeight\":1.575},\"movement\":{\"speed\":0.22,\"stepHeight\":0.6,\"gravity\":true},\"behavior\":{\"mode\":\"idle_only\",\"lookAtPlayers\":true,\"randomStroll\":false},\"attributes\":{\"maxHealth\":10,\"movementSpeed\":0.22,\"followRange\":16},\"traits\":[],\"rendering\":{\"scale\":1,\"shadowRadius\":0.3,\"visibleBoundsWidth\":0.825,\"visibleBoundsHeight\":1.925,\"visibleBoundsOffset\":[0,0.875,0]},\"animation\":{\"mode\":\"automatic\",\"swingSpeed\":1,\"walkSpeedMultiplier\":1},\"pairId\":\"6367593e-d16c-493f-9166-e4ecf87cc9cb\"},\"resolution\":{\"width\":64,\"height\":64},\"elements\":[{\"name\":\"head_cube\",\"box_uv\":true,\"from\":[-4,20,-4],\"to\":[4,28,4],\"autouv\":1,\"color\":5,\"origin\":[0,20,0],\"faces\":{\"north\":{\"uv\":[8,8,16,16],\"texture\":0},\"east\":{\"uv\":[0,8,8,16],\"texture\":0},\"south\":{\"uv\":[24,8,32,16],\"texture\":0},\"west\":{\"uv\":[16,8,24,16],\"texture\":0},\"up\":{\"uv\":[16,8,8,0],\"texture\":0},\"down\":{\"uv\":[24,0,16,8],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"ebe13600-fb3f-49a6-ad72-686f02da8d4d\"},{\"name\":\"body_cube\",\"box_uv\":true,\"from\":[-4,9,-2],\"to\":[4,20,2],\"autouv\":1,\"color\":5,\"origin\":[0,20,0],\"uv_offset\":[0,16],\"faces\":{\"north\":{\"uv\":[4,20,12,31],\"texture\":0},\"east\":{\"uv\":[0,20,4,31],\"texture\":0},\"south\":{\"uv\":[16,20,24,31],\"texture\":0},\"west\":{\"uv\":[12,20,16,31],\"texture\":0},\"up\":{\"uv\":[12,20,4,16],\"texture\":0},\"down\":{\"uv\":[20,16,12,20],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"1a270e76-fb91-4677-a58d-72ddc7505545\"},{\"name\":\"left_arm_cube\",\"box_uv\":true,\"from\":[-6,9,-1],\"to\":[-4,19,1],\"autouv\":1,\"color\":8,\"origin\":[-4,19,0],\"uv_offset\":[24,27],\"faces\":{\"north\":{\"uv\":[26,29,28,39],\"texture\":0},\"east\":{\"uv\":[24,29,26,39],\"texture\":0},\"south\":{\"uv\":[30,29,32,39],\"texture\":0},\"west\":{\"uv\":[28,29,30,39],\"texture\":0},\"up\":{\"uv\":[28,29,26,27],\"texture\":0},\"down\":{\"uv\":[30,27,28,29],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"a9781522-85d6-4b54-a42d-8bd11653b127\"},{\"name\":\"right_arm_cube\",\"box_uv\":true,\"from\":[4,9,-1],\"to\":[6,19,1],\"autouv\":1,\"color\":0,\"origin\":[4,19,0],\"uv_offset\":[0,31],\"faces\":{\"north\":{\"uv\":[2,33,4,43],\"texture\":0},\"east\":{\"uv\":[0,33,2,43],\"texture\":0},\"south\":{\"uv\":[6,33,8,43],\"texture\":0},\"west\":{\"uv\":[4,33,6,43],\"texture\":0},\"up\":{\"uv\":[4,33,2,31],\"texture\":0},\"down\":{\"uv\":[6,31,4,33],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"f2f8a91d-b815-4a14-a6fd-7719467dfcd4\"},{\"name\":\"left_leg_cube\",\"box_uv\":true,\"from\":[-3,0,-1],\"to\":[-1,9,1],\"autouv\":1,\"color\":3,\"origin\":[-2,9,0],\"uv_offset\":[8,31],\"faces\":{\"north\":{\"uv\":[10,33,12,42],\"texture\":0},\"east\":{\"uv\":[8,33,10,42],\"texture\":0},\"south\":{\"uv\":[14,33,16,42],\"texture\":0},\"west\":{\"uv\":[12,33,14,42],\"texture\":0},\"up\":{\"uv\":[12,33,10,31],\"texture\":0},\"down\":{\"uv\":[14,31,12,33],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"195a6c15-006d-4d31-aa7e-53fbf57e3a2e\"},{\"name\":\"right_leg_cube\",\"box_uv\":true,\"from\":[1,0,-1],\"to\":[3,9,1],\"autouv\":1,\"color\":2,\"origin\":[2,9,0],\"uv_offset\":[16,31],\"faces\":{\"north\":{\"uv\":[18,33,20,42],\"texture\":0},\"east\":{\"uv\":[16,33,18,42],\"texture\":0},\"south\":{\"uv\":[22,33,24,42],\"texture\":0},\"west\":{\"uv\":[20,33,22,42],\"texture\":0},\"up\":{\"uv\":[20,33,18,31],\"texture\":0},\"down\":{\"uv\":[22,31,20,33],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"a0422cfc-2df1-406d-a7e2-b826d35edf6f\"},{\"name\":\"pack_cube\",\"box_uv\":true,\"from\":[-3,11,2],\"to\":[3,19,5],\"autouv\":1,\"color\":0,\"origin\":[0,21,0],\"uv_offset\":[24,16],\"faces\":{\"north\":{\"uv\":[27,19,33,27],\"texture\":0},\"east\":{\"uv\":[24,19,27,27],\"texture\":0},\"south\":{\"uv\":[36,19,42,27],\"texture\":0},\"west\":{\"uv\":[33,19,36,27],\"texture\":0},\"up\":{\"uv\":[33,19,27,16],\"texture\":0},\"down\":{\"uv\":[39,16,33,19],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"a8d87ba9-1cf8-407a-ac5e-4d7c99a97337\"}],\"groups\":[{\"name\":\"root\",\"uuid\":\"464faf9c-93d2-41a9-abf2-ff2da9039185\",\"origin\":[0,0,0]},{\"name\":\"head\",\"uuid\":\"8ebfa33a-ed1a-4448-a836-b5c7fc76289b\",\"origin\":[0,20,0]},{\"name\":\"body\",\"uuid\":\"a7dbf425-fb2d-46f1-a01d-bc7a05437c9e\",\"origin\":[0,20,0]},{\"name\":\"left_arm\",\"uuid\":\"0650f4fa-ae6d-4b4a-abb9-722ca82051e6\",\"origin\":[-4,19,0]},{\"name\":\"right_arm\",\"uuid\":\"ea218bd6-a896-48e7-ad89-8f6e5ba6e1f1\",\"origin\":[4,19,0]},{\"name\":\"left_leg\",\"uuid\":\"f4f4f990-ff4c-46da-a4b5-b85b9635112f\",\"origin\":[-2,9,0]},{\"name\":\"right_leg\",\"uuid\":\"fdf7b9dd-6839-41d4-ae6e-efe7f1a25589\",\"origin\":[2,9,0]}],\"outliner\":[{\"uuid\":\"464faf9c-93d2-41a9-abf2-ff2da9039185\",\"children\":[{\"uuid\":\"8ebfa33a-ed1a-4448-a836-b5c7fc76289b\",\"children\":[\"ebe13600-fb3f-49a6-ad72-686f02da8d4d\"]},{\"uuid\":\"a7dbf425-fb2d-46f1-a01d-bc7a05437c9e\",\"children\":[\"1a270e76-fb91-4677-a58d-72ddc7505545\",\"a8d87ba9-1cf8-407a-ac5e-4d7c99a97337\"]},{\"uuid\":\"0650f4fa-ae6d-4b4a-abb9-722ca82051e6\",\"children\":[\"a9781522-85d6-4b54-a42d-8bd11653b127\"]},{\"uuid\":\"ea218bd6-a896-48e7-ad89-8f6e5ba6e1f1\",\"children\":[\"f2f8a91d-b815-4a14-a6fd-7719467dfcd4\"]},{\"uuid\":\"f4f4f990-ff4c-46da-a4b5-b85b9635112f\",\"children\":[\"195a6c15-006d-4d31-aa7e-53fbf57e3a2e\"]},{\"uuid\":\"fdf7b9dd-6839-41d4-ae6e-efe7f1a25589\",\"children\":[\"a0422cfc-2df1-406d-a7e2-b826d35edf6f\"]}]}],\"textures\":[{\"name\":\"little_explorer.png\",\"relative_path\":\"../../textures/entity/little_explorer.png\",\"folder\":\"block\",\"namespace\":\"\",\"id\":\"0\",\"width\":64,\"height\":64,\"uv_width\":64,\"uv_height\":64,\"file_format\":\"png\",\"wrap_mode\":\"limited\",\"internal\":true,\"saved\":true,\"uuid\":\"26bc051c-08fe-278c-fb16-a96626afa41a\",\"source\":\"data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAEAAAABACAYAAACqaXHeAAAACXBIWXMAAAsSAAALEgHS3X78AAAAG3RFWHRTb2Z0d2FyZQBDZWxzeXMgU3R1ZGlvIFRvb2zBp+F8AAAC2ElEQVR4nO2aPWhTURTHfw8KFeLgUGwkovUDpBBd8oZuUupQqOCQQlF0cenaape2c+hg05R26tIOiiIkg0Ohgw5upSSTkSIISrGYSgeXDAXhOYSXvrzc915Cfd6X5Pynm3vOudzzy/04N8SwLAs/bX8+8HXYyq77xuc3Xxi+DppltAJg5OZlpW336w+2suskBuNK++FRRQB0PADTNH0dhu6MCoCuBtDzW0AAdPs1OFbJ1hP8PfEagAvbj+oO8fK07wAbe2v19t1CAYCP6XS9r2/q2De+/3pWKyBjrJK1RgYvArBjrgIwXpwBYPfoF/HyNEPxmDL4e6XKxt4asWtXADCXcwAU52YBqH47oG/qmP7ELWX8yeGX6ADYMVcplUoApFIpxoszDQAySYPFcm2x2G0nAHM51xBfnJvtLAAZ40mDYdF62RYA4+HjhnjrzSsB0FEAgraASl21BVRyA8gka3O1V4L7EHSrYwD4ObRzDaoU+WvQXQgFFT65gfypb/UQgD9vB+p9sfl574QMw3NsA7DcbcsKHY4SgF/p6wQA8G7zpOFzEAC3sSlpuhyAp4kIAfALcAKwzwfnOeAGUHIknfIYs+Roe/mEBaPpEGz30As65Mo3VurtFLVk7SRLjj63D66+UAHY12C7tX8r11xHAyhMDgOQzu8DPQagMDnMp52fANwev0Q6vy8AegoA9PgWUOlfAFDd924A/7MmCH0F2LV+dWnJAji/sEAtn/CLnFYkAMIGMBFLAM1Vo11AaX8Nhl0JRh6A/Ra4d7RiAXyIPweal6j9RrifvNqW3R5XAEQVgL0FvCYYtITPahcAAkAACIAQ8mpZoQM453gLqKS7IgwE4PzJW6UHT/t97e8Hn0Wi5PVSIICgbzBIur/hIAkATp/eSkU9gbMq8D9C3S4BIAAEgADQPQetEgACQAAIAN1z0CoBIAAEgADQPQetEgACQAAIAN1z0Kq/zJjTrnEydaQAAAAASUVORK5CYII=\"}],\"animations\":[{\"uuid\":\"04d58215-244e-44f3-9dbb-8084d20f1e93\",\"name\":\"idle\",\"loop\":\"loop\",\"length\":3,\"snapping\":24,\"animators\":{\"a7dbf425-fb2d-46f1-a01d-bc7a05437c9e\":{\"name\":\"body\",\"type\":\"bone\",\"keyframes\":[{\"channel\":\"rotation\",\"data_points\":[{\"x\":0,\"y\":0,\"z\":0}],\"time\":0},{\"channel\":\"rotation\",\"data_points\":[{\"x\":1.5,\"y\":0,\"z\":0}],\"time\":1.5},{\"channel\":\"rotation\",\"data_points\":[{\"x\":0,\"y\":0,\"z\":0}],\"time\":3}]},\"8ebfa33a-ed1a-4448-a836-b5c7fc76289b\":{\"name\":\"head\",\"type\":\"bone\",\"keyframes\":[{\"channel\":\"rotation\",\"data_points\":[{\"x\":0,\"y\":0,\"z\":0}],\"time\":0},{\"channel\":\"rotation\",\"data_points\":[{\"x\":-2,\"y\":0,\"z\":0}],\"time\":1.5},{\"channel\":\"rotation\",\"data_points\":[{\"x\":0,\"y\":0,\"z\":0}],\"time\":3}]},\"0650f4fa-ae6d-4b4a-abb9-722ca82051e6\":{\"name\":\"left_arm\",\"type\":\"bone\",\"keyframes\":[{\"channel\":\"rotation\",\"data_points\":[{\"x\":0,\"y\":0,\"z\":0}],\"time\":0},{\"channel\":\"rotation\",\"data_points\":[{\"x\":0,\"y\":0,\"z\":2.5}],\"time\":1.5},{\"channel\":\"rotation\",\"data_points\":[{\"x\":0,\"y\":0,\"z\":0}],\"time\":3}]},\"ea218bd6-a896-48e7-ad89-8f6e5ba6e1f1\":{\"name\":\"right_arm\",\"type\":\"bone\",\"keyframes\":[{\"channel\":\"rotation\",\"data_points\":[{\"x\":0,\"y\":0,\"z\":0}],\"time\":0},{\"channel\":\"rotation\",\"data_points\":[{\"x\":0,\"y\":0,\"z\":-2.5}],\"time\":1.5},{\"channel\":\"rotation\",\"data_points\":[{\"x\":0,\"y\":0,\"z\":0}],\"time\":3}]}}},{\"uuid\":\"25941bb3-c83b-402d-ba43-9d538c2b79af\",\"name\":\"walk\",\"loop\":\"loop\",\"length\":1,\"snapping\":24,\"animators\":{\"f4f4f990-ff4c-46da-a4b5-b85b9635112f\":{\"name\":\"left_leg\",\"type\":\"bone\",\"keyframes\":[{\"channel\":\"rotation\",\"data_points\":[{\"x\":-25,\"y\":0,\"z\":0}],\"time\":0},{\"channel\":\"rotation\",\"data_points\":[{\"x\":25,\"y\":0,\"z\":0}],\"time\":0.5},{\"channel\":\"rotation\",\"data_points\":[{\"x\":-25,\"y\":0,\"z\":0}],\"time\":1}]},\"fdf7b9dd-6839-41d4-ae6e-efe7f1a25589\":{\"name\":\"right_leg\",\"type\":\"bone\",\"keyframes\":[{\"channel\":\"rotation\",\"data_points\":[{\"x\":25,\"y\":0,\"z\":0}],\"time\":0},{\"channel\":\"rotation\",\"data_points\":[{\"x\":-25,\"y\":0,\"z\":0}],\"time\":0.5},{\"channel\":\"rotation\",\"data_points\":[{\"x\":25,\"y\":0,\"z\":0}],\"time\":1}]},\"0650f4fa-ae6d-4b4a-abb9-722ca82051e6\":{\"name\":\"left_arm\",\"type\":\"bone\",\"keyframes\":[{\"channel\":\"rotation\",\"data_points\":[{\"x\":25,\"y\":0,\"z\":0}],\"time\":0},{\"channel\":\"rotation\",\"data_points\":[{\"x\":-25,\"y\":0,\"z\":0}],\"time\":0.5},{\"channel\":\"rotation\",\"data_points\":[{\"x\":25,\"y\":0,\"z\":0}],\"time\":1}]},\"ea218bd6-a896-48e7-ad89-8f6e5ba6e1f1\":{\"name\":\"right_arm\",\"type\":\"bone\",\"keyframes\":[{\"channel\":\"rotation\",\"data_points\":[{\"x\":-25,\"y\":0,\"z\":0}],\"time\":0},{\"channel\":\"rotation\",\"data_points\":[{\"x\":25,\"y\":0,\"z\":0}],\"time\":0.5},{\"channel\":\"rotation\",\"data_points\":[{\"x\":-25,\"y\":0,\"z\":0}],\"time\":1}]}}}]}";

/***/ },

/***/ 788
(module) {

"use strict";
module.exports = "{\"meta\":{\"format_version\":\"5.0\",\"model_format\":\"eme_entity\",\"box_uv\":true},\"name\":\"music_box\",\"credit\":\"Markus Bordihn\",\"model_identifier\":\"music_box\",\"visible_box\":[1,1,0],\"variable_placeholders\":\"\",\"multi_file_ruleset\":\"\",\"variable_placeholder_buttons\":[],\"timeline_setups\":[],\"unhandled_root_fields\":{},\"resolution\":{\"width\":32,\"height\":32},\"elements\":[{\"name\":\"base\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[-4,0,-3],\"to\":[4,4,3],\"autouv\":1,\"color\":0,\"origin\":[0,2,0],\"faces\":{\"north\":{\"uv\":[6,6,14,10],\"texture\":0},\"east\":{\"uv\":[0,6,6,10],\"texture\":0},\"south\":{\"uv\":[20,6,28,10],\"texture\":0},\"west\":{\"uv\":[14,6,20,10],\"texture\":0},\"up\":{\"uv\":[14,6,6,0],\"texture\":0},\"down\":{\"uv\":[22,0,14,6],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"e4fe5835-76d4-2336-bd49-58608b05df56\"},{\"name\":\"lid\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[-4,4,-3],\"to\":[4,5,3],\"autouv\":1,\"color\":0,\"origin\":[0,4,3],\"uv_offset\":[0,10],\"faces\":{\"north\":{\"uv\":[6,16,14,17],\"texture\":0},\"east\":{\"uv\":[0,16,6,17],\"texture\":0},\"south\":{\"uv\":[20,16,28,17],\"texture\":0},\"west\":{\"uv\":[14,16,20,17],\"texture\":0},\"up\":{\"uv\":[14,16,6,10],\"texture\":0},\"down\":{\"uv\":[22,10,14,16],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"f10c5390-e612-c4ff-d338-0a036698aef1\"},{\"name\":\"clasp\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[-1,4,-4],\"to\":[1,5,-3],\"autouv\":1,\"color\":0,\"origin\":[0,4,3],\"uv_offset\":[24,19],\"faces\":{\"north\":{\"uv\":[25,20,27,21],\"texture\":0},\"east\":{\"uv\":[24,20,25,21],\"texture\":0},\"south\":{\"uv\":[28,20,30,21],\"texture\":0},\"west\":{\"uv\":[27,20,28,21],\"texture\":0},\"up\":{\"uv\":[27,20,25,19],\"texture\":0},\"down\":{\"uv\":[29,19,27,20],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"fc7f4b0f-a012-ce8a-a48d-7a63c501f5a1\"},{\"name\":\"post\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[-0.5,4,-0.5],\"to\":[0.5,5,0.5],\"autouv\":1,\"color\":0,\"origin\":[0,4,0],\"uv_offset\":[16,17],\"faces\":{\"north\":{\"uv\":[17,18,18,19],\"texture\":0},\"east\":{\"uv\":[16,18,17,19],\"texture\":0},\"south\":{\"uv\":[19,18,20,19],\"texture\":0},\"west\":{\"uv\":[18,18,19,19],\"texture\":0},\"up\":{\"uv\":[18,18,17,17],\"texture\":0},\"down\":{\"uv\":[19,17,18,18],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"85368dc8-b57b-855d-b382-ee50f4ff6ef8\"},{\"name\":\"skirt\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[-1.5,5,-1.5],\"to\":[1.5,7,1.5],\"autouv\":1,\"color\":0,\"origin\":[0,4,0],\"uv_offset\":[0,17],\"faces\":{\"north\":{\"uv\":[3,20,6,22],\"texture\":0},\"east\":{\"uv\":[0,20,3,22],\"texture\":0},\"south\":{\"uv\":[9,20,12,22],\"texture\":0},\"west\":{\"uv\":[6,20,9,22],\"texture\":0},\"up\":{\"uv\":[6,20,3,17],\"texture\":0},\"down\":{\"uv\":[9,17,6,20],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"4743ee75-c1d4-0633-ca50-e9b712f437ae\"},{\"name\":\"torso\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[-0.5,7,-0.5],\"to\":[0.5,10,0.5],\"autouv\":1,\"color\":0,\"origin\":[0,4,0],\"uv_offset\":[12,17],\"faces\":{\"north\":{\"uv\":[13,18,14,21],\"texture\":0},\"east\":{\"uv\":[12,18,13,21],\"texture\":0},\"south\":{\"uv\":[15,18,16,21],\"texture\":0},\"west\":{\"uv\":[14,18,15,21],\"texture\":0},\"up\":{\"uv\":[14,18,13,17],\"texture\":0},\"down\":{\"uv\":[15,17,14,18],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"ff9ec927-dcb5-7f27-a4ac-ecf09cabaeb6\"},{\"name\":\"arm\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[4,1,-0.5],\"to\":[5,4,0.5],\"autouv\":1,\"color\":0,\"origin\":[4.5,2.5,0],\"uv_offset\":[20,17],\"faces\":{\"north\":{\"uv\":[21,18,22,21],\"texture\":0},\"east\":{\"uv\":[20,18,21,21],\"texture\":0},\"south\":{\"uv\":[23,18,24,21],\"texture\":0},\"west\":{\"uv\":[22,18,23,21],\"texture\":0},\"up\":{\"uv\":[22,18,21,17],\"texture\":0},\"down\":{\"uv\":[23,17,22,18],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"d1499d9f-1fb2-e9a6-20ba-7717da6eaecf\"},{\"name\":\"knob\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[5,3,-0.5],\"to\":[7,4,0.5],\"autouv\":1,\"color\":0,\"origin\":[4.5,2.5,0],\"uv_offset\":[24,17],\"faces\":{\"north\":{\"uv\":[25,18,27,19],\"texture\":0},\"east\":{\"uv\":[24,18,25,19],\"texture\":0},\"south\":{\"uv\":[28,18,30,19],\"texture\":0},\"west\":{\"uv\":[27,18,28,19],\"texture\":0},\"up\":{\"uv\":[27,18,25,17],\"texture\":0},\"down\":{\"uv\":[29,17,27,18],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"076049d1-db75-7e75-4ae5-fc1b27e006f1\"}],\"groups\":[{\"name\":\"root\",\"uuid\":\"7654befc-a90b-24f2-92cf-57eced095207\",\"export\":true,\"locked\":false,\"scope\":0,\"selected\":false,\"visibility\":true,\"_static\":{\"properties\":{},\"temp_data\":{}},\"origin\":[0,0,0],\"rotation\":[0,0,0],\"color\":0,\"children\":[],\"reset\":false,\"shade\":true,\"mirror_uv\":false,\"autouv\":0,\"isOpen\":true,\"primary_selected\":false},{\"name\":\"body\",\"uuid\":\"11372d37-a2fd-7496-15c1-d6818044a5f3\",\"export\":true,\"locked\":false,\"scope\":0,\"selected\":false,\"visibility\":true,\"_static\":{\"properties\":{},\"temp_data\":{}},\"origin\":[0,2,0],\"rotation\":[0,0,0],\"color\":0,\"children\":[],\"reset\":false,\"shade\":true,\"mirror_uv\":false,\"autouv\":0,\"isOpen\":true,\"primary_selected\":false},{\"name\":\"lid\",\"uuid\":\"9572b68b-05ea-bc60-2de1-821cb193b8a8\",\"export\":true,\"locked\":false,\"scope\":0,\"selected\":false,\"visibility\":true,\"_static\":{\"properties\":{},\"temp_data\":{}},\"origin\":[0,4,3],\"rotation\":[100,0,0],\"color\":0,\"children\":[],\"reset\":false,\"shade\":true,\"mirror_uv\":false,\"autouv\":0,\"isOpen\":true,\"primary_selected\":false},{\"name\":\"dancer\",\"uuid\":\"da44b370-f901-7948-6deb-fcdf8af3aaa5\",\"export\":true,\"locked\":false,\"scope\":0,\"selected\":false,\"visibility\":true,\"_static\":{\"properties\":{},\"temp_data\":{}},\"origin\":[0,4,0],\"rotation\":[0,0,0],\"color\":0,\"children\":[],\"reset\":false,\"shade\":true,\"mirror_uv\":false,\"autouv\":0,\"isOpen\":true,\"primary_selected\":false},{\"name\":\"crank\",\"uuid\":\"326c6c3f-b1d1-2d5b-dd25-208a13a09ee3\",\"export\":true,\"locked\":false,\"scope\":0,\"selected\":false,\"visibility\":true,\"_static\":{\"properties\":{},\"temp_data\":{}},\"origin\":[4.5,2.5,0],\"rotation\":[0,0,0],\"color\":0,\"children\":[],\"reset\":false,\"shade\":true,\"mirror_uv\":false,\"autouv\":0,\"isOpen\":true,\"primary_selected\":false}],\"outliner\":[{\"uuid\":\"7654befc-a90b-24f2-92cf-57eced095207\",\"isOpen\":true,\"children\":[{\"uuid\":\"11372d37-a2fd-7496-15c1-d6818044a5f3\",\"isOpen\":true,\"children\":[\"e4fe5835-76d4-2336-bd49-58608b05df56\"]},{\"uuid\":\"9572b68b-05ea-bc60-2de1-821cb193b8a8\",\"isOpen\":true,\"children\":[\"f10c5390-e612-c4ff-d338-0a036698aef1\",\"fc7f4b0f-a012-ce8a-a48d-7a63c501f5a1\"]},{\"uuid\":\"da44b370-f901-7948-6deb-fcdf8af3aaa5\",\"isOpen\":true,\"children\":[\"85368dc8-b57b-855d-b382-ee50f4ff6ef8\",\"4743ee75-c1d4-0633-ca50-e9b712f437ae\",\"ff9ec927-dcb5-7f27-a4ac-ecf09cabaeb6\"]},{\"uuid\":\"326c6c3f-b1d1-2d5b-dd25-208a13a09ee3\",\"isOpen\":true,\"children\":[\"d1499d9f-1fb2-e9a6-20ba-7717da6eaecf\",\"076049d1-db75-7e75-4ae5-fc1b27e006f1\"]}]}],\"textures\":[{\"name\":\"music_box.png\",\"relative_path\":\"../../textures/block/music_box.png\",\"folder\":\"block\",\"namespace\":\"\",\"id\":\"0\",\"group\":\"\",\"scope\":0,\"width\":32,\"height\":32,\"uv_width\":32,\"uv_height\":32,\"particle\":false,\"use_as_default\":false,\"layers_enabled\":false,\"sync_to_project\":\"\",\"file_format\":\"png\",\"render_mode\":\"default\",\"render_sides\":\"auto\",\"wrap_mode\":\"limited\",\"pbr_channel\":\"color\",\"fps\":7,\"force_translucent\":false,\"frame_time\":1,\"frame_order_type\":\"loop\",\"frame_order\":\"\",\"frame_interpolate\":false,\"visible\":true,\"internal\":true,\"saved\":true,\"uuid\":\"c2b18fa7-c6af-33b2-25ad-51f340bb50f5\",\"source\":\"data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAACM0lEQVR4AeyVTUhUURTHz3sQtAsqImJWBm2GouhLqCiooF2zq1XYpi+idm7ctGkjbQKJSsHPhbgad4IrdRARRVFmI6ibQVwo6MbtyO/BkeP1vq9hFiIz8Jtz7zn3/O+59937Xigxv9e3CvVy51MvxNKIkT3hji3g/avrUhnb9ULshFKDjtgC0Lt38ZL4INYsEgto1iRJOqe3gP6JdTn/QrwQS1pVnljIaXZPO74sIhxGi+bgczXp+3SjR1Bd2xeLCqnvWcd9Ae278TS/G9d8bFQAjSQ2FyoCSWMajUUFzG/siEXF1PfjV01A+248ze/GNR8bjq/UAh8E03jQdll8kOfTxEfMEu2Addi2TxwfY7DXvg+I5U3ftAAxxmQhsQAEijcuiAWfjyc32yL3zOpGZLP+pRaQRajRydFOLUCvkFqSXFg1uP4s/cQC9PS6FmF8W787xAcxxmQhehPyhnKxyRwqsD7aTOSDmKunfWKWY9fw35ceUb49/CxKV3k5AK4RIMA42vCoXQRow+Do22N9Xs3AIn6WbtfJVxIfgQ6ylpXQ//jnq9BeGmqvv3xcEKANvDW1707IjeK7gAbkLmB4pEcsd97NBZbJSk0s7BzfETh3ZUfW9tal1D0VMDmE23/LdQWHUrxbFEXj2INZEYuOV8vKLbojuiuM6/5QOHoMYXWxKnm4+qkUWBC02N3wtTv/1wLQnPB5b1eQB01sls19Bpo1seq0CmjtQGsHzv4O6H2Ps4cAAAD//zFKabQAAAAGSURBVAMAqIQQX2mXt+wAAAAASUVORK5CYII=\"}],\"animations\":[{\"uuid\":\"318bf165-3030-886a-f281-6c79dcb66201\",\"name\":\"idle\",\"loop\":\"loop\",\"override\":false,\"length\":4,\"snapping\":24,\"selected\":true,\"group_name\":\"\",\"scope\":0,\"anim_time_update\":\"\",\"blend_weight\":\"\",\"start_delay\":\"\",\"loop_delay\":\"\",\"animators\":{\"da44b370-f901-7948-6deb-fcdf8af3aaa5\":{\"name\":\"dancer\",\"type\":\"bone\",\"rotation_global\":false,\"quaternion_interpolation\":false,\"keyframes\":[{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"0\",\"y\":\"0\",\"z\":\"0\"}],\"uuid\":\"ddaaf539-cf74-9fa1-c6ee-179f662350a5\",\"time\":0,\"color\":-1,\"interpolation\":\"linear\"},{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"0\",\"y\":\"360\",\"z\":\"0\"}],\"uuid\":\"c733b98b-6189-375a-8909-6e99201cc5c9\",\"time\":4,\"color\":-1,\"interpolation\":\"linear\"}]},\"326c6c3f-b1d1-2d5b-dd25-208a13a09ee3\":{\"name\":\"crank\",\"type\":\"bone\",\"rotation_global\":false,\"quaternion_interpolation\":false,\"keyframes\":[{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"0\",\"y\":\"0\",\"z\":\"0\"}],\"uuid\":\"748d62be-2378-d63f-e8e0-41b6e889e8d7\",\"time\":0,\"color\":-1,\"interpolation\":\"linear\"},{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"720\",\"y\":\"0\",\"z\":\"0\"}],\"uuid\":\"ed948cfa-3b43-375d-b556-cc5e684bf31a\",\"time\":4,\"color\":-1,\"interpolation\":\"linear\"}]},\"9572b68b-05ea-bc60-2de1-821cb193b8a8\":{\"name\":\"lid\",\"type\":\"bone\",\"rotation_global\":false,\"quaternion_interpolation\":false,\"keyframes\":[{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"0\",\"y\":\"0\",\"z\":\"0\"}],\"uuid\":\"017ef2d9-44cd-a1a3-5d86-761b6a5a7dc6\",\"time\":0,\"color\":-1,\"interpolation\":\"catmullrom\"},{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"-7\",\"y\":\"0\",\"z\":\"0\"}],\"uuid\":\"36c6ba17-93c2-66d0-8e14-01b7c9c2015c\",\"time\":2,\"color\":-1,\"interpolation\":\"catmullrom\"},{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"0\",\"y\":\"0\",\"z\":\"0\"}],\"uuid\":\"60d0bb79-1f1d-7afa-9cab-751ec72525f6\",\"time\":4,\"color\":-1,\"interpolation\":\"catmullrom\"}]},\"7654befc-a90b-24f2-92cf-57eced095207\":{\"name\":\"root\",\"type\":\"bone\",\"rotation_global\":false,\"quaternion_interpolation\":false},\"11372d37-a2fd-7496-15c1-d6818044a5f3\":{\"name\":\"body\",\"type\":\"bone\",\"rotation_global\":false,\"quaternion_interpolation\":false}}}]}";

/***/ },

/***/ 474
(module) {

"use strict";
module.exports = "{\"meta\":{\"format_version\":\"5.0\",\"model_format\":\"eme_entity\",\"box_uv\":false},\"name\":\"orientation_test\",\"credit\":\"Markus Bordihn\",\"model_identifier\":\"orientation_test\",\"visible_box\":[1,1,0],\"variable_placeholders\":\"\",\"multi_file_ruleset\":\"\",\"variable_placeholder_buttons\":[],\"timeline_setups\":[],\"unhandled_root_fields\":{},\"resolution\":{\"width\":64,\"height\":64},\"elements\":[{\"name\":\"orientation_cube\",\"box_uv\":false,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[-8,0,-8],\"to\":[8,16,8],\"autouv\":0,\"color\":3,\"origin\":[0,0,0],\"faces\":{\"north\":{\"uv\":[0,0,32,21],\"texture\":0},\"east\":{\"uv\":[0,21,32,42.5],\"texture\":0},\"south\":{\"uv\":[32,0,64,21],\"texture\":0},\"west\":{\"uv\":[32,21,64,42.5],\"texture\":0},\"up\":{\"uv\":[32,64,0,42.5],\"texture\":0},\"down\":{\"uv\":[64,64,32,42.5],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"886e60b4-6c17-1412-24db-742e9007a75a\"}],\"groups\":[{\"name\":\"root\",\"uuid\":\"571222ec-5903-3789-5e0d-75fe8012b1ae\",\"export\":true,\"locked\":false,\"scope\":0,\"selected\":false,\"visibility\":true,\"_static\":{\"properties\":{},\"temp_data\":{}},\"origin\":[0,0,0],\"rotation\":[0,0,0],\"color\":0,\"children\":[],\"reset\":false,\"shade\":true,\"mirror_uv\":false,\"autouv\":0,\"isOpen\":false,\"primary_selected\":false}],\"outliner\":[{\"uuid\":\"571222ec-5903-3789-5e0d-75fe8012b1ae\",\"isOpen\":false,\"children\":[\"886e60b4-6c17-1412-24db-742e9007a75a\"]}],\"textures\":[{\"name\":\"orientation_test.png\",\"relative_path\":\"../../textures/entity/orientation_test.png\",\"folder\":\"\",\"namespace\":\"\",\"id\":\"0\",\"group\":\"\",\"scope\":0,\"width\":128,\"height\":128,\"uv_width\":128,\"uv_height\":128,\"particle\":false,\"use_as_default\":false,\"layers_enabled\":false,\"sync_to_project\":\"\",\"file_format\":\"png\",\"render_mode\":\"default\",\"render_sides\":\"auto\",\"wrap_mode\":\"limited\",\"pbr_channel\":\"color\",\"fps\":7,\"force_translucent\":false,\"frame_time\":1,\"frame_order_type\":\"loop\",\"frame_order\":\"\",\"frame_interpolate\":false,\"visible\":true,\"internal\":true,\"saved\":true,\"uuid\":\"f9016825-e4ad-8982-5d84-b2a41d969e57\",\"source\":\"data:image/png;base64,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\"}]}";

/***/ },

/***/ 4795
(module) {

"use strict";
module.exports = "{\"meta\":{\"format_version\":\"5.0\",\"model_format\":\"eme_entity\",\"box_uv\":true},\"name\":\"rune_cube\",\"credit\":\"Markus Bordihn\",\"model_identifier\":\"rune_cube\",\"visible_box\":[1,1,0],\"variable_placeholders\":\"\",\"multi_file_ruleset\":\"\",\"variable_placeholder_buttons\":[],\"timeline_setups\":[],\"unhandled_root_fields\":{},\"resolution\":{\"width\":64,\"height\":32},\"elements\":[{\"name\":\"core_cube\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[-4,2.01,-4],\"to\":[4,10.01,4],\"autouv\":1,\"color\":0,\"origin\":[0,6,0],\"faces\":{\"north\":{\"uv\":[8,8,16,16],\"texture\":0},\"east\":{\"uv\":[0,8,8,16],\"texture\":0},\"south\":{\"uv\":[24,8,32,16],\"texture\":0},\"west\":{\"uv\":[16,8,24,16],\"texture\":0},\"up\":{\"uv\":[16,8,8,0],\"texture\":0},\"down\":{\"uv\":[24,0,16,8],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"9f320617-f880-b676-76ea-fd84a88c2653\"},{\"name\":\"top_plate\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[-4.5,10.02,-4.5],\"to\":[4.5,11.02,4.5],\"autouv\":1,\"color\":3,\"origin\":[0,10.5,0],\"uv_offset\":[0,16],\"faces\":{\"north\":{\"uv\":[9,25,18,26],\"texture\":0},\"east\":{\"uv\":[0,25,9,26],\"texture\":0},\"south\":{\"uv\":[27,25,36,26],\"texture\":0},\"west\":{\"uv\":[18,25,27,26],\"texture\":0},\"up\":{\"uv\":[18,25,9,16],\"texture\":0},\"down\":{\"uv\":[27,16,18,25],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"4f3536bf-bfe7-95b9-b0cb-98b07f510254\"},{\"name\":\"bottom_plate\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[-4.5,1,-4.5],\"to\":[4.5,2,4.5],\"autouv\":1,\"color\":0,\"origin\":[0,1.5,0],\"uv_offset\":[0,16],\"faces\":{\"north\":{\"uv\":[9,25,18,26],\"texture\":0},\"east\":{\"uv\":[0,25,9,26],\"texture\":0},\"south\":{\"uv\":[27,25,36,26],\"texture\":0},\"west\":{\"uv\":[18,25,27,26],\"texture\":0},\"up\":{\"uv\":[18,25,9,16],\"texture\":0},\"down\":{\"uv\":[27,16,18,25],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"57ca9211-360a-564d-b310-15ef60bf3f37\"},{\"name\":\"front_rune_panel\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[-3,3.5,-4.6],\"to\":[3,8.5,-3.6],\"autouv\":1,\"color\":4,\"origin\":[0,6,-4.1],\"uv_offset\":[32,0],\"faces\":{\"north\":{\"uv\":[33,1,39,6],\"texture\":0},\"east\":{\"uv\":[32,1,33,6],\"texture\":0},\"south\":{\"uv\":[40,1,46,6],\"texture\":0},\"west\":{\"uv\":[39,1,40,6],\"texture\":0},\"up\":{\"uv\":[39,1,33,0],\"texture\":0},\"down\":{\"uv\":[45,0,39,1],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"4b8b35bd-97c8-f166-5b97-d7047384dc30\"},{\"name\":\"back_rune_panel\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[-3,3.5,3.6],\"to\":[3,8.5,4.6],\"autouv\":1,\"color\":0,\"origin\":[0,6,4.1],\"uv_offset\":[32,0],\"faces\":{\"north\":{\"uv\":[33,1,39,6],\"texture\":0},\"east\":{\"uv\":[32,1,33,6],\"texture\":0},\"south\":{\"uv\":[40,1,46,6],\"texture\":0},\"west\":{\"uv\":[39,1,40,6],\"texture\":0},\"up\":{\"uv\":[39,1,33,0],\"texture\":0},\"down\":{\"uv\":[45,0,39,1],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"4f561774-63ed-f6f8-dfef-2fdc2368182f\"},{\"name\":\"left_rune_panel\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[-4.6,3.5,-3],\"to\":[-3.6,8.5,3],\"autouv\":1,\"color\":0,\"origin\":[-4.1,6,0],\"uv_offset\":[46,0],\"faces\":{\"north\":{\"uv\":[52,6,53,11],\"texture\":0},\"east\":{\"uv\":[46,6,52,11],\"texture\":0},\"south\":{\"uv\":[59,6,60,11],\"texture\":0},\"west\":{\"uv\":[53,6,59,11],\"texture\":0},\"up\":{\"uv\":[53,6,52,0],\"texture\":0},\"down\":{\"uv\":[54,0,53,6],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"6595a24e-ef27-0936-5d05-4ab6be591fc5\"},{\"name\":\"right_rune_panel\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[3.6,3.5,-3],\"to\":[4.6,8.5,3],\"autouv\":1,\"color\":0,\"origin\":[4.1,6,0],\"uv_offset\":[46,0],\"faces\":{\"north\":{\"uv\":[52,6,53,11],\"texture\":0},\"east\":{\"uv\":[46,6,52,11],\"texture\":0},\"south\":{\"uv\":[59,6,60,11],\"texture\":0},\"west\":{\"uv\":[53,6,59,11],\"texture\":0},\"up\":{\"uv\":[53,6,52,0],\"texture\":0},\"down\":{\"uv\":[54,0,53,6],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"bc7ab51e-3704-acca-2f3c-fd2008368617\"}],\"groups\":[{\"name\":\"root\",\"uuid\":\"5bd1e79d-56db-43ba-703e-27f961cddfe8\",\"export\":true,\"locked\":false,\"scope\":0,\"selected\":false,\"visibility\":true,\"_static\":{\"properties\":{},\"temp_data\":{}},\"origin\":[0,0,0],\"rotation\":[0,0,0],\"color\":0,\"children\":[],\"reset\":false,\"shade\":true,\"mirror_uv\":false,\"autouv\":0,\"isOpen\":false,\"primary_selected\":false},{\"name\":\"body\",\"uuid\":\"84cf1382-6614-5e32-615a-6abd0fbc94c5\",\"export\":true,\"locked\":false,\"scope\":0,\"selected\":false,\"visibility\":true,\"_static\":{\"properties\":{},\"temp_data\":{}},\"origin\":[0,6,0],\"rotation\":[0,0,0],\"color\":0,\"children\":[],\"reset\":false,\"shade\":true,\"mirror_uv\":false,\"autouv\":0,\"isOpen\":false,\"primary_selected\":false},{\"name\":\"panel\",\"uuid\":\"860277ba-8a81-9f09-3642-26084137c11e\",\"export\":true,\"locked\":false,\"scope\":0,\"selected\":false,\"visibility\":true,\"_static\":{\"properties\":{},\"temp_data\":{}},\"origin\":[0,6,0],\"rotation\":[0,0,0],\"color\":0,\"children\":[],\"reset\":false,\"shade\":true,\"mirror_uv\":false,\"autouv\":0,\"isOpen\":false,\"primary_selected\":false}],\"outliner\":[{\"uuid\":\"5bd1e79d-56db-43ba-703e-27f961cddfe8\",\"isOpen\":false,\"children\":[{\"uuid\":\"84cf1382-6614-5e32-615a-6abd0fbc94c5\",\"isOpen\":false,\"children\":[\"9f320617-f880-b676-76ea-fd84a88c2653\",\"4f3536bf-bfe7-95b9-b0cb-98b07f510254\",\"57ca9211-360a-564d-b310-15ef60bf3f37\",{\"uuid\":\"860277ba-8a81-9f09-3642-26084137c11e\",\"isOpen\":false,\"children\":[\"4b8b35bd-97c8-f166-5b97-d7047384dc30\",\"4f561774-63ed-f6f8-dfef-2fdc2368182f\",\"6595a24e-ef27-0936-5d05-4ab6be591fc5\",\"bc7ab51e-3704-acca-2f3c-fd2008368617\"]}]}]}],\"textures\":[{\"name\":\"rune_cube.png\",\"relative_path\":\"../../textures/entity/rune_cube.png\",\"folder\":\"block\",\"namespace\":\"\",\"id\":\"2\",\"group\":\"\",\"scope\":0,\"width\":64,\"height\":32,\"uv_width\":64,\"uv_height\":32,\"particle\":false,\"use_as_default\":false,\"layers_enabled\":false,\"sync_to_project\":\"\",\"file_format\":\"png\",\"render_mode\":\"default\",\"render_sides\":\"auto\",\"wrap_mode\":\"limited\",\"pbr_channel\":\"color\",\"fps\":7,\"force_translucent\":false,\"frame_time\":1,\"frame_order_type\":\"loop\",\"frame_order\":\"\",\"frame_interpolate\":false,\"visible\":true,\"internal\":true,\"saved\":true,\"uuid\":\"1cdbb895-3b49-6e0d-083e-dbee3353e7b4\",\"source\":\"data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAEAAAAAgCAYAAACinX6EAAACnElEQVR4AezYQW4TMRTG8cmobKquEAoLFsAZEC2HYMUtOBG3YMUhaBFnABYsiBArxIZKgd9ITxoZO+Mkk5kEtdIf+32f7fF7nbFc2mbg5/zi/nofBpbv7OeXV+tt6CYV/ol1CvY/8mABzDg7u9fk4CHn0XhD2PDQmNTfZU66RsRVBYjBh2i/fP7U4Ob6ffPs7bsOfVoQerT0sfYyewFqE3nz6EGD2vG1446mAK+/fu8SlKR+mgANqb5vPHsBHj952uDjq5fN5dWLDn1aIO5D3zfxmD97AT7cXC92wUGYIxLLebTwo60qwO3t7yZHLJLzaOEfonUQOhQdmFrQgr7e99K9tMvlcp2KEfMuzs+aXz9/LHLwYHzJtwY/xyYvNz6nORecG6nX13N+jK96A2JwqZV8yTu0LjnJ5p5D3+Sb0246UHgwMAcPOY/Gg36OTV5ufF8z18Ho4NSCFogRfuj9NfRb34xODh5yHo0H/Rw85DzaJo+/iV0OTnPSNYufwBjfZ/qwY4xP9hMYq5jFT2C1Wi28oig9jId9/NLcqfTiJzDVBqZ+Tvq81m86FSPm4e9FYe1McJPq42Q1lo90DB90vrF9rN2P5+hXvQEPl8vuvu5GlSJBPvRzSdD5OW9uraoAEpC4zbpYBGI6H+ISQ35p3qH1qgLEJiTudiXWivVPma0KIFFJ/y/Jy2frAkTyWgucOlsVQNLeAElrxfqnTFUBXHb8YSFRSQdiOh/iEkN+ad6h9aoCfFutuv+5lWyKxPjQz22Yzs95c2utC4qLSv+CE306f6xNWsuasX6/pfPHelbtOu2iaRZuZP5UTKHzoZ/6Yjof+rQUOh/6qS+m85uJf6o+gYn3NOnj7gowabmP8GF3b8AR/lJG3dLQYn8AAAD//6GlkWQAAAAGSURBVAMAx9VOX0OUZOQAAAAASUVORK5CYII=\"}]}";

/***/ },

/***/ 3970
(module) {

"use strict";
module.exports = "{\"meta\":{\"format_version\":\"5.0\",\"model_format\":\"eme_entity\",\"box_uv\":false},\"name\":\"scarecrow\",\"credit\":\"Markus Bordihn\",\"model_identifier\":\"scarecrow\",\"visible_box\":[1,2.1,0],\"variable_placeholders\":\"\",\"multi_file_ruleset\":\"\",\"variable_placeholder_buttons\":[],\"timeline_setups\":[],\"unhandled_root_fields\":{},\"resolution\":{\"width\":64,\"height\":64},\"elements\":[{\"name\":\"tub\",\"box_uv\":false,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[-5,0,-5],\"to\":[5,5,5],\"autouv\":0,\"color\":0,\"origin\":[0,0,0],\"faces\":{\"north\":{\"uv\":[20,0,40,10],\"texture\":0},\"east\":{\"uv\":[20,0,40,10],\"texture\":0},\"south\":{\"uv\":[20,0,40,10],\"texture\":0},\"west\":{\"uv\":[20,0,40,10],\"texture\":0},\"up\":{\"uv\":[0,0,0,0],\"texture\":null},\"down\":{\"uv\":[0,0,0,0],\"texture\":null}},\"type\":\"cube\",\"uuid\":\"8b18a779-4be4-4568-add5-97a8d1f48866\"},{\"name\":\"tub_inside\",\"box_uv\":false,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[-1,-1,-1],\"to\":[1,9,1],\"autouv\":0,\"color\":1,\"inflate\":-6,\"origin\":[0,0,0],\"faces\":{\"north\":{\"uv\":[20,4,40,0],\"texture\":0},\"east\":{\"uv\":[20,4,40,0],\"texture\":0},\"south\":{\"uv\":[20,4,40,0],\"texture\":0},\"west\":{\"uv\":[20,4,40,0],\"texture\":0},\"up\":{\"uv\":[0,0,0,0],\"texture\":null},\"down\":{\"uv\":[0,0,0,0],\"texture\":null}},\"type\":\"cube\",\"uuid\":\"9a9180a3-a31b-4132-ac4e-6e2bf4fcf27b\"},{\"name\":\"soil\",\"box_uv\":false,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[-5,3.5,-5],\"to\":[5,3.5,5],\"autouv\":1,\"color\":2,\"origin\":[0,3.5,0],\"faces\":{\"north\":{\"uv\":[0,0,10,0],\"texture\":null},\"east\":{\"uv\":[0,0,10,0],\"texture\":null},\"south\":{\"uv\":[0,0,10,0],\"texture\":null},\"west\":{\"uv\":[0,0,10,0],\"texture\":null},\"up\":{\"uv\":[0,0,20,20],\"texture\":0},\"down\":{\"uv\":[0,0,10,10],\"texture\":null}},\"type\":\"cube\",\"uuid\":\"068a8b4b-0ad4-49c5-a65a-91b469a30444\"},{\"name\":\"pole\",\"box_uv\":false,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[-1,0,-1],\"to\":[1,26,1],\"autouv\":0,\"color\":4,\"origin\":[0,0,0],\"faces\":{\"north\":{\"uv\":[10,26,62,22],\"texture\":0,\"rotation\":90},\"east\":{\"uv\":[52,24,0,20],\"texture\":0,\"rotation\":90},\"south\":{\"uv\":[64,20,12,24],\"texture\":0,\"rotation\":90},\"west\":{\"uv\":[0,28,52,24],\"texture\":0,\"rotation\":90},\"up\":{\"uv\":[0,0,0,0],\"texture\":null},\"down\":{\"uv\":[0,0,0,0],\"texture\":null}},\"type\":\"cube\",\"uuid\":\"7704563f-813f-495e-a92c-68782823c12e\"},{\"name\":\"crossbar\",\"box_uv\":false,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[-12,19.25,-0.75],\"to\":[12,20.75,0.75],\"autouv\":0,\"color\":5,\"origin\":[0,-0.25,0],\"faces\":{\"north\":{\"uv\":[4,20,52,24],\"texture\":0},\"east\":{\"uv\":[20,10,24,14],\"texture\":0},\"south\":{\"uv\":[14,24,62,20],\"texture\":0},\"west\":{\"uv\":[24,10,20,14],\"texture\":0},\"up\":{\"uv\":[48,24,0,28],\"texture\":0},\"down\":{\"uv\":[4,20,52,24],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"b303178a-3210-4bcc-a5e0-b2d30d645e78\"},{\"name\":\"shirt\",\"box_uv\":false,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[-4,12,-2],\"to\":[4,22,2],\"autouv\":1,\"color\":6,\"origin\":[0,0,0],\"faces\":{\"north\":{\"uv\":[0,24,16,44],\"texture\":2},\"east\":{\"uv\":[0,0,0,0],\"texture\":null},\"south\":{\"uv\":[0,0,0,0],\"texture\":null},\"west\":{\"uv\":[0,0,0,0],\"texture\":null},\"up\":{\"uv\":[48,14,64,22],\"texture\":2},\"down\":{\"uv\":[0,0,0,0],\"texture\":null}},\"type\":\"cube\",\"uuid\":\"b74afe51-1f02-4057-a674-8dba3f7bc3e6\"},{\"name\":\"coat\",\"box_uv\":false,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[-4,12,-2],\"to\":[4,22,2],\"autouv\":1,\"color\":7,\"inflate\":0.5,\"origin\":[0,0,0],\"faces\":{\"north\":{\"uv\":[24,0,40,20],\"texture\":2},\"east\":{\"uv\":[0,44,8,64],\"texture\":2},\"south\":{\"uv\":[16,24,32,44],\"texture\":2},\"west\":{\"uv\":[8,44,0,64],\"texture\":2},\"up\":{\"uv\":[48,22,64,30],\"texture\":2},\"down\":{\"uv\":[48,22,64,30],\"texture\":2}},\"type\":\"cube\",\"uuid\":\"bbd68878-b8f2-436d-ad24-e5ee140fab62\"},{\"name\":\"rope\",\"box_uv\":false,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[-2,22.5,-2],\"to\":[2,23.5,2],\"autouv\":1,\"color\":0,\"origin\":[0,0,0],\"faces\":{\"north\":{\"uv\":[24,20,32,22],\"texture\":2},\"east\":{\"uv\":[24,20,32,22],\"texture\":2},\"south\":{\"uv\":[24,20,32,22],\"texture\":2},\"west\":{\"uv\":[24,20,32,22],\"texture\":2},\"up\":{\"uv\":[0,0,0,0],\"texture\":null},\"down\":{\"uv\":[0,0,0,0],\"texture\":null}},\"type\":\"cube\",\"uuid\":\"9e8d1732-de87-4942-ad0f-da499ac6b078\"},{\"name\":\"hem_straw\",\"box_uv\":false,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[-4,9,0],\"to\":[4,13,0],\"autouv\":1,\"color\":1,\"rotation\":[0,35,0],\"origin\":[0,11,0],\"faces\":{\"north\":{\"uv\":[48,30,64,38],\"texture\":2},\"east\":{\"uv\":[0,0,0,0],\"texture\":null},\"south\":{\"uv\":[0,0,0,0],\"texture\":null},\"west\":{\"uv\":[0,0,0,0],\"texture\":null},\"up\":{\"uv\":[0,0,0,0],\"texture\":null},\"down\":{\"uv\":[0,0,0,0],\"texture\":null}},\"type\":\"cube\",\"uuid\":\"ed8163cc-079c-4dd4-a147-1a961ba7e768\"},{\"name\":\"hem_straw2\",\"box_uv\":false,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[-4,8,0],\"to\":[4,12,0],\"autouv\":1,\"color\":2,\"rotation\":[0,-35,0],\"origin\":[0,10,0],\"faces\":{\"north\":{\"uv\":[48,30,64,38],\"texture\":2},\"east\":{\"uv\":[0,0,0,0],\"texture\":null},\"south\":{\"uv\":[0,0,0,0],\"texture\":null},\"west\":{\"uv\":[0,0,0,0],\"texture\":null},\"up\":{\"uv\":[0,0,0,0],\"texture\":null},\"down\":{\"uv\":[0,0,0,0],\"texture\":null}},\"type\":\"cube\",\"uuid\":\"d5a59902-4baa-4a26-a8e0-087ddba09335\"},{\"name\":\"left_sleeve\",\"box_uv\":false,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[4.5,18.75,-2],\"to\":[10.5,22.75,2],\"autouv\":1,\"color\":3,\"origin\":[0,0.25,0],\"faces\":{\"north\":{\"uv\":[48,38,60,46],\"texture\":2},\"east\":{\"uv\":[42,52,50,60],\"texture\":2},\"south\":{\"uv\":[48,38,60,46],\"texture\":2},\"west\":{\"uv\":[0,0,0,0],\"texture\":null},\"up\":{\"uv\":[48,38,60,46],\"texture\":2},\"down\":{\"uv\":[48,38,60,46],\"texture\":2}},\"type\":\"cube\",\"uuid\":\"5f4fc97c-5a89-497b-aa44-014f0816f75f\"},{\"name\":\"left_hand_straw\",\"box_uv\":false,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[10,18.5,0],\"to\":[14.5,23.5,0],\"autouv\":1,\"color\":4,\"rotation\":[40,0,0],\"origin\":[12,21,0],\"faces\":{\"north\":{\"uv\":[20,44,30,54],\"texture\":2},\"east\":{\"uv\":[0,0,0,0],\"texture\":null},\"south\":{\"uv\":[0,0,0,0],\"texture\":null},\"west\":{\"uv\":[0,0,0,0],\"texture\":null},\"up\":{\"uv\":[0,0,0,0],\"texture\":null},\"down\":{\"uv\":[0,0,0,0],\"texture\":null}},\"type\":\"cube\",\"uuid\":\"ff070f91-a60f-433c-ad7e-d4b48807eef5\"},{\"name\":\"left_hand_straw2\",\"box_uv\":false,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[10,18.5,0],\"to\":[14.5,23.5,0],\"autouv\":1,\"color\":5,\"rotation\":[-40,0,0],\"origin\":[12,21,0],\"faces\":{\"north\":{\"uv\":[20,44,30,54],\"texture\":2},\"east\":{\"uv\":[0,0,0,0],\"texture\":null},\"south\":{\"uv\":[0,0,0,0],\"texture\":null},\"west\":{\"uv\":[0,0,0,0],\"texture\":null},\"up\":{\"uv\":[0,0,0,0],\"texture\":null},\"down\":{\"uv\":[0,0,0,0],\"texture\":null}},\"type\":\"cube\",\"uuid\":\"00e9d79a-4c29-469e-acc8-e6043aeaf517\"},{\"name\":\"right_sleeve\",\"box_uv\":false,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[-10.5,18.5,-2],\"to\":[-4.5,22.5,2],\"autouv\":1,\"color\":7,\"origin\":[0,0,0],\"faces\":{\"north\":{\"uv\":[48,38,60,46],\"texture\":2},\"east\":{\"uv\":[0,0,0,0],\"texture\":null},\"south\":{\"uv\":[48,38,60,46],\"texture\":2},\"west\":{\"uv\":[42,52,50,60],\"texture\":2},\"up\":{\"uv\":[48,38,60,46],\"texture\":2},\"down\":{\"uv\":[48,38,60,46],\"texture\":2}},\"type\":\"cube\",\"uuid\":\"521a4732-aa40-46b2-aa88-4cc4527caaaa\"},{\"name\":\"right_hand_straw\",\"box_uv\":false,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[-14.5,18,0],\"to\":[-10,23,0],\"autouv\":1,\"color\":0,\"rotation\":[40,0,0],\"origin\":[-12,20.5,0],\"faces\":{\"north\":{\"uv\":[30,44,20,54],\"texture\":2},\"east\":{\"uv\":[0,0,0,0],\"texture\":null},\"south\":{\"uv\":[0,0,0,0],\"texture\":null},\"west\":{\"uv\":[0,0,0,0],\"texture\":null},\"up\":{\"uv\":[0,0,0,0],\"texture\":null},\"down\":{\"uv\":[0,0,0,0],\"texture\":null}},\"type\":\"cube\",\"uuid\":\"be5a4892-2166-45b3-a048-cd8e9c4e6907\"},{\"name\":\"right_hand_straw2\",\"box_uv\":false,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[-14.5,18,0],\"to\":[-10,23,0],\"autouv\":1,\"color\":1,\"rotation\":[-40,0,0],\"origin\":[-12,20.5,0],\"faces\":{\"north\":{\"uv\":[30,44,20,54],\"texture\":2},\"east\":{\"uv\":[0,0,0,0],\"texture\":null},\"south\":{\"uv\":[0,0,0,0],\"texture\":null},\"west\":{\"uv\":[0,0,0,0],\"texture\":null},\"up\":{\"uv\":[0,0,0,0],\"texture\":null},\"down\":{\"uv\":[0,0,0,0],\"texture\":null}},\"type\":\"cube\",\"uuid\":\"8c6ea6e5-04ce-4621-ab83-9342407f619c\"},{\"name\":\"crow_body\",\"box_uv\":false,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[-9.5,22.5,-2.5],\"to\":[-6.5,25.5,2.5],\"autouv\":1,\"color\":2,\"rotation\":[-8,0,0],\"origin\":[-8,22.5,0],\"faces\":{\"north\":{\"uv\":[12,12,24,24],\"texture\":1},\"east\":{\"uv\":[0,0,20,12],\"texture\":1},\"south\":{\"uv\":[12,12,24,24],\"texture\":1},\"west\":{\"uv\":[20,0,0,12],\"texture\":1},\"up\":{\"uv\":[0,12,12,32],\"texture\":1},\"down\":{\"uv\":[0,12,12,32],\"texture\":1}},\"type\":\"cube\",\"uuid\":\"f5c47e21-6ece-4aeb-a394-2d4998cfa7f4\"},{\"name\":\"crow_head\",\"box_uv\":false,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[-9.5,24.5,-4.5],\"to\":[-6.5,27.5,-1.5],\"autouv\":1,\"color\":3,\"rotation\":[0,-20,0],\"origin\":[-8,26,-3],\"faces\":{\"north\":{\"uv\":[20,0,32,12],\"texture\":1},\"east\":{\"uv\":[12,24,24,36],\"texture\":1},\"south\":{\"uv\":[12,12,24,24],\"texture\":1},\"west\":{\"uv\":[24,24,12,36],\"texture\":1},\"up\":{\"uv\":[12,12,24,24],\"texture\":1},\"down\":{\"uv\":[12,12,24,24],\"texture\":1}},\"type\":\"cube\",\"uuid\":\"4e424a68-1f23-4ff7-a83e-33ef5ab0c81d\"},{\"name\":\"crow_beak\",\"box_uv\":false,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[-8.55,25,-6],\"to\":[-7.55,26,-4.5],\"autouv\":0,\"color\":4,\"rotation\":[0,-20,0],\"origin\":[-8.05,26,-3],\"faces\":{\"north\":{\"uv\":[24,24,28,28],\"texture\":1},\"east\":{\"uv\":[24,24,28,28],\"texture\":1},\"south\":{\"uv\":[24,24,28,28],\"texture\":1},\"west\":{\"uv\":[24,24,28,28],\"texture\":1},\"up\":{\"uv\":[24,23,28,28],\"texture\":1,\"rotation\":180},\"down\":{\"uv\":[24,24,28,28],\"texture\":1}},\"type\":\"cube\",\"uuid\":\"66ddfb82-385e-442e-ac6f-9350019c9a4f\"},{\"name\":\"crow_tail\",\"box_uv\":false,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[-9,21.5,3.5],\"to\":[-7,24.5,3.5],\"autouv\":1,\"color\":5,\"rotation\":[-125,0,-180],\"origin\":[-8,23,3.5],\"faces\":{\"north\":{\"uv\":[24,12,32,24],\"texture\":1},\"east\":{\"uv\":[0,0,0,0],\"texture\":null},\"south\":{\"uv\":[0,0,0,0],\"texture\":null},\"west\":{\"uv\":[0,0,0,0],\"texture\":null},\"up\":{\"uv\":[0,0,0,0],\"texture\":null},\"down\":{\"uv\":[0,0,0,0],\"texture\":null}},\"type\":\"cube\",\"uuid\":\"5596b1b3-5ef9-46a8-a3af-9d4f44a1efb5\"},{\"name\":\"sack\",\"box_uv\":false,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[-4,23,-4],\"to\":[4,30,4],\"autouv\":1,\"color\":6,\"origin\":[0,0,0],\"faces\":{\"north\":{\"uv\":[32,36,48,50],\"texture\":2},\"east\":{\"uv\":[40,0,56,14],\"texture\":2},\"south\":{\"uv\":[40,0,56,14],\"texture\":2},\"west\":{\"uv\":[40,0,56,14],\"texture\":2},\"up\":{\"uv\":[0,0,0,0],\"texture\":null},\"down\":{\"uv\":[32,20,48,36],\"texture\":2}},\"type\":\"cube\",\"uuid\":\"7b5c9c71-3209-493b-a928-b5985c52fad3\"},{\"name\":\"hat_brim\",\"box_uv\":false,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[-6,29.5,-6],\"to\":[6,30.5,6],\"autouv\":0,\"color\":7,\"origin\":[0,0,0],\"faces\":{\"north\":{\"uv\":[0,0,24,2],\"texture\":2},\"east\":{\"uv\":[0,22,24,24],\"texture\":2},\"south\":{\"uv\":[0,22,24,24],\"texture\":2},\"west\":{\"uv\":[0,0,24,2],\"texture\":2},\"up\":{\"uv\":[0,0,24,24],\"texture\":2},\"down\":{\"uv\":[0,0,24,24],\"texture\":2}},\"type\":\"cube\",\"uuid\":\"0c5a5492-f499-4b2f-a1e3-31e767b31940\"},{\"name\":\"hat_crown\",\"box_uv\":false,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[-3,30.5,-3],\"to\":[3,33.5,3],\"autouv\":1,\"color\":0,\"origin\":[0,0,0],\"faces\":{\"north\":{\"uv\":[48,46,60,52],\"texture\":2},\"east\":{\"uv\":[48,46,60,52],\"texture\":2},\"south\":{\"uv\":[48,46,60,52],\"texture\":2},\"west\":{\"uv\":[48,46,60,52],\"texture\":2},\"up\":{\"uv\":[8,44,20,56],\"texture\":2},\"down\":{\"uv\":[0,0,0,0],\"texture\":null}},\"type\":\"cube\",\"uuid\":\"7be0de2c-f637-464f-af63-611baaa26b63\"},{\"name\":\"fringe_left\",\"box_uv\":false,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[1.1,26.5,0],\"to\":[7.1,29.5,0],\"autouv\":0,\"color\":1,\"rotation\":[0,-90,0],\"origin\":[4.1,29.5,0],\"faces\":{\"north\":{\"uv\":[42,50,30,56],\"texture\":2},\"east\":{\"uv\":[0,0,0,0],\"texture\":null},\"south\":{\"uv\":[0,0,0,0],\"texture\":null},\"west\":{\"uv\":[0,0,0,0],\"texture\":null},\"up\":{\"uv\":[0,0,0,0],\"texture\":null},\"down\":{\"uv\":[0,0,0,0],\"texture\":null}},\"type\":\"cube\",\"uuid\":\"dc180345-e882-4c03-a886-6bbea38b627c\"},{\"name\":\"fringe_right\",\"box_uv\":false,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[-7.1,26.5,0],\"to\":[-1.1,29.5,0],\"autouv\":1,\"color\":2,\"rotation\":[0,90,0],\"origin\":[-4.1,29.5,0],\"faces\":{\"north\":{\"uv\":[30,50,42,56],\"texture\":2},\"east\":{\"uv\":[0,0,0,0],\"texture\":null},\"south\":{\"uv\":[0,0,0,0],\"texture\":null},\"west\":{\"uv\":[0,0,0,0],\"texture\":null},\"up\":{\"uv\":[0,0,0,0],\"texture\":null},\"down\":{\"uv\":[0,0,0,0],\"texture\":null}},\"type\":\"cube\",\"uuid\":\"65cc992e-75cd-4053-ab82-a752d438eddd\"}],\"groups\":[{\"name\":\"tub\",\"uuid\":\"0041c031-ba27-4444-aeb5-a7e26126f02d\",\"export\":true,\"locked\":false,\"scope\":0,\"selected\":false,\"visibility\":true,\"_static\":{\"properties\":{},\"temp_data\":{}},\"origin\":[0,0,0],\"rotation\":[0,0,0],\"color\":0,\"children\":[],\"reset\":false,\"shade\":true,\"mirror_uv\":false,\"autouv\":0,\"isOpen\":false,\"primary_selected\":false},{\"name\":\"post\",\"uuid\":\"195f96a0-294e-4d5d-afee-1e0228fe3111\",\"export\":true,\"locked\":false,\"scope\":0,\"selected\":false,\"visibility\":true,\"_static\":{\"properties\":{},\"temp_data\":{}},\"origin\":[0,0,0],\"rotation\":[0,0,0],\"color\":1,\"children\":[],\"reset\":false,\"shade\":true,\"mirror_uv\":false,\"autouv\":0,\"isOpen\":false,\"primary_selected\":false},{\"name\":\"left_sleeve\",\"uuid\":\"afea822c-b775-49a2-a84c-38fddb200f47\",\"export\":true,\"locked\":false,\"scope\":0,\"selected\":false,\"visibility\":true,\"_static\":{\"properties\":{},\"temp_data\":{}},\"origin\":[4.5,22,0],\"rotation\":[0,0,-7],\"color\":2,\"children\":[],\"reset\":false,\"shade\":true,\"mirror_uv\":false,\"autouv\":0,\"isOpen\":false,\"primary_selected\":false},{\"name\":\"right_sleeve\",\"uuid\":\"b91b70dd-f90d-47a8-a395-ca37c82ea45c\",\"export\":true,\"locked\":false,\"scope\":0,\"selected\":false,\"visibility\":true,\"_static\":{\"properties\":{},\"temp_data\":{}},\"origin\":[-4.5,22,0],\"rotation\":[0,0,4],\"color\":3,\"children\":[],\"reset\":false,\"shade\":true,\"mirror_uv\":false,\"autouv\":0,\"isOpen\":false,\"primary_selected\":false},{\"name\":\"sack_head\",\"uuid\":\"9134c06f-c2c7-4279-ae5c-084f72b9f9f6\",\"export\":true,\"locked\":false,\"scope\":0,\"selected\":false,\"visibility\":true,\"_static\":{\"properties\":{},\"temp_data\":{}},\"origin\":[0,23,0],\"rotation\":[0,-6,6],\"color\":4,\"children\":[],\"reset\":false,\"shade\":true,\"mirror_uv\":false,\"autouv\":0,\"isOpen\":false,\"primary_selected\":false},{\"name\":\"body\",\"uuid\":\"9cee4987-59a0-4e3c-a17f-20fe985837af\",\"export\":true,\"locked\":false,\"scope\":0,\"selected\":false,\"visibility\":true,\"_static\":{\"properties\":{},\"temp_data\":{}},\"origin\":[0,12,0],\"rotation\":[0,0,0],\"color\":5,\"children\":[],\"reset\":false,\"shade\":true,\"mirror_uv\":false,\"autouv\":0,\"isOpen\":false,\"primary_selected\":false},{\"name\":\"crow\",\"uuid\":\"5f33cde4-6bae-1773-7b0a-d685270372d1\",\"export\":true,\"locked\":false,\"scope\":0,\"selected\":false,\"visibility\":true,\"_static\":{\"properties\":{},\"temp_data\":{}},\"origin\":[-4.5,22,0],\"rotation\":[0,0,0],\"color\":0,\"children\":[],\"reset\":false,\"shade\":true,\"mirror_uv\":false,\"autouv\":0,\"isOpen\":false,\"primary_selected\":false}],\"outliner\":[{\"uuid\":\"0041c031-ba27-4444-aeb5-a7e26126f02d\",\"isOpen\":false,\"children\":[\"8b18a779-4be4-4568-add5-97a8d1f48866\",\"9a9180a3-a31b-4132-ac4e-6e2bf4fcf27b\",\"068a8b4b-0ad4-49c5-a65a-91b469a30444\"]},{\"uuid\":\"195f96a0-294e-4d5d-afee-1e0228fe3111\",\"isOpen\":false,\"children\":[\"7704563f-813f-495e-a92c-68782823c12e\",\"b303178a-3210-4bcc-a5e0-b2d30d645e78\"]},{\"uuid\":\"9cee4987-59a0-4e3c-a17f-20fe985837af\",\"isOpen\":false,\"children\":[\"b74afe51-1f02-4057-a674-8dba3f7bc3e6\",\"bbd68878-b8f2-436d-ad24-e5ee140fab62\",\"9e8d1732-de87-4942-ad0f-da499ac6b078\",\"ed8163cc-079c-4dd4-a147-1a961ba7e768\",\"d5a59902-4baa-4a26-a8e0-087ddba09335\",{\"uuid\":\"afea822c-b775-49a2-a84c-38fddb200f47\",\"isOpen\":false,\"children\":[\"5f4fc97c-5a89-497b-aa44-014f0816f75f\",\"ff070f91-a60f-433c-ad7e-d4b48807eef5\",\"00e9d79a-4c29-469e-acc8-e6043aeaf517\"]},{\"uuid\":\"b91b70dd-f90d-47a8-a395-ca37c82ea45c\",\"isOpen\":false,\"children\":[\"521a4732-aa40-46b2-aa88-4cc4527caaaa\",\"be5a4892-2166-45b3-a048-cd8e9c4e6907\",\"8c6ea6e5-04ce-4621-ab83-9342407f619c\",{\"uuid\":\"5f33cde4-6bae-1773-7b0a-d685270372d1\",\"isOpen\":false,\"children\":[\"f5c47e21-6ece-4aeb-a394-2d4998cfa7f4\",\"4e424a68-1f23-4ff7-a83e-33ef5ab0c81d\",\"66ddfb82-385e-442e-ac6f-9350019c9a4f\",\"5596b1b3-5ef9-46a8-a3af-9d4f44a1efb5\"]}]},{\"uuid\":\"9134c06f-c2c7-4279-ae5c-084f72b9f9f6\",\"isOpen\":false,\"children\":[\"7b5c9c71-3209-493b-a928-b5985c52fad3\",\"0c5a5492-f499-4b2f-a1e3-31e767b31940\",\"7be0de2c-f637-464f-af63-611baaa26b63\",\"dc180345-e882-4c03-a886-6bbea38b627c\",\"65cc992e-75cd-4053-ab82-a752d438eddd\"]}]}],\"textures\":[{\"name\":\"scarecrow_post.png\",\"relative_path\":\"../../textures/entity/scarecrow_post.png\",\"folder\":\"entity\",\"namespace\":\"easy_model_entities_examples\",\"id\":\"post\",\"group\":\"\",\"scope\":0,\"width\":32,\"height\":32,\"uv_width\":64,\"uv_height\":64,\"particle\":false,\"use_as_default\":false,\"layers_enabled\":false,\"sync_to_project\":\"\",\"file_format\":\"png\",\"render_mode\":\"default\",\"render_sides\":\"auto\",\"wrap_mode\":\"limited\",\"pbr_channel\":\"color\",\"fps\":7,\"force_translucent\":false,\"frame_time\":1,\"frame_order_type\":\"loop\",\"frame_order\":\"\",\"frame_interpolate\":false,\"visible\":true,\"internal\":true,\"saved\":true,\"uuid\":\"a580ba36-4be8-89a8-207b-7fde08088924\",\"source\":\"data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAACQklEQVR4AeyWPUubURTHT57SSuWxhUZK01aaKaFDqOCUToFCproWOnUrdO4X6AdoP0ehazsJBRfNohhxEOMS8V3MoAZFBeP9HTjhGIMaUQd5Av+ce/7nnHte7s0lUeZZ3BrJZS7F90/F1s9v5daPLyWVrA3G4SM9fqKB/j7JDQ0K0gMOZNIDatvoL8jig4JMbMYqZw6yAjyHT4/5JSJgb/8QIfHjR0JClPXGnsA3D45QZbU6JvHWpAweL6l8sT8nAK5vpya782Pqo849fGkBJCE5E/Cx8Ka/Gi5L8/l72X74RiVrOgaHT3Py5G1Z8DH/q0otAGeS0TVAN9hEmABdWresT5YrAoxbDVOyuKtKLYDuuwV4nuPIv07Lv0ot9fv/3BkYN16tp7rtcxGnBTB6n4wAdHibSGk4K+OzdUw3Ci2AJCTzO3MkXv/1p5K6Tod+j25rLQADRSDp3M7dc9huA+0CbHM6t8RwFNQ5HfibQvR1dEQ+FnMSXsM2Su+yysHnh9LyMh0Lrxzwrx+6BzZeReB5dGweZo/CDeZmy3RtvQ0uG3y47RLOvY21RlN9sOHjY1jj/7eyIMDH4UsMdgN2YiLfOR0DJgDPzQc8yXYMTAM7fgA/w2gxL58/FBTEGbATYzaTxEd0ZaAiKqNildW6YOO87WKiL6w0dBLmQxwwnjXA1zBVWxPrnmlgB1Egzz0qYeNUMCo67V4PG6kP/sDbOnXzZV9vO/croNu7RFJAMoFkAskEkgkkE0gmcP8ncNl/i1MAAAD//45vtq0AAAAGSURBVAMAEZ/dUPd1Tv8AAAAASUVORK5CYII=\"},{\"name\":\"scarecrow_crow.png\",\"relative_path\":\"../../textures/entity/scarecrow_crow.png\",\"folder\":\"entity\",\"namespace\":\"easy_model_entities_examples\",\"id\":\"crow\",\"group\":\"\",\"scope\":0,\"width\":16,\"height\":16,\"uv_width\":16,\"uv_height\":16,\"particle\":false,\"use_as_default\":false,\"layers_enabled\":false,\"sync_to_project\":\"\",\"file_format\":\"png\",\"render_mode\":\"default\",\"render_sides\":\"double\",\"wrap_mode\":\"limited\",\"pbr_channel\":\"color\",\"fps\":7,\"force_translucent\":false,\"frame_time\":1,\"frame_order_type\":\"loop\",\"frame_order\":\"\",\"frame_interpolate\":false,\"visible\":true,\"internal\":true,\"saved\":true,\"uuid\":\"bab26701-f1cf-67be-c2a0-a73490f6702c\",\"source\":\"data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAYAAAAf8/9hAAAA5klEQVR4AexRMQ6CQBBctsNoc1aKpfIBE3yAhY2Jpb2v8BWWfsHCxo/4AbQUqbxGIyUyq2cOEgRjK8ne3M7tzs1y7PX8VKnuO5D3B8M0GE1TIFV87LotchtNCVObJFeKopCAhitD1peYRMQIZZjcb1JvUJKShcEr1QFIQFC1O0/RzJmQHxZGsX2OHNYlXk7s8+KeUah1LPPCMnLBrFnrs1NsKOYygk16nk9wMRkHNl26l1cwt+I11quFuNlsd5W3Q5WPh70TnUIHdmF9Nl8SEId1IjcCRIxYnWbU5ARAfBt/AaKf/8EDAAD//2E/AYsAAAAGSURBVAMANy1lIb/o8XkAAAAASUVORK5CYII=\"},{\"name\":\"scarecrow_body.png\",\"relative_path\":\"../../textures/entity/scarecrow_body.png\",\"folder\":\"entity\",\"namespace\":\"easy_model_entities_examples\",\"id\":\"body\",\"group\":\"\",\"scope\":0,\"width\":32,\"height\":32,\"uv_width\":64,\"uv_height\":64,\"particle\":false,\"use_as_default\":false,\"layers_enabled\":false,\"sync_to_project\":\"\",\"file_format\":\"png\",\"render_mode\":\"default\",\"render_sides\":\"double\",\"wrap_mode\":\"limited\",\"pbr_channel\":\"color\",\"fps\":7,\"force_translucent\":false,\"frame_time\":1,\"frame_order_type\":\"loop\",\"frame_order\":\"\",\"frame_interpolate\":false,\"visible\":true,\"internal\":true,\"saved\":true,\"uuid\":\"89bda410-2081-86c3-582e-047d59644cda\",\"source\":\"data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAAFDklEQVR4AZyWT0xcVRTGz7xoWohDQEF9Y2PB2CEgNpGxMSEqNE3UUFgZY2ijMUZrujIpuHKDMcaFQOLKpHVhrIEYo11A1JrUTtsEE3VYlVJQC5I6g4JCGMqfYPK8v0vO4zLAzNTJfO/7zrn3vnPun3fe8xJ1NUH3688XROfx1oC+nW8eDeIH/EByfvg6XmwKLp45GaL//eOhVn/OMPHan2y0vvTcvOQDnfzKCigvMnOLoqCjamV8LjwMAm/wgmSXV5DbkF1etb70zLy0tzYKM7YOc0EnGmskk5kXv7LMwrgtY+dqbIWnAo5VlpsE1pB54SbhBs9mV7bMPjV209rcLO8K0EFBEqrzMUnQzsxh36+QaLQEGc48VlUWatuww8XbwXdbro72tm393Zm7Oj27uK3vbSdAwJvrDQKL+Q0MDpnr5p8gGRMIBrl6s+eGKiqB9NzCRm9zPT/bIPc9GBfYmNv+XX2Dkd6zlyIw8EdnRZK/SeqrEUlf+VU6qh8IQE9jfQC2JBAt3bvthgSPlu4J/c9WXZU/pycExqkrgS6EWMkeAW4/Tx87gkdLNw6R24FD6fr7Tp+V5cnvpM/wxC+ZCMzjN/D5cMQdpzqzsipAbWV8wK5A1Mw8aoJrPdBOLrMS2G2PPywtDfsF7nypOYBBz6l2q2EX2fV/BTA2vbImAI0PeMmRMRmfnpGfr0+aSriwKxiUMdWSfdU9hq3fHDrYBYcPO5vYJ0Ce2C8DU39EYIAPeB0lJdJya1VimTnLuToa2yu1jb5FyzP1wrtAQe0niG+edw2IjcZntamObA/AhhVsnd0CGqJ33gFZuBoHRSd5eVRgoJo2BQEJDNDqL8TexOKSPSTNb79mmYOhmja9gVY5bFdjF4OWp+sCQF8YoL142V3il+yVS+99bNnVtEmRP505s0frsBPtFdL/QVMAA1djh1ugA3bjrHnRaJur8RGQwGiAxodOPHK3gGNvDUdghdpFJxCPx7ifBbq2zBxMAxwEhF24vtrWobBGoP2qzXpT8AwQyL0xNqBmgETdPlHEzNOgWtl3gqkuO/SFTQi74BkgCAFJAsYG2CBjvoC6+r617/3eT4ct41O889myJB6rDnh0Xc1YEim4BampG5Icv2a/dhiE7QJf58tN0v3RBYGxkz9mhGTQPLY8NTBQTRsIE6As4gBb9JIpnxlTIQ26z3wZyRrbBf0J1n3ySBg0Zapq9tbOn3b0d+FlnjLfcgbRo49K6kC5LCXqJHb4kGX0sZYmSTxULd0nauw4XkCDHyYEBjh7Tj0nfPuxAjA2CdFGtUub5GGgmjbgsSwKHIrx6bSw1yBaunFqx79uCxZ/eiHgJGs/+I13z9m9R+sXEFvCB0lLbb0wCRig4/f4dLUIt2BiIm0deskur6k0iSxYnf5rRVKj/8jFT44EJIOTIO3NtXb52YqBb65ajc+2mxcYk9iKjfvRHibA4cCRD7F7SwRQTFgFqlrM/1sSB9el81U/RGpsMvwqil6fkvjvM1tQ63xhhQm41Y1s3a8gTYqgrAKPDyvAc0xFU1bNW1KRPni/dI1ci7joHbth6wD39Xi2EVQ3mL2Hdd/TJluS4eb4D79ywQ4mGVYDn7JqDltqZFIAGv9u8JgtSQA6DZz/IXL63Pchhq6MRPDRlguSwKecq7ELwW4BSQBNotCgYtpjfrmAQn293KpWaEAx7cnLYxEX+cZ4blXrTw7n6/u/2goN+g8AAP//ivYQAQAAAAZJREFUAwAVkJX6fegRbgAAAABJRU5ErkJggg==\"}],\"emeSettings\":{\"modelType\":\"entity\",\"presetType\":\"statue\",\"namespace\":\"example_org\",\"profileId\":\"scarecrow\",\"targetVersion\":\"1.21.1\",\"dimensions\":{\"width\":1.813,\"height\":2.156,\"eyeHeight\":1.833},\"rendering\":{\"visibleBoundsWidth\":1.813,\"visibleBoundsHeight\":2.156,\"visibleBoundsOffset\":[0,-0.062,0]}}}";

/***/ },

/***/ 9246
(module) {

"use strict";
module.exports = "{\"meta\":{\"format_version\":\"5.0\",\"model_format\":\"modded_entity\",\"box_uv\":true},\"name\":\"shrine\",\"credit\":\"Markus Bordihn\",\"model_identifier\":\"\",\"modded_entity_entity_class\":\"\",\"modded_entity_version\":\"1.17\",\"modded_entity_flip_y\":true,\"visible_box\":[1,1,0],\"variable_placeholders\":\"\",\"multi_file_ruleset\":\"\",\"variable_placeholder_buttons\":[],\"timeline_setups\":[],\"unhandled_root_fields\":{},\"resolution\":{\"width\":64,\"height\":64},\"elements\":[{\"name\":\"base_bottom\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[-8,0,-8],\"to\":[8,2,8],\"autouv\":1,\"color\":4,\"origin\":[0,1,0],\"faces\":{\"north\":{\"uv\":[16,16,32,18],\"texture\":0},\"east\":{\"uv\":[0,16,16,18],\"texture\":0},\"south\":{\"uv\":[48,16,64,18],\"texture\":0},\"west\":{\"uv\":[32,16,48,18],\"texture\":0},\"up\":{\"uv\":[32,16,16,0],\"texture\":0},\"down\":{\"uv\":[48,0,32,16],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"092824bb-ea4e-cacb-9066-ddd31bdba92b\"},{\"name\":\"base_middle\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[-7,2,-7],\"to\":[7,4,7],\"autouv\":1,\"color\":4,\"origin\":[-8,0,-8],\"uv_offset\":[0,18],\"faces\":{\"north\":{\"uv\":[14,32,28,34],\"texture\":0},\"east\":{\"uv\":[0,32,14,34],\"texture\":0},\"south\":{\"uv\":[42,32,56,34],\"texture\":0},\"west\":{\"uv\":[28,32,42,34],\"texture\":0},\"up\":{\"uv\":[28,32,14,18],\"texture\":0},\"down\":{\"uv\":[0,0,0,0],\"texture\":null}},\"type\":\"cube\",\"uuid\":\"00df3746-c2a1-4c1c-db42-5e9b1ccba552\"},{\"name\":\"pillar_nw\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[-7,4,-7],\"to\":[-4,14,-4],\"autouv\":1,\"color\":3,\"rotation\":[0,-90,0],\"origin\":[-5.5,9,-5.5],\"uv_offset\":[0,46],\"faces\":{\"north\":{\"uv\":[3,49,6,59],\"texture\":0},\"east\":{\"uv\":[0,49,3,59],\"texture\":0},\"south\":{\"uv\":[9,49,12,59],\"texture\":0},\"west\":{\"uv\":[6,49,9,59],\"texture\":0},\"up\":{\"uv\":[6,49,3,46],\"texture\":0},\"down\":{\"uv\":[9,46,6,49],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"6a80a760-4aa3-4cc1-b850-7ac3cc3ac351\"},{\"name\":\"pillar_ne\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[4,4,-7],\"to\":[7,14,-4],\"autouv\":1,\"color\":3,\"rotation\":[0,-180,0],\"origin\":[5.5,9,-5.5],\"uv_offset\":[0,46],\"faces\":{\"north\":{\"uv\":[3,49,6,59],\"texture\":0},\"east\":{\"uv\":[0,49,3,59],\"texture\":0},\"south\":{\"uv\":[9,49,12,59],\"texture\":0},\"west\":{\"uv\":[6,49,9,59],\"texture\":0},\"up\":{\"uv\":[6,49,3,46],\"texture\":0},\"down\":{\"uv\":[9,46,6,49],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"fecf438e-fdca-33e7-7aa9-34ab2cf419c9\"},{\"name\":\"pillar_sw\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[-7,4,4],\"to\":[-4,14,7],\"autouv\":1,\"color\":3,\"origin\":[-8,0,-8],\"uv_offset\":[0,46],\"faces\":{\"north\":{\"uv\":[3,49,6,59],\"texture\":0},\"east\":{\"uv\":[0,49,3,59],\"texture\":0},\"south\":{\"uv\":[9,49,12,59],\"texture\":0},\"west\":{\"uv\":[6,49,9,59],\"texture\":0},\"up\":{\"uv\":[6,49,3,46],\"texture\":0},\"down\":{\"uv\":[9,46,6,49],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"339b1ef5-0e60-1e82-d8ad-0a7d66a4b38a\"},{\"name\":\"pillar_se\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[4,4,4],\"to\":[7,14,7],\"autouv\":1,\"color\":3,\"rotation\":[0,90,0],\"origin\":[5.5,9,5.5],\"uv_offset\":[0,46],\"faces\":{\"north\":{\"uv\":[3,49,6,59],\"texture\":0},\"east\":{\"uv\":[0,49,3,59],\"texture\":0},\"south\":{\"uv\":[9,49,12,59],\"texture\":0},\"west\":{\"uv\":[6,49,9,59],\"texture\":0},\"up\":{\"uv\":[6,49,3,46],\"texture\":0},\"down\":{\"uv\":[9,46,6,49],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"c512c079-c3e6-e775-9bb2-cb6dab0509f8\"},{\"name\":\"cap_nw\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[-8,14,-8],\"to\":[-3,16,-3],\"autouv\":1,\"color\":2,\"rotation\":[0,45,0],\"origin\":[-5.5,15,-5.5],\"uv_offset\":[40,42],\"faces\":{\"north\":{\"uv\":[45,47,50,49],\"texture\":0},\"east\":{\"uv\":[40,47,45,49],\"texture\":0},\"south\":{\"uv\":[55,47,60,49],\"texture\":0},\"west\":{\"uv\":[50,47,55,49],\"texture\":0},\"up\":{\"uv\":[50,47,45,42],\"texture\":0},\"down\":{\"uv\":[55,42,50,47],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"51ab6ab0-f934-7790-59d0-b6f80e1a0028\"},{\"name\":\"cap_ne\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[3,14,-8],\"to\":[8,16,-3],\"autouv\":1,\"color\":2,\"rotation\":[0,45,0],\"origin\":[5.5,15,-5.5],\"uv_offset\":[40,42],\"faces\":{\"north\":{\"uv\":[45,47,50,49],\"texture\":0},\"east\":{\"uv\":[40,47,45,49],\"texture\":0},\"south\":{\"uv\":[55,47,60,49],\"texture\":0},\"west\":{\"uv\":[50,47,55,49],\"texture\":0},\"up\":{\"uv\":[50,47,45,42],\"texture\":0},\"down\":{\"uv\":[55,42,50,47],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"62390e5f-50dc-09cb-7e7c-5477cfbd4b5f\"},{\"name\":\"cap_sw\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[-8,14,3],\"to\":[-3,16,8],\"autouv\":1,\"color\":2,\"rotation\":[0,45,0],\"origin\":[-5.5,15,5.5],\"uv_offset\":[40,42],\"faces\":{\"north\":{\"uv\":[45,47,50,49],\"texture\":0},\"east\":{\"uv\":[40,47,45,49],\"texture\":0},\"south\":{\"uv\":[55,47,60,49],\"texture\":0},\"west\":{\"uv\":[50,47,55,49],\"texture\":0},\"up\":{\"uv\":[50,47,45,42],\"texture\":0},\"down\":{\"uv\":[55,42,50,47],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"d35704a9-28d5-3b16-c606-0d0b1bcba0b7\"},{\"name\":\"cap_se\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[3,14,3],\"to\":[8,16,8],\"autouv\":1,\"color\":2,\"rotation\":[0,45,0],\"origin\":[5.5,15,5.5],\"uv_offset\":[40,42],\"faces\":{\"north\":{\"uv\":[45,47,50,49],\"texture\":0},\"east\":{\"uv\":[40,47,45,49],\"texture\":0},\"south\":{\"uv\":[55,47,60,49],\"texture\":0},\"west\":{\"uv\":[50,47,55,49],\"texture\":0},\"up\":{\"uv\":[50,47,45,42],\"texture\":0},\"down\":{\"uv\":[55,42,50,47],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"7e3ffd78-8681-79e4-5c26-63204776bf4e\"},{\"name\":\"altar_platform\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[-5,4,-5],\"to\":[5,6,5],\"autouv\":1,\"color\":1,\"rotation\":[0,45,0],\"origin\":[0,5,0],\"uv_offset\":[0,34],\"faces\":{\"north\":{\"uv\":[10,44,20,46],\"texture\":0},\"east\":{\"uv\":[0,44,10,46],\"texture\":0},\"south\":{\"uv\":[30,44,40,46],\"texture\":0},\"west\":{\"uv\":[20,44,30,46],\"texture\":0},\"up\":{\"uv\":[20,44,10,34],\"texture\":0},\"down\":{\"uv\":[30,34,20,44],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"898baa52-43f3-3bab-cf2f-b8bae98ecc0f\"},{\"name\":\"soul_crystal_base\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[-3,6,-3],\"to\":[3,8,3],\"autouv\":1,\"color\":5,\"origin\":[0,7,0],\"uv_offset\":[40,34],\"faces\":{\"north\":{\"uv\":[46,40,52,42],\"texture\":0},\"east\":{\"uv\":[40,40,46,42],\"texture\":0},\"south\":{\"uv\":[58,40,64,42],\"texture\":0},\"west\":{\"uv\":[52,40,58,42],\"texture\":0},\"up\":{\"uv\":[52,40,46,34],\"texture\":0},\"down\":{\"uv\":[58,34,52,40],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"ebe03edf-829c-966e-eff2-3783ce09936d\"},{\"name\":\"soul_crystal_core\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[-2,8,-2],\"to\":[2,13,2],\"autouv\":1,\"color\":6,\"origin\":[0,10.5,0],\"uv_offset\":[12,46],\"faces\":{\"north\":{\"uv\":[16,50,20,55],\"texture\":0},\"east\":{\"uv\":[12,50,16,55],\"texture\":0},\"south\":{\"uv\":[24,50,28,55],\"texture\":0},\"west\":{\"uv\":[20,50,24,55],\"texture\":0},\"up\":{\"uv\":[20,50,16,46],\"texture\":0},\"down\":{\"uv\":[24,46,20,50],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"2f9bd89c-c4ae-0b88-b42d-ad88528ed5e1\"},{\"name\":\"soul_crystal_top\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[-1,13,-1],\"to\":[1,15,1],\"autouv\":1,\"color\":6,\"rotation\":[0,45,0],\"origin\":[0,14,0],\"uv_offset\":[40,49],\"faces\":{\"north\":{\"uv\":[42,51,44,53],\"texture\":0},\"east\":{\"uv\":[40,51,42,53],\"texture\":0},\"south\":{\"uv\":[46,51,48,53],\"texture\":0},\"west\":{\"uv\":[44,51,46,53],\"texture\":0},\"up\":{\"uv\":[44,51,42,49],\"texture\":0},\"down\":{\"uv\":[46,49,44,51],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"8324ad69-cf53-9320-1a16-eb7eb4647373\"},{\"name\":\"spire_nw\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[-7,16,-7],\"to\":[-4,19,-4],\"autouv\":1,\"color\":5,\"origin\":[-8,0,-8],\"uv_offset\":[28,46],\"faces\":{\"north\":{\"uv\":[31,49,34,52],\"texture\":0},\"east\":{\"uv\":[28,49,31,52],\"texture\":0},\"south\":{\"uv\":[37,49,40,52],\"texture\":0},\"west\":{\"uv\":[34,49,37,52],\"texture\":0},\"up\":{\"uv\":[34,49,31,46],\"texture\":0},\"down\":{\"uv\":[37,46,34,49],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"9838ab3d-ec7d-ae29-c442-487981791e5f\"},{\"name\":\"spire_ne\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[4,16,-7],\"to\":[7,19,-4],\"autouv\":1,\"color\":5,\"origin\":[-8,0,-8],\"uv_offset\":[28,46],\"faces\":{\"north\":{\"uv\":[31,49,34,52],\"texture\":0},\"east\":{\"uv\":[28,49,31,52],\"texture\":0},\"south\":{\"uv\":[37,49,40,52],\"texture\":0},\"west\":{\"uv\":[34,49,37,52],\"texture\":0},\"up\":{\"uv\":[34,49,31,46],\"texture\":0},\"down\":{\"uv\":[37,46,34,49],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"121c91a5-5669-c66a-5c02-4bda84082619\"},{\"name\":\"spire_sw\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[-7,16,4],\"to\":[-4,19,7],\"autouv\":1,\"color\":5,\"origin\":[-8,0,-8],\"uv_offset\":[28,46],\"faces\":{\"north\":{\"uv\":[31,49,34,52],\"texture\":0},\"east\":{\"uv\":[28,49,31,52],\"texture\":0},\"south\":{\"uv\":[37,49,40,52],\"texture\":0},\"west\":{\"uv\":[34,49,37,52],\"texture\":0},\"up\":{\"uv\":[34,49,31,46],\"texture\":0},\"down\":{\"uv\":[37,46,34,49],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"99a4c22f-ea3d-d081-cb9d-2ecded1681cc\"},{\"name\":\"spire_se\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[4,16,4],\"to\":[7,19,7],\"autouv\":1,\"color\":5,\"origin\":[-8,0,-8],\"uv_offset\":[28,46],\"faces\":{\"north\":{\"uv\":[31,49,34,52],\"texture\":0},\"east\":{\"uv\":[28,49,31,52],\"texture\":0},\"south\":{\"uv\":[37,49,40,52],\"texture\":0},\"west\":{\"uv\":[34,49,37,52],\"texture\":0},\"up\":{\"uv\":[34,49,31,46],\"texture\":0},\"down\":{\"uv\":[37,46,34,49],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"275aa8e0-38b4-d37d-b983-d371019eebd3\"},{\"name\":\"tip_nw\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[-6.5,19,-6.5],\"to\":[-4.5,21,-4.5],\"autouv\":1,\"color\":6,\"rotation\":[0,45,0],\"origin\":[-5.5,20,-5.5],\"uv_offset\":[48,49],\"faces\":{\"north\":{\"uv\":[50,51,52,53],\"texture\":0},\"east\":{\"uv\":[48,51,50,53],\"texture\":0},\"south\":{\"uv\":[54,51,56,53],\"texture\":0},\"west\":{\"uv\":[52,51,54,53],\"texture\":0},\"up\":{\"uv\":[52,51,50,49],\"texture\":0},\"down\":{\"uv\":[54,49,52,51],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"6aff38fe-e3e4-eab0-8fff-bf3826328606\"},{\"name\":\"tip_ne\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[4.5,19,-6.5],\"to\":[6.5,21,-4.5],\"autouv\":1,\"color\":6,\"rotation\":[0,45,0],\"origin\":[5.5,20,-5.5],\"uv_offset\":[28,52],\"faces\":{\"north\":{\"uv\":[30,54,32,56],\"texture\":0},\"east\":{\"uv\":[28,54,30,56],\"texture\":0},\"south\":{\"uv\":[34,54,36,56],\"texture\":0},\"west\":{\"uv\":[32,54,34,56],\"texture\":0},\"up\":{\"uv\":[32,54,30,52],\"texture\":0},\"down\":{\"uv\":[34,52,32,54],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"fe21f04f-3baf-85d7-9a04-33c8821206f9\"},{\"name\":\"tip_sw\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[-6.5,19,4.5],\"to\":[-4.5,21,6.5],\"autouv\":1,\"color\":6,\"rotation\":[0,45,0],\"origin\":[-5.5,20,5.5],\"uv_offset\":[36,53],\"faces\":{\"north\":{\"uv\":[38,55,40,57],\"texture\":0},\"east\":{\"uv\":[36,55,38,57],\"texture\":0},\"south\":{\"uv\":[42,55,44,57],\"texture\":0},\"west\":{\"uv\":[40,55,42,57],\"texture\":0},\"up\":{\"uv\":[40,55,38,53],\"texture\":0},\"down\":{\"uv\":[42,53,40,55],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"667917db-6a99-2fa7-1fe0-fbf29cba23e4\"},{\"name\":\"tip_se\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[4.5,19,4.5],\"to\":[6.5,21,6.5],\"autouv\":1,\"color\":6,\"rotation\":[0,45,0],\"origin\":[5.5,20,5.5],\"uv_offset\":[44,53],\"faces\":{\"north\":{\"uv\":[46,55,48,57],\"texture\":0},\"east\":{\"uv\":[44,55,46,57],\"texture\":0},\"south\":{\"uv\":[50,55,52,57],\"texture\":0},\"west\":{\"uv\":[48,55,50,57],\"texture\":0},\"up\":{\"uv\":[48,55,46,53],\"texture\":0},\"down\":{\"uv\":[50,53,48,55],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"9068abb4-0f47-f3f0-cf7e-41d69df399fb\"}],\"groups\":[{\"name\":\"root\",\"uuid\":\"1a62e56d-0a08-4f51-4ae8-da7a00422b26\",\"export\":true,\"locked\":false,\"scope\":0,\"selected\":false,\"visibility\":true,\"_static\":{\"properties\":{},\"temp_data\":{}},\"origin\":[0,10.5,0],\"rotation\":[0,0,0],\"color\":0,\"children\":[],\"reset\":false,\"shade\":true,\"mirror_uv\":false,\"autouv\":0,\"isOpen\":false,\"primary_selected\":false},{\"name\":\"base\",\"uuid\":\"5bbfbf08-eb19-38a7-cffe-177b3857f4d1\",\"export\":true,\"locked\":false,\"scope\":0,\"selected\":false,\"visibility\":true,\"_static\":{\"properties\":{},\"temp_data\":{}},\"origin\":[0,2,0],\"rotation\":[0,0,0],\"color\":0,\"children\":[],\"reset\":false,\"shade\":true,\"mirror_uv\":false,\"autouv\":0,\"isOpen\":false,\"primary_selected\":false},{\"name\":\"pillars\",\"uuid\":\"402cfc3a-377b-d5c4-ab23-61ece64be6f5\",\"export\":true,\"locked\":false,\"scope\":0,\"selected\":false,\"visibility\":true,\"_static\":{\"properties\":{},\"temp_data\":{}},\"origin\":[0,9,0],\"rotation\":[0,0,0],\"color\":0,\"children\":[],\"reset\":false,\"shade\":true,\"mirror_uv\":false,\"autouv\":0,\"isOpen\":false,\"primary_selected\":false},{\"name\":\"pillar_caps\",\"uuid\":\"3cb8d618-e01b-52f2-100b-0edbc58b6081\",\"export\":true,\"locked\":false,\"scope\":0,\"selected\":false,\"visibility\":true,\"_static\":{\"properties\":{},\"temp_data\":{}},\"origin\":[0,15,0],\"rotation\":[0,0,0],\"color\":0,\"children\":[],\"reset\":false,\"shade\":true,\"mirror_uv\":false,\"autouv\":0,\"isOpen\":false,\"primary_selected\":false},{\"name\":\"altar\",\"uuid\":\"f54d96db-39f9-e084-e816-0345a076ae26\",\"export\":true,\"locked\":false,\"scope\":0,\"selected\":false,\"visibility\":true,\"_static\":{\"properties\":{},\"temp_data\":{}},\"origin\":[0,6,0],\"rotation\":[0,0,0],\"color\":0,\"children\":[],\"reset\":false,\"shade\":true,\"mirror_uv\":false,\"autouv\":0,\"isOpen\":false,\"primary_selected\":false},{\"name\":\"spires\",\"uuid\":\"41c40e02-9e90-4acc-75db-203fb95a9596\",\"export\":true,\"locked\":false,\"scope\":0,\"selected\":false,\"visibility\":true,\"_static\":{\"properties\":{},\"temp_data\":{}},\"origin\":[0,18.75,0],\"rotation\":[0,0,0],\"color\":0,\"children\":[],\"reset\":false,\"shade\":true,\"mirror_uv\":false,\"autouv\":0,\"isOpen\":false,\"primary_selected\":false},{\"name\":\"crystal\",\"uuid\":\"8d5ce4ea-d463-dc08-dbec-5a10ad101c73\",\"export\":true,\"locked\":false,\"scope\":0,\"selected\":false,\"visibility\":true,\"_static\":{\"properties\":{},\"temp_data\":{}},\"origin\":[0,12.25,0],\"rotation\":[0,0,0],\"color\":0,\"children\":[],\"reset\":false,\"shade\":true,\"mirror_uv\":false,\"autouv\":0,\"isOpen\":false,\"primary_selected\":false}],\"outliner\":[{\"uuid\":\"1a62e56d-0a08-4f51-4ae8-da7a00422b26\",\"isOpen\":false,\"children\":[{\"uuid\":\"41c40e02-9e90-4acc-75db-203fb95a9596\",\"isOpen\":false,\"children\":[\"9838ab3d-ec7d-ae29-c442-487981791e5f\",\"121c91a5-5669-c66a-5c02-4bda84082619\",\"99a4c22f-ea3d-d081-cb9d-2ecded1681cc\",\"275aa8e0-38b4-d37d-b983-d371019eebd3\",\"6aff38fe-e3e4-eab0-8fff-bf3826328606\",\"fe21f04f-3baf-85d7-9a04-33c8821206f9\",\"667917db-6a99-2fa7-1fe0-fbf29cba23e4\",\"9068abb4-0f47-f3f0-cf7e-41d69df399fb\"]},{\"uuid\":\"5bbfbf08-eb19-38a7-cffe-177b3857f4d1\",\"isOpen\":false,\"children\":[\"092824bb-ea4e-cacb-9066-ddd31bdba92b\",\"00df3746-c2a1-4c1c-db42-5e9b1ccba552\"]},{\"uuid\":\"402cfc3a-377b-d5c4-ab23-61ece64be6f5\",\"isOpen\":false,\"children\":[\"6a80a760-4aa3-4cc1-b850-7ac3cc3ac351\",\"fecf438e-fdca-33e7-7aa9-34ab2cf419c9\",\"339b1ef5-0e60-1e82-d8ad-0a7d66a4b38a\",\"c512c079-c3e6-e775-9bb2-cb6dab0509f8\"]},{\"uuid\":\"3cb8d618-e01b-52f2-100b-0edbc58b6081\",\"isOpen\":false,\"children\":[\"51ab6ab0-f934-7790-59d0-b6f80e1a0028\",\"62390e5f-50dc-09cb-7e7c-5477cfbd4b5f\",\"d35704a9-28d5-3b16-c606-0d0b1bcba0b7\",\"7e3ffd78-8681-79e4-5c26-63204776bf4e\"]},{\"uuid\":\"f54d96db-39f9-e084-e816-0345a076ae26\",\"isOpen\":false,\"children\":[\"898baa52-43f3-3bab-cf2f-b8bae98ecc0f\",\"ebe03edf-829c-966e-eff2-3783ce09936d\"]},{\"uuid\":\"8d5ce4ea-d463-dc08-dbec-5a10ad101c73\",\"isOpen\":false,\"children\":[\"2f9bd89c-c4ae-0b88-b42d-ad88528ed5e1\",\"8324ad69-cf53-9320-1a16-eb7eb4647373\"]}]}],\"textures\":[{\"name\":\"shrine.png\",\"relative_path\":\"../../textures/block/shrine.png\",\"folder\":\"block\",\"namespace\":\"\",\"id\":\"2\",\"group\":\"\",\"scope\":0,\"width\":64,\"height\":64,\"uv_width\":64,\"uv_height\":64,\"particle\":false,\"use_as_default\":false,\"layers_enabled\":false,\"sync_to_project\":\"\",\"file_format\":\"png\",\"render_mode\":\"default\",\"render_sides\":\"auto\",\"wrap_mode\":\"limited\",\"pbr_channel\":\"color\",\"fps\":7,\"force_translucent\":false,\"frame_time\":1,\"frame_order_type\":\"loop\",\"frame_order\":\"\",\"frame_interpolate\":false,\"visible\":true,\"internal\":true,\"saved\":true,\"uuid\":\"fc1bb9ae-d45c-7350-1232-f5529e7193ba\",\"source\":\"data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAEAAAABACAYAAACqaXHeAAAE4klEQVR4AeyZXWhcRRTHz9zGh0CNBqstbdQSQ22KaOpGGqmiguBHWWkbseCDNMUHnxSkIj7oi/hBKwo+SQ158aW01KoJfVJaqA8VWw0RDEpdln4kbRG21bYU2nS6/+09l8lk7r0zub17b5a75LdzZuZ/Zs78d3bJJh4lfax6UVISlpckMbbrsB5twvqTG5CwgEb64qVEoNGxeIIWWEjjJPkwIK7KFOezNyDJK5kk1zc1ewP8QrJqCgOycj4v+xY3IC+vRFZ1FDcgK+fzsm9xA/LySmRVR/Y34OLZ+Z89Sa6/a/YG+IVk1eTDALySwNYFaIGtXtHpodf4Lm77PVzX4ft4kkI4F19qgF5dWB9agHnUoNdl26/n3rwBKARgQRugBaxFDLgf10ILWIcYcD+uhRawDjHgflwLLajrPJo6JgL+PiDIhnpO+/p3aA6PvEbtMQyuX0ODzz1jBnMhzKqrvn9Qsxrb1A6NknPzBtSdaObPiqXLyIU0a8vEgDQP5Lp2YYCrY62mL25Aq72irucpboCrY62mL25Aq72irucpboCrY62mz+QGnD57hlxIYnpcrnf9/9fl0cMbZduGL6yAFjmXRn6kw2/upquXp62AFjl7vzxP7207Tt+fW2EFtMjBntjbtc5YA34b/5fWvX0PyXOTVkCLHIA473mxBvQ/+Z2Y+XVXLEuGh4jZ0PEuPX/+Ver84NlgjOc2PtRBYXwy0kMA8zZ7sgY1Au6j7bt+jExgbQZ7DQ5tlyDMiHl9BsycOBmsp8Y8GPddn3Vptfr+Ufs4G2A6sGksatM8zTkZEHXQqLk8HVivxdoAmwPaaPQCsu5bG5B1oS77679jROVaG7Dovnuj1mnM2WgaQoenUqkkTYQtUZ04SCZMa2DM2gBsGHXAqDnkzpdarUZp4mQADmE6qGkM2ltBpVIROns+u0I26HmmvrMBOJR6YDXGHNDfg3ofmrzglXZdkzZ0/fIYqdw/vZmAOoa4+vinZIPNntCkbZR3+eQ45ZnUDZj8sF8wO7fcTcyaU7uJ4XlTe8fQBVLhHG5NOTz2zZ1vEMN6tDyPNnUD9A0GerqCIfxOHXQcAuQBh5SG1JQzM0FSZ23PFIWhjut56Dc2Up7mfAgeOX4qmMaHV9BpQmDaT962km4l+jE8/JGBWVZ7ixj8IYLhebT6AqY+DgJMczP7n5bM2u7FxOx56SgxPI+2rbcqwOerjxDYsuNlAhibxepOaquDOTBrzl8DY3pN3qN9S8iFgcpPUkVf8PT7L5CKqkWs67Puz3kLZF2Qvv8OeUYCHl83sp0AxsDK0Sck6J3uIvDnR38RwBjgvLC26QYs2nRIAG9TlcArP/QTwJiJA3SBogg7mO24swFTw3uDtREDHkAMovo8F9e2kZTgrm1fEzgkHhQqB2kVgdK3AwQml48KlWr5ZwHi9nE2AAvikAAxQAwQA8QAMUAMEE909krwR2c7ga379hMY7XhAAmiaibMBJz7+SiQh9nDdo5LqXOseI7Dv950EqE9KIP3H2NgYga2bnyLgD8vY9TWBswFavnP34dqkUCn/949QcV4wYULTDYitt1IWpDIuBCkI/1Eul4WKPyzI8eHhHxxh6GtBp48t9L6HfziE4d0+LFSgW+gH1uvP31tArzDlfmFAygbnfvkFfwOSOnwDAAD//zTiwp0AAAAGSURBVAMAhcTvzLF3ckMAAAAASUVORK5CYII=\"}],\"animations\":[{\"uuid\":\"2bbd8dc7-775d-626f-1b1e-2dd0865e9aa0\",\"name\":\"idle\",\"loop\":\"loop\",\"override\":false,\"length\":2.625,\"snapping\":24,\"selected\":false,\"group_name\":\"\",\"scope\":0,\"anim_time_update\":\"\",\"blend_weight\":\"\",\"start_delay\":\"\",\"loop_delay\":\"\",\"animators\":{\"8d5ce4ea-d463-dc08-dbec-5a10ad101c73\":{\"name\":\"crystal\",\"type\":\"bone\",\"rotation_global\":false,\"quaternion_interpolation\":false,\"keyframes\":[{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"0\",\"y\":\"0\",\"z\":\"0\"}],\"uuid\":\"74d86e66-313a-96ec-1ee5-43b66118852c\",\"time\":0,\"color\":-1,\"interpolation\":\"catmullrom\"},{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"0\",\"y\":\"15\",\"z\":\"0\"}],\"uuid\":\"0dd1829d-8dde-a47d-b0d4-63afd30914e3\",\"time\":0.75,\"color\":-1,\"interpolation\":\"catmullrom\"},{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"0\",\"y\":\"-15\",\"z\":\"0\"}],\"uuid\":\"74b86b0d-7aa9-33d2-8d3c-d244cf31e802\",\"time\":1.875,\"color\":-1,\"interpolation\":\"catmullrom\"},{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"0\",\"y\":\"0\",\"z\":\"0\"}],\"uuid\":\"956e0d3c-2b84-c830-6051-331289be5c1f\",\"time\":2.625,\"color\":-1,\"interpolation\":\"catmullrom\"},{\"channel\":\"position\",\"data_points\":[{\"x\":\"0\",\"y\":\"0\",\"z\":\"0\"}],\"uuid\":\"fbdeffe6-1b72-1dec-b705-acbf169a4313\",\"time\":0,\"color\":-1,\"interpolation\":\"catmullrom\"},{\"channel\":\"position\",\"data_points\":[{\"x\":\"0\",\"y\":\"1\",\"z\":\"0\"}],\"uuid\":\"dc598e7f-df12-dff2-0730-6798e184d1e3\",\"time\":1.25,\"color\":-1,\"interpolation\":\"catmullrom\"},{\"channel\":\"position\",\"data_points\":[{\"x\":\"0\",\"y\":\"0\",\"z\":\"0\"}],\"uuid\":\"a4579511-1daf-59a2-cf1b-c72bad00b4a0\",\"time\":2.625,\"color\":-1,\"interpolation\":\"catmullrom\"}]}}},{\"uuid\":\"a143427f-d572-05e7-e119-22f803226341\",\"name\":\"idle_2\",\"loop\":\"loop\",\"override\":false,\"length\":2.625,\"snapping\":24,\"selected\":false,\"group_name\":\"\",\"scope\":0,\"anim_time_update\":\"\",\"blend_weight\":\"\",\"start_delay\":\"\",\"loop_delay\":\"\",\"animators\":{\"8d5ce4ea-d463-dc08-dbec-5a10ad101c73\":{\"name\":\"crystal\",\"type\":\"bone\",\"rotation_global\":false,\"quaternion_interpolation\":false,\"keyframes\":[{\"channel\":\"scale\",\"data_points\":[{\"x\":\"1\",\"y\":\"1\",\"z\":\"1\"}],\"uuid\":\"84362ed4-3645-1222-fcab-0d1fc3046c32\",\"time\":0,\"color\":-1,\"uniform\":false,\"interpolation\":\"catmullrom\"},{\"channel\":\"scale\",\"data_points\":[{\"x\":\"1.12\",\"y\":\"1.12\",\"z\":\"1.12\"}],\"uuid\":\"a0014420-317c-3ba1-eea9-e8926db25ac1\",\"time\":0.625,\"color\":-1,\"uniform\":false,\"interpolation\":\"catmullrom\"},{\"channel\":\"scale\",\"data_points\":[{\"x\":\"1\",\"y\":\"1\",\"z\":\"1\"}],\"uuid\":\"44c95d4c-08d1-5c31-acf8-75a535439f65\",\"time\":1.25,\"color\":-1,\"uniform\":false,\"interpolation\":\"catmullrom\"},{\"channel\":\"scale\",\"data_points\":[{\"x\":\"1.12\",\"y\":\"1.12\",\"z\":\"1.12\"}],\"uuid\":\"e76b87c4-aeca-216c-ef77-6967739a82a6\",\"time\":1.875,\"color\":-1,\"uniform\":false,\"interpolation\":\"catmullrom\"},{\"channel\":\"scale\",\"data_points\":[{\"x\":\"1\",\"y\":\"1\",\"z\":\"1\"}],\"uuid\":\"76149b27-240f-18b8-d62a-bac555345474\",\"time\":2.625,\"color\":-1,\"uniform\":false,\"interpolation\":\"catmullrom\"}]},\"41c40e02-9e90-4acc-75db-203fb95a9596\":{\"name\":\"spires\",\"type\":\"bone\",\"rotation_global\":false,\"quaternion_interpolation\":false,\"keyframes\":[{\"channel\":\"position\",\"data_points\":[{\"x\":\"0\",\"y\":\"0\",\"z\":\"0\"}],\"uuid\":\"646b6bd8-86af-7498-a9df-90df3e99435c\",\"time\":0,\"color\":-1,\"interpolation\":\"catmullrom\"},{\"channel\":\"position\",\"data_points\":[{\"x\":\"0\",\"y\":\"0.75\",\"z\":\"0\"}],\"uuid\":\"a0a894ea-c21b-b1e6-1d8c-9df4018c27cc\",\"time\":1.25,\"color\":-1,\"interpolation\":\"catmullrom\"},{\"channel\":\"position\",\"data_points\":[{\"x\":\"0\",\"y\":\"0\",\"z\":\"0\"}],\"uuid\":\"433cc894-4eec-52bb-0ae7-fdd9dc706ee6\",\"time\":2.625,\"color\":-1,\"interpolation\":\"catmullrom\"}]}}}]}";

/***/ },

/***/ 361
(module) {

"use strict";
module.exports = "{\"meta\":{\"format_version\":\"5.0\",\"model_format\":\"eme_entity\",\"box_uv\":true},\"name\":\"skybound_wanderer\",\"credit\":\"Markus Bordihn\",\"model_identifier\":\"skybound_wanderer\",\"visible_box\":[1,1,0],\"variable_placeholders\":\"\",\"multi_file_ruleset\":\"\",\"variable_placeholder_buttons\":[],\"timeline_setups\":[],\"unhandled_root_fields\":{},\"resolution\":{\"width\":64,\"height\":64},\"elements\":[{\"name\":\"hooded_head\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[-4,20.5,-4],\"to\":[4,28.5,4],\"autouv\":1,\"color\":6,\"origin\":[0,24,0],\"faces\":{\"north\":{\"uv\":[8,8,16,16],\"texture\":0},\"east\":{\"uv\":[0,8,8,16],\"texture\":0},\"south\":{\"uv\":[24,8,32,16],\"texture\":0},\"west\":{\"uv\":[16,8,24,16],\"texture\":0},\"up\":{\"uv\":[16,8,8,0],\"texture\":0},\"down\":{\"uv\":[24,0,16,8],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"e1b4a94d-7c78-ea2d-f7aa-090e82adbfaa\"},{\"name\":\"torso\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[-3.5,12,-2],\"to\":[3.5,20,2],\"autouv\":1,\"color\":2,\"origin\":[0,16,0],\"uv_offset\":[20,16],\"faces\":{\"north\":{\"uv\":[24,20,31,28],\"texture\":0},\"east\":{\"uv\":[20,20,24,28],\"texture\":0},\"south\":{\"uv\":[35,20,42,28],\"texture\":0},\"west\":{\"uv\":[31,20,35,28],\"texture\":0},\"up\":{\"uv\":[31,20,24,16],\"texture\":0},\"down\":{\"uv\":[38,16,31,20],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"47def173-e6a2-6d93-e633-721ddd49cdd0\"},{\"name\":\"robe_skirt\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[-4,8,-1.5],\"to\":[4,12,1.5],\"autouv\":1,\"color\":0,\"origin\":[0,10,0],\"uv_offset\":[20,28],\"faces\":{\"north\":{\"uv\":[23,31,31,35],\"texture\":0},\"east\":{\"uv\":[20,31,23,35],\"texture\":0},\"south\":{\"uv\":[34,31,42,35],\"texture\":0},\"west\":{\"uv\":[31,31,34,35],\"texture\":0},\"up\":{\"uv\":[31,31,23,28],\"texture\":0},\"down\":{\"uv\":[39,28,31,31],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"f0a26447-1a7e-43f8-e159-55a83ab5b525\"},{\"name\":\"collar_scarf\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[-3,19.5,-2.5],\"to\":[3,21.5,0.5],\"autouv\":1,\"color\":8,\"origin\":[0,20.5,-1],\"uv_offset\":[12,35],\"faces\":{\"north\":{\"uv\":[15,38,21,40],\"texture\":0},\"east\":{\"uv\":[12,38,15,40],\"texture\":0},\"south\":{\"uv\":[24,38,30,40],\"texture\":0},\"west\":{\"uv\":[21,38,24,40],\"texture\":0},\"up\":{\"uv\":[21,38,15,35],\"texture\":0},\"down\":{\"uv\":[27,35,21,38],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"41f06846-ef06-f86e-9a2d-194c499cfa38\"},{\"name\":\"left_sleeve\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[3.5,12,-1.5],\"to\":[6.5,22,1.5],\"autouv\":1,\"color\":8,\"rotation\":[0,0,4],\"origin\":[4.5,22,0],\"uv_offset\":[0,35],\"faces\":{\"north\":{\"uv\":[3,38,6,48],\"texture\":0},\"east\":{\"uv\":[0,38,3,48],\"texture\":0},\"south\":{\"uv\":[9,38,12,48],\"texture\":0},\"west\":{\"uv\":[6,38,9,48],\"texture\":0},\"up\":{\"uv\":[6,38,3,35],\"texture\":0},\"down\":{\"uv\":[9,35,6,38],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"c1adee44-e46c-9663-f7ee-57e0f5833cc5\"},{\"name\":\"right_sleeve\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[-6.5,12,-1.5],\"to\":[-3.5,22,1.5],\"autouv\":1,\"color\":4,\"rotation\":[0,0,-4],\"origin\":[-4.5,22,0],\"uv_offset\":[0,35],\"faces\":{\"north\":{\"uv\":[3,38,6,48],\"texture\":0},\"east\":{\"uv\":[0,38,3,48],\"texture\":0},\"south\":{\"uv\":[9,38,12,48],\"texture\":0},\"west\":{\"uv\":[6,38,9,48],\"texture\":0},\"up\":{\"uv\":[6,38,3,35],\"texture\":0},\"down\":{\"uv\":[9,35,6,38],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"780d4274-905f-5131-5b5f-1940abfaf7ee\"},{\"name\":\"left_wing_primary\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[3,10,1.5],\"to\":[6,22,8.5],\"autouv\":1,\"color\":6,\"rotation\":[0,-8,14],\"origin\":[3,20,2],\"uv_offset\":[0,16],\"faces\":{\"north\":{\"uv\":[7,23,10,35],\"texture\":0},\"east\":{\"uv\":[0,23,7,35],\"texture\":0},\"south\":{\"uv\":[17,23,20,35],\"texture\":0},\"west\":{\"uv\":[10,23,17,35],\"texture\":0},\"up\":{\"uv\":[10,23,7,16],\"texture\":0},\"down\":{\"uv\":[13,16,10,23],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"5619d31f-4101-fe73-07ab-2a125d86a66e\"},{\"name\":\"left_wing_secondary\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[5,11,2.5],\"to\":[7,20,7.5],\"autouv\":1,\"color\":8,\"rotation\":[0,-14,22],\"origin\":[5,19,3],\"uv_offset\":[32,0],\"faces\":{\"north\":{\"uv\":[37,5,39,14],\"texture\":0},\"east\":{\"uv\":[32,5,37,14],\"texture\":0},\"south\":{\"uv\":[44,5,46,14],\"texture\":0},\"west\":{\"uv\":[39,5,44,14],\"texture\":0},\"up\":{\"uv\":[39,5,37,0],\"texture\":0},\"down\":{\"uv\":[41,0,39,5],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"506e696b-a454-dde4-75d7-04d8ac953436\"},{\"name\":\"right_wing_primary\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[-6,10,1.5],\"to\":[-3,22,8.5],\"autouv\":1,\"color\":6,\"rotation\":[0,8,-14],\"origin\":[-3,20,2],\"uv_offset\":[0,16],\"faces\":{\"north\":{\"uv\":[7,23,10,35],\"texture\":0},\"east\":{\"uv\":[0,23,7,35],\"texture\":0},\"south\":{\"uv\":[17,23,20,35],\"texture\":0},\"west\":{\"uv\":[10,23,17,35],\"texture\":0},\"up\":{\"uv\":[10,23,7,16],\"texture\":0},\"down\":{\"uv\":[13,16,10,23],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"85aa7997-8412-e65a-13a2-2aa422f73f1b\"},{\"name\":\"right_wing_secondary\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[-7,11,2.5],\"to\":[-5,20,7.5],\"autouv\":1,\"color\":5,\"mirror_uv\":true,\"rotation\":[0,14,-22],\"origin\":[-5,19,3],\"uv_offset\":[32,0],\"faces\":{\"north\":{\"uv\":[39,5,37,14],\"texture\":0},\"east\":{\"uv\":[44,5,39,14],\"texture\":0},\"south\":{\"uv\":[46,5,44,14],\"texture\":0},\"west\":{\"uv\":[37,5,32,14],\"texture\":0},\"up\":{\"uv\":[37,5,39,0],\"texture\":0},\"down\":{\"uv\":[39,0,41,5],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"804941c0-3809-fa84-7863-0445a9869bb8\"},{\"name\":\"right_leg_cube\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[1,0,-1],\"to\":[3,9,1],\"autouv\":1,\"color\":2,\"origin\":[2,9,0],\"uv_offset\":[30,35],\"faces\":{\"north\":{\"uv\":[32,37,34,46],\"texture\":0},\"east\":{\"uv\":[30,37,32,46],\"texture\":0},\"south\":{\"uv\":[36,37,38,46],\"texture\":0},\"west\":{\"uv\":[34,37,36,46],\"texture\":0},\"up\":{\"uv\":[34,37,32,35],\"texture\":0},\"down\":{\"uv\":[36,35,34,37],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"094d39f7-1247-3dbe-60f1-126ea5684287\"},{\"name\":\"left_leg_cube\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[-3,0,-1],\"to\":[-1,9,1],\"autouv\":1,\"color\":3,\"origin\":[-2,9,0],\"uv_offset\":[30,35],\"faces\":{\"north\":{\"uv\":[32,37,34,46],\"texture\":0},\"east\":{\"uv\":[30,37,32,46],\"texture\":0},\"south\":{\"uv\":[36,37,38,46],\"texture\":0},\"west\":{\"uv\":[34,37,36,46],\"texture\":0},\"up\":{\"uv\":[34,37,32,35],\"texture\":0},\"down\":{\"uv\":[36,35,34,37],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"74cf14d4-b668-ba2a-b7bb-f6b37e214804\"}],\"groups\":[{\"name\":\"root\",\"uuid\":\"4520ecfe-44d8-8c63-4173-89d17fd7b737\",\"export\":true,\"locked\":false,\"scope\":0,\"selected\":false,\"visibility\":true,\"_static\":{\"properties\":{},\"temp_data\":{}},\"origin\":[0,0,0],\"rotation\":[0,0,0],\"color\":0,\"children\":[],\"reset\":false,\"shade\":true,\"mirror_uv\":false,\"autouv\":0,\"isOpen\":false,\"primary_selected\":false},{\"name\":\"head\",\"uuid\":\"0341d958-631a-a35c-0ce3-d479bb1303c1\",\"export\":true,\"locked\":false,\"scope\":0,\"selected\":false,\"visibility\":true,\"_static\":{\"properties\":{},\"temp_data\":{}},\"origin\":[0,24,0],\"rotation\":[0,0,0],\"color\":0,\"children\":[],\"reset\":false,\"shade\":true,\"mirror_uv\":false,\"autouv\":0,\"isOpen\":false,\"primary_selected\":false},{\"name\":\"body\",\"uuid\":\"f25ac1a5-5365-d391-878c-23da99c2674b\",\"export\":true,\"locked\":false,\"scope\":0,\"selected\":false,\"visibility\":true,\"_static\":{\"properties\":{},\"temp_data\":{}},\"origin\":[0,12,0],\"rotation\":[0,0,0],\"color\":0,\"children\":[],\"reset\":false,\"shade\":true,\"mirror_uv\":false,\"autouv\":0,\"isOpen\":false,\"primary_selected\":false},{\"name\":\"left_arm\",\"uuid\":\"9910c381-27e2-7853-0d19-c3d2c26d65d9\",\"export\":true,\"locked\":false,\"scope\":0,\"selected\":false,\"visibility\":true,\"_static\":{\"properties\":{},\"temp_data\":{}},\"origin\":[4,22,0],\"rotation\":[0,0,0],\"color\":0,\"children\":[],\"reset\":false,\"shade\":true,\"mirror_uv\":false,\"autouv\":0,\"isOpen\":false,\"primary_selected\":false},{\"name\":\"right_arm\",\"uuid\":\"4df67921-51a7-087b-12bc-b30f2e14c888\",\"export\":true,\"locked\":false,\"scope\":0,\"selected\":false,\"visibility\":true,\"_static\":{\"properties\":{},\"temp_data\":{}},\"origin\":[-4,22,0],\"rotation\":[0,0,0],\"color\":0,\"children\":[],\"reset\":false,\"shade\":true,\"mirror_uv\":false,\"autouv\":0,\"isOpen\":false,\"primary_selected\":false},{\"name\":\"left_wing\",\"uuid\":\"e3d16df8-34ff-d941-0512-c239482a1223\",\"export\":true,\"locked\":false,\"scope\":0,\"selected\":false,\"visibility\":true,\"_static\":{\"properties\":{},\"temp_data\":{}},\"origin\":[3,20,2],\"rotation\":[0,0,0],\"color\":0,\"children\":[],\"reset\":false,\"shade\":true,\"mirror_uv\":false,\"autouv\":0,\"isOpen\":false,\"primary_selected\":false},{\"name\":\"right_wing\",\"uuid\":\"5feffd86-8880-3a78-643f-2b69ad59549a\",\"export\":true,\"locked\":false,\"scope\":0,\"selected\":false,\"visibility\":true,\"_static\":{\"properties\":{},\"temp_data\":{}},\"origin\":[-3,20,2],\"rotation\":[0,0,0],\"color\":0,\"children\":[],\"reset\":false,\"shade\":true,\"mirror_uv\":false,\"autouv\":0,\"isOpen\":false,\"primary_selected\":false},{\"name\":\"right_leg\",\"uuid\":\"cf480cfe-757f-fe57-dfe4-3b048b5b488b\",\"export\":true,\"locked\":false,\"scope\":0,\"selected\":false,\"visibility\":true,\"_static\":{\"properties\":{},\"temp_data\":{}},\"origin\":[2,9,0],\"rotation\":[0,0,0],\"color\":0,\"children\":[],\"reset\":false,\"shade\":true,\"mirror_uv\":false,\"autouv\":0,\"isOpen\":false,\"primary_selected\":false},{\"name\":\"left_leg\",\"uuid\":\"dbf3413a-713e-52fe-2b95-ae3254b01274\",\"export\":true,\"locked\":false,\"scope\":0,\"selected\":false,\"visibility\":true,\"_static\":{\"properties\":{},\"temp_data\":{}},\"origin\":[-2,9,0],\"rotation\":[0,0,0],\"color\":0,\"children\":[],\"reset\":false,\"shade\":true,\"mirror_uv\":false,\"autouv\":0,\"isOpen\":false,\"primary_selected\":false}],\"outliner\":[{\"uuid\":\"4520ecfe-44d8-8c63-4173-89d17fd7b737\",\"isOpen\":false,\"children\":[{\"uuid\":\"0341d958-631a-a35c-0ce3-d479bb1303c1\",\"isOpen\":false,\"children\":[\"e1b4a94d-7c78-ea2d-f7aa-090e82adbfaa\"]},{\"uuid\":\"f25ac1a5-5365-d391-878c-23da99c2674b\",\"isOpen\":false,\"children\":[\"47def173-e6a2-6d93-e633-721ddd49cdd0\",\"f0a26447-1a7e-43f8-e159-55a83ab5b525\",\"41f06846-ef06-f86e-9a2d-194c499cfa38\"]},{\"uuid\":\"9910c381-27e2-7853-0d19-c3d2c26d65d9\",\"isOpen\":false,\"children\":[\"c1adee44-e46c-9663-f7ee-57e0f5833cc5\"]},{\"uuid\":\"4df67921-51a7-087b-12bc-b30f2e14c888\",\"isOpen\":false,\"children\":[\"780d4274-905f-5131-5b5f-1940abfaf7ee\"]},{\"uuid\":\"e3d16df8-34ff-d941-0512-c239482a1223\",\"isOpen\":false,\"children\":[\"5619d31f-4101-fe73-07ab-2a125d86a66e\",\"506e696b-a454-dde4-75d7-04d8ac953436\"]},{\"uuid\":\"5feffd86-8880-3a78-643f-2b69ad59549a\",\"isOpen\":false,\"children\":[\"85aa7997-8412-e65a-13a2-2aa422f73f1b\",\"804941c0-3809-fa84-7863-0445a9869bb8\"]},{\"uuid\":\"cf480cfe-757f-fe57-dfe4-3b048b5b488b\",\"isOpen\":false,\"children\":[\"094d39f7-1247-3dbe-60f1-126ea5684287\"]},{\"uuid\":\"dbf3413a-713e-52fe-2b95-ae3254b01274\",\"isOpen\":false,\"children\":[\"74cf14d4-b668-ba2a-b7bb-f6b37e214804\"]}]}],\"textures\":[{\"name\":\"skybound_wanderer.png\",\"relative_path\":\"../../textures/entity/skybound_wanderer.png\",\"folder\":\"block\",\"namespace\":\"\",\"id\":\"2\",\"group\":\"\",\"scope\":0,\"width\":64,\"height\":64,\"uv_width\":64,\"uv_height\":64,\"particle\":false,\"use_as_default\":false,\"layers_enabled\":false,\"sync_to_project\":\"\",\"file_format\":\"png\",\"render_mode\":\"default\",\"render_sides\":\"auto\",\"wrap_mode\":\"limited\",\"pbr_channel\":\"color\",\"fps\":7,\"force_translucent\":false,\"frame_time\":1,\"frame_order_type\":\"loop\",\"frame_order\":\"\",\"frame_interpolate\":false,\"visible\":true,\"internal\":true,\"saved\":true,\"uuid\":\"8f000fd0-2260-831a-5796-1933a6182d96\",\"source\":\"data:image/png;base64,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\"}]}";

/***/ },

/***/ 3899
(module) {

"use strict";
module.exports = "{\"meta\":{\"format_version\":\"5.0\",\"model_format\":\"modded_entity\",\"box_uv\":true},\"name\":\"stone_turtle\",\"credit\":\"Markus Bordihn\",\"model_identifier\":\"\",\"modded_entity_entity_class\":\"\",\"modded_entity_version\":\"1.17\",\"modded_entity_flip_y\":true,\"visible_box\":[1,1,0],\"variable_placeholders\":\"\",\"multi_file_ruleset\":\"\",\"variable_placeholder_buttons\":[],\"timeline_setups\":[],\"unhandled_root_fields\":{},\"resolution\":{\"width\":64,\"height\":64},\"elements\":[{\"name\":\"body_cube\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[-8,3,-6],\"to\":[8,9,6],\"autouv\":1,\"color\":1,\"origin\":[0,6,0],\"faces\":{\"north\":{\"uv\":[12,12,28,18],\"texture\":0},\"east\":{\"uv\":[0,12,12,18],\"texture\":0},\"south\":{\"uv\":[40,12,56,18],\"texture\":0},\"west\":{\"uv\":[28,12,40,18],\"texture\":0},\"up\":{\"uv\":[28,12,12,0],\"texture\":0},\"down\":{\"uv\":[44,0,28,12],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"e89c3649-be0b-427d-a32f-5d528ddcd118\"},{\"name\":\"shell_cube\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[-7,9,-5],\"to\":[7,13,5],\"autouv\":1,\"color\":7,\"origin\":[0,6,0],\"uv_offset\":[0,18],\"faces\":{\"north\":{\"uv\":[10,28,24,32],\"texture\":0},\"east\":{\"uv\":[0,28,10,32],\"texture\":0},\"south\":{\"uv\":[34,28,48,32],\"texture\":0},\"west\":{\"uv\":[24,28,34,32],\"texture\":0},\"up\":{\"uv\":[24,28,10,18],\"texture\":0},\"down\":{\"uv\":[38,18,24,28],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"c7477137-d9a2-48b5-a7eb-1be12fdcc382\"},{\"name\":\"head_cube\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[-3,3.75,-11],\"to\":[3,8.75,-5],\"autouv\":1,\"color\":7,\"origin\":[0,6.75,-6],\"uv_offset\":[0,32],\"faces\":{\"north\":{\"uv\":[6,38,12,43],\"texture\":0},\"east\":{\"uv\":[0,38,6,43],\"texture\":0},\"south\":{\"uv\":[18,38,24,43],\"texture\":0},\"west\":{\"uv\":[12,38,18,43],\"texture\":0},\"up\":{\"uv\":[12,38,6,32],\"texture\":0},\"down\":{\"uv\":[18,32,12,38],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"601f062c-0a8d-4bde-a947-55f645e0cfa7\"},{\"name\":\"front_left_leg_cube\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[-7.95,0,-5.975],\"to\":[-5.95,4,-3.975],\"autouv\":1,\"color\":6,\"origin\":[-6.95,4,-4.975],\"uv_offset\":[24,37],\"faces\":{\"north\":{\"uv\":[26,39,28,43],\"texture\":0},\"east\":{\"uv\":[24,39,26,43],\"texture\":0},\"south\":{\"uv\":[30,39,32,43],\"texture\":0},\"west\":{\"uv\":[28,39,30,43],\"texture\":0},\"up\":{\"uv\":[28,39,26,37],\"texture\":0},\"down\":{\"uv\":[30,37,28,39],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"90ba41f8-258a-4f9b-a427-a0cfdac076fa\"},{\"name\":\"front_right_leg_cube\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[5.95,0,-5.975],\"to\":[7.95,4,-3.975],\"autouv\":1,\"color\":3,\"origin\":[6.95,4,-4.975],\"uv_offset\":[24,37],\"faces\":{\"north\":{\"uv\":[26,39,28,43],\"texture\":0},\"east\":{\"uv\":[24,39,26,43],\"texture\":0},\"south\":{\"uv\":[30,39,32,43],\"texture\":0},\"west\":{\"uv\":[28,39,30,43],\"texture\":0},\"up\":{\"uv\":[28,39,26,37],\"texture\":0},\"down\":{\"uv\":[30,37,28,39],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"e88830c2-67a3-437f-a2c7-f4e6145bbdb8\"},{\"name\":\"back_left_leg_cube\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[-7.975,0,3.975],\"to\":[-5.975,4,5.975],\"autouv\":1,\"color\":7,\"origin\":[-6.975,4,4.975],\"uv_offset\":[24,37],\"faces\":{\"north\":{\"uv\":[26,39,28,43],\"texture\":0},\"east\":{\"uv\":[24,39,26,43],\"texture\":0},\"south\":{\"uv\":[30,39,32,43],\"texture\":0},\"west\":{\"uv\":[28,39,30,43],\"texture\":0},\"up\":{\"uv\":[28,39,26,37],\"texture\":0},\"down\":{\"uv\":[30,37,28,39],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"0c1f4326-05fe-4267-a136-70f350dfce54\"},{\"name\":\"back_right_leg_cube\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[5.975,0,3.9],\"to\":[7.975,4,5.9],\"autouv\":1,\"color\":1,\"origin\":[6.975,4,4.9],\"uv_offset\":[24,37],\"faces\":{\"north\":{\"uv\":[26,39,28,43],\"texture\":0},\"east\":{\"uv\":[24,39,26,43],\"texture\":0},\"south\":{\"uv\":[30,39,32,43],\"texture\":0},\"west\":{\"uv\":[28,39,30,43],\"texture\":0},\"up\":{\"uv\":[28,39,26,37],\"texture\":0},\"down\":{\"uv\":[30,37,28,39],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"531d1acd-23c1-4997-a55d-c52c0d2150be\"},{\"name\":\"tail\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[-2,3.25,5],\"to\":[2,5.25,8],\"autouv\":1,\"color\":7,\"origin\":[0,4.25,6],\"uv_offset\":[24,32],\"faces\":{\"north\":{\"uv\":[27,35,31,37],\"texture\":0},\"east\":{\"uv\":[24,35,27,37],\"texture\":0},\"south\":{\"uv\":[34,35,38,37],\"texture\":0},\"west\":{\"uv\":[31,35,34,37],\"texture\":0},\"up\":{\"uv\":[31,35,27,32],\"texture\":0},\"down\":{\"uv\":[35,32,31,35],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"5423f692-2a80-c3d0-56c2-7e56137dde79\"}],\"groups\":[{\"name\":\"root\",\"uuid\":\"27ddb2ac-7f11-4c3f-a277-c7e95cfc3f8a\",\"export\":true,\"locked\":false,\"scope\":0,\"selected\":false,\"visibility\":true,\"_static\":{\"properties\":{},\"temp_data\":{}},\"origin\":[0,0,0],\"rotation\":[0,0,0],\"color\":0,\"children\":[],\"reset\":false,\"shade\":true,\"mirror_uv\":false,\"autouv\":0,\"isOpen\":false,\"primary_selected\":false},{\"name\":\"body\",\"uuid\":\"c19abde8-886f-40bb-a97f-dccf3a67b1a2\",\"export\":true,\"locked\":false,\"scope\":0,\"selected\":false,\"visibility\":true,\"_static\":{\"properties\":{},\"temp_data\":{}},\"origin\":[0,6,0],\"rotation\":[0,0,0],\"color\":0,\"children\":[],\"reset\":false,\"shade\":true,\"mirror_uv\":false,\"autouv\":0,\"isOpen\":false,\"primary_selected\":false},{\"name\":\"head\",\"uuid\":\"e2890e43-a895-4bf3-a5c0-f525d721b511\",\"export\":true,\"locked\":false,\"scope\":0,\"selected\":false,\"visibility\":true,\"_static\":{\"properties\":{},\"temp_data\":{}},\"origin\":[0,7,-6],\"rotation\":[0,0,0],\"color\":0,\"children\":[],\"reset\":false,\"shade\":true,\"mirror_uv\":false,\"autouv\":0,\"isOpen\":false,\"primary_selected\":false},{\"name\":\"front_left_leg\",\"uuid\":\"1f3014d0-e755-44bb-a946-56b8abb66175\",\"export\":true,\"locked\":false,\"scope\":0,\"selected\":false,\"visibility\":true,\"_static\":{\"properties\":{},\"temp_data\":{}},\"origin\":[-7,4,-5],\"rotation\":[0,0,0],\"color\":0,\"children\":[],\"reset\":false,\"shade\":true,\"mirror_uv\":false,\"autouv\":0,\"isOpen\":false,\"primary_selected\":false},{\"name\":\"front_right_leg\",\"uuid\":\"02e2122c-1dcc-4c14-aa3b-d6759090e49c\",\"export\":true,\"locked\":false,\"scope\":0,\"selected\":false,\"visibility\":true,\"_static\":{\"properties\":{},\"temp_data\":{}},\"origin\":[7,4,-5],\"rotation\":[0,0,0],\"color\":0,\"children\":[],\"reset\":false,\"shade\":true,\"mirror_uv\":false,\"autouv\":0,\"isOpen\":false,\"primary_selected\":false},{\"name\":\"back_left_leg\",\"uuid\":\"5b85b54f-ea76-4222-a21f-7af406b97d39\",\"export\":true,\"locked\":false,\"scope\":0,\"selected\":false,\"visibility\":true,\"_static\":{\"properties\":{},\"temp_data\":{}},\"origin\":[-7,4,5],\"rotation\":[0,0,0],\"color\":0,\"children\":[],\"reset\":false,\"shade\":true,\"mirror_uv\":false,\"autouv\":0,\"isOpen\":false,\"primary_selected\":false},{\"name\":\"back_right_leg\",\"uuid\":\"6f854226-84c8-4f72-af2b-9be514578e56\",\"export\":true,\"locked\":false,\"scope\":0,\"selected\":false,\"visibility\":true,\"_static\":{\"properties\":{},\"temp_data\":{}},\"origin\":[7,4,5],\"rotation\":[0,0,0],\"color\":0,\"children\":[],\"reset\":false,\"shade\":true,\"mirror_uv\":false,\"autouv\":0,\"isOpen\":false,\"primary_selected\":false},{\"name\":\"tail\",\"uuid\":\"09f53e9a-8521-9abc-a185-a0468d52fa64\",\"export\":true,\"locked\":false,\"scope\":0,\"selected\":false,\"visibility\":true,\"_static\":{\"properties\":{},\"temp_data\":{}},\"origin\":[0,6,0],\"rotation\":[0,0,0],\"color\":0,\"children\":[],\"reset\":false,\"shade\":true,\"mirror_uv\":false,\"autouv\":0,\"isOpen\":false,\"primary_selected\":false}],\"outliner\":[{\"uuid\":\"27ddb2ac-7f11-4c3f-a277-c7e95cfc3f8a\",\"isOpen\":false,\"children\":[{\"uuid\":\"c19abde8-886f-40bb-a97f-dccf3a67b1a2\",\"isOpen\":false,\"children\":[\"e89c3649-be0b-427d-a32f-5d528ddcd118\",\"c7477137-d9a2-48b5-a7eb-1be12fdcc382\",{\"uuid\":\"09f53e9a-8521-9abc-a185-a0468d52fa64\",\"isOpen\":false,\"children\":[\"5423f692-2a80-c3d0-56c2-7e56137dde79\"]}]},{\"uuid\":\"e2890e43-a895-4bf3-a5c0-f525d721b511\",\"isOpen\":false,\"children\":[\"601f062c-0a8d-4bde-a947-55f645e0cfa7\"]},{\"uuid\":\"1f3014d0-e755-44bb-a946-56b8abb66175\",\"isOpen\":false,\"children\":[\"90ba41f8-258a-4f9b-a427-a0cfdac076fa\"]},{\"uuid\":\"02e2122c-1dcc-4c14-aa3b-d6759090e49c\",\"isOpen\":false,\"children\":[\"e88830c2-67a3-437f-a2c7-f4e6145bbdb8\"]},{\"uuid\":\"5b85b54f-ea76-4222-a21f-7af406b97d39\",\"isOpen\":false,\"children\":[\"0c1f4326-05fe-4267-a136-70f350dfce54\"]},{\"uuid\":\"6f854226-84c8-4f72-af2b-9be514578e56\",\"isOpen\":false,\"children\":[\"531d1acd-23c1-4997-a55d-c52c0d2150be\"]}]}],\"textures\":[{\"name\":\"stone_turtle.png\",\"relative_path\":\"../../textures/entity/stone_turtle.png\",\"folder\":\"block\",\"namespace\":\"\",\"id\":\"0\",\"group\":\"\",\"scope\":0,\"width\":64,\"height\":64,\"uv_width\":64,\"uv_height\":64,\"particle\":false,\"use_as_default\":false,\"layers_enabled\":false,\"sync_to_project\":\"\",\"file_format\":\"png\",\"render_mode\":\"default\",\"render_sides\":\"auto\",\"wrap_mode\":\"limited\",\"pbr_channel\":\"color\",\"fps\":7,\"force_translucent\":false,\"frame_time\":1,\"frame_order_type\":\"loop\",\"frame_order\":\"\",\"frame_interpolate\":false,\"visible\":true,\"internal\":true,\"saved\":true,\"uuid\":\"cabbf3dc-dfae-c4d7-9b48-ca29daf4b1b6\",\"source\":\"data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAEAAAABACAYAAACqaXHeAAADXklEQVR4AeyXPWgUQRTH3y6IhxrFiFxIKjV+dKJgJARBVCQWYmMjiFhYmsZKmxS2ooV1SgV7GyuxNaIWElCMikViLnIRPSInwaz8D+eYe8zOx97H3N5O4MfszPvPx/vP29xdTI5/JyZOJu0wPn4waQfH4xrlzgYYV8yZwLsBu4eHSUe3/fRqABI3JWijMa2hi3szwCUxF60uWVXMmwGqw/gYCwb4cL2f9vRWAT/W1qx9cNFaL/pf6M0A7G+TmI0Ga2XFqwE4NBLUAU038W5AN5OzWTt2/V5vs6hOg8/0duj0eUMFqG6Lv5Mqjc0Y1knTIaYjbV6nx2NxCCwsP6MvUI2LMbRCp2p5HH2g0spj0HDkuO5Znsd1vN98BTCJB3kfGgGP6fpiDlqdzhTDfAHXinG0PKbrNw3QiUwxbKrCNK8f4vHi4sfIhsmpKcrC0VOXKAumM72afxnJpOlNJjtVQKVSIRfE5mPlEXJBzOtF62RAuVwmW3px+E7s4WSA7e134mC9WsPJABzKVAHQ5AlnA5AcKgHtIJDJACQOE1QglicyGTBIr4GzAapbV43lpQqcDDDdPI8LE5YqK+SCmNeLNj4/fSGxQXXLNmO1bwuUBZszQdOuSU4V0O5m/Tg/GKD6FZenMVNVmeKx/ItKfn4/nZCKd+VVUiHPTXuuHlokGb5O2jzduClBUzy8AjqHNld+k4xOm9dY1ytg/9U9iWDy+leSGd31iwRbju2lodmJRNArQ7tuwPLPnQTSEkIMbLz9TjJp+k6Paw2IR7aRTJbN60+/RODh7Td0ZaRKT66VGzw+tyP6/KjaiCHOybJXljmxKE/epi0mSpa39U+3EhVp6/TLeEsF1J+XCJgOBw3guq1jh0kG8bMr9xNw+c5pAvHodgKli/sSAI1PWgzAQW7OzKDRYqPRLtBHwRYDSmfqNLdwr3m8obklOvIsaoBnEYAGWtHPc9tiAE+kdmOs+W0QzzzO+3+WPpAM4i+OzxLYeL1KYHN5nQCeATQ+ifGfWEXt7nykQqXFWOnAg0jF3+X1SIfP5LG3tgIgGHSCAYN+w6b8Bq4CTAnzeDCAO1K0fqiAot04zzdUAHekaP1QAUW7cZ5vqADuSNH6oQKKduM831AB3JGi9UMF5P3G2z3/PwAAAP//o2fhQwAAAAZJREFUAwAIYGO9wAF/9AAAAABJRU5ErkJggg==\"}],\"animations\":[{\"uuid\":\"3aa45c08-0ab1-46d2-a6e2-cc01f7c20eca\",\"name\":\"idle\",\"loop\":\"loop\",\"override\":false,\"length\":4,\"snapping\":24,\"selected\":false,\"group_name\":\"\",\"scope\":0,\"anim_time_update\":\"\",\"blend_weight\":\"\",\"start_delay\":\"\",\"loop_delay\":\"\",\"animators\":{\"e2890e43-a895-4bf3-a5c0-f525d721b511\":{\"name\":\"head\",\"type\":\"bone\",\"rotation_global\":false,\"quaternion_interpolation\":false,\"keyframes\":[{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"0\",\"y\":\"0\",\"z\":\"0\"}],\"uuid\":\"99ab052f-7a47-567d-51d1-a0e2095ac5ba\",\"time\":0,\"color\":-1,\"interpolation\":\"linear\"},{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"4\",\"y\":\"0\",\"z\":\"0\"}],\"uuid\":\"55a8dfc3-cf94-e078-b359-30279a89586c\",\"time\":2,\"color\":-1,\"interpolation\":\"linear\"},{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"0\",\"y\":\"0\",\"z\":\"0\"}],\"uuid\":\"8586d816-369c-5705-a497-3706fe350d59\",\"time\":4,\"color\":-1,\"interpolation\":\"linear\"}]},\"09f53e9a-8521-9abc-a185-a0468d52fa64\":{\"name\":\"tail\",\"type\":\"bone\",\"rotation_global\":false,\"quaternion_interpolation\":false,\"keyframes\":[{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"0\",\"y\":\"-6\",\"z\":\"0\"}],\"uuid\":\"f2daee55-4a4a-1318-da5a-9462e4dd2995\",\"time\":0,\"color\":-1,\"interpolation\":\"linear\"},{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"0\",\"y\":\"6\",\"z\":\"0\"}],\"uuid\":\"7310e7f3-9808-ec39-e90b-7efd2fa83146\",\"time\":2,\"color\":-1,\"interpolation\":\"linear\"},{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"0\",\"y\":\"-6\",\"z\":\"0\"}],\"uuid\":\"953bb574-e510-7945-2c74-b2eb094692e1\",\"time\":4,\"color\":-1,\"interpolation\":\"linear\"}]}}},{\"uuid\":\"d4437d73-074e-4275-9497-b7e7dbbf4077\",\"name\":\"walk\",\"loop\":\"loop\",\"override\":false,\"length\":1.2,\"snapping\":24,\"selected\":false,\"group_name\":\"\",\"scope\":0,\"anim_time_update\":\"\",\"blend_weight\":\"\",\"start_delay\":\"\",\"loop_delay\":\"\",\"animators\":{\"1f3014d0-e755-44bb-a946-56b8abb66175\":{\"name\":\"front_left_leg\",\"type\":\"bone\",\"rotation_global\":false,\"quaternion_interpolation\":false,\"keyframes\":[{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"-20\",\"y\":\"0\",\"z\":\"0\"}],\"uuid\":\"cb9e8fc6-ae7c-725a-443f-ecb5dde7ca5d\",\"time\":0,\"color\":-1,\"interpolation\":\"linear\"},{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"20\",\"y\":\"0\",\"z\":\"0\"}],\"uuid\":\"5f658a0d-4e95-433b-9ec6-402b5ac3e261\",\"time\":0.6,\"color\":-1,\"interpolation\":\"linear\"},{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"-20\",\"y\":\"0\",\"z\":\"0\"}],\"uuid\":\"bd1639dd-aab6-ba75-58d4-e72fdd48c657\",\"time\":1.2,\"color\":-1,\"interpolation\":\"linear\"}]},\"6f854226-84c8-4f72-af2b-9be514578e56\":{\"name\":\"back_right_leg\",\"type\":\"bone\",\"rotation_global\":false,\"quaternion_interpolation\":false,\"keyframes\":[{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"-20\",\"y\":\"0\",\"z\":\"0\"}],\"uuid\":\"1f2e54d0-e593-4fe6-b6a2-83e28da2129b\",\"time\":0,\"color\":-1,\"interpolation\":\"linear\"},{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"20\",\"y\":\"0\",\"z\":\"0\"}],\"uuid\":\"5efc00e5-a45a-4ca2-0429-4a71bace8bc0\",\"time\":0.6,\"color\":-1,\"interpolation\":\"linear\"},{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"-20\",\"y\":\"0\",\"z\":\"0\"}],\"uuid\":\"01c0d336-3cca-522b-1e3e-82d3c3bf7916\",\"time\":1.2,\"color\":-1,\"interpolation\":\"linear\"}]},\"02e2122c-1dcc-4c14-aa3b-d6759090e49c\":{\"name\":\"front_right_leg\",\"type\":\"bone\",\"rotation_global\":false,\"quaternion_interpolation\":false,\"keyframes\":[{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"20\",\"y\":\"0\",\"z\":\"0\"}],\"uuid\":\"704db20d-95ce-f31f-f75f-6fac554c7e69\",\"time\":0,\"color\":-1,\"interpolation\":\"linear\"},{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"-20\",\"y\":\"0\",\"z\":\"0\"}],\"uuid\":\"da403702-aa31-93e7-6e37-9a0aa0766fc3\",\"time\":0.6,\"color\":-1,\"interpolation\":\"linear\"},{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"20\",\"y\":\"0\",\"z\":\"0\"}],\"uuid\":\"bbee65c2-4e48-5a17-e4a7-01ad3a256d13\",\"time\":1.2,\"color\":-1,\"interpolation\":\"linear\"}]},\"5b85b54f-ea76-4222-a21f-7af406b97d39\":{\"name\":\"back_left_leg\",\"type\":\"bone\",\"rotation_global\":false,\"quaternion_interpolation\":false,\"keyframes\":[{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"20\",\"y\":\"0\",\"z\":\"0\"}],\"uuid\":\"6e798082-23ed-f9c1-119d-dd4fcf71d6f9\",\"time\":0,\"color\":-1,\"interpolation\":\"linear\"},{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"-20\",\"y\":\"0\",\"z\":\"0\"}],\"uuid\":\"2df1b50a-2132-310c-7d4e-a9633318bdb7\",\"time\":0.6,\"color\":-1,\"interpolation\":\"linear\"},{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"20\",\"y\":\"0\",\"z\":\"0\"}],\"uuid\":\"deaf8fba-2d8f-5867-c8f3-dc53bba1b8b0\",\"time\":1.2,\"color\":-1,\"interpolation\":\"linear\"}]},\"e2890e43-a895-4bf3-a5c0-f525d721b511\":{\"name\":\"head\",\"type\":\"bone\",\"rotation_global\":false,\"quaternion_interpolation\":false,\"keyframes\":[{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"2\",\"y\":\"0\",\"z\":\"0\"}],\"uuid\":\"c3f45535-8941-99c8-ef3d-3237bbe32aab\",\"time\":0,\"color\":-1,\"interpolation\":\"linear\"},{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"-2\",\"y\":\"0\",\"z\":\"0\"}],\"uuid\":\"fd8342b2-1b19-6d48-8a91-db15ff5cc6b1\",\"time\":0.6,\"color\":-1,\"interpolation\":\"linear\"},{\"channel\":\"rotation\",\"data_points\":[{\"x\":\"2\",\"y\":\"0\",\"z\":\"0\"}],\"uuid\":\"f5d738bd-d141-f0d5-50d7-6618538de8f1\",\"time\":1.2,\"color\":-1,\"interpolation\":\"linear\"}]}}}]}";

/***/ },

/***/ 9625
(module) {

"use strict";
module.exports = "{\"meta\":{\"format_version\":\"5.0\",\"model_format\":\"modded_entity\",\"box_uv\":true},\"name\":\"text_example\",\"credit\":\"Markus Bordihn\",\"model_identifier\":\"\",\"modded_entity_entity_class\":\"\",\"modded_entity_version\":\"1.17\",\"modded_entity_flip_y\":true,\"visible_box\":[1,1,0],\"variable_placeholders\":\"\",\"multi_file_ruleset\":\"\",\"variable_placeholder_buttons\":[],\"timeline_setups\":[],\"unhandled_root_fields\":{},\"resolution\":{\"width\":32,\"height\":32},\"elements\":[{\"name\":\"cube\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[10,0,-1],\"to\":[11,6,0],\"autouv\":1,\"color\":6,\"origin\":[11,0,0],\"faces\":{\"north\":{\"uv\":[1,1,2,7],\"texture\":0},\"east\":{\"uv\":[0,1,1,7],\"texture\":0},\"south\":{\"uv\":[3,1,4,7],\"texture\":0},\"west\":{\"uv\":[2,1,3,7],\"texture\":0},\"up\":{\"uv\":[2,1,1,0],\"texture\":0},\"down\":{\"uv\":[3,0,2,1],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"01d13372-a487-b813-2d37-5b893444161c\"},{\"name\":\"cube\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[7,0,-1],\"to\":[8,6,0],\"autouv\":1,\"color\":6,\"origin\":[8,0,0],\"uv_offset\":[4,0],\"faces\":{\"north\":{\"uv\":[5,1,6,7],\"texture\":0},\"east\":{\"uv\":[4,1,5,7],\"texture\":0},\"south\":{\"uv\":[7,1,8,7],\"texture\":0},\"west\":{\"uv\":[6,1,7,7],\"texture\":0},\"up\":{\"uv\":[6,1,5,0],\"texture\":0},\"down\":{\"uv\":[7,0,6,1],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"8b16c698-8b6d-2d3f-4735-f08b0ac2b537\"},{\"name\":\"cube\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[8,2.75,-1],\"to\":[10,3.75,0],\"autouv\":1,\"color\":6,\"origin\":[9,2.75,0],\"uv_offset\":[12,7],\"faces\":{\"north\":{\"uv\":[13,8,15,9],\"texture\":0},\"east\":{\"uv\":[12,8,13,9],\"texture\":0},\"south\":{\"uv\":[16,8,18,9],\"texture\":0},\"west\":{\"uv\":[15,8,16,9],\"texture\":0},\"up\":{\"uv\":[15,8,13,7],\"texture\":0},\"down\":{\"uv\":[17,7,15,8],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"c45fed37-6b90-1517-05fd-04c2aa32b95d\"},{\"name\":\"cube\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[5,0,-1],\"to\":[6,6,0],\"autouv\":1,\"color\":6,\"origin\":[6,0,0],\"uv_offset\":[0,7],\"faces\":{\"north\":{\"uv\":[1,8,2,14],\"texture\":0},\"east\":{\"uv\":[0,8,1,14],\"texture\":0},\"south\":{\"uv\":[3,8,4,14],\"texture\":0},\"west\":{\"uv\":[2,8,3,14],\"texture\":0},\"up\":{\"uv\":[2,8,1,7],\"texture\":0},\"down\":{\"uv\":[3,7,2,8],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"23082cef-3cfb-2a3e-0505-ee66ebf54ed2\"},{\"name\":\"cube\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[3,5,-1],\"to\":[5,6,0],\"autouv\":1,\"color\":6,\"origin\":[4,5,0],\"uv_offset\":[12,9],\"faces\":{\"north\":{\"uv\":[13,10,15,11],\"texture\":0},\"east\":{\"uv\":[12,10,13,11],\"texture\":0},\"south\":{\"uv\":[16,10,18,11],\"texture\":0},\"west\":{\"uv\":[15,10,16,11],\"texture\":0},\"up\":{\"uv\":[15,10,13,9],\"texture\":0},\"down\":{\"uv\":[17,9,15,10],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"76526b3c-308f-67ad-ca8a-08f205b84d96\"},{\"name\":\"cube\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[3,0,-1],\"to\":[5,1,0],\"autouv\":1,\"color\":6,\"origin\":[4,0,0],\"uv_offset\":[12,11],\"faces\":{\"north\":{\"uv\":[13,12,15,13],\"texture\":0},\"east\":{\"uv\":[12,12,13,13],\"texture\":0},\"south\":{\"uv\":[16,12,18,13],\"texture\":0},\"west\":{\"uv\":[15,12,16,13],\"texture\":0},\"up\":{\"uv\":[15,12,13,11],\"texture\":0},\"down\":{\"uv\":[17,11,15,12],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"319e5945-9bbe-c88b-15d6-ba56a02b1e53\"},{\"name\":\"cube\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[3,2.75,-1],\"to\":[5,3.75,0],\"autouv\":1,\"color\":6,\"origin\":[4,2.75,0],\"uv_offset\":[12,13],\"faces\":{\"north\":{\"uv\":[13,14,15,15],\"texture\":0},\"east\":{\"uv\":[12,14,13,15],\"texture\":0},\"south\":{\"uv\":[16,14,18,15],\"texture\":0},\"west\":{\"uv\":[15,14,16,15],\"texture\":0},\"up\":{\"uv\":[15,14,13,13],\"texture\":0},\"down\":{\"uv\":[17,13,15,14],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"c4e180b5-7984-c00e-c062-1edf5bd4ad43\"},{\"name\":\"cube\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[-1,0,-1],\"to\":[1,1,0],\"autouv\":1,\"color\":6,\"origin\":[0,0,0],\"uv_offset\":[0,14],\"faces\":{\"north\":{\"uv\":[1,15,3,16],\"texture\":0},\"east\":{\"uv\":[0,15,1,16],\"texture\":0},\"south\":{\"uv\":[4,15,6,16],\"texture\":0},\"west\":{\"uv\":[3,15,4,16],\"texture\":0},\"up\":{\"uv\":[3,15,1,14],\"texture\":0},\"down\":{\"uv\":[5,14,3,15],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"249330d0-1e9f-fa25-56e5-379406c7ee12\"},{\"name\":\"cube\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[1,0,-1],\"to\":[2,6,0],\"autouv\":1,\"color\":6,\"origin\":[2,0,0],\"uv_offset\":[4,7],\"faces\":{\"north\":{\"uv\":[5,8,6,14],\"texture\":0},\"east\":{\"uv\":[4,8,5,14],\"texture\":0},\"south\":{\"uv\":[7,8,8,14],\"texture\":0},\"west\":{\"uv\":[6,8,7,14],\"texture\":0},\"up\":{\"uv\":[6,8,5,7],\"texture\":0},\"down\":{\"uv\":[7,7,6,8],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"ea826ed2-027f-ac65-149e-95d96266d5c8\"},{\"name\":\"cube\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[-5,0,-1],\"to\":[-3,1,0],\"autouv\":1,\"color\":6,\"origin\":[-4,0,0],\"uv_offset\":[6,14],\"faces\":{\"north\":{\"uv\":[7,15,9,16],\"texture\":0},\"east\":{\"uv\":[6,15,7,16],\"texture\":0},\"south\":{\"uv\":[10,15,12,16],\"texture\":0},\"west\":{\"uv\":[9,15,10,16],\"texture\":0},\"up\":{\"uv\":[9,15,7,14],\"texture\":0},\"down\":{\"uv\":[11,14,9,15],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"251a2a08-9872-090e-de5c-df2bcb251cd4\"},{\"name\":\"cube\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[-3,0,-1],\"to\":[-2,6,0],\"autouv\":1,\"color\":6,\"origin\":[-2,0,0],\"uv_offset\":[8,0],\"faces\":{\"north\":{\"uv\":[9,1,10,7],\"texture\":0},\"east\":{\"uv\":[8,1,9,7],\"texture\":0},\"south\":{\"uv\":[11,1,12,7],\"texture\":0},\"west\":{\"uv\":[10,1,11,7],\"texture\":0},\"up\":{\"uv\":[10,1,9,0],\"texture\":0},\"down\":{\"uv\":[11,0,10,1],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"c756e5e1-3231-a6ab-aa76-3d11b7b146d9\"},{\"name\":\"cube\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[-7,0,-1],\"to\":[-6,6,0],\"autouv\":1,\"color\":6,\"origin\":[-6,0,0],\"uv_offset\":[8,7],\"faces\":{\"north\":{\"uv\":[9,8,10,14],\"texture\":0},\"east\":{\"uv\":[8,8,9,14],\"texture\":0},\"south\":{\"uv\":[11,8,12,14],\"texture\":0},\"west\":{\"uv\":[10,8,11,14],\"texture\":0},\"up\":{\"uv\":[10,8,9,7],\"texture\":0},\"down\":{\"uv\":[11,7,10,8],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"d4226514-dc47-76d3-c065-480745600b89\"},{\"name\":\"cube\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[-10,0,-1],\"to\":[-9,6,0],\"autouv\":1,\"color\":6,\"origin\":[-9,0,0],\"uv_offset\":[12,0],\"faces\":{\"north\":{\"uv\":[13,1,14,7],\"texture\":0},\"east\":{\"uv\":[12,1,13,7],\"texture\":0},\"south\":{\"uv\":[15,1,16,7],\"texture\":0},\"west\":{\"uv\":[14,1,15,7],\"texture\":0},\"up\":{\"uv\":[14,1,13,0],\"texture\":0},\"down\":{\"uv\":[15,0,14,1],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"0c5dd623-26fc-9fc0-f20e-2f20d764843b\"},{\"name\":\"cube\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[-9,0,-1],\"to\":[-7,1,0],\"autouv\":1,\"color\":6,\"origin\":[-8,0,0],\"uv_offset\":[12,15],\"faces\":{\"north\":{\"uv\":[13,16,15,17],\"texture\":0},\"east\":{\"uv\":[12,16,13,17],\"texture\":0},\"south\":{\"uv\":[16,16,18,17],\"texture\":0},\"west\":{\"uv\":[15,16,16,17],\"texture\":0},\"up\":{\"uv\":[15,16,13,15],\"texture\":0},\"down\":{\"uv\":[17,15,15,16],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"c796e081-c66b-115d-5b8e-f53637ac4d3a\"},{\"name\":\"cube\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[-9,5,-1],\"to\":[-7,6,0],\"autouv\":1,\"color\":6,\"origin\":[-8,5,0],\"uv_offset\":[0,16],\"faces\":{\"north\":{\"uv\":[1,17,3,18],\"texture\":0},\"east\":{\"uv\":[0,17,1,18],\"texture\":0},\"south\":{\"uv\":[4,17,6,18],\"texture\":0},\"west\":{\"uv\":[3,17,4,18],\"texture\":0},\"up\":{\"uv\":[3,17,1,16],\"texture\":0},\"down\":{\"uv\":[5,16,3,17],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"4196347e-6e99-c1ec-539e-bfe0da5a87b6\"},{\"name\":\"cube\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[-0.5,0,-8],\"to\":[0.5,1,-7],\"autouv\":1,\"color\":1,\"origin\":[-0.5,0,-7],\"uv_offset\":[16,0],\"faces\":{\"north\":{\"uv\":[17,1,18,2],\"texture\":0},\"east\":{\"uv\":[16,1,17,2],\"texture\":0},\"south\":{\"uv\":[19,1,20,2],\"texture\":0},\"west\":{\"uv\":[18,1,19,2],\"texture\":0},\"up\":{\"uv\":[18,1,17,0],\"texture\":0},\"down\":{\"uv\":[19,0,18,1],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"6e639736-d041-0cff-a6d1-29548cc96711\"}],\"groups\":[{\"name\":\"root\",\"uuid\":\"8c762224-d4fb-245b-00b1-f4549f1ce105\",\"export\":true,\"locked\":false,\"scope\":0,\"selected\":false,\"visibility\":true,\"_static\":{\"properties\":{},\"temp_data\":{}},\"origin\":[3,0,0],\"rotation\":[0,0,0],\"color\":0,\"children\":[],\"reset\":false,\"shade\":true,\"mirror_uv\":false,\"autouv\":0,\"isOpen\":false,\"primary_selected\":false},{\"name\":\"h\",\"uuid\":\"c2528c33-9d44-6129-b1ba-8fecdd00bd0e\",\"export\":true,\"locked\":false,\"scope\":0,\"selected\":false,\"visibility\":true,\"_static\":{\"properties\":{},\"temp_data\":{}},\"origin\":[3,0,0],\"rotation\":[0,0,0],\"color\":0,\"children\":[],\"reset\":false,\"shade\":true,\"mirror_uv\":false,\"autouv\":0,\"isOpen\":false,\"primary_selected\":false},{\"name\":\"e\",\"uuid\":\"5dfe5dca-fc6a-352d-acdd-e3d34fc1c9c1\",\"export\":true,\"locked\":false,\"scope\":0,\"selected\":false,\"visibility\":true,\"_static\":{\"properties\":{},\"temp_data\":{}},\"origin\":[1,0,0],\"rotation\":[0,0,0],\"color\":0,\"children\":[],\"reset\":false,\"shade\":true,\"mirror_uv\":false,\"autouv\":0,\"isOpen\":false,\"primary_selected\":false},{\"name\":\"l\",\"uuid\":\"1a7cbc56-2775-299a-89fb-633fc446ce82\",\"export\":true,\"locked\":false,\"scope\":0,\"selected\":false,\"visibility\":true,\"_static\":{\"properties\":{},\"temp_data\":{}},\"origin\":[-1,0,0],\"rotation\":[0,0,0],\"color\":0,\"children\":[],\"reset\":false,\"shade\":true,\"mirror_uv\":false,\"autouv\":0,\"isOpen\":false,\"primary_selected\":false},{\"name\":\"o\",\"uuid\":\"7907ac9a-3f88-3eff-3b5f-7a77b49648ab\",\"export\":true,\"locked\":false,\"scope\":0,\"selected\":false,\"visibility\":true,\"_static\":{\"properties\":{},\"temp_data\":{}},\"origin\":[-14,0,0],\"rotation\":[0,0,0],\"color\":0,\"children\":[],\"reset\":false,\"shade\":true,\"mirror_uv\":false,\"autouv\":0,\"isOpen\":false,\"primary_selected\":false},{\"name\":\"l2\",\"uuid\":\"0fccf758-fd11-f22d-24ee-1a2283cc359c\",\"export\":true,\"locked\":false,\"scope\":0,\"selected\":false,\"visibility\":true,\"_static\":{\"properties\":{},\"temp_data\":{}},\"origin\":[-5,0,0],\"rotation\":[0,0,0],\"color\":0,\"children\":[],\"reset\":false,\"shade\":true,\"mirror_uv\":false,\"autouv\":0,\"isOpen\":false,\"primary_selected\":false}],\"outliner\":[{\"uuid\":\"8c762224-d4fb-245b-00b1-f4549f1ce105\",\"isOpen\":false,\"children\":[{\"uuid\":\"c2528c33-9d44-6129-b1ba-8fecdd00bd0e\",\"isOpen\":false,\"children\":[\"01d13372-a487-b813-2d37-5b893444161c\",\"8b16c698-8b6d-2d3f-4735-f08b0ac2b537\",\"c45fed37-6b90-1517-05fd-04c2aa32b95d\"]},{\"uuid\":\"5dfe5dca-fc6a-352d-acdd-e3d34fc1c9c1\",\"isOpen\":false,\"children\":[\"23082cef-3cfb-2a3e-0505-ee66ebf54ed2\",\"76526b3c-308f-67ad-ca8a-08f205b84d96\",\"319e5945-9bbe-c88b-15d6-ba56a02b1e53\",\"c4e180b5-7984-c00e-c062-1edf5bd4ad43\"]},{\"uuid\":\"1a7cbc56-2775-299a-89fb-633fc446ce82\",\"isOpen\":false,\"children\":[\"249330d0-1e9f-fa25-56e5-379406c7ee12\",\"ea826ed2-027f-ac65-149e-95d96266d5c8\"]},{\"uuid\":\"0fccf758-fd11-f22d-24ee-1a2283cc359c\",\"isOpen\":false,\"children\":[\"251a2a08-9872-090e-de5c-df2bcb251cd4\",\"c756e5e1-3231-a6ab-aa76-3d11b7b146d9\"]},{\"uuid\":\"7907ac9a-3f88-3eff-3b5f-7a77b49648ab\",\"isOpen\":false,\"children\":[\"d4226514-dc47-76d3-c065-480745600b89\",\"0c5dd623-26fc-9fc0-f20e-2f20d764843b\",\"c796e081-c66b-115d-5b8e-f53637ac4d3a\",\"4196347e-6e99-c1ec-539e-bfe0da5a87b6\"]},\"6e639736-d041-0cff-a6d1-29548cc96711\"]}],\"textures\":[{\"name\":\"text_example.png\",\"relative_path\":\"../../textures/entity/text_example.png\",\"folder\":\"block\",\"namespace\":\"\",\"id\":\"0\",\"group\":\"\",\"scope\":0,\"width\":32,\"height\":32,\"uv_width\":32,\"uv_height\":32,\"particle\":false,\"use_as_default\":false,\"layers_enabled\":false,\"sync_to_project\":\"\",\"file_format\":\"png\",\"render_mode\":\"default\",\"render_sides\":\"auto\",\"wrap_mode\":\"limited\",\"pbr_channel\":\"color\",\"fps\":7,\"force_translucent\":false,\"frame_time\":1,\"frame_order_type\":\"loop\",\"frame_order\":\"\",\"frame_interpolate\":false,\"visible\":true,\"internal\":true,\"saved\":true,\"uuid\":\"d3920793-df67-a2e6-af6a-de4556117e53\",\"source\":\"data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAACWElEQVR4AeyVTUhUURTHz3uUNKQ4YyKSMxZEH1NRRGUtmhbOJoosioJwIdUiiAiszBqDiL6JdFPRIgoXUcyiD6SPTWCUi4palCUloYhfuFBxIYLi099dPOcNg743b0SQN8zvvnvevffc8/7vnPt0mfx93ynGwaPnjMmu+ifbVeerLeO+Q88t9oPC9cZGX665Xjmx2ejR3rvGwl9hqV+ZJyP/zxjYi9t3WOxAIGCxR4d7TJvNS7P8ciI3JBX+oOMglAI2g0057WRvs7am47PGtX6wU0s5aZqbrgOYxretobkPoC78SEXa+fCt/NvyTu6XvLTY0SejyqapjRdwUfibfJJ9OqT6bho9K2eJm/Wu1+ok0O73+VIT3S4bBlpUQpWOtZl27OIF7eqP5VLR2i/0PxSe1V7dPiCwr6BLEss3nWhUGeaE/GZZUYZFwaDFTiw7xosjuwQo3aeXxlX5prM5axwnIQqgGKBK+TVdFq2odVx+bA6OA0ABFIM5U+BO/z2BjCjQPd6IEopNvlYZKourPk3kSJN8PD4lEmWHAlV5pwT+XP8rEO7e6/gIxj9MeceyATnA08PamtUCLUsb0s8BFuOssaxcOSteF5FvX79o2bGYdvlx3Cw35B57U6klKpCRHMDhlWOHBTp+fxLYWrJNfRV/NjwT2LwqX+DGzVtGogIE5boKcNi8rFKApwcU4D4HTzIEvL/6hQAKvO4rkgV76tLPARxy0AAOZzpYCIxXAbwmrmAjfVJO0ZMdcqhAytmzcNNxFWQ6Bi8ATwFPAU8BT4H5r8BM344JAAAA//8SyVGTAAAABklEQVQDAKdiPVAsDkzWAAAAAElFTkSuQmCC\"}]}";

/***/ },

/***/ 3008
(module) {

"use strict";
module.exports = "{\"meta\":{\"format_version\":\"5.0\",\"model_format\":\"modded_entity\",\"box_uv\":true},\"name\":\"training_dummy\",\"credit\":\"Markus Bordihn\",\"model_identifier\":\"\",\"modded_entity_entity_class\":\"\",\"modded_entity_version\":\"1.17\",\"modded_entity_flip_y\":true,\"visible_box\":[1,1,0],\"variable_placeholders\":\"\",\"multi_file_ruleset\":\"\",\"variable_placeholder_buttons\":[],\"timeline_setups\":[],\"unhandled_root_fields\":{},\"resolution\":{\"width\":128,\"height\":64},\"elements\":[{\"name\":\"post\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[-2,2,-2],\"to\":[2,18,2],\"autouv\":1,\"color\":3,\"origin\":[-1,0,-1],\"uv_offset\":[48,0],\"faces\":{\"north\":{\"uv\":[52,4,56,20],\"texture\":0},\"east\":{\"uv\":[48,4,52,20],\"texture\":0},\"south\":{\"uv\":[60,4,64,20],\"texture\":0},\"west\":{\"uv\":[56,4,60,20],\"texture\":0},\"up\":{\"uv\":[56,4,52,0],\"texture\":0},\"down\":{\"uv\":[60,0,56,4],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"6662afe1-fb06-408d-a1ba-053cb96a7caf\"},{\"name\":\"base\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[-7,0,-7],\"to\":[7,2,7],\"autouv\":1,\"color\":4,\"origin\":[0,0,0],\"uv_offset\":[0,31],\"faces\":{\"north\":{\"uv\":[14,45,28,47],\"texture\":0},\"east\":{\"uv\":[0,45,14,47],\"texture\":0},\"south\":{\"uv\":[42,45,56,47],\"texture\":0},\"west\":{\"uv\":[28,45,42,47],\"texture\":0},\"up\":{\"uv\":[28,45,14,31],\"texture\":0},\"down\":{\"uv\":[42,31,28,45],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"036336c2-cab0-453b-a241-3304932ca456\"},{\"name\":\"cap\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[-5,40,-5],\"to\":[5,44,5],\"autouv\":1,\"color\":8,\"origin\":[0,31,0],\"uv_offset\":[0,47],\"faces\":{\"north\":{\"uv\":[10,57,20,61],\"texture\":0},\"east\":{\"uv\":[0,57,10,61],\"texture\":0},\"south\":{\"uv\":[30,57,40,61],\"texture\":0},\"west\":{\"uv\":[20,57,30,61],\"texture\":0},\"up\":{\"uv\":[20,57,10,47],\"texture\":0},\"down\":{\"uv\":[30,47,20,57],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"3941eac0-fddf-4a86-aab1-c0027d1e4be4\"},{\"name\":\"cap\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[-6,22,-6],\"to\":[6,41,6],\"autouv\":1,\"color\":8,\"origin\":[0,2,0],\"faces\":{\"north\":{\"uv\":[12,12,24,31],\"texture\":0},\"east\":{\"uv\":[0,12,12,31],\"texture\":0},\"south\":{\"uv\":[36,12,48,31],\"texture\":0},\"west\":{\"uv\":[24,12,36,31],\"texture\":0},\"up\":{\"uv\":[24,12,12,0],\"texture\":0},\"down\":{\"uv\":[36,0,24,12],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"04fda9ff-f504-bd44-a399-81ce46b07eaa\"},{\"name\":\"cap\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[-5,18,-5],\"to\":[5,22,5],\"autouv\":1,\"color\":8,\"origin\":[0,31,0],\"uv_offset\":[40,47],\"faces\":{\"north\":{\"uv\":[50,57,60,61],\"texture\":0},\"east\":{\"uv\":[40,57,50,61],\"texture\":0},\"south\":{\"uv\":[70,57,80,61],\"texture\":0},\"west\":{\"uv\":[60,57,70,61],\"texture\":0},\"up\":{\"uv\":[60,57,50,47],\"texture\":0},\"down\":{\"uv\":[70,47,60,57],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"ebe2be3e-35b8-f52e-e604-9d90203a7273\"}],\"groups\":[{\"name\":\"root\",\"uuid\":\"39f19049-dda9-4e6a-a01e-fca77d298a6f\",\"export\":true,\"locked\":false,\"scope\":0,\"selected\":false,\"visibility\":true,\"_static\":{\"properties\":{},\"temp_data\":{}},\"origin\":[0,0,0],\"rotation\":[0,0,0],\"color\":0,\"children\":[],\"reset\":false,\"shade\":true,\"mirror_uv\":false,\"autouv\":0,\"isOpen\":false,\"primary_selected\":false},{\"name\":\"punch cap\",\"uuid\":\"fe90e92e-41db-ad8a-2ccc-b9f1db34f820\",\"export\":true,\"locked\":false,\"scope\":0,\"selected\":false,\"visibility\":true,\"_static\":{\"properties\":{},\"temp_data\":{}},\"origin\":[-1,-2,-1],\"rotation\":[0,0,0],\"color\":0,\"children\":[],\"reset\":false,\"shade\":true,\"mirror_uv\":false,\"autouv\":0,\"isOpen\":false,\"primary_selected\":false}],\"outliner\":[{\"uuid\":\"39f19049-dda9-4e6a-a01e-fca77d298a6f\",\"isOpen\":false,\"children\":[\"036336c2-cab0-453b-a241-3304932ca456\",\"6662afe1-fb06-408d-a1ba-053cb96a7caf\",{\"uuid\":\"fe90e92e-41db-ad8a-2ccc-b9f1db34f820\",\"isOpen\":false,\"children\":[\"3941eac0-fddf-4a86-aab1-c0027d1e4be4\",\"ebe2be3e-35b8-f52e-e604-9d90203a7273\",\"04fda9ff-f504-bd44-a399-81ce46b07eaa\"]}]}],\"textures\":[{\"name\":\"training_dummy.png\",\"relative_path\":\"../../textures/entity/training_dummy.png\",\"folder\":\"block\",\"namespace\":\"\",\"id\":\"0\",\"group\":\"\",\"scope\":0,\"width\":128,\"height\":64,\"uv_width\":128,\"uv_height\":64,\"particle\":false,\"use_as_default\":false,\"layers_enabled\":false,\"sync_to_project\":\"\",\"file_format\":\"png\",\"render_mode\":\"default\",\"render_sides\":\"auto\",\"wrap_mode\":\"limited\",\"pbr_channel\":\"color\",\"fps\":7,\"force_translucent\":false,\"frame_time\":1,\"frame_order_type\":\"loop\",\"frame_order\":\"\",\"frame_interpolate\":false,\"visible\":true,\"internal\":true,\"saved\":true,\"uuid\":\"7398470f-0887-73da-3eab-d3ca275fc78d\",\"source\":\"data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAIAAAABACAYAAADS1n9/AAAEIElEQVR4AexdzWpUMRQ+97aLFirTKbWVjoiKtBV/dtoiCq505cKfFxB8AUF8CBeC4MKVb+APWBC7EJcVXInQVoQidESxdhwo2oX2yoGJzaST3OROJpObnIGP3CQnOed855t7hyzupGD4eTM6nZng5fhsZgLDcPaYL3z4nPG4fvNOxmPPgsgHjAVQhK/hPzuggyJ7d1ozf+wgIKD1qU0eAESrSw3HgBMBcP7o0jMGeiaA34MpIHTzNbHN23Pp0zogmF3921dAsD61uwz0TAC7LsBICPw6neu56lDGcG1qJHt86QTwyF49gvXnD/+D2bJWx0fINk4EgM//PBJ1bFR71IYHpdOqOemiSCZ6JgAsKAJ5tHl7x/1kuHByFjpBZk/jAD0TAE8uEwI/ZvNa5xuuY2MzJt/3YvE5EQBz1ssWv/my/VVzsjWxjAcjgFgKZjtPEoBtRku2nxMB4I9AHZSMuyDCTd9Xj2cmGEsGwAS1vwmYwCQWtA2iCn1MwskdoI/5kescBtL6QAZlRk5+NJ3DQHqvWQfEs60NUAFteKhscY63xWscUwFtROjY5+RH0wIDYpceASIjkfXTu5UaIK6OjIMKaMNDZYtzvC1e45gKaCNCxz6yellPNzX5he6jrXVGItuQHgGRFVxMt/QCeNvYTp5+2UpuL75TAm3QVoRISGz90gsgtoLZzpcEYJvRku1HAihZwYqGK1tHApAxE8k4HQVHUmhZmt4eBauOgXGOHRvLEqNxPQboEaDHU7BW3h4Fq46BcY4dGwdbGUeJ0VGwI6J9dUOPAF8r4yiu9HRjOSmCGxM74BKyGB3xVFo3eYFbuwMcPnIUOiEvAJrvLwNdC4AVXZZG3rxsHY27YaBrAbgJk7z0ioGuBIDfbhbY6soydAKb523ZGLX9Z6ArAYjhT0xMAg9xnvr+MWBVAP6lRxHlMVBYAOItHb/5ojNxTFwj2lPfPQOFBeA+VPJowoCuLQlAl6lA7awJoDo2Bp0QKG/BpGVNAMEwElkiJIDICi6mSwIQGYmsn07PzGQynDk7l8nQ2NyEIqhURqEigYp7WYx546o9aS7nNXHN5k9wCSqIewbSj6uriQ4e/EhAB6fOXQEd6Pg0sbn/ZBE6gX91PF6vHDqf6cB9Kex4NN3F6DfA/qEqqMCc46vZVWB2tlt8RbwKtv2FsJ+RAEJImHJoZ4AE0M5HdD0SQHQlb0+YBNDOR3Q9EkB0JW9PmATQzkd0PRJAICUvmoaRAL5vN0AFFgT+QZMKzM52u9T6syhZa9tfCPulun/qqJvsrRcLoANdv7p2Axcvgw7Wfm2ADnT96vLiq53RHcDXJCiu4gx4L4D5fVPgM4pT78fK1GdyMTY/aAo3irS69johFOeg7NLw/hFQdoJ9j58E4HuFcuLrdvofAAAA//850IF3AAAABklEQVQDAKo6RdshR0JVAAAAAElFTkSuQmCC\"}]}";

/***/ },

/***/ 3651
(module) {

"use strict";
module.exports = "{\"meta\":{\"format_version\":\"5.0\",\"model_format\":\"eme_entity\",\"box_uv\":true},\"name\":\"wisp_lantern\",\"credit\":\"Markus Bordihn\",\"model_identifier\":\"wisp_lantern\",\"visible_box\":[1,1,0],\"variable_placeholders\":\"\",\"multi_file_ruleset\":\"\",\"variable_placeholder_buttons\":[],\"timeline_setups\":[],\"unhandled_root_fields\":{},\"resolution\":{\"width\":32,\"height\":32},\"elements\":[{\"name\":\"top_cap\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[-3,11,-3],\"to\":[3,13,3],\"autouv\":1,\"color\":9,\"origin\":[0,12,0],\"faces\":{\"north\":{\"uv\":[6,6,12,8],\"texture\":0},\"east\":{\"uv\":[0,6,6,8],\"texture\":0},\"south\":{\"uv\":[18,6,24,8],\"texture\":0},\"west\":{\"uv\":[12,6,18,8],\"texture\":0},\"up\":{\"uv\":[12,6,6,0],\"texture\":0},\"down\":{\"uv\":[18,0,12,6],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"890a76ac-c9f4-381f-7ffc-ae2dcbadedd9\"},{\"name\":\"lantern_frame\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[-2.5,5,-2.5],\"to\":[2.5,12,2.5],\"autouv\":1,\"color\":7,\"origin\":[0,8.5,0],\"uv_offset\":[0,8],\"faces\":{\"north\":{\"uv\":[5,13,10,20],\"texture\":0},\"east\":{\"uv\":[0,13,5,20],\"texture\":0},\"south\":{\"uv\":[15,13,20,20],\"texture\":0},\"west\":{\"uv\":[10,13,15,20],\"texture\":0},\"up\":{\"uv\":[10,13,5,8],\"texture\":0},\"down\":{\"uv\":[15,8,10,13],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"1915e83a-2057-0000-e635-9c6c949caf0d\"},{\"name\":\"inner_wisp_core\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[-1,7,-1],\"to\":[1,10,1],\"autouv\":1,\"color\":5,\"origin\":[0,8.5,0],\"uv_offset\":[20,8],\"faces\":{\"north\":{\"uv\":[22,10,24,13],\"texture\":0},\"east\":{\"uv\":[20,10,22,13],\"texture\":0},\"south\":{\"uv\":[26,10,28,13],\"texture\":0},\"west\":{\"uv\":[24,10,26,13],\"texture\":0},\"up\":{\"uv\":[24,10,22,8],\"texture\":0},\"down\":{\"uv\":[26,8,24,10],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"053a6b1f-0a9f-e83e-da84-e4cf22438b2e\"},{\"name\":\"hanging_chain\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[-0.5,13,-0.5],\"to\":[0.5,15,0.5],\"autouv\":1,\"color\":2,\"origin\":[0,14,0],\"uv_offset\":[20,13],\"faces\":{\"north\":{\"uv\":[21,14,22,16],\"texture\":0},\"east\":{\"uv\":[20,14,21,16],\"texture\":0},\"south\":{\"uv\":[23,14,24,16],\"texture\":0},\"west\":{\"uv\":[22,14,23,16],\"texture\":0},\"up\":{\"uv\":[22,14,21,13],\"texture\":0},\"down\":{\"uv\":[23,13,22,14],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"f83f5645-a1f4-dfaf-35eb-4b2b3551fbd4\"},{\"name\":\"handle_bar\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[-1.5,15,-0.5],\"to\":[1.5,16,0.5],\"autouv\":1,\"color\":5,\"origin\":[0,15.5,0],\"uv_offset\":[12,20],\"faces\":{\"north\":{\"uv\":[13,21,16,22],\"texture\":0},\"east\":{\"uv\":[12,21,13,22],\"texture\":0},\"south\":{\"uv\":[17,21,20,22],\"texture\":0},\"west\":{\"uv\":[16,21,17,22],\"texture\":0},\"up\":{\"uv\":[16,21,13,20],\"texture\":0},\"down\":{\"uv\":[19,20,16,21],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"051cc077-58d2-70f8-ba44-e1bebfc61c33\"},{\"name\":\"bottom_tail\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"scope\":0,\"allow_mirror_modeling\":true,\"from\":[-1.5,3,-1.5],\"to\":[1.5,5,1.5],\"autouv\":1,\"color\":8,\"origin\":[0,4,0],\"uv_offset\":[0,20],\"faces\":{\"north\":{\"uv\":[3,23,6,25],\"texture\":0},\"east\":{\"uv\":[0,23,3,25],\"texture\":0},\"south\":{\"uv\":[9,23,12,25],\"texture\":0},\"west\":{\"uv\":[6,23,9,25],\"texture\":0},\"up\":{\"uv\":[6,23,3,20],\"texture\":0},\"down\":{\"uv\":[9,20,6,23],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"abf22e83-1c6e-d3e3-15e8-b47f7795e174\"}],\"groups\":[{\"name\":\"root\",\"uuid\":\"5d0ff511-a357-4e55-a3fd-55808cc88a78\",\"export\":true,\"locked\":false,\"scope\":0,\"selected\":false,\"visibility\":true,\"_static\":{\"properties\":{},\"temp_data\":{}},\"origin\":[0,0,0],\"rotation\":[0,0,0],\"color\":0,\"children\":[],\"reset\":false,\"shade\":true,\"mirror_uv\":false,\"autouv\":0,\"isOpen\":false,\"primary_selected\":false},{\"name\":\"body\",\"uuid\":\"d9967388-7181-eaa2-e21c-f4f7af3258e3\",\"export\":true,\"locked\":false,\"scope\":0,\"selected\":false,\"visibility\":true,\"_static\":{\"properties\":{},\"temp_data\":{}},\"origin\":[0,10,0],\"rotation\":[0,0,0],\"color\":0,\"children\":[],\"reset\":false,\"shade\":true,\"mirror_uv\":false,\"autouv\":0,\"isOpen\":false,\"primary_selected\":false}],\"outliner\":[{\"uuid\":\"5d0ff511-a357-4e55-a3fd-55808cc88a78\",\"isOpen\":false,\"children\":[{\"uuid\":\"d9967388-7181-eaa2-e21c-f4f7af3258e3\",\"isOpen\":false,\"children\":[\"890a76ac-c9f4-381f-7ffc-ae2dcbadedd9\",\"1915e83a-2057-0000-e635-9c6c949caf0d\",\"053a6b1f-0a9f-e83e-da84-e4cf22438b2e\",\"f83f5645-a1f4-dfaf-35eb-4b2b3551fbd4\",\"051cc077-58d2-70f8-ba44-e1bebfc61c33\",\"abf22e83-1c6e-d3e3-15e8-b47f7795e174\"]}]}],\"textures\":[{\"name\":\"wisp_lantern.png\",\"relative_path\":\"../../textures/entity/wisp_lantern.png\",\"folder\":\"block\",\"namespace\":\"\",\"id\":\"1\",\"group\":\"\",\"scope\":0,\"width\":32,\"height\":32,\"uv_width\":32,\"uv_height\":32,\"particle\":false,\"use_as_default\":false,\"layers_enabled\":false,\"sync_to_project\":\"\",\"file_format\":\"png\",\"render_mode\":\"default\",\"render_sides\":\"auto\",\"wrap_mode\":\"limited\",\"pbr_channel\":\"color\",\"fps\":7,\"force_translucent\":false,\"frame_time\":1,\"frame_order_type\":\"loop\",\"frame_order\":\"\",\"frame_interpolate\":false,\"visible\":true,\"internal\":true,\"saved\":true,\"uuid\":\"c86803b7-52f1-7f6c-cea9-8fed46588f2d\",\"source\":\"data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAADC0lEQVR4AeyWT0gVURTGz0woBiKYGKRBaaSb/oBgSgsp2pgtinhQm4gMayFILiJoUbYIigJb5KIiyU0guAgicyOBi9DaVRsfVLTIIDHNXvl4UtP8Lt7HvPvmOo5Pdw7v45z7zfnzzbxzZ8YVy1G6ZZtXV1rsNZWXKOArrr7eU9Y/F+QsZSJpq4CqzIyUF7ly5MReBXy4qel5KSoukenSagV8uMhOlgCrABrSvGF/rQB8OESYtcI4M8a2tgrQCbNzKQF6vdbWKmB28Z+MPnsvn798V8CHmyquyNMQxuUFWQirAIrSkMYAH66qskwWM2mpTH1VwIez1I+k3eBEM9UATmfSGOg1Axf8z/HhyCE3CDidZ7Mu6rkyHYAPB/AL5XW+zbrJyUkn9eObk0xlFPC5IkASIgCC9g30CmgdfixSXSPkEE8NoPylOsQQmxgf9gC1wmCdgfbLd0WDRIpN33ou4N3ZbiUEvlBYBfz6OScaukl6ISWgfOcB2dV0WNM5lqsFOaS/gAO+m/OLJ+CPL2AJHyde5RRa7cIqYGTwvmhQnNu++06HtI49FSxr+ELhXj3X6JnoOr5dTCQOlkndg+uyqb1FWdZmHuuh5jZnpO28AHwTpmB36PW8JC/ekEP9b5RlDeJyf/vHhLyhe6e83q4GeXKtRfDNhuY6+xc0G2cYsjjcamciK6Dz7YecyaYg3IWmo1lpmkOcJk0ucWnQ6eh54WCBRBxKAAX7GvcIxXQ8jeEeTrzUlBIIF4wLy80mrMBRAih4U9I54TRu95vTQJ8IiwvjdPxKrBJAEwqZCSZvrnV8WK4+F2XVu+C2s9lhuxDMIxewjfoqatV24jkPdBzbkW0ITo8PCLlYYqgRB+oOBBN+JxeCyzz/Uc8xr2bHVtHga0lvN23zkpYh8gR0nzm5TLgIE24i4U++hsQ83Dr/M5uXBJbH66g/jFhev50znwTLuSvegoeNWT8y3OW9z3BhAQOFBWF+ZMWYAS4fEQwXFjBQWBDmx6wfGZ43A5EZaxywIWDjDqz7HYia2f8AAAD///GuQT0AAAAGSURBVAMA/ZcZX1rm7hwAAAAASUVORK5CYII=\"}]}";

/***/ },

/***/ 8448
(module) {

"use strict";
module.exports = "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"no\"?><!DOCTYPE svg PUBLIC \"-//W3C//DTD SVG 1.1//EN\" \"http://www.w3.org/Graphics/SVG/1.1/DTD/svg11.dtd\"><svg width=\"100%\" height=\"100%\" viewBox=\"0 0 100 100\" version=\"1.1\" xmlns=\"http://www.w3.org/2000/svg\" xmlns:xlink=\"http://www.w3.org/1999/xlink\" xml:space=\"preserve\" xmlns:serif=\"http://www.serif.com/\" style=\"fill-rule:evenodd;clip-rule:evenodd;stroke-linecap:round;stroke-linejoin:round;\"><g><g id=\"Area\"><path d=\"M37.367,41.792l32.433,-17.041l0,47.275l-32.433,16.491l0,-46.726Z\" style=\"fill:#8cc63f;fill-rule:nonzero;\"/></g></g><g id=\"Cube\"><g><path d=\"M37.367,8.26l32.433,16.491l0,47.275l-32.433,16.491\" style=\"fill:none;fill-rule:nonzero;stroke:#231f20;stroke-width:8.8px;\"/></g><g><path d=\"M4.934,24.751l32.433,17.041\" style=\"fill:none;fill-rule:nonzero;stroke:#231f20;stroke-width:8.8px;stroke-dasharray:12.094,12.094;\"/></g><g><path d=\"M4.934,24.751l0,47.275l32.433,16.491l0,-46.726\" style=\"fill:none;fill-rule:nonzero;stroke:#231f20;stroke-width:8.8px;stroke-dasharray:12.094,12.094;\"/></g><g><path d=\"M5.291,23.914l32.077,-15.653\" style=\"fill:none;fill-rule:nonzero;stroke:#231f20;stroke-width:8.96px;\"/></g><g><path d=\"M36.411,40.679l32.077,-15.653\" style=\"fill:none;fill-rule:nonzero;stroke:#231f20;stroke-width:8.96px;\"/></g></g><g id=\"Arrow\"><g><path d=\"M59.257,55.222l35.05,0\" style=\"fill:none;fill-rule:nonzero;stroke:#00652e;stroke-width:8.8px;\"/></g><g><path d=\"M81.113,40.143l13.193,15.079l-11.934,13.298\" style=\"fill:none;fill-rule:nonzero;stroke:#00652e;stroke-width:8.8px;\"/></g></g></svg>";

/***/ },

/***/ 1377
(module) {

"use strict";
module.exports = "# {{id}} - Easy Model Entities pack\n\nA Blockbench model you can spawn as an entity in Minecraft. Made with the **Easy Model Entities**\nBlockbench plugin for **{{mcVersion}}**.\n\n> **Note:** This is an early release. If you update the plugin or the mod, you may need to export\n> this pack again.\n\nProfile ID: `{{serverProfileId}}`\n\n## What you need\n\nThe **Easy Model Entities** mod, version **{{modVersion}} or newer**, for **{{mcVersion}}**\n(Forge, NeoForge or Fabric). Without the mod these files do nothing. With an older mod version the\nmodel can look wrong or show up as a pink box.\n\n- [CurseForge](https://www.curseforge.com/minecraft/mc-mods/easy-model-entities)\n- [Modrinth](https://modrinth.com/mod/easy-model-entities)\n\nInstall it like any other mod. In multiplayer, the server needs it too.\n\n## Installation\n\nThere are two files. Do not unpack them, just move them into the right folder:\n\n- `{{datapackFile}}`: the entity itself (size, movement, behavior)\n- `{{resourcepackFile}}`: how it looks (model, texture, animations)\n\n### 1. Resource Pack\n\nMove `{{resourcepackFile}}` into your resourcepacks folder:\n\n- Windows: `%appdata%\\.minecraft\\resourcepacks\\`\n- Linux: `~/.minecraft/resourcepacks/`\n- macOS: `~/Library/Application Support/minecraft/resourcepacks/`\n\nStart Minecraft and turn it on under **Options > Resource Packs**.\n\n### 2. Data Pack\n\nMove `{{datapackFile}}` into the datapacks folder of your world:\n\n- Single player: `.minecraft/saves/<world>/datapacks/`\n- Server: `<server folder>/world/datapacks/`\n\nLoad the world. If it is already open, run `/reload`.\n\n> **Install both.** With only the resource pack, you cannot spawn the model. With only the data\n> pack, the entity shows up as a pink box.\n\n## Using it in game\n\nOpen the creative inventory. Entities are in the **Easy Model Entities** tab, block entities in\n**Easy Model Block Entities**. Use the spawn item like a spawn egg.\n\n## Using it with Easy NPC\n\nEasy NPC only needs the resource pack. You need the data pack only for the spawn items, for\n`/summon` and for the entities and blocks of Easy Model Entities.\n\n## What this model can do\n\nMovement and behavior come from a preset built into the mod, for example wandering, swimming,\nflying or standing still. The preset was chosen when the pack was exported.\n\nAnimations come from the clips in the Blockbench project. These names play on their own:\n\n| Clip     | When it plays        |\n|----------|----------------------|\n| `idle`   | standing still       |\n| `walk`   | moving on the ground |\n| `swim`   | moving in water      |\n| `fly`    | flying               |\n| `attack` | attacking            |\n| `sit`    | sitting or riding    |\n| `hurt`   | taking damage        |\n| `death`  | dying                |\n\n- `shoulder` plays while the model sits on a player's shoulder. Without it, `sit` or `idle` is used.\n- Numbered clips like `idle_2` or `walk 3` are variants. The mod picks one of them each time.\n- Clips with other names only play by command, for example\n  `/easy_model_entities animation play entity <targets> <clip>`.\n- A model without any of these clips is shown without animation.\n\n## Updating this pack\n\nChanged only the model, texture or animations? Export only the resource pack again and replace that\nfile. Changed size or movement? Export only the data pack. The new pack still fits the one you\ninstalled. If you changed both, export both packs again and replace both files.\n\n## Troubleshooting\n\nThe model is a pink box or does not show up? Run this command in game:\n\n```\n/easy_model_entities debug_profile {{serverProfileId}}\n```\n\nIt shows what is wrong with the profile and the model. Errors are also written to\n`logs/latest.log` in your Minecraft folder. Search the file for `{{serverProfileId}}`.\n";

/***/ },

/***/ 9896
(module) {

"use strict";
module.exports = require("fs");

/***/ },

/***/ 6928
(module) {

"use strict";
module.exports = require("path");

/***/ }

/******/ 	});
/************************************************************************/
/******/ 	// The module cache
/******/ 	var __webpack_module_cache__ = {};
/******/ 	
/******/ 	// The require function
/******/ 	function __webpack_require__(moduleId) {
/******/ 		// Check if module is in cache
/******/ 		var cachedModule = __webpack_module_cache__[moduleId];
/******/ 		if (cachedModule !== undefined) {
/******/ 			return cachedModule.exports;
/******/ 		}
/******/ 		// Create a new module (and put it into the cache)
/******/ 		var module = __webpack_module_cache__[moduleId] = {
/******/ 			// no module.id needed
/******/ 			// no module.loaded needed
/******/ 			exports: {}
/******/ 		};
/******/ 	
/******/ 		// Execute the module function
/******/ 		__webpack_modules__[moduleId](module, module.exports, __webpack_require__);
/******/ 	
/******/ 		// Return the exports of the module
/******/ 		return module.exports;
/******/ 	}
/******/ 	
/************************************************************************/
/******/ 	/* webpack/runtime/hasOwnProperty shorthand */
/******/ 	(() => {
/******/ 		__webpack_require__.o = (obj, prop) => (Object.prototype.hasOwnProperty.call(obj, prop))
/******/ 	})();
/******/ 	
/************************************************************************/
/*
 * Copyright 2026 Markus Bordihn
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy of this software and
 * associated documentation files (the "Software"), to deal in the Software without restriction,
 * including without limitation the rights to use, copy, modify, merge, publish, distribute,
 * sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all copies or
 * substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT
 * NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND
 * NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM,
 * DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
 */

const {
  expandModelSettings,
  applyTemplate,
  DEFAULT_PRESET,
  DEFAULT_PROFILE_ID
} = __webpack_require__(5668);
const {
  MODEL_TYPE_ENTITY,
  MODEL_TYPE_BLOCK_ENTITY,
  variantClipNames
} = __webpack_require__(151);
const {ModelDimensions} = __webpack_require__(4763);
const {VisibleBounds} = __webpack_require__(6508);
const {PresetDetector} = __webpack_require__(6858);
const {ResourceLocation} = __webpack_require__(9020);
const {resolveTextures} = __webpack_require__(1834);
const {patchTexturePanel, unpatchTexturePanel} = __webpack_require__(4317);
const {Validator} = __webpack_require__(5229);
const {
  EXPORT_TYPE_PACKS,
  isSinglePackExport
} = __webpack_require__(5984);
const {performExport} = __webpack_require__(9579);
const {BlockbenchAdapter} = __webpack_require__(8833);
const {openExportDialog} = __webpack_require__(6924);
const {removeExampleStyles} = __webpack_require__(7110);
const {registerTranslations, t} = __webpack_require__(3016);
const exportIconSvg = __webpack_require__(8448);
const createIconSvg = __webpack_require__(734);
const {
  EXPORT_FORMAT_IDS,
  FORMAT_ID,
  registerEmeFormat,
  unregisterEmeFormat
} = __webpack_require__(1995);
const {registerEmeCodecHooks, unregisterEmeCodecHooks} = __webpack_require__(
    9670);
const {
  registerAnimationInheritance,
  unregisterAnimationInheritance
} = __webpack_require__(1982);

const STATIC_PRESET = 'statue';
const ACTION_ID = 'eme_export';
const VALIDATOR_CHECK_ID = 'eme_model_load';
const SETTING_NAMES = ['enable_customization', 'enable_experimental'];
const EXPORT_ICON = 'data:image/svg+xml,' + encodeURIComponent(exportIconSvg);
const CREATE_ICON = 'data:image/svg+xml,' + encodeURIComponent(createIconSvg);
let exportAction;
let modelLoadCheck;
let projectProperty;
const pluginSettings = new Map();

function settingEnabled(name) {
  return pluginSettings.get(name)?.value === true;
}

function resolveDialogState() {
  const storedSettings = BlockbenchAdapter.loadSettings();
  const stats = BlockbenchAdapter.getModelStats();
  const bounds = BlockbenchAdapter.getModelBounds();
  const visibleBounds = VisibleBounds.derive(BlockbenchAdapter.getModelCubes());

  let settings;
  let preset;
  let blockPreset;
  let modelType;
  let customize;
  let exportType;

  if (storedSettings) {
    settings = expandModelSettings(storedSettings);
    modelType = settings.modelType || MODEL_TYPE_ENTITY;
    customize = !!storedSettings.customize;
    exportType = storedSettings.exportType || EXPORT_TYPE_PACKS;
    if (modelType === MODEL_TYPE_BLOCK_ENTITY) {
      preset = 'custom';
      blockPreset = settings.presetType || 'static';
    } else {
      preset = settings.presetType || DEFAULT_PRESET;
      blockPreset = 'static';
    }
  } else {
    preset = PresetDetector.detectPresetType(stats, bounds);
    blockPreset = 'static';
    modelType = MODEL_TYPE_ENTITY;
    settings = applyTemplate(preset);
    customize = false;
    exportType = EXPORT_TYPE_PACKS;
  }

  const modelDimensions = ModelDimensions.deriveDimensions(bounds,
      settings.host.bodyType);
  if (!storedSettings) {
    ModelDimensions.applyModelDimensions(settings, modelDimensions);
  }

  const projectName = BlockbenchAdapter.getProjectName();
  if (projectName
      && (!settings.profileId || settings.profileId === DEFAULT_PROFILE_ID)) {
    settings.profileId = ResourceLocation.sanitizeProfileId(projectName);
  }

  VisibleBounds.applyVisibleBounds(settings, visibleBounds, {
    preserveExisting: !!storedSettings
  });

  return {
    settings, preset, blockPreset, modelType, customize, exportType,
    visibleBounds, modelDimensions,
    variantClips: variantClipNames(stats.animations),
    hasExternalTextures: (stats.externalTextures || []).length > 0,
    geometry: stats.geometry
  };
}

function formatIssues(issues) {
  return issues.map((issue) => `- ${issue.message}`).join('\n');
}

function pairingWarnings(settings) {
  if (!isSinglePackExport(settings.exportType)
      || settings.lastExportedVersion) {
    return [];
  }

  return [{
    code: 'NO_PAIRED_EXPORT',
    message: t('eme.validation.NO_PAIRED_EXPORT')
  }];
}

function targetVersionWarnings(settings) {
  if (!settings.lastExportedTargetVersion
      || settings.lastExportedTargetVersion === settings.targetVersion) {
    return [];
  }

  return [{
    code: 'TARGET_VERSION_CHANGED',
    message: t('eme.validation.TARGET_VERSION_CHANGED',
        settings.lastExportedTargetVersion, settings.targetVersion)
  }];
}

function runExport(settings) {
  BlockbenchAdapter.saveSettings(settings);
  const textureResolution = resolveTextures(
      BlockbenchAdapter.collectTextures(), settings);
  const result = Validator.validateSettings(settings, {
    ...BlockbenchAdapter.getModelStats(),
    modelFileSize: BlockbenchAdapter.getModelFileSize(),
    textureIssues: textureResolution.issues,
    referencedTextures: textureResolution.referencedOnly
  });
  const warnings = [...result.warnings, ...pairingWarnings(settings),
    ...targetVersionWarnings(settings)];

  if (!result.valid) {
    Blockbench.showMessageBox({
      title: t('eme.dialog.title'),
      message: `${t('eme.message.exportBlocked')}\n\n${formatIssues(
          result.errors)}`
    });
    return;
  }

  const doExport = () => performExport(settings, textureResolution);

  if (warnings.length > 0) {
    BlockbenchAdapter.confirm(t('eme.dialog.title'),
        `${t('eme.message.exportWarnings')}\n\n${formatIssues(
            warnings)}\n\n${t('eme.message.exportAnyway')}`,
        t('eme.button.export'), doExport);
  } else {
    doExport();
  }
}

function modelLoadErrors() {
  const stats = BlockbenchAdapter.getModelLoadStats();
  if (!stats.hasModel) {
    return [];
  }

  const storedSettings = BlockbenchAdapter.loadSettings();
  // Until a preset was exported, the body type is unknown; a static one skips
  // the body part check instead of reporting parts of a guessed preset.
  const settings = storedSettings ? expandModelSettings(storedSettings)
      : applyTemplate(STATIC_PRESET);
  const textureResolution = resolveTextures(
      BlockbenchAdapter.collectTextureLocations(), settings);

  return Validator.validateModelLoad(settings,
      {...stats, textureIssues: textureResolution.issues});
}

function wrapInRootBoneAndReopen(formValues) {
  BlockbenchAdapter.wrapInRootBone(t('eme.action.wrapInRootBone'));
  openDialog(formValues);
}

function openDialog(formValues) {
  if (!Project) {
    Blockbench.showQuickMessage(t('eme.message.openProjectFirst'), 1500);
    return;
  }

  const state = resolveDialogState();
  const geometryIssues = Validator.validateGeometry(state.geometry);
  const canWrapInRootBone = geometryIssues.errors.some(
      (issue) => issue.code === 'CUBE_OUTSIDE_GROUP');
  openExportDialog({
    ...state,
    showCustomization: settingEnabled('enable_customization'),
    experimental: settingEnabled('enable_experimental'),
    geometryIssues,
    formValues,
    onWrapInRootBone: canWrapInRootBone ? wrapInRootBoneAndReopen : undefined,
    onExport: runExport
  });
}

BBPlugin.register('easy_model_entities', {
  title: 'Easy Model Entities',
  icon: 'icon.png',
  author: 'Markus Bordihn',
  description: 'Export Blockbench models for the Easy Model Entities mod (Minecraft: Java Edition) as ready-to-install Data Pack and Resource Pack files.',
  tags: ['Minecraft: Java Edition', 'Format', 'Entity'],
  version: '1.1.0',
  min_version: '5.0.0',
  variant: 'desktop',
  await_loading: true,
  has_changelog: true,
  contributes: {
    formats: ['eme_entity']
  },
  website: 'https://www.curseforge.com/minecraft/mc-mods/easy-model-entities',
  repository: 'https://github.com/MarkusBordihn/BOs-Easy-Model-Entities',
  bug_tracker: 'https://github.com/MarkusBordihn/BOs-Easy-Model-Entities/issues',
  onload() {
    registerTranslations();
    registerEmeFormat(CREATE_ICON);
    registerEmeCodecHooks();

    projectProperty = new Property(ModelProject, 'object',
        BlockbenchAdapter.PROJECT_PROPERTY, {
          label: 'Easy Model Entities Settings',
          exposed: false,
          export: false,
          default: undefined
        });

    for (const name of SETTING_NAMES) {
      pluginSettings.set(name, new Setting(`eme_${name}`, {
        name: t(`eme.setting.${name}`),
        description: t(`eme.setting.${name}.description`),
        category: 'export',
        type: 'toggle',
        value: false
      }));
    }

    exportAction = new Action(ACTION_ID, {
      name: t('eme.action.export'),
      description: t('eme.action.exportDescription'),
      icon: EXPORT_ICON,
      condition: () => typeof Format !== 'undefined' && Format
          && EXPORT_FORMAT_IDS.includes(Format.id),
      click() {
        openDialog();
      }
    });

    MenuBar.addAction(exportAction, 'file.export');

    modelLoadCheck = BlockbenchAdapter.registerValidatorCheck(
        VALIDATOR_CHECK_ID, t('eme.validator.modelLoad'), EXPORT_FORMAT_IDS,
        modelLoadErrors);

    patchTexturePanel(FORMAT_ID);
    registerAnimationInheritance();
  },
  onunload() {
    unregisterAnimationInheritance();
    unpatchTexturePanel();
    unregisterEmeCodecHooks();
    unregisterEmeFormat();
    if (exportAction) {
      exportAction.delete();
    }
    removeExampleStyles();
    if (modelLoadCheck) {
      modelLoadCheck.delete();
    }
    pluginSettings.forEach((setting) => setting.delete());
    pluginSettings.clear();
    if (projectProperty) {
      projectProperty.delete();
    }
  }
});

/******/ })()
;