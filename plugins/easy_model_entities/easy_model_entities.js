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
const {
  cubeTexture,
  describeElements,
  FACE_NAMES,
  hasMixedTextures,
  namesOf
} = __webpack_require__(7670);
const {normalizeName} = __webpack_require__(151);
const {readJson} = __webpack_require__(5880);
const {parseExternalLocation} = __webpack_require__(1834);
const {LocalizedError, t} = __webpack_require__(3016);

class BlockbenchAdapter {
  static PROJECT_PROPERTY = 'eme_export';

  static base64ToBytes(base64) {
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

  static describeTexture(texture, position) {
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
        BlockbenchAdapter.describeTexture(texture, position));
  }

  static collectTextures() {
    return BlockbenchAdapter.#allOf('Texture').map((texture, position) => ({
      ...BlockbenchAdapter.describeTexture(texture, position),
      bytes: BlockbenchAdapter.base64ToBytes(texture.getBase64())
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
    let hasBezier = false;

    Object.values(animation.animators || {}).forEach((animator) => {
      (animator.keyframes || []).forEach((keyframe) => {
        if (keyframe.channel) {
          channels.add(keyframe.channel);
        }
        hasBezier ||= keyframe.interpolation === 'bezier';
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
      hasExpression: hasExpression,
      hasBezier: hasBezier
    };
  }

  static #outlinerList(key) {
    return typeof Outliner !== 'undefined' && Outliner[key] ? Outliner[key]
        : [];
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
    const groups = BlockbenchAdapter.#allOf('Group');
    const textures = BlockbenchAdapter.#allOf('Texture');

    return {
      formatId: typeof Format !== 'undefined' && Format ? Format.id : '',
      ...describeElements(elements, BlockbenchAdapter.#outlinerList('root'),
          textures.length > 0),
      textureNames: namesOf(textures),
      customUvSizeTextures: namesOf(textures.filter(
          (texture) => BlockbenchAdapter.#hasCustomUvSize(texture))),
      hiddenNodes: namesOf([...groups, ...elements].filter(
          (node) => node.visibility === false)),
      exportedGroupNames: namesOf(groups.filter(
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

  static getModelStats() {
    const cubes = BlockbenchAdapter.#allOf('Cube');
    const groups = BlockbenchAdapter.#allOf('Group');
    const animations = BlockbenchAdapter.#allOf('Animation');
    const texture = BlockbenchAdapter.#firstTexture();
    const geometry = BlockbenchAdapter.#collectGeometry();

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
      hasModel: cubes.length > 0 || groups.length > 0,
      hasTexture: !!texture,
      cubeCount: cubes.length,
      boneCount: groups.length,
      boneNames: geometry.exportedGroupNames,
      geometry: geometry,
      animationCount: animations.length,
      animations: animations.map(
          (animation) => BlockbenchAdapter.#summarizeAnimation(animation)),
      hierarchyDepth: maxDepth,
      externalTextures: BlockbenchAdapter.#externalTextureLocations(),
      textureWidth: texture ? texture.width : undefined,
      textureHeight: texture ? texture.height : undefined,
      uvWidth: globalThis.Project?.texture_width,
      uvHeight: globalThis.Project?.texture_height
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

  static keepOneTexturePerCube(undoLabel) {
    const cubes = BlockbenchAdapter.#allOf('Cube').filter(hasMixedTextures);
    Undo.initEdit({elements: cubes});
    cubes.forEach((cube) => {
      const texture = cubeTexture(cube);
      FACE_NAMES.map((faceName) => cube.faces[faceName])
      .filter((face) => face?.texture)
      .forEach((face) => {
        face.texture = texture;
      });
    });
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
    return BlockbenchAdapter.#saveZip(BlockbenchAdapter.#bundleBlob(bundle),
        name);
  }

  static exportZip(files, name) {
    return BlockbenchAdapter.#saveZip(BlockbenchAdapter.#zipTo(files, 'blob'),
        name);
  }

  static #saveZip(zip, name) {
    return zip.then((content) => {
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

  static readJsonFile(rootDir, filePath) {
    const fs = __webpack_require__(9896);
    const path = __webpack_require__(6928);
    const fullPath = path.join(rootDir, filePath);

    return fs.existsSync(fullPath) ? readJson(fs, fullPath) : null;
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

  static showMessage(key, ...params) {
    Blockbench.showQuickMessage(t(key, ...params), 4000);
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

  static registerValidatorCheck(id, name, formatIds, collectIssues) {
    const describe = ({message, fixes = []}) => ({
      message: message,
      buttons: fixes.map((fix) => ({
        name: fix.label,
        icon: fix.icon,
        click() {
          Dialog.open?.hide();
          fix.apply();
        }
      }))
    });
    const check = new ValidatorCheck(id, {
      update_triggers: ['update_selection', 'add_texture', 'finished_edit',
        'undo', 'redo'],
      condition: {formats: formatIds},
      run() {
        const {errors, warnings} = collectIssues();
        errors.forEach((issue) => this.fail(describe(issue)));
        warnings.forEach((issue) => this.warn(describe(issue)));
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

const {BlockbenchAdapter} = __webpack_require__(8833);
const {FORMAT_ID, isEmeFormat} = __webpack_require__(1995);
const {t} = __webpack_require__(3016);
const {
  fileLabel,
  getFileSystem,
  isDesktop,
  path,
  samePath,
  toRelativePath
} = __webpack_require__(5880);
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

const {showMessage} = BlockbenchAdapter;

const LINK_KEY = 'emeAnimationParent';
const PROJECT_LINK = 'eme_animation_parent';

const checkedParentTimes = new WeakMap();
const savedStates = new WeakMap();
const warnedAnimations = new Set();
const registrations = [];
let fingerprintProperty;
let parentAction;
let syncAction;
let animationMenuItem;
let groupMenuItem;

function askForFileSystem() {
  return getFileSystem(t('eme.inherit.permission'));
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
  return fileLabel(parentPath);
}

function readParentAnimations(parentPath) {
  const model = JSON.parse(
      askForFileSystem().readFileSync(parentPath, 'utf-8'));

  return Array.isArray(model.animations) ? model.animations : [];
}

function projectBones() {
  return Group.all.map((group) => ({uuid: group.uuid, name: group.name}));
}

function compareProjectWithParent(userStarted) {
  const parentPath = isEmeFormat() && parentPathOf(Project);
  const fs = parentPath
      && (userStarted ? askForFileSystem() : getFileSystem());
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

  const fs = askForFileSystem();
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
      path: toRelativePath(parentPath, Project.save_path),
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
  const fs = getFileSystem();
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
    condition: () => isDesktop && isEmeFormat(),
    click: openParentDialog
  });
  syncAction = new Action('eme_animation_sync', {
    name: t('eme.inherit.action.sync'),
    description: t('eme.inherit.action.syncDescription'),
    icon: 'sync',
    condition: () => isDesktop && isLinked(),
    click: openSyncDialog
  });
  MenuBar.addAction(parentAction, 'animation.#file');
  MenuBar.addAction(syncAction, 'animation.#file');

  animationMenuItem = {
    id: 'eme_animation_take_parent',
    name: t('eme.inherit.action.takeFromParent'),
    icon: 'sync',
    condition: (animation) => isDesktop && isLinked() && !!animation
        && isInherited(animation, groupNameOf(getLink().path)),
    click: takeFromParent
  };
  groupMenuItem = {
    id: 'eme_animation_sync_group',
    name: t('eme.inherit.action.sync'),
    icon: 'sync',
    condition: (groupName) => isDesktop && isLinked()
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
  parentPathOf,
  registerAnimationInheritance,
  unregisterAnimationInheritance
};


/***/ },

/***/ 1539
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

const {resolveTextures} = __webpack_require__(1834);
const {ResourceLocation} = __webpack_require__(9020);
const {validationIssue} = __webpack_require__(3016);

const MODEL_FOLDER = 'easy_model_entities/models/';
const VANILLA_NAMESPACE = 'minecraft';

function usedTextureIndices(model) {
  const indices = (model.elements || []).flatMap(
      (element) => Object.values(element.faces || {})
      .map((face) => face?.texture)
      .filter((texture) => Number.isInteger(texture)));

  return new Set(indices);
}

function overrideLocation(override, settings) {
  const [namespace, texturePath] = override.location.split(':');
  const isReference = !override.bytes || namespace === VANILLA_NAMESPACE
      || (namespace !== settings.namespace
          && settings.includeExternalTextures === false);

  return isReference ? {location: override.location} : {
    location: `${settings.namespace}:${texturePath}`,
    packed: {
      path: `assets/${settings.namespace}/${texturePath}`,
      bytes: override.bytes
    }
  };
}

function addOnTextures(addOn, id, settings) {
  const used = usedTextureIndices(addOn.model);
  const described = addOn.textures.filter((texture) => used.has(texture.index)
      && !texture.override && !texture.sharedWithBase);
  const resolved = resolveTextures(described, {...settings, profileId: id});
  const textures = {...resolved.textures};
  if (resolved.texture) {
    textures[0] = resolved.texture;
  }

  const packed = [...resolved.packed];
  addOn.textures.filter((texture) => used.has(texture.index)
      && texture.override).forEach((texture) => {
    const override = overrideLocation(texture.override, settings);
    textures[texture.index] = override.location;
    if (override.packed) {
      packed.push(override.packed);
    }
  });

  return {
    textures: textures,
    packed: packed,
    issues: [
      ...resolved.issues.filter(
          (issue) => issue.code !== 'MISSING_TEXTURE_INDEX'),
      ...packed.filter(({bytes}) => !bytes).map(
          ({path}) => validationIssue('ADD_ON_TEXTURE_UNREADABLE', path))
    ]
  };
}

function uniqueId(id, usedIds) {
  let unique = id;
  for (let number = 2; usedIds.has(unique); number++) {
    unique = `${id}_${number}`;
  }
  usedIds.add(unique);

  return unique;
}

function buildAddOns(settings, addOns) {
  const usedIds = new Set([settings.profileId]);
  const files = new Map();
  const issues = [];
  const entries = addOns.map((addOn) => {
    if (addOn.keptEntry) {
      return addOn.keptEntry;
    }

    const id = uniqueId(ResourceLocation.sanitizeProfileId(addOn.id), usedIds);
    const resolved = addOnTextures(addOn, id, settings);
    issues.push(...resolved.issues);
    const modelPath = MODEL_FOLDER + id;
    files.set(`assets/${settings.namespace}/${modelPath}.bbmodel`,
        addOn.modelBytes);
    resolved.packed.forEach(({path, bytes}) => files.set(path, bytes));

    return {
      model: `${settings.namespace}:${modelPath}`,
      ...(Object.keys(resolved.textures).length > 0
          ? {textures: resolved.textures} : {})
    };
  });

  return {
    entries: entries,
    files: [...files].map(([path, content]) => ({
      path: path, content: content, binary: true
    })),
    issues: issues
  };
}

module.exports = {buildAddOns};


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

const MANUAL_RENDER_FIELDS = ['add_ons', 'texture_blends'];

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

function buildMergedRenderProfile(settings, options) {
  const renderProfile = buildRenderProfile(settings, options.textureResolution,
      options.addOns);
  MANUAL_RENDER_FIELDS.forEach((field) => {
    if (options.existingRenderProfile?.[field] !== undefined) {
      renderProfile[field] ??= options.existingRenderProfile[field];
    }
  });

  return renderProfile;
}

function buildProfiles(settings, options) {
  const serverProfile = buildServerProfile(settings);
  const renderProfile = buildMergedRenderProfile(settings, options);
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

function additionalFiles({textureResolution, addOns}) {
  const files = textureFiles(textureResolution);
  const paths = new Set(files.map((file) => file.path));

  return [...files,
    ...(addOns?.files || []).filter((file) => !paths.has(file.path))];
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
    ...additionalFiles(options)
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
      options);
  const exportType = settings.exportType || EXPORT_TYPE_PACKS;
  const fileNames = packFileNames(settings);
  const withDataPack = includesDataPack(exportType);
  const withResourcePack = includesResourcePack(exportType);

  return {
    readme: withDataPack && withResourcePack ? {
      path: 'README.md', content: buildReadme(settings, fileNames,
          options.addOns?.entries.length > 0),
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
  const renderProfile = buildMergedRenderProfile(settings, options);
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
      ...additionalFiles(options));

  return {files, serverProfile, renderProfile};
}

module.exports = {
  dataPaths,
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
const {
  MIN_ADD_ONS_MOD_VERSION,
  MIN_MOD_VERSION
} = __webpack_require__(4954);
const {MODEL_TYPE_ENTITY} = __webpack_require__(151);
const TEMPLATE = __webpack_require__(1377);

function buildReadme(settings, fileNames, hasAddOns) {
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
  .replaceAll('{{modVersion}}',
      hasAddOns ? MIN_ADD_ONS_MOD_VERSION : MIN_MOD_VERSION)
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

function buildRenderProfile(settings, textureResolution, addOns) {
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
  if (addOns?.entries.length > 0) {
    profile.add_ons = addOns.entries;
  }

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
const {buildLinkedAddOns} = __webpack_require__(8572);
const {
  dataPaths,
  buildPackBundle,
  buildModProjectFiles,
  pairingVersion
} = __webpack_require__(1869);
const {
  EXPORT_TYPE_RESOURCE_PACK,
  EXPORT_TYPE_DATA_PACK,
  isZipExport
} = __webpack_require__(5984);
const {isDesktop} = __webpack_require__(5880);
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
      buildPackBundle(settings, {
        ...options, addOns: buildLinkedAddOns(settings)
      }), zipExportName(settings)))
  .then(() => {
    onWritten();
    Blockbench.showQuickMessage(t('eme.message.packsExported'), 1500);
  })
  .catch(showExportError);
}

function exportModProjectToZip(settings, options, onWritten) {
  return Promise.resolve()
  .then(() => BlockbenchAdapter.exportZip(buildModProjectFiles(settings, {
    ...options, addOns: buildLinkedAddOns(settings)
  }).files, `${settings.namespace}_${settings.profileId}_resources`))
  .then(() => {
    onWritten();
    Blockbench.showMessageBox({
      title: t('eme.dialog.title'),
      message: t('eme.message.unpackModProject')
    });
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
    files = buildModProjectFiles(settings, {
      ...options,
      addOns: buildLinkedAddOns(settings, rootDir),
      existingRenderProfile: BlockbenchAdapter.readJsonFile(rootDir,
          dataPaths(settings).renderProfile)
    }).files;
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

  return isDesktop ? exportToModProject(settings, options, onWritten)
      : exportModProjectToZip(settings, options, onWritten);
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

function isExportFormat() {
  return typeof Format !== 'undefined'
      && EXPORT_FORMAT_IDS.includes(Format?.id);
}

function isEmeFormat() {
  return typeof Format !== 'undefined' && Format?.id === FORMAT_ID;
}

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
  isEmeFormat,
  isExportFormat,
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
  'eme.example.description.patchwork_traveller':
      'Traveller made of two models that open in two tabs. The body is the base '
      + 'model. Hat, bag, lamp and boots are an add-on. Needs Easy Model Entities '
      + '2.8.0 or newer.',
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
  'eme.action.keepOneTexture': 'Keep one texture per cube',
  'eme.validator.modelLoad': 'Easy Model Entities: model loads in the mod',
  'eme.message.exportBlocked': 'The export is blocked. Please fix these problems first:',
  'eme.message.exportWarnings': 'Please check these warnings:',
  'eme.message.exportAnyway': 'Export anyway?',
  'eme.message.mixedTextures':
      'The mod supports only one texture per cube. Click the warning in the '
      + 'status bar to fix it',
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
      'The mod supports only one texture per cube and shows the first one on '
      + 'all sides. Split these cubes or click "Keep one texture per cube": %0',
  'eme.validation.UNTEXTURED_FACES':
      'Sides without a texture are invisible in game. Check these cubes: %0',
  'eme.validation.ONLY_FIRST_TEXTURE':
      'Models in the Modded Entity format have one texture. The mod uses the '
      + 'first one in the list: %0',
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
  'eme.validation.budget.notLoaded': '%0. The mod does not load the model',
  'eme.validation.budget.textureSize': 'Texture larger than %0x%0',
  'eme.validation.budget.uvSize': 'UV size of the project larger than %0x%0',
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
  'eme.validation.BEZIER_KEYFRAMES':
      'Animation "%0" uses bezier keyframes. The mod plays them as linear. Use '
      + 'smooth keyframes for curves',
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
  'eme.texture.usedBy': 'Also in %0',
  'eme.texture.replacedBy': 'Taken from %0',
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
  'eme.message.unpackModProject':
      'The web app cannot write into folders. Unpack the ZIP file into '
      + 'src/main/resources. If there already is a render profile, copy its '
      + '`add_ons` and `texture_blends` into the new one first.',
  'eme.linked.title': 'Linked Models',
  'eme.linked.permission':
      'Reads the base model and the add-ons that belong to this model to show '
      + 'them as a preview',
  'eme.linked.action.link': 'Linked Models...',
  'eme.linked.action.linkDescription':
      'Choose the base model or the add-ons to preview with this model.',
  'eme.linked.action.show': 'Show Linked Models',
  'eme.linked.action.showDescription':
      'Shows the base model and the add-ons as a preview that cannot be edited.',
  'eme.linked.dialogInfo':
      'Linked models are shown as a transparent preview. If this model is an '
      + 'add-on, choose its base model. If it is the base model, choose its '
      + 'add-ons. They are exported with it.',
  'eme.linked.source': 'Render Profile',
  'eme.linked.source.files': 'Choose files',
  'eme.linked.base': 'Base Model',
  'eme.linked.addOn': 'Add-on %0',
  'eme.linked.saveFirst': 'Save the model first, then link other models',
  'eme.linked.openOther': 'Open the other model in a second tab first',
  'eme.linked.open': 'Open',
  'eme.linked.empty': 'No models are linked yet.',
  'eme.linked.hint':
      'The transparent parts belong to these models. Click a name to open and '
      + 'edit the model.',
  'eme.linked.role.base': 'Base Model',
  'eme.linked.role.addOn': 'Add-on',
  'eme.linked.role.animations': 'Animations',
  'eme.linked.role.current': 'This model',
  'eme.linked.textureShared':
      '%1 also uses %0, so it changes there too',
  'eme.linked.textureReplaced':
      'The mod uses %0 from %1. Edit the texture there',
  'eme.linked.warning.notOpen':
      'Open %0 in another tab to show and export it here',
  'eme.linked.shown': 'Preview: %0',
  'eme.linked.openModel': 'Open %0',
  'eme.linked.issue': 'Add-on %0: %1',
  'eme.linked.error.budget':
      'The mod cannot show the add-on %0. Together, the models are too large: '
      + '%1',
  'eme.linked.warning.unreadable': 'Linked model %0 could not be read',
  'eme.linked.warning.clipLengths':
      'These animations of add-on %0 have a different length in the base '
      + 'model. The mod uses the length from the base model: %1',
  'eme.linked.warning.pivots':
      'These groups of add-on %0 have a different pivot point in the base '
      + 'model, so their parts will be shifted in game: %1',
  'eme.linked.warning.rotations':
      'These groups of add-on %0 are rotated differently in the base model. '
      + 'The mod uses the rotation from the base model: %1',
  'eme.linked.warning.addedToRoot':
      'These groups of add-on %0 have no matching parent in the base model and '
      + 'only follow the root: %1',
  'eme.setting.linked_model_opacity': 'Opacity of linked models (Easy Model Entities)',
  'eme.setting.linked_model_opacity.description':
      'Opacity of the base model and add-on preview in percent.',
  'eme.setting.linked_models_panel':
      'Always show the Linked Models panel (Easy Model Entities)',
  'eme.setting.linked_models_panel.description':
      'Shows the panel even when the model has no linked models yet.',
  'eme.validation.LINKED_MODELS_NOT_READ':
      'The linked models could not be read. The export will not contain the '
      + 'add-ons',
  'eme.validation.ADD_ON_TEXTURE_UNREADABLE':
      'The add-on texture %0 could not be read. Open the add-on and check its '
      + 'textures',
  'eme.validation.EXPORTS_ADD_ON_ONLY':
      'This model is an add-on. The export does not contain the base model %0. '
      + 'Export the base model to get both',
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
  'eme.example.description.patchwork_traveller':
      'Reisender aus zwei Modellen, die sich in zwei Tabs öffnen. Der Körper ist das '
      + 'Basismodell. Hut, Tasche, Laterne und Stiefel sind ein Add-on. Braucht Easy '
      + 'Model Entities 2.8.0 oder neuer.',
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
  'eme.action.keepOneTexture': 'Eine Textur pro Würfel behalten',
  'eme.validator.modelLoad': 'Easy Model Entities: Modell lädt im Mod',
  'eme.message.exportBlocked': 'Der Export ist blockiert. Bitte behebe zuerst diese Probleme:',
  'eme.message.exportWarnings': 'Bitte prüfe diese Warnungen:',
  'eme.message.exportAnyway': 'Trotzdem exportieren?',
  'eme.message.mixedTextures':
      'Der Mod kann nur eine Textur pro Würfel. Klicke auf die Warnung in der '
      + 'Statusleiste, um das zu beheben',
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
      'Der Mod kann nur eine Textur pro Würfel und zeigt die erste auf allen '
      + 'Seiten. Teile diese Würfel auf oder klicke auf "Eine Textur pro '
      + 'Würfel behalten": %0',
  'eme.validation.UNTEXTURED_FACES':
      'Seiten ohne Textur sind im Spiel unsichtbar. Prüfe diese Würfel: %0',
  'eme.validation.ONLY_FIRST_TEXTURE':
      'Modelle im Format Modded Entity haben eine Textur. Der Mod nimmt die '
      + 'erste in der Liste: %0',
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
  'eme.validation.budget.notLoaded': '%0. Der Mod lädt das Modell nicht',
  'eme.validation.budget.textureSize': 'Textur größer als %0x%0',
  'eme.validation.budget.uvSize': 'UV-Größe des Projekts größer als %0x%0',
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
  'eme.validation.BEZIER_KEYFRAMES':
      'Die Animation "%0" nutzt Bezier-Keyframes. Der Mod spielt sie linear ab, '
      + 'nimm weiche Keyframes für Kurven',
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
  'eme.texture.usedBy': 'Auch in %0',
  'eme.texture.replacedBy': 'Kommt aus %0',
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
  'eme.message.unpackModProject':
      'Die Web-App kann nicht in Ordner schreiben. Entpacke die ZIP-Datei nach '
      + 'src/main/resources. Gibt es dort schon ein Render-Profil, kopiere '
      + 'vorher dessen `add_ons` und `texture_blends` in das neue.',
  'eme.linked.title': 'Verknüpfte Modelle',
  'eme.linked.permission':
      'Liest das Basismodell und die Add-ons zu diesem Modell, um sie als '
      + 'Vorschau anzuzeigen',
  'eme.linked.action.link': 'Verknüpfte Modelle...',
  'eme.linked.action.linkDescription':
      'Wählt das Basismodell oder die Add-ons für die Vorschau aus.',
  'eme.linked.action.show': 'Verknüpfte Modelle anzeigen',
  'eme.linked.action.showDescription':
      'Zeigt das Basismodell und die Add-ons als Vorschau, die sich nicht '
      + 'bearbeiten lässt.',
  'eme.linked.dialogInfo':
      'Verknüpfte Modelle erscheinen als durchsichtige Vorschau. Ist dieses '
      + 'Modell ein Add-on, wähle sein Basismodell. Ist es das Basismodell, '
      + 'wähle seine Add-ons. Sie werden mit exportiert.',
  'eme.linked.source': 'Render-Profil',
  'eme.linked.source.files': 'Dateien auswählen',
  'eme.linked.base': 'Basismodell',
  'eme.linked.addOn': 'Add-on %0',
  'eme.linked.saveFirst':
      'Speichere das Modell zuerst, dann kannst du andere verknüpfen',
  'eme.linked.openOther': 'Öffne zuerst das andere Modell in einem zweiten Tab',
  'eme.linked.open': 'Öffnen',
  'eme.linked.empty': 'Noch keine Modelle verknüpft.',
  'eme.linked.hint':
      'Die durchsichtigen Teile gehören zu diesen Modellen. Klicke auf einen '
      + 'Namen, um das Modell zu öffnen und zu bearbeiten.',
  'eme.linked.role.base': 'Basismodell',
  'eme.linked.role.addOn': 'Add-on',
  'eme.linked.role.animations': 'Animationen',
  'eme.linked.role.current': 'Dieses Modell',
  'eme.linked.textureShared':
      '%1 nutzt %0 auch, die Änderung gilt also auch dort',
  'eme.linked.textureReplaced':
      'Der Mod nimmt %0 aus %1. Ändere die Textur dort',
  'eme.linked.warning.notOpen':
      'Öffne %0 in einem anderen Tab, um es hier zu zeigen und zu exportieren',
  'eme.linked.shown': 'Vorschau: %0',
  'eme.linked.warning.unreadable':
      'Das verknüpfte Modell %0 konnte nicht gelesen werden',
  'eme.linked.openModel': '%0 öffnen',
  'eme.linked.issue': 'Add-on %0: %1',
  'eme.linked.error.budget':
      'Der Mod kann das Add-on %0 nicht anzeigen. Zusammen sind die Modelle zu '
      + 'groß: %1',
  'eme.linked.warning.clipLengths':
      'Diese Animationen im Add-on %0 sind im Basismodell anders lang. Der Mod '
      + 'nimmt die Länge aus dem Basismodell: %1',
  'eme.linked.warning.pivots':
      'Diese Gruppen im Add-on %0 haben im Basismodell einen anderen '
      + 'Drehpunkt. Ihre Teile sind im Spiel verschoben: %1',
  'eme.linked.warning.rotations':
      'Diese Gruppen im Add-on %0 sind im Basismodell anders gedreht. Der Mod '
      + 'nimmt die Drehung aus dem Basismodell: %1',
  'eme.linked.warning.addedToRoot':
      'Diese Gruppen im Add-on %0 haben im Basismodell keine passende '
      + 'Obergruppe und folgen nur dem Root: %1',
  'eme.setting.linked_model_opacity':
      'Deckkraft verknüpfter Modelle (Easy Model Entities)',
  'eme.setting.linked_model_opacity.description':
      'Deckkraft der Vorschau von Basismodell und Add-ons in Prozent.',
  'eme.setting.linked_models_panel':
      'Panel „Verknüpfte Modelle“ immer anzeigen (Easy Model Entities)',
  'eme.setting.linked_models_panel.description':
      'Zeigt das Panel auch, wenn noch keine Modelle verknüpft sind.',
  'eme.validation.LINKED_MODELS_NOT_READ':
      'Die verknüpften Modelle konnten nicht gelesen werden. Im Export fehlen '
      + 'die Add-ons',
  'eme.validation.ADD_ON_TEXTURE_UNREADABLE':
      'Die Add-on-Textur %0 konnte nicht gelesen werden. Öffne das Add-on und '
      + 'prüfe seine Texturen',
  'eme.validation.EXPORTS_ADD_ON_ONLY':
      'Dieses Modell ist ein Add-on. Der Export enthält das Basismodell %0 '
      + 'nicht. Exportiere das Basismodell, um beide zu bekommen',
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
      (text, param, index) => text.replaceAll(`%${index}`,
          () => String(param)),
      translate(key));
}

function validationIssue(code, ...params) {
  return {code: code, message: t(`eme.validation.${code}`, ...params)};
}

class LocalizedError extends Error {
  constructor(key, ...params) {
    super(t(key, ...params));
    this.name = 'LocalizedError';
  }
}

module.exports = {
  EN, DE, LocalizedError, registerTranslations, t, validationIssue
};


/***/ },

/***/ 117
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
const {t} = __webpack_require__(3016);
const {collectBones} = __webpack_require__(3470);

function clipLengths(animations) {
  return new Map((animations || []).map(
      ({name, length}) => [normalizeName(name), length]));
}

function clipsWithOtherLength(baseClips, addOnClips) {
  return [...addOnClips]
  .filter(([name, length]) => baseClips.has(name)
      && baseClips.get(name) !== length)
  .map(([name]) => name);
}

function exceededBudgets(bones) {
  const {maxBoneCount, maxCubeCount} = Validator.BUDGETS;
  const cubeCount = bones.reduce((sum, bone) => sum + bone.cubeCount, 0);

  return [
    [bones.length, maxBoneCount, 'eme.validation.budget.boneCount'],
    [cubeCount, maxCubeCount, 'eme.validation.budget.cubeCount']
  ]
  .filter(([count, limit]) => count > limit)
  .map(([, limit, key]) => t(key, limit));
}

function findAddOnIssues(name, base, addOn, differences) {
  const geometry = addOn.geometry
      ? Validator.validateGeometry(addOn.geometry) : {errors: [], warnings: []};
  const withName = ({code, message}) => ({
    code: code, message: t('eme.linked.issue', name, message)
  });
  const mismatches = Object.entries({
    ...differences,
    clipLengths: clipsWithOtherLength(base.clips, addOn.clips)
  }).filter(([, names]) => names.length > 0);

  return {
    errors: [
      ...geometry.errors.map(withName),
      ...exceededBudgets(collectBones(base.bones)).map((budget) => ({
        code: 'LINKED_MODEL_BUDGET',
        message: t('eme.linked.error.budget', name, budget)
      }))
    ],
    warnings: [
      ...geometry.warnings.map(withName),
      ...mismatches.map(([difference, names]) => ({
        code: 'LINKED_MODEL',
        message: t(`eme.linked.warning.${difference}`, name, names.join(', '))
      }))
    ]
  };
}

module.exports = {clipLengths, findAddOnIssues};


/***/ },

/***/ 5749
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
const {describeModelFile} = __webpack_require__(7670);
const {normalizeName} = __webpack_require__(151);
const {fileLabel, getFileSystem, path} = __webpack_require__(5880);
const {t} = __webpack_require__(3016);
const {clipLengths, findAddOnIssues} = __webpack_require__(117);
const {
  findAddOnProfiles,
  findBaseTexture,
  overrideTexture,
  ownTextureSource,
  resolveTextureSources,
  textureLocation
} = __webpack_require__(9739);
const {
  collectBones,
  mergeAddOn,
  readModelTree,
  withRootBone
} = __webpack_require__(3470);
const {
  canReadFiles,
  findOpenModel,
  readModelFile,
  resolveLinkedPath
} = __webpack_require__(1965);

function discoverProfiles(fs) {
  try {
    return findAddOnProfiles(fs, Project.save_path);
  } catch (error) {
    console.error('[Easy Model Entities] Render profiles not read:', error);
    return [];
  }
}

function linkedFilesOf(link) {
  const linked = (file) => ({
    file: resolveLinkedPath(file, Project), textures: {}
  });
  const addOns = (link.addOns || []).map(linked);

  return link.base
      ? {base: linked(link.base), addOns: [...addOns, {current: true}]}
      : {base: null, addOns: addOns};
}

function resolveComposition(fs, link) {
  if (link?.base || link?.addOns?.length) {
    return linkedFilesOf(link);
  }
  if (!fs) {
    return null;
  }

  const profiles = discoverProfiles(fs);

  return profiles.find((profile) => profile.id === link?.profile)
      || profiles[0] || null;
}

function projectBones() {
  const readGroup = (group, parentPivot) => ({
    key: normalizeName(group.name),
    name: group.name,
    pivot: group.origin.slice(),
    offset: group.origin.map((value, axis) => value - parentPivot[axis]),
    rotation: group.rotation.slice(),
    faces: [],
    cubeCount: group.children.filter(
        (child) => child instanceof Cube && child.export !== false).length,
    follows: 'place',
    children: group.children
    .filter((child) => child instanceof Group && child.export !== false)
    .map((child) => readGroup(child, group.origin))
  });

  return withRootBone(Outliner.root
  .filter((node) => node instanceof Group && node.export !== false)
  .map((group) => readGroup(group, [0, 0, 0])));
}

function skeletonSignature() {
  return JSON.stringify(collectBones(projectBones()).map(
      ({key, pivot, rotation, children}) =>
          [key, pivot, rotation, children.length]));
}

function projectTextures() {
  return Texture.all.map((texture) => ({
    name: texture.name,
    source: texture.source
  }));
}

function linkedModelName(file) {
  return findOpenModel(file)?.name || fileLabel(file);
}

function loadModel(fs, {file, textures}, baseTextures) {
  const linkedModel = readModelFile(fs, file);
  if (!linkedModel) {
    throw new Error('File not found');
  }

  const model = JSON.parse(linkedModel.text);
  const sources = resolveTextureSources(fs, model, file, textures,
      baseTextures, linkedModel.unsaved);
  const bones = readModelTree(model, sources);

  return {
    bones: bones,
    clips: clipLengths(model.animations),
    geometry: describeModelFile(model,
        collectBones(bones).map((bone) => bone.name)),
    textures: (model.textures || []).map((texture, index) => ({
      name: texture.name,
      source: sources[index],
      location: textureLocation(texture, file, textures[index])
    }))
  };
}

function currentModel() {
  return {
    bones: projectBones(),
    clips: clipLengths(Animation.all),
    textures: projectTextures()
  };
}

function composeModels(fs, composition, openModel) {
  const issues = {errors: [], warnings: []};
  const shown = [];
  const warn = (key, name) => issues.warnings.push(
      {code: 'LINKED_MODEL', message: t(key, name)});
  const load = (linked, baseTextures) => {
    const name = linkedModelName(linked.file);
    if (!canReadFiles() && !readModelFile(fs, linked.file)) {
      warn('eme.linked.warning.notOpen', name);
      return null;
    }

    try {
      const model = loadModel(fs, linked, baseTextures);
      shown.push({
        name: name,
        file: linked.file,
        isBase: linked === composition.base,
        textures: model.textures
      });
      return model;
    } catch (error) {
      console.warn(`[Easy Model Entities] ${linked.file} not shown:`, error);
      warn('eme.linked.warning.unreadable', name);
      return null;
    }
  };

  const emptyModel = {bones: withRootBone([]), clips: new Map(), textures: []};
  const base = composition.base
      ? load(composition.base, []) || emptyModel : currentModel();
  composition.addOns.forEach((addOn) => {
    const model = addOn.current ? currentModel() : load(addOn, base.textures);
    if (!model) {
      return;
    }

    const name = addOn.current ? Project.name : linkedModelName(addOn.file);
    const differences = mergeAddOn(base.bones, model.bones);
    const fixes = addOn.current ? [] : [{
      label: t('eme.linked.openModel', name),
      icon: 'open_in_new',
      apply: () => openModel({file: addOn.file, role: 'addOn'})
    }];
    const {errors, warnings} = findAddOnIssues(name, base, model, differences);
    issues.errors.push(...errors.map((issue) => ({...issue, fixes})));
    issues.warnings.push(...warnings.map((issue) => ({...issue, fixes})));
  });
  if (composition.base) {
    const ownKeys = new Set(Group.all.map((group) => normalizeName(group.name)));
    collectBones(base.bones)
    .filter((bone) => ownKeys.has(bone.key))
    .forEach((bone) => {
      bone.follows = 'move';
    });
  }

  return {bones: base.bones, shown: shown, issues: issues};
}

function describeAddOnTexture(fs, texture, index, addOn, baseTextures) {
  const location = addOn.textures[index];
  const bytesOf = (source) => source
      ? BlockbenchAdapter.base64ToBytes(source) : null;

  return {
    ...BlockbenchAdapter.describeTexture(texture, index),
    bytes: bytesOf(ownTextureSource(fs, texture, addOn.file)),
    sharedWithBase: !location
        && !!findBaseTexture(texture, addOn.file, baseTextures),
    ...(location ? {
      override: {
        location: location,
        bytes: bytesOf(fs && overrideTexture(fs, addOn.file, location))
      }
    } : {})
  };
}

function isInsideRoot(file, rootDir) {
  const relative = path.relative(rootDir, file);

  return !relative.startsWith('..') && !path.isAbsolute(relative);
}

function collectAddOns(preview, rootDir) {
  if (!preview?.composition || preview.composition.base) {
    return [];
  }

  const fs = canReadFiles() ? getFileSystem() : null;
  const baseTextures = projectTextures();

  return preview.composition.addOns.flatMap((addOn) => {
    if (rootDir && addOn.entry && isInsideRoot(addOn.file, rootDir)) {
      return [{keptEntry: addOn.entry}];
    }

    const isShown = preview.shown.some(({file}) => file === addOn.file);
    const linkedModel = isShown && readModelFile(fs, addOn.file);
    if (!linkedModel) {
      return [];
    }

    const model = JSON.parse(linkedModel.text);

    return [{
      id: fileLabel(addOn.file),
      model: model,
      modelBytes: linkedModel.text,
      textures: (model.textures || []).map((texture, index) =>
          describeAddOnTexture(fs, texture, index, addOn, baseTextures))
    }];
  });
}

module.exports = {
  collectAddOns,
  composeModels,
  discoverProfiles,
  linkedModelName,
  resolveComposition,
  skeletonSignature
};


/***/ },

/***/ 4283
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

// The light terms match the cube shader of Blockbench, so both look the same.
const VERTEX_SHADER = `
uniform bool SHADE;
centroid varying vec2 vUv;
varying float light;
void main() {
  light = 1.0;
  if (SHADE) {
    vec3 N = normalize(vec3(modelMatrix * vec4(normal, 0.0)));
    light = (1.0 + N.y) * 0.25 - N.x * N.x * 0.15 + N.z * N.z * 0.05 + 0.5;
  }
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const FRAGMENT_SHADER = `
uniform sampler2D map;
uniform bool textured;
uniform float opacity;
centroid varying vec2 vUv;
varying float light;
void main() {
  vec4 color = textured ? texture2D(map, vUv) : vec4(0.6, 0.6, 0.6, 1.0);
  if (color.a < 0.01) discard;
  gl_FragColor = vec4(color.rgb * light, color.a * opacity);
}`;

const FACE_INDICES = [0, 2, 1, 2, 3, 1];
const DEPTH_RENDER_ORDER = 10;
const COLOR_RENDER_ORDER = 11;

function createTexture(source) {
  const image = new Image();
  const texture = new THREE.Texture(image);
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  image.onload = () => {
    texture.needsUpdate = true;
  };
  image.src = source;

  return texture;
}

function createMaterial(texture, opacity, writesColor) {
  return new THREE.ShaderMaterial({
    uniforms: {
      SHADE: {value: settings.shading.value},
      map: {value: texture},
      textured: {value: !!texture},
      opacity: {value: opacity}
    },
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
    side: THREE.DoubleSide,
    transparent: true,
    colorWrite: writesColor,
    depthWrite: !writesColor,
    polygonOffset: true,
    polygonOffsetFactor: 0,
    polygonOffsetUnits: 4
  });
}

function createGeometry(faces) {
  const geometry = new THREE.BufferGeometry();
  const floats = (values) => new THREE.Float32BufferAttribute(values, 3);
  geometry.setAttribute('position',
      floats(faces.flatMap((face) => face.positions.flat())));
  geometry.setAttribute('normal',
      floats(faces.flatMap((face) => face.positions.flatMap(
          () => face.normal))));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(
      faces.flatMap((face) => face.uvs.flat()), 2));
  geometry.setIndex(faces.flatMap((face, position) => FACE_INDICES.map(
      (index) => index + position * 4)));

  return geometry;
}

function playingAnimators(key) {
  if (!Animator.open) {
    return [];
  }

  return Animation.all.filter((animation) => animation.playing)
  .flatMap((animation) => Object.values(animation.animators))
  .filter((animator) => animator.type === 'bone'
      && normalizeName(animator.name) === key);
}

class GhostModel {
  #materials = new Map();
  #bones = [];

  constructor(bones, {opacity, findGroup}) {
    this.opacity = opacity;
    this.findGroup = findGroup;
    this.root = new THREE.Object3D();
    this.root.no_export = true;
    bones.forEach((bone) => this.root.add(this.#createBone(bone)));

    const updateMatrixWorld = this.root.updateMatrixWorld;
    this.root.updateMatrixWorld = (force) => {
      if (this.root.visible) {
        this.#followProjectBones();
      }
      updateMatrixWorld.call(this.root, force);
    };
  }

  #materialsOf(source) {
    if (!this.#materials.has(source)) {
      const texture = source ? createTexture(source) : null;
      this.#materials.set(source, [
        createMaterial(texture, this.opacity, false),
        createMaterial(texture, this.opacity, true)
      ]);
    }

    return this.#materials.get(source);
  }

  #createBone(bone) {
    const node = new THREE.Object3D();
    node.rotation.order = 'ZYX';
    node.position.fromArray(bone.offset);
    node.rotation.set(...bone.rotation.map(
        (degrees) => degrees * Math.PI / 180));
    this.#bones.push({
      node: node,
      bone: bone,
      position: node.position.clone(),
      rotation: node.rotation.clone()
    });

    Map.groupBy(bone.faces, (face) => face.texture)
    .forEach((faces, source) => this.#addMeshes(node, faces, source));
    bone.children.forEach((child) => node.add(this.#createBone(child)));

    return node;
  }

  // Two passes: the first one only fills the depth, so faces inside of the ghost stay hidden.
  #addMeshes(node, faces, source) {
    const geometry = createGeometry(faces);
    const orders = [DEPTH_RENDER_ORDER, COLOR_RENDER_ORDER];
    this.#materialsOf(source).forEach((material, pass) => {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.renderOrder = orders[pass];
      mesh.raycast = () => {
      };
      node.add(mesh);
    });
  }

  // The clips of the open model can move bones that only exist in an add-on.
  #playOwnClips({node, bone, position, rotation}) {
    node.position.copy(position);
    node.rotation.copy(rotation);
    node.scale.set(1, 1, 1);
    playingAnimators(bone.key).forEach((animator) => {
      const [x, y, z] = animator.interpolate('position') || [0, 0, 0];
      const angles = animator.interpolate('rotation') || [0, 0, 0];
      const scale = animator.interpolate('scale') || [1, 1, 1];
      node.position.set(node.position.x + x, node.position.y + y,
          node.position.z + z);
      node.rotation.set(node.rotation.x + Math.degToRad(angles[0]),
          node.rotation.y + Math.degToRad(angles[1]),
          node.rotation.z + Math.degToRad(angles[2]));
      node.scale.multiply(new THREE.Vector3(...scale));
    });
  }

  #followProjectBones() {
    this.#bones.forEach((ghostBone) => {
      const {node, bone, position, rotation} = ghostBone;
      const object = bone.follows && this.findGroup(bone.key);
      if (!object) {
        this.#playOwnClips(ghostBone);
        return;
      }

      if (bone.follows === 'place') {
        node.position.copy(object.position);
        node.rotation.copy(object.rotation);
      } else {
        node.position.copy(position).add(object.position)
        .sub(object.fix_position);
        node.rotation.set(
            rotation.x + object.rotation.x - object.fix_rotation.x,
            rotation.y + object.rotation.y - object.fix_rotation.y,
            rotation.z + object.rotation.z - object.fix_rotation.z);
      }
      node.scale.copy(object.scale);
    });
  }

  dispose() {
    this.root.removeFromParent();
    this.root.traverse((node) => node.geometry?.dispose());
    this.#materials.forEach((materials) => materials.forEach((material) => {
      material.uniforms.map.value?.dispose();
      material.dispose();
    }));
  }
}

module.exports = {GhostModel};


/***/ },

/***/ 9739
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
const {path, readJson} = __webpack_require__(5880);
const {parseExternalLocation} = __webpack_require__(1834);

const PACK_MODEL_PATTERN =
    /^(.*)\/assets\/([a-z0-9_.-]+)\/(easy_model_entities\/models\/.+)\.bbmodel$/i;
const TEXTURE_ASSET_PATTERN = /assets\/[a-z0-9_.-]+\/textures\/.+/i;

function packLocation(modelFile) {
  const match = PACK_MODEL_PATTERN.exec(modelFile.replaceAll('\\', '/'));

  return match ? {
    packRoot: match[1],
    location: `${match[2]}:${match[3]}`.toLowerCase()
  } : null;
}

function assetFile(packRoot, location, extension = '') {
  const [namespace, assetPath] = location.split(':');

  return path.join(packRoot, 'assets', namespace, assetPath + extension);
}

function listJsonFiles(fs, folder) {
  if (!fs.existsSync(folder)) {
    return [];
  }

  return fs.readdirSync(folder, {withFileTypes: true}).flatMap((entry) => {
    const file = path.join(folder, entry.name);
    if (entry.isDirectory()) {
      return listJsonFiles(fs, file);
    }

    return entry.name.endsWith('.json') ? [file] : [];
  });
}

function textureOverrides(textures, texture) {
  return {
    ...(texture ? {0: texture} : {}),
    ...(textures && typeof textures === 'object' ? textures : {})
  };
}

function findAddOnProfiles(fs, modelFile) {
  const pack = packLocation(modelFile);
  if (!pack) {
    return [];
  }

  const assetsFolder = path.join(pack.packRoot, 'assets');

  return fs.readdirSync(assetsFolder).flatMap((namespace) => {
    const profileFolder = path.join(assetsFolder, namespace,
        'easy_model_entities', 'render_profiles');

    return listJsonFiles(fs, profileFolder).map((file) => {
      const profile = readJson(fs, file);
      const addOns = (Array.isArray(profile?.add_ons) ? profile.add_ons : [])
      .filter((addOn) => normalizeName(addOn?.model).includes(':'));
      const base = normalizeName(profile?.model);
      const locations = [base,
        ...addOns.map((addOn) => normalizeName(addOn.model))];
      if (addOns.length === 0 || !base.includes(':')
          || !locations.includes(pack.location)) {
        return null;
      }

      const id = path.relative(profileFolder, file)
      .split(path.sep).join('/').replace(/\.json$/, '');

      return {
        id: `${namespace}:${id}`,
        currentTextures: base === pack.location
            ? textureOverrides(profile.textures, profile.texture)
            : textureOverrides(addOns.find((addOn) =>
                normalizeName(addOn.model) === pack.location).textures),
        base: base === pack.location ? null : {
          file: assetFile(pack.packRoot, base, '.bbmodel'),
          textures: textureOverrides(profile.textures, profile.texture)
        },
        addOns: addOns.map((addOn) => ({
          file: assetFile(pack.packRoot, normalizeName(addOn.model),
              '.bbmodel'),
          textures: textureOverrides(addOn.textures),
          current: normalizeName(addOn.model) === pack.location,
          entry: addOn
        }))
      };
    }).filter(Boolean);
  });
}

function textureAssetPath(texture, modelFile) {
  const relativePath = String(texture.relative_path || '')
  .replaceAll('\\', '/');
  if (!relativePath || !path) {
    return '';
  }

  const resolved = path.resolve(path.dirname(modelFile), relativePath)
  .replaceAll('\\', '/');

  return TEXTURE_ASSET_PATTERN.exec(resolved)?.[0].toLowerCase() || '';
}

function hasTextureLocation(texture, modelFile) {
  return normalizeName(texture.namespace) !== ''
      || textureAssetPath(texture, modelFile) !== '';
}

function textureLocation(texture, modelFile, override) {
  if (override) {
    return normalizeName(override);
  }

  return normalizeName(texture.namespace) !== ''
      ? parseExternalLocation(texture) || ''
      : textureAssetPath(texture, modelFile)
      .replace(/^assets\/([^/]+)\//, '$1:');
}

function textureSlotName(texture) {
  return normalizeName(texture.name).replace(/\.png$/, '');
}

function isSameTextureSlot(first, second) {
  const slotName = textureSlotName(first);

  return slotName !== '' && slotName === textureSlotName(second);
}

function findSharedTexture(texture, linkedModels, isBase) {
  const hasSameSlot = (other) => !other.location
      && isSameTextureSlot(other, texture);
  const base = linkedModels.find((model) => model.isBase);
  const replacedBy = !texture.location && base?.textures.some(
      (other) => isSameTextureSlot(other, texture))
      ? base.name : null;
  const usedBy = linkedModels.filter((model) => model.textures.some(
      (other) => (texture.location && other.location === texture.location)
          || (isBase && hasSameSlot(other))))
  .map((model) => model.name);

  return replacedBy || usedBy.length > 0 ? {replacedBy, usedBy} : null;
}

function findBaseTexture(texture, modelFile, baseTextures) {
  return hasTextureLocation(texture, modelFile) ? undefined
      : baseTextures.find((candidate) => isSameTextureSlot(candidate, texture));
}

function toDataUrl(bytes) {
  return `data:image/png;base64,${Buffer.from(bytes).toString('base64')}`;
}

function overrideTexture(fs, modelFile, location) {
  const pack = packLocation(modelFile);
  if (!pack || !String(location || '').includes(':')) {
    return null;
  }

  const file = assetFile(pack.packRoot, String(location).toLowerCase());

  return fs.existsSync(file) ? toDataUrl(fs.readFileSync(file)) : null;
}

// Blockbench leaves out the pixels when its "embed_textures" setting is off.
function ownTextureSource(fs, texture, modelFile) {
  if (texture.source || !fs || !texture.relative_path) {
    return texture.source || null;
  }

  const file = path.resolve(path.dirname(modelFile), texture.relative_path);

  return fs.existsSync(file) ? toDataUrl(fs.readFileSync(file)) : null;
}

function resolveTextureSources(fs, model, modelFile, overrides, baseTextures,
    isUnsaved = false) {
  return (model.textures || []).map((texture, index) => {
    if (isUnsaved && texture.saved === false && texture.source
        && textureLocation(texture, modelFile, overrides[index])) {
      return texture.source;
    }

    const override = overrides[index]
        && overrideTexture(fs, modelFile, overrides[index]);
    if (override) {
      return override;
    }

    const shared = !overrides[index]
        && findBaseTexture(texture, modelFile, baseTextures);

    return (shared && shared.source)
        || ownTextureSource(fs, texture, modelFile);
  });
}

module.exports = {
  findAddOnProfiles,
  findBaseTexture,
  findSharedTexture,
  overrideTexture,
  ownTextureSource,
  packLocation,
  resolveTextureSources,
  textureLocation
};


/***/ },

/***/ 8572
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
const {EXPORT_FORMAT_IDS, isExportFormat} = __webpack_require__(1995);
const {normalizeName} = __webpack_require__(151);
const {
  fileLabel,
  getFileSystem,
  isDesktop
} = __webpack_require__(5880);
const {parentPathOf} = __webpack_require__(1982);
const {buildAddOns} = __webpack_require__(1539);
const {MAX_ADD_ONS, linkForm, linkFromForm} = __webpack_require__(4555);
const {createLinkedModelsPanel} = __webpack_require__(7383);
const {refreshTexturePanel} = __webpack_require__(4317);
const {t, validationIssue} = __webpack_require__(3016);
const {
  collectAddOns,
  composeModels,
  discoverProfiles,
  linkedModelName,
  resolveComposition,
  skeletonSignature
} = __webpack_require__(5749);
const {GhostModel} = __webpack_require__(4283);
const {
  findSharedTexture,
  packLocation,
  textureLocation
} = __webpack_require__(9739);
const {collectBoxes} = __webpack_require__(3470);
const {
  canReadFiles,
  findOpenModel,
  modelFileOf,
  otherOpenModels,
  toLinkedPath,
  trackUnsavedModels
} = __webpack_require__(1965);

const {showMessage} = BlockbenchAdapter;

const LINK_KEY = 'emeLinkedModels';
const PROJECT_LINK = 'eme_linked_models';
const VALIDATOR_CHECK_ID = 'eme_linked_models';
const DEFAULT_OPACITY = 50;

const previews = new WeakMap();
const announcedTextures = new WeakSet();
const registrations = [];
let linkAction;
let visibilityToggle;
let opacitySetting;
let panelSetting;
let previewCheck;
let linkedModelsPanel;
let permissionAsked = false;

function getLink(project = Project) {
  return project?.[PROJECT_LINK] || null;
}

function findGroupObject(key) {
  const group = Group.all.find(
      (candidate) => normalizeName(candidate.name) === key);

  return group && Project.nodes_3d[group.uuid];
}

function removePreview(project) {
  previews.get(project)?.ghost?.dispose();
  previews.delete(project);
}

function showPreview(fs) {
  removePreview(Project);
  const composition = resolveComposition(fs, getLink());
  if (!composition) {
    previews.set(Project, {composition: null, shown: []});
    return;
  }

  const composed = composeModels(fs, composition, openLinkedModel);
  const ghost = new GhostModel(composed.bones, {
    opacity: (opacitySetting?.value ?? DEFAULT_OPACITY) / 100,
    findGroup: findGroupObject
  });
  ghost.root.visible = visibilityToggle?.value !== false;
  Project.model_3d.add(ghost.root);
  previews.set(Project, {
    composition: composition,
    boxes: composition.base ? [] : collectBoxes(composed.bones),
    ghost: ghost,
    shown: composed.shown,
    signature: skeletonSignature(),
    issues: composed.issues
  });
}

function canHaveLinkedModels() {
  return isExportFormat() && (!!getLink()
      || (canReadFiles() && !!packLocation(Project.save_path)));
}

function updatePanels() {
  linkedModelsPanel?.update();
  refreshTexturePanel();
}

function refresh({askPermission = false, announce = false} = {}) {
  if (!Project) {
    return;
  }
  if (!canHaveLinkedModels()) {
    removePreview(Project);
    updatePanels();
    return;
  }

  let fs = null;
  if (canReadFiles()) {
    const ask = askPermission && (!permissionAsked || !!getLink());
    permissionAsked ||= ask;
    fs = getFileSystem(ask && t('eme.linked.permission'));
    if (!fs) {
      updatePanels();
      return;
    }
  }

  showPreview(fs);
  updatePanels();
  Validator.validate();
  const {shown} = previews.get(Project);
  if (announce && shown.length > 0) {
    showMessage('eme.linked.shown', shown.map(({name}) => name).join(', '));
  }
}

function sharedTextureOf(texture) {
  const preview = Project && previews.get(Project);
  if (!preview?.composition) {
    return null;
  }

  const file = modelFileOf(Project);
  const location = textureLocation({
    name: texture.name,
    namespace: texture.namespace,
    folder: texture.folder,
    relative_path: texture.path
  }, file, preview.composition.currentTextures?.[Texture.all.indexOf(texture)]);

  return findSharedTexture({name: texture.name, location: location},
      preview.shown, !preview.composition.base);
}

function handleFinishEdit({aspects}) {
  const shared = (aspects?.bitmap && aspects.textures || [])
  .map((texture) => ({texture: texture, shared: sharedTextureOf(texture)}))
  .filter((entry) => entry.shared);
  shared.filter(({texture}) => !announcedTextures.has(texture))
  .forEach(({texture, shared: {replacedBy, usedBy}}) => {
    announcedTextures.add(texture);
    showMessage(replacedBy ? 'eme.linked.textureReplaced'
        : 'eme.linked.textureShared', texture.name,
        replacedBy || usedBy.join(', '));
  });

  setTimeout(shared.length > 0 ? refresh : refreshAfterEdit, 0);
}

function listLinkedModels() {
  const preview = Project && previews.get(Project);
  const describe = (linked, role) => ({
    file: linked?.file || modelFileOf(Project),
    name: linked?.file ? linkedModelName(linked.file) : Project.name,
    role: role,
    current: !linked?.file || !!linked.current,
    missing: !!linked?.file && !linked.current
        && !preview.shown.some(({file}) => file === linked.file)
  });
  const composition = preview?.composition;
  const animationParent = isDesktop && Project && parentPathOf(Project);

  return [
    ...(composition ? [describe(composition.base, 'base'),
      ...composition.addOns.map((addOn) => describe(addOn, 'addOn'))] : []),
    ...(animationParent ? [{
      file: animationParent,
      name: linkedModelName(animationParent),
      role: 'animations'
    }] : [])
  ];
}

function linkBack(target, file, role) {
  const link = getLink(target);
  const {base, addOns} = previews.get(Project).composition;
  const current = modelFileOf(Project);
  const toLink = (linkedFile) => toLinkedPath(linkedFile, target);
  const addOnLinks = addOns.map((addOn) => addOn.file || current)
  .filter((linkedFile) => linkedFile !== file).map(toLink);
  const newLink = role === 'base'
      ? {addOns: [...new Set([...(link?.addOns || []), ...addOnLinks])]}
      : link || {base: toLink(base?.file || current), addOns: addOnLinks};

  if (!link?.base && !link?.profile
      && !packLocation(target.save_path || '')
      && newLink.addOns.length <= MAX_ADD_ONS
      && JSON.stringify(newLink) !== JSON.stringify(link)) {
    target[PROJECT_LINK] = newLink;
    target.saved = false;
  }
}

function openLinkedModel({file, role}) {
  const link = getLink();
  const connect = (link?.base || link?.addOns) && role !== 'animations';
  const openModel = findOpenModel(file);
  if (openModel) {
    if (connect) {
      linkBack(openModel, file, role);
    }
    openModel.select();
    return;
  }
  if (!canReadFiles()) {
    showMessage('eme.linked.warning.notOpen', fileLabel(file));
    return;
  }

  const source = Project;
  Blockbench.read([file], {errorbox: true}, ([model]) => {
    loadModelFile(model);
    const opened = Project;
    if (connect && opened !== source) {
      source.select();
      linkBack(opened, file, role);
      opened.select();
    }
  });
}

function refreshAfterEdit() {
  const preview = Project && previews.get(Project);
  if (preview?.ghost && preview.signature !== skeletonSignature()) {
    refresh();
  }
}

function openLinkDialog() {
  if (isDesktop && !canReadFiles()) {
    showMessage('eme.linked.saveFirst');
    return;
  }
  if (!isDesktop && !getLink() && otherOpenModels().length === 0) {
    showMessage('eme.linked.openOther');
    return;
  }

  const fs = isDesktop ? getFileSystem(t('eme.linked.permission')) : null;
  if (isDesktop && !fs) {
    return;
  }

  const profiles = fs ? discoverProfiles(fs) : [];
  new Dialog({
    id: 'eme_linked_models',
    title: t('eme.linked.title'),
    width: 620,
    form: linkForm(profiles, getLink()),
    onConfirm(result) {
      const link = linkFromForm(result, profiles.length > 0);
      if (JSON.stringify(link) !== JSON.stringify(getLink())) {
        Project[PROJECT_LINK] = link;
        Project.saved = false;
      }
      refresh({announce: true});
    }
  }).show();
}

function buildLinkedAddOns(settings, rootDir) {
  return buildAddOns(settings, collectAddOns(previews.get(Project), rootDir));
}

function linkedAddOnBoxes() {
  return previews.get(Project)?.boxes || [];
}

function previewIssues() {
  return previews.get(Project)?.issues || {errors: [], warnings: []};
}

function linkedModelIssues() {
  const {errors, warnings} = previewIssues();
  const preview = previews.get(Project);
  const base = preview?.composition?.base;
  if (base) {
    return {
      errors: [],
      warnings: [...errors, ...warnings,
        validationIssue('EXPORTS_ADD_ON_ONLY', linkedModelName(base.file))]
    };
  }

  const notRead = !preview && getLink()
      ? [validationIssue('LINKED_MODELS_NOT_READ')] : [];

  return {errors: errors, warnings: [...warnings, ...notRead]};
}

function handleCompile({model}) {
  if (getLink()) {
    model[LINK_KEY] = getLink();
  }
}

function handleParse({model}) {
  const link = model?.[LINK_KEY];
  if (!link || typeof link !== 'object') {
    return;
  }

  const textOf = (value) => typeof value === 'string' ? value : '';
  const addOns = (Array.isArray(link.addOns) ? link.addOns : [])
  .filter((file) => textOf(file) !== '');
  if (textOf(link.base) || addOns.length > 0) {
    Project[PROJECT_LINK] = {
      ...(textOf(link.base) ? {base: link.base} : {}), addOns: addOns
    };
  } else if (textOf(link.profile)) {
    Project[PROJECT_LINK] = {profile: link.profile};
  }
}

function handleParsed() {
  const project = Project;
  setTimeout(() => {
    if (project === Project) {
      refresh({askPermission: true, announce: true});
    }
  }, 0);
}

function registerLinkedModels() {
  opacitySetting = new Setting('eme_linked_model_opacity', {
    name: t('eme.setting.linked_model_opacity'),
    description: t('eme.setting.linked_model_opacity.description'),
    category: 'preview',
    type: 'number',
    value: DEFAULT_OPACITY,
    min: 5,
    max: 100,
    onChange: () => refresh()
  });
  panelSetting = new Setting('eme_linked_models_panel', {
    name: t('eme.setting.linked_models_panel'),
    description: t('eme.setting.linked_models_panel.description'),
    category: 'preview',
    type: 'toggle',
    value: false,
    onChange: () => linkedModelsPanel?.update()
  });
  linkAction = new Action('eme_linked_models', {
    name: t('eme.linked.action.link'),
    description: t('eme.linked.action.linkDescription'),
    icon: 'extension',
    condition: isExportFormat,
    click: openLinkDialog
  });
  visibilityToggle = new Toggle('eme_show_linked_models', {
    name: t('eme.linked.action.show'),
    description: t('eme.linked.action.showDescription'),
    icon: 'layers',
    category: 'view',
    default: true,
    condition: isExportFormat,
    onChange(value) {
      const ghost = previews.get(Project)?.ghost;
      if (ghost) {
        ghost.root.visible = value;
      }
      linkedModelsPanel?.update();
    }
  });
  MenuBar.addAction(visibilityToggle, 'view');
  MenuBar.addAction(linkAction, 'view');
  linkedModelsPanel = createLinkedModelsPanel({
    condition: () => isExportFormat()
        && (!!panelSetting?.value || listLinkedModels().length > 0),
    listModels: listLinkedModels,
    openModel: openLinkedModel
  });

  previewCheck = BlockbenchAdapter.registerValidatorCheck(VALIDATOR_CHECK_ID,
      t('eme.linked.title'), EXPORT_FORMAT_IDS, previewIssues);

  registrations.push(
      trackUnsavedModels(),
      Codecs.project.on('compile', handleCompile),
      Codecs.project.on('parse', handleParse),
      Codecs.project.on('parsed', handleParsed),
      Blockbench.on('select_project', () => refresh()),
      Blockbench.on('close_project', ({project}) => removePreview(project)),
      Blockbench.on('finish_edit', handleFinishEdit),
      Blockbench.on('saved_state_changed', ({saved}) => {
        if (saved) {
          refresh({askPermission: !permissionAsked});
        }
      }),
      Blockbench.on('undo', refreshAfterEdit),
      Blockbench.on('redo', refreshAfterEdit));
  refresh();
}

function unregisterLinkedModels() {
  registrations.splice(0).forEach((registration) => registration?.delete?.());
  ModelProject.all.forEach(removePreview);
  [linkedModelsPanel, linkAction, visibilityToggle, opacitySetting,
    panelSetting, previewCheck].forEach((registered) => registered?.delete());
  linkedModelsPanel = null;
  linkAction = null;
  visibilityToggle = null;
  opacitySetting = null;
  panelSetting = null;
  previewCheck = null;
  permissionAsked = false;
}

module.exports = {
  buildLinkedAddOns,
  linkedAddOnBoxes,
  linkedModelIssues,
  refreshLinkedModels: refresh,
  sharedTextureOf,
  registerLinkedModels,
  unregisterLinkedModels
};


/***/ },

/***/ 3470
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

const {cubeTexture} = __webpack_require__(7670);
const {normalizeName} = __webpack_require__(151);

const ROOT_BONE = 'root';
const PIVOT_TOLERANCE = 1.0e-3;

// Vertex order of THREE.BoxGeometry, which the UV corners of Blockbench rely on.
const FACE_CORNERS = {
  east: {normal: [1, 0, 0], corners: ['111', '110', '101', '100']},
  west: {normal: [-1, 0, 0], corners: ['010', '011', '000', '001']},
  up: {normal: [0, 1, 0], corners: ['010', '110', '011', '111']},
  down: {normal: [0, -1, 0], corners: ['001', '101', '000', '100']},
  south: {normal: [0, 0, 1], corners: ['011', '111', '001', '101']},
  north: {normal: [0, 0, -1], corners: ['110', '010', '100', '000']}
};

function subtract(first, second) {
  return first.map((value, axis) => value - second[axis]);
}

function isSameVector(first, second) {
  return first.every(
      (value, axis) => Math.abs(value - second[axis]) < PIVOT_TOLERANCE);
}

function toRadians(rotation) {
  return rotation.map((degrees) => degrees * Math.PI / 180);
}

function rotateZyx(vector, [angleX, angleY, angleZ]) {
  let [x, y, z] = vector;
  [y, z] = [y * Math.cos(angleX) - z * Math.sin(angleX),
    y * Math.sin(angleX) + z * Math.cos(angleX)];
  [x, z] = [x * Math.cos(angleY) + z * Math.sin(angleY),
    -x * Math.sin(angleY) + z * Math.cos(angleY)];
  [x, y] = [x * Math.cos(angleZ) - y * Math.sin(angleZ),
    x * Math.sin(angleZ) + y * Math.cos(angleZ)];

  return [x, y, z];
}

function boxUvFace(cube, faceName) {
  const [width, height, depth] = subtract(cube.to, cube.from).map(
      (length) => Math.floor(Math.abs(length) + 1.0e-7));
  const [u, v] = cube.uv_offset || [0, 0];
  const east = [u, v + depth, u + depth, v + depth + height];
  const west = [u + depth + width, v + depth,
    u + 2 * depth + width, v + depth + height];
  const faces = {
    east: cube.mirror_uv ? west : east,
    west: cube.mirror_uv ? east : west,
    up: [u + depth + width, v + depth, u + depth, v],
    down: [u + depth + 2 * width, v, u + depth + width, v + depth],
    south: [u + 2 * depth + width, v + depth,
      u + 2 * depth + 2 * width, v + depth + height],
    north: [u + depth, v + depth, u + depth + width, v + depth + height]
  };
  const [left, top, right, bottom] = faces[faceName];

  return cube.mirror_uv ? [right, top, left, bottom]
      : [left, top, right, bottom];
}

function faceUvCorners(uv, rotation, resolution) {
  const [left, top, right, bottom] = uv;
  let corners = [[left, top], [right, top], [left, bottom], [right, bottom]]
  .map(([u, v]) => [u / resolution.width, 1 - v / resolution.height]);
  for (let turns = Math.round((rotation || 0) / 90) % 4; turns > 0; turns--) {
    corners = [corners[2], corners[0], corners[3], corners[1]];
  }

  return corners;
}

function readCube(cube, bonePivot, resolution, texture) {
  const pivot = cube.origin || [0, 0, 0];
  const rotation = toRadians(cube.rotation || [0, 0, 0]);
  const offset = subtract(pivot, bonePivot);
  const inflate = cube.inflate || 0;
  const from = cube.from.map((value) => value - inflate);
  const to = cube.to.map((value) => value + inflate);

  return Object.entries(FACE_CORNERS)
  .filter(([faceName]) => {
    const face = cube.faces?.[faceName];
    return face ? face.texture !== null
        && (cube.box_uv || face.texture !== undefined) : !!cube.box_uv;
  })
  .map(([faceName, {normal, corners}]) => {
    const face = cube.faces?.[faceName];
    const positions = corners.map((corner) => {
      const point = [...corner].map(
          (side, axis) => (side === '1' ? to : from)[axis] - pivot[axis]);
      return rotateZyx(point, rotation)
      .map((value, axis) => value + offset[axis]);
    });

    return {
      texture: texture || null,
      normal: rotateZyx(normal, rotation),
      positions: positions,
      uvs: faceUvCorners(face?.uv || boxUvFace(cube, faceName),
          face?.rotation, resolution)
    };
  });
}

function readModelTree(model, textures) {
  const elements = new Map((model.elements || []).map(
      (element) => [element.uuid, element]));
  const groups = new Map((model.groups || []).map(
      (group) => [group.uuid, group]));
  const resolution = {
    width: model.resolution?.width || 16,
    height: model.resolution?.height || 16
  };

  const hasTexturePerCube = model.meta?.model_format !== 'modded_entity';
  const textureOf = (cube) => {
    const index = hasTexturePerCube ? cubeTexture(cube) : 0;

    return textures[index ?? 0];
  };

  const readBone = (node, parentPivot) => {
    const group = {...groups.get(node.uuid), ...node};
    if (group.export === false) {
      return null;
    }

    const pivot = group.origin || [0, 0, 0];
    const children = node.children || [];
    const cubes = children
    .map((child) => typeof child === 'string' && elements.get(child))
    .filter((element) => element && element.export !== false
        && (element.type || 'cube') === 'cube');

    return {
      key: normalizeName(group.name),
      name: String(group.name || '').trim(),
      pivot: pivot,
      offset: subtract(pivot, parentPivot),
      rotation: group.rotation || [0, 0, 0],
      cubeCount: cubes.length,
      faces: cubes.flatMap(
          (cube) => readCube(cube, pivot, resolution, textureOf(cube))),
      children: children
      .filter((child) => typeof child === 'object')
      .map((child) => readBone(child, pivot))
      .filter(Boolean)
    };
  };

  return withRootBone((model.outliner || [])
  .filter((node) => typeof node === 'object')
  .map((node) => readBone(node, [0, 0, 0]))
  .filter(Boolean));
}

function collectBones(bones, collected = []) {
  bones.forEach((bone) => {
    collected.push(bone);
    collectBones(bone.children, collected);
  });

  return collected;
}

function withRootBone(bones) {
  if (collectBones(bones).some((bone) => bone.key === ROOT_BONE)) {
    return bones;
  }

  return [{
    key: ROOT_BONE,
    name: ROOT_BONE,
    pivot: [0, 0, 0],
    offset: [0, 0, 0],
    rotation: [0, 0, 0],
    cubeCount: 0,
    faces: [],
    children: bones
  }];
}

/**
 * Same rule as in the mod: shared bones keep the pivot and rotation of the base model.
 * Changes baseBones in place.
 */
function mergeAddOn(baseBones, addOnBones) {
  const basesByKey = new Map();
  collectBones(baseBones).forEach((bone) => {
    if (!basesByKey.has(bone.key)) {
      basesByKey.set(bone.key, bone);
    }
  });
  const newChildren = [];
  const differences = {pivots: [], rotations: [], addedToRoot: []};

  const newBone = (addOnBone) => {
    const children = [];
    addOnBone.children.forEach((child) => {
      if (basesByKey.has(child.key)) {
        mergeBone(child, basesByKey.get(child.key));
      } else {
        children.push(newBone(child));
      }
    });

    return {...addOnBone, children: children};
  };
  const mergeBone = (addOnBone, parent) => {
    const base = basesByKey.get(addOnBone.key);
    if (!base) {
      if (parent.key === ROOT_BONE) {
        differences.addedToRoot.push(addOnBone.name);
      }
      newChildren.push([parent, newBone(addOnBone)]);
      return;
    }

    const movesParts = addOnBone.cubeCount > 0
        || addOnBone.children.some((child) => !basesByKey.has(child.key));
    if (movesParts && !isSameVector(base.pivot, addOnBone.pivot)) {
      differences.pivots.push(addOnBone.name);
    }
    if (movesParts && !isSameVector(base.rotation, addOnBone.rotation)) {
      differences.rotations.push(addOnBone.name);
    }
    base.cubeCount += addOnBone.cubeCount;
    base.faces.push(...addOnBone.faces);
    addOnBone.children.forEach((child) => mergeBone(child, base));
  };

  addOnBones.forEach((bone) => mergeBone(bone, basesByKey.get(ROOT_BONE)));
  newChildren.forEach(([parent, bone]) => parent.children.push(bone));

  return differences;
}

function collectBoxes(bones, parentPosition = [0, 0, 0]) {
  return bones.flatMap((bone) => {
    const position = bone.offset.map(
        (value, axis) => value + parentPosition[axis]);
    const axisValues = (face, axis) => face.positions.map(
        (point) => point[axis] + position[axis]);

    return [
      ...bone.faces.map((face) => ({
        from: [0, 1, 2].map((axis) => Math.min(...axisValues(face, axis))),
        to: [0, 1, 2].map((axis) => Math.max(...axisValues(face, axis)))
      })),
      ...collectBoxes(bone.children, position)
    ];
  });
}

module.exports = {
  collectBones,
  collectBoxes,
  mergeAddOn,
  readModelTree,
  withRootBone
};


/***/ },

/***/ 1965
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

const {EXPORT_FORMAT_IDS} = __webpack_require__(1995);
const {
  getFileSystem,
  isDesktop,
  path,
  samePath,
  toRelativePath
} = __webpack_require__(5880);

const unsavedModels = new WeakMap();

function modelFileOf(project) {
  return project.save_path || `${project.name}.bbmodel`;
}

function isModelFile(project, file) {
  if (isDesktop && project.save_path && path.isAbsolute(file)) {
    return samePath(project.save_path, file);
  }

  const fileName = (value) => value.split(/[\\/]/).pop().toLowerCase();

  return fileName(file) === fileName(modelFileOf(project));
}

function otherOpenModels() {
  return ModelProject.all.filter((project) => project !== Project
      && EXPORT_FORMAT_IDS.includes(project.format?.id));
}

function findOpenModel(file) {
  return otherOpenModels().find((project) => isModelFile(project, file));
}

function hasUnsavedState(project) {
  return !project.saved || !project.save_path;
}

function rememberUnsavedState(project) {
  unsavedModels.delete(project);
  if (!EXPORT_FORMAT_IDS.includes(project.format?.id)
      || !hasUnsavedState(project)) {
    return;
  }

  try {
    unsavedModels.set(project,
        Codecs.project.compile({bitmaps: true, raw: false}));
  } catch (error) {
    console.warn(`[Easy Model Entities] ${project.name} not read:`, error);
  }
}

// Blockbench only sends unselect_project after the model is unloaded.
function trackUnsavedModels() {
  const unselect = ModelProject.prototype.unselect;
  ModelProject.prototype.unselect = function (closing) {
    if (!closing) {
      rememberUnsavedState(this);
    }

    return unselect.call(this, closing);
  };

  return {
    delete() {
      ModelProject.prototype.unselect = unselect;
    }
  };
}

function readModelFile(fs, file) {
  const project = findOpenModel(file);
  const unsaved = project && hasUnsavedState(project)
      && unsavedModels.get(project);
  if (unsaved) {
    return {text: unsaved, unsaved: true};
  }

  // An unsaved model has no folder, so it only knows the names of its linked models.
  const savedTab = isDesktop && project?.save_path;
  const source = savedTab || file;
  const fileSystem = fs || (savedTab ? getFileSystem() : null);

  return fileSystem?.existsSync(source)
      ? {text: fileSystem.readFileSync(source, 'utf-8'), unsaved: false} : null;
}

function toLinkedPath(file, project) {
  if (!isDesktop || !path.isAbsolute(file)) {
    return file;
  }

  return project.save_path ? toRelativePath(file, project.save_path)
      : path.basename(file);
}

function resolveLinkedPath(link, project) {
  return isDesktop && project.save_path
      ? path.resolve(path.dirname(project.save_path), link) : link;
}

function canReadFiles() {
  return isDesktop && !!Project.save_path;
}

module.exports = {
  canReadFiles,
  findOpenModel,
  modelFileOf,
  otherOpenModels,
  readModelFile,
  resolveLinkedPath,
  toLinkedPath,
  trackUnsavedModels
};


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
const {t, validationIssue} = __webpack_require__(3016);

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
    'CUBE_OUTSIDE_GROUP', 'LARGE_MODEL', 'LARGE_UV_SIZE', 'HIGH_CUBE_COUNT',
    'HIGH_BONE_COUNT', 'DEEP_HIERARCHY']);

  static MODEL_LOAD_WARNING_CODES = new Set(['UNSUPPORTED_ELEMENT',
    'FACE_UV_ROTATION_IGNORED', 'PER_TEXTURE_UV_SIZE',
    'MIXED_TEXTURES_PER_CUBE', 'UNTEXTURED_FACES', 'ONLY_FIRST_TEXTURE',
    'DUPLICATE_GROUP_NAME', 'DUPLICATE_ANIMATION_NAME',
    'UNSUPPORTED_ANIMATION_EXPRESSION', 'UNSUPPORTED_ANIMATION_CHANNEL',
    'BEZIER_KEYFRAMES']);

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
    const textureSize = Math.max(context.textureWidth, context.textureHeight);
    const uvSize = Math.max(context.uvWidth, context.uvHeight);
    const bytesPerMegabyte = 1024 * 1024;

    return [
      [textureSize, budgets.softTextureSize, budgets.maxTextureSize,
        'SOFT_TEXTURE_SIZE', 'LARGE_TEXTURE',
        (limit) => t('eme.validation.budget.textureSize', limit)],
      [uvSize, budgets.maxTextureSize, budgets.maxTextureSize,
        'LARGE_UV_SIZE', 'LARGE_UV_SIZE',
        (limit) => t('eme.validation.budget.uvSize', limit)],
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
      Validator.#pushNamed(warnings, 'UNTEXTURED_FACES',
          geometry.untexturedCubes);
    } else if (geometry.textureNames?.length > 1) {
      warnings.push(
          validationIssue('ONLY_FIRST_TEXTURE', geometry.textureNames[0]));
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
      if (value > max && Validator.MODEL_LOAD_ERROR_CODES.has(maxCode)) {
        errors.push({
          code: maxCode,
          message: t('eme.validation.budget.notLoaded', describe(max))
        });
      } else if (value > max) {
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
        warnings.push(validationIssue('UNSUPPORTED_ANIMATION_EXPRESSION',
            animation.name));
      }
      if (animation.hasBezier) {
        warnings.push(validationIssue('BEZIER_KEYFRAMES', animation.name));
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
    const {errors, warnings} = Validator.validateSettings(settings, context);

    return {
      errors: errors.filter(
          ({code}) => Validator.MODEL_LOAD_ERROR_CODES.has(code)),
      warnings: warnings.filter(
          ({code}) => Validator.MODEL_LOAD_WARNING_CODES.has(code))
    };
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

/***/ 7670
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

// Same order as in the mod, which uses the texture of the first face for the whole cube.
const FACE_NAMES = ['north', 'east', 'south', 'west', 'up', 'down'];

function faceTextures(cube) {
  return FACE_NAMES.map((faceName) => cube.faces?.[faceName]?.texture)
  .filter((texture) => texture !== null && texture !== undefined
      && texture !== false);
}

function cubeTexture(cube) {
  return faceTextures(cube)[0];
}

function hasMixedTextures(cube) {
  return new Set(faceTextures(cube)).size > 1;
}

function hasUntexturedFaces(cube) {
  return !cube.box_uv && Object.values(cube.faces || {}).some(
      (face) => face.texture === undefined || face.texture === false);
}

function hasUnsupportedFaceRotation(cube) {
  return Object.values(cube.faces || {}).some(
      (face) => !!face?.rotation && face.rotation % 90 !== 0);
}

function namesOf(nodes) {
  return nodes.map((node) => node.name || '');
}

function describeElements(elements, rootNodes, hasTextures) {
  const cubes = elements.filter((element) => element.type === 'cube');

  return {
    unsupportedElements: elements
    .filter((element) => element.type !== 'cube')
    .map((element) => `${element.name || ''} (${element.type})`),
    rootCubes: namesOf(rootNodes.filter((node) => node.type === 'cube')),
    rotatedFaceCubes: namesOf(cubes.filter(hasUnsupportedFaceRotation)),
    mixedTextureCubes: namesOf(cubes.filter(hasMixedTextures)),
    untexturedCubes: hasTextures ? namesOf(cubes.filter(hasUntexturedFaces))
        : []
  };
}

function describeModelFile(model, groupNames) {
  const elements = (model.elements || []).map(
      (element) => ({...element, type: element.type || 'cube'}));
  const rootIds = new Set((model.outliner || []).filter(
      (node) => typeof node === 'string'));
  const textures = model.textures || [];

  return {
    formatId: model.meta?.model_format || '',
    ...describeElements(elements,
        elements.filter((element) => rootIds.has(element.uuid)),
        textures.length > 0),
    textureNames: namesOf(textures),
    exportedGroupNames: groupNames
  };
}

module.exports = {
  cubeTexture,
  describeElements,
  describeModelFile,
  FACE_NAMES,
  hasMixedTextures,
  namesOf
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
const MIN_ADD_ONS_MOD_VERSION = '2.8.0';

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
  },
  {
    id: '26.4.1',
    label: 'Minecraft 26.4.1',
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
  MIN_ADD_ONS_MOD_VERSION,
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
	"./patchwork_traveller.png": 6666,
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
	"./patchwork_traveller.bbmodel": 5814,
	"./patchwork_traveller_gear.bbmodel": 7346,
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
  {
    id: 'patchwork_traveller',
    group: 'biped',
    preset: 'humanoid_wandering',
    addOns: ['patchwork_traveller_gear']
  },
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
  return EXAMPLE_MODELS.some((example) => example.id === id
      || example.addOns?.includes(id))
      ? JSON.parse(__webpack_require__(9526)(`./${id}.bbmodel`)) : null;
}

function openModel(id) {
  Codecs.project.load(exampleModel(id), {path: '', no_file: true});
  if (!Project.name) {
    Project.name = id;
  }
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

  (example.addOns || []).forEach(openModel);
  openModel(id);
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
  const issues = state.issues || {};
  const fixes = state.fixes || [];
  const sections = [
    ...issueSection(t('eme.dialog.blockingIssues'), issues.errors),
    ...issueSection(t('eme.dialog.warnings'), issues.warnings)
  ];
  const fields = {};
  if (sections.length > 0) {
    fields.issues = {type: 'info', text: sections.join('\n\n')};
  }
  if (fixes.length > 0) {
    fields.fixes = {
      type: 'buttons',
      buttons: fixes.map((fix) => fix.label),
      click: (index) => state.onFix(fixes[index])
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
      onFix(fix) {
        const form = dialog.getFormResult();
        dialog.hide();
        options.onFix(fix, form);
      }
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

/***/ 4555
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

const {t} = __webpack_require__(3016);
const {
  canReadFiles,
  modelFileOf,
  otherOpenModels,
  resolveLinkedPath,
  toLinkedPath
} = __webpack_require__(1965);
const {fileLabel, samePath} = __webpack_require__(5880);

const FILES_CHOICE = 'files';
const MAX_ADD_ONS = 8;

function linkForm(profiles, link) {
  const usesFiles = (form) => profiles.length === 0
      || form.source === FILES_CHOICE;
  const linkedFile = (file) => file ? resolveLinkedPath(file, Project) : '';
  const tabs = Object.fromEntries(otherOpenModels().map(
      (project) => [modelFileOf(project), project.name]));
  const fileField = (label, value, condition) => ({
    label: label,
    value: value,
    condition: condition,
    ...(canReadFiles() ? {
      type: 'file',
      extensions: ['bbmodel'],
      filetype: 'Blockbench Model'
    } : {
      type: 'select',
      options: {'': '-', ...(value ? {[value]: fileLabel(value)} : {}), ...tabs}
    })
  });
  const form = {info: {type: 'info', text: t('eme.linked.dialogInfo')}};
  if (profiles.length > 0) {
    form.source = {
      label: t('eme.linked.source'),
      type: 'select',
      options: {
        ...Object.fromEntries(
            profiles.map((profile) => [profile.id, profile.id])),
        [FILES_CHOICE]: t('eme.linked.source.files')
      },
      value: link?.base || link?.addOns?.length ? FILES_CHOICE
          : link?.profile || profiles[0].id
    };
  }
  form.base = fileField(t('eme.linked.base'), linkedFile(link?.base),
      usesFiles);
  for (let index = 0; index < MAX_ADD_ONS; index++) {
    form[`addOn_${index}`] = fileField(t('eme.linked.addOn', index + 1),
        linkedFile(link?.addOns?.[index]),
        (result) => usesFiles(result)
            && (index === 0 || !!result[`addOn_${index - 1}`]));
  }

  return form;
}

function linkFromForm(result, hasProfiles) {
  if (hasProfiles && result.source !== FILES_CHOICE) {
    return {profile: result.source};
  }

  const toLink = (file) => {
    const chosen = String(file || '').trim();
    const isItself = canReadFiles() && samePath(chosen, Project.save_path);

    return chosen && !isItself ? toLinkedPath(chosen, Project) : '';
  };
  const base = toLink(result.base);
  const addOns = Array.from({length: MAX_ADD_ONS},
      (_, index) => toLink(result[`addOn_${index}`])).filter(Boolean);

  return base || addOns.length > 0
      ? {...(base ? {base: base} : {}), addOns: addOns} : null;
}

module.exports = {MAX_ADD_ONS, linkForm, linkFromForm};


/***/ },

/***/ 7383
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

const {t} = __webpack_require__(3016);

const PANEL_ID = 'eme_linked_models';
const ROLE_ICONS = {
  base: 'accessibility_new',
  addOn: 'extension',
  animations: 'animation'
};
const PANEL_STYLES = `
  #panel_eme_linked_models li { display: flex; align-items: center; gap: 6px; padding: 3px 8px; }
  #panel_eme_linked_models li:not(.current) { cursor: pointer; }
  #panel_eme_linked_models li:not(.current):hover { background-color: var(--color-button); }
  #panel_eme_linked_models li:not(.current) .name { text-decoration: underline; }
  #panel_eme_linked_models .name { flex: 1; overflow: hidden; text-overflow: ellipsis;
    white-space: nowrap; }
  #panel_eme_linked_models .role { font-size: 0.85em; opacity: 0.8; }
  #panel_eme_linked_models .links { display: flex; flex-wrap: wrap; gap: 2px 14px;
    padding: 0 8px 8px; font-size: 0.9em; }
  #panel_eme_linked_models .links a { display: flex; align-items: center; gap: 4px;
    cursor: pointer; text-decoration: none; }
  #panel_eme_linked_models .links i { font-size: 16px; }
  #panel_eme_linked_models p { padding: 2px 8px 6px; font-size: 0.85em; opacity: 0.8; }
`;

function createLinkedModelsPanel({condition, listModels, openModel}) {
  const styles = Blockbench.addCSS(PANEL_STYLES);
  const panel = new Panel(PANEL_ID, {
    name: t('eme.linked.title'),
    icon: 'extension',
    condition: condition,
    default_position: {
      slot: 'right_bar',
      float_position: [0, 0],
      float_size: [300, 200],
      height: 200
    },
    insert_before: 'outliner',
    component: {
      data: () => ({
        models: [],
        isShown: true,
        labels: {
          hint: t('eme.linked.hint'),
          empty: t('eme.linked.empty'),
          open: t('eme.linked.open'),
          show: t('eme.linked.action.show'),
          link: t('eme.linked.action.link')
        }
      }),
      methods: {
        icon: ({role}) => ROLE_ICONS[role],
        roleLabel: ({role, current}) => t(
            current ? 'eme.linked.role.current' : `eme.linked.role.${role}`),
        trigger: (action) => BarItems[action].trigger(),
        open(model) {
          if (!model.current) {
            openModel(model);
          }
        }
      },
      template: `
        <div>
          <ul>
            <li v-for="model in models" :key="model.role + model.file"
                :class="{current: model.current}"
                :title="model.current ? model.name : labels.open + ': ' + model.file"
                @click="open(model)">
              <i class="material-icons">{{ icon(model) }}</i>
              <span class="name">{{ model.name }}</span>
              <span class="role">{{ roleLabel(model) }}</span>
              <i class="material-icons" v-if="model.missing">warning</i>
            </li>
          </ul>
          <p>{{ models.length > 0 ? labels.hint : labels.empty }}</p>
          <div class="links">
            <a v-if="models.length > 0" @click="trigger('eme_show_linked_models')">
              <i class="material-icons">{{ isShown ? 'check_box' : 'check_box_outline_blank' }}</i>
              {{ labels.show }}</a>
            <a @click="trigger('eme_linked_models')">
              <i class="material-icons">settings</i>{{ labels.link }}</a>
          </div>
        </div>`
    }
  });

  return {
    update() {
      panel.inside_vue.models = listModels();
      panel.inside_vue.isShown = BarItems.eme_show_linked_models.value;
      updateInterfacePanels();
    },
    delete() {
      panel.delete();
      styles.delete();
    }
  };
}

module.exports = {createLinkedModelsPanel};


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

const {isEmeFormat} = __webpack_require__(1995);
const {t} = __webpack_require__(3016);
const {describeTextureSource} = __webpack_require__(1834);

let entryMethods = null;
let originalGetDescription = null;

function texturesPanelVue() {
  return (typeof Interface !== 'undefined'
      && Interface.Panels?.textures?.inside_vue) || null;
}

function describeSharedTexture({replacedBy, usedBy}) {
  return replacedBy ? t('eme.texture.replacedBy', replacedBy)
      : t('eme.texture.usedBy', usedBy.join(', '));
}

function patchTexturePanel(findSharedTexture) {
  // Blockbench 5 builds every texture entry from its own component.
  const methods =
      texturesPanelVue()?.$options.components.Texture?.options?.methods;
  if (!methods?.getDescription || entryMethods) {
    return;
  }

  const original = methods.getDescription;
  entryMethods = methods;
  originalGetDescription = original;
  methods.getDescription = function (texture) {
    const size = original.call(this, texture);
    const shared = findSharedTexture(texture);
    if (shared) {
      return `${describeSharedTexture(shared)} - ${size}`;
    }

    return isEmeFormat() ? `${size} - ${describeTextureSource(texture).label}`
        : size;
  };
}

function refreshTexturePanel() {
  texturesPanelVue()?.$children.forEach((entry) => entry.$forceUpdate());
}

function unpatchTexturePanel() {
  if (entryMethods) {
    entryMethods.getDescription = originalGetDescription;
  }
  entryMethods = null;
  originalGetDescription = null;
}

module.exports = {patchTexturePanel, refreshTexturePanel, unpatchTexturePanel};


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

/***/ 5880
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

const isDesktop = typeof isApp === 'undefined' || isApp;

function fileLabel(file) {
  return file.split(/[\\/]/).pop().replace(/\.[^.]*$/, '');
}

// The web app has no require, a call while loading would stop the whole plugin.
const path = isDesktop ? __webpack_require__(6928) : null;
let nativeFileSystem;

function samePath(first, second) {
  const normalize = (file) => SystemInfo.platform === 'win32'
      ? path.resolve(file).toLowerCase() : path.resolve(file);

  return normalize(first) === normalize(second);
}

function getFileSystem(permissionMessage) {
  nativeFileSystem ||= requireNativeModule('fs', permissionMessage
      ? {message: permissionMessage} : {show_permission_dialog: false});

  return nativeFileSystem;
}

function readJson(fs, file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf-8'));
  } catch (error) {
    console.warn(`[Easy Model Entities] Skipped unreadable ${file}:`, error);
    return null;
  }
}

function toRelativePath(file, modelFile) {
  return path.relative(path.dirname(modelFile), file)
  .split(path.sep).join('/');
}

module.exports = {
  fileLabel,
  getFileSystem,
  isDesktop,
  path,
  readJson,
  samePath,
  toRelativePath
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
module.exports = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAMAAAADACAMAAABlApw1AAAAw1BMVEUAAAAWEg5ONiaei29GMiU1JRxlSTJzOAAcFhJYPi6ZSwBqSTPItZNhQy/CYACGYkPKjDPGyMaiknabcE0xJBr9r0ASEhRtTza+s5+YaSYiGhSZhWmPZkaPkZCoeVN7VR8pJyW5WwC2pYaqVQBbUD+DQADzeAAmIRq6u7mBWz9WPShqZmIsHhY4KhhlWkmfbijinDk7KhyJi4p3dnONc1m1qJJqOAiTel+cnp2pdSvncgAeHiBgXlutnH7Gv6/RaAFgQABYM5OjAAAAAXRSTlMAQObYZgAACMZJREFUeNrt22tbozgYBmAIh0K1rbZRFLRqW62ttVrH6agz7uz//1WbQAIh4dgTZC/ej+7szHPnDEFFaaqppppqqqmmmmqqqaaaaqqppkoVAJLHxyV5fGkJIFaSx5eOAGzblpiA49vyEmh8SQkdO16SEYAtlkSEpPgSEdLiS0LIii8BAeTlrztBtaDcBFXdkFAjAKrSBN2AtQKU7AXdMGoCUC01LMMuSMDx6wFQLYsBwCILkk3iY0DnqOrBY8UBup5PCPMb4AhXta0vAPIIwIhKPzqqkKDS/DwgixC1PguoghCmjwkIIM3Atn4ccGhCLL719HQrAHRxUeXjxwGHJKjx/NaP0w9CYAD8vhAfPEkAkYD+xv03vw84PX38c8sD2N1ZbP0kAEcIljhr5wpV7AFcj0+WACC9kNT60TKaSlDZWQZ2e3Jg4gPvn9OgHv+seIDfC0ZagdnV1SydEGsnfXfHP5URTKF3fEwBp6c/IBAAKkwF2ANcaQQ1AbATBT27WZYLUPwYQHWhDvIAMA4YpPSCFQPs7hgeBrNWfvw4AP3Y8AmpAGhZHACVk0BQ9w2Yfh8nAdB/QGe6NADEu54ISOgF4LIAdw+A2/4oGYAXn2TAwg1O3SIgiaDDvQDCg8Ok3++nAFAv/JkKAEj/10RAwnTuAHePPWAtEcDvhPenRwFw+0h3ZwoA4YEjBMw5gNgLHUB6YbHDZ2nSjpaHAX00EZbqlBBYAN2dAwB4ensTAVcDgcBP547uA+AuXwaQQRIAUCcsceA/jwIA785THwB+vF1fiwD76uoqpwuObN3dOUAhc5jWJAChXuABfi9A8HSNKxnAEsQRZKMFeQ8An/DMAXAvPAkARMCtnwWghKTW1/cFUIJFKA5gKwKcflznATAhofXJsWQ/AEU5ovk1QHK5U/X8fDNAL6X1Q4Cxhzd6GgWsglXp+fJl/vucEEoBesJJwgb6/gFU4EEc6vnmBNXnfBoQSgB6iVOXA+j7eafqA94hav3P15OgPucqJhQCgOTW1/WDAXzBcjV/eT07O6OEFxP1wu9wd84C9GapU/dAAEzofZ6RinohIDwygLfoJBEBnOzBkwLY8SPy6xlTEeE87IUPLj4DyJi6WwBKIc/4CgcSpIQPLj4FwIWR2/qlAaV76eQ1mfB583x+HhCuufgEgB4NjIypuwFgo2mCsiYQPi9vCAARboVtGj/a+E9mOYOH3YkNXc8Ix1/9GGUAAuH15eYmApyL5wy4IJDMwYOj4ILuAvqlJwP48Bhc/O6EjHiGcPJ5eZkDCHvCzz9Pi08i2Z2Oif6Yg+rI5gCx8GhWkSc41QUlASEBxy8KgM4sad2Pxcdlk/iUkBBeX0GXfV1urUoDfMLry+VlUYDrDIezmZ4bH3T8MgkCzRdh1CzEd/3GBoCToPWLAaAzGA57jpnb+nYnLNOZOU4w5cOGN9iWZ0cn3ATwUhQAzcEQPf6appnT+kz8jvM+Ov5+NwEaLcHrP8O1EsP7/Qu2B6hpAAu3vh9fACQNHtL8v8hbqJE3mbqxhhfS49J3AFDVZADsDUh8DpA6eDoOje+X52ZFJ//I1gD/KUFNBvRofrNQ6x+9M+mPRxM3L30JQIwQAf59dunflAgwBUDR1u9PoJXf/mgSlDiPCoCb5+zGSQBkTl0m/nJqFcpf8l4qBriJWr8gIGPwxFp/NCkcv/TFWgh46cGcvxmacUD64InH7y/d4vE3uBkMAJ6moWUuJz4LyFg4U6ZuofgbXW2evCgoPxKkE6A567EAe5Opmx9/86tZjVQiwQpaPwLMC0/d4q1vbXc7rmkRgf+X4OyqxwLsGkzdDADfCyt0+BwOByFgXnTwFGz9HV3oa1oyAfaGpAYEAJj1p8iumxV/h18jaJwgIKxmA5p/eDWLAIFh26m705dEmlDeJBg8pP0d04kBEMHeatfd8VsuLaE8zYvimyKArkAbTV3lAAAfQeOnAFCZ/fJnnt1/S6SllkdP0KkArf9NuuC72K67j4+hMgBmDmDuXzd8j0bxqWsdMj4D6BcGhAJ6bbtkPlNRDxufAfz8uTHg3aIfJB08Pgu4uPg5Kgd4JwBvuufjQlEAqu90wFyYBMtigP1+kckBmF7gAYhADBTg9NlLw0rii4CLi3SAj2AEJr22va0sfnmAyQLoxfNzZfE3BBDDXMv4dOEw8TcH6BNvaXpEsKws/nYAsAIT37C0qoq/BQCQ73vB5N3zKovPAEalAPEvS1eLquKzh7n+qDDAED9OxrddFcTnTqOjQoC0D6uhcvj4/HEa90IOYAXT4ldT/CG6r+UA6hW/zANNBqDSX/DbHlD17yduB0AfISiV1+YA6KpqDQD4a8ANAHTpV2pRpQHQWFSy8xYnZAPgwlJrBhDeVGcA4KKys0+J24JUAHRVtaYAdjqnAaBr1Tg/e2uW/FCPBo/FEpQaVgzgsJd8JvpVK3fd/WqDGsfH9csLAHPguvMZBaDfUVIX678PqAKCUttqrZae57c3vmudBwD0K1bu+u/XQ1B/W0qNa7xegSUIFxs4d0wAUet3SfqHr267XWdAt3u3XrCLjYsx97T1H1D8egPuut3uuMV/w3Lf9QfQlx+/3oD2GBPu1pADdBGBxK85oB0Q2muXA3Tv2pIAfMK43YqmsnQARGi3Wq01JbjyAdr3rRYlWOtxV1YAKgiD+NIC8NbQABrAVoD2XRxw35INEGxtBHDv/0wyQEC4C38sIQAT7sIf1vlxIBWAqtWqPQCNk7HEALLYjCUFdMPCBOkA3VjdjWUDjDkAG1YKAFommfzRAJIIEBKY4SMZICC0Y/ElA7DLp6yA1v8N0O5Gu7OEgGhiSwmgTzKUIBmgnbW5SQBQOACTv5ZnIQ5A3pIy8e9brZqfRhlA7C0p1/p1fh4gAO4tKdqcxb2hvoRWgc251g/1RTZn6QGK3ABFkRqgKFIDFEVqgCJbCZuzIidB3viEIHN8nyB3/KaaaqqppppqqqmmmmqqqaaakqX+A9vmtC4TuRZgAAAAAElFTkSuQmCC";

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

/***/ 6666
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
module.exports = "data:image/png;base64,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";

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
module.exports = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAMAAAADACAMAAABlApw1AAAAWlBMVEUAAACoDiF+ChluDBhGSEmSECByOCrMHDnADyZSBhAqKyw9BQxWKh8gISG/GjUXFxczEgmPFCg0BAooAwghCgQ6OzyIDh6zFy9ANzVSQ0BdNy58NCmgJjBHHBSTi5+CAAAAAXRSTlMAQObYZgAABFdJREFUeNrt28tym0AQhWExgGzARJZsZMdJ3v81AyMjcenTIKVSnK7qXmRjL/4vkDDMSLudj4+Pj4+Pj4/Pf5rndoznGybE9h8/rBIu+U/tmCTc8k0SxvnmCPN8UwQ53wwB55sg6Pn0hOV8asK6fFpCHqOeVk73u0nOBciTu65AkqcpGWAtoc8nBKwh3PIpAUuEYT4pQCOM82kBiDDNJwMkuU6Y56dnqofYGDAlCPlpmtM8zC6PpRwSxPwI4CDE0ucEEUB+iD9NAgMg0QlafiABaAQ1nweACWo+EwARpPwkD4EQIBPUfApAnqgENT+kHKsIjTC598f5KQlAI4j/dPt8CkARVIKan54IAKdKJWj51RsF4KQSwL0f899YAKdTkZ4RAeQXXT8RoIAEkF+d2ACIIOcTAYqqB4gEkE8EyENLKApEAPkRULE8yEIxmAkB5HeTEj2JQzokDP9TRfkFzdbE9xMXEdR8muW0QOhvJDWf6H0AXgU1n+qFZk6IC4y4aED5ZG9kU0L7eAh5XPOgfLZXygkhPqLjkgfl0wHGhLjIeLsChHxCwJAwAoj5lIAbYQAA+aSAnlD0gArl0wIGBDWfGHAlqPnUgNGuRDAJuO5KBLOAuCsRTAOS4AAHOMABDlj6sNbDAJp9occATBtb+f0Amo2tUxo0gppfkGyvawQtn+h8IIU3kpZPdcCBCCif8IRGJoB8yiMmkRDQEQ0NIG4+XHd0ZwR0whQBFcdzoCUMNqUnBHTC1AIqngfZeF99RAj6Ec2O5SOjkKCfMJGsRjWCfsJEs5zGBP2Eieh9AJ0x6SdMVC80M0J3QJPHRQM8YSJ7I5sQ4jIvrnngCRPdh/5GhMkJjZB/5vgmEDpjGgOE/OOOZWTCECAc0fDkT++jnnADSCdMdF9BAWdM4ISJ8js0IgHlc34JSLqRQD4Z4PnjAxBQ/pnru5TtV00AAeQfj3QAQAD5lACRAPJJAQIB5NMCZgSQzwYYCsYEkH8+7tgGEKzkQ4KdfECwlC8SbOULBGv5M4K9/Anhlp/vDM2v3xPAOX211L/b73tCn//+bgzQE/p8g4AL4XhMX7sxCegI55c/lgH7/YsDHPCvgHYc4AAHOMABDnCAAxzgAAc4wAEOcIBlQG0nv/wUAaWV/BIBytJGftn8lACfTclPyLr8LJMBWcZOyNppuj8QgJuQ3QYDeAlZthLASciyOwB8hCy7E3ARlKz5K68ACSGTBjzIBEHJmN80MqCmI2Sgv/n8kgH14NeugLLecNnQAMGN8A2I+eIFqA+Hbdc9C4QIUPM3BiwR2vyvuIwb/XiYvyHgUC8Tuvx2pj8c5G8KqBcJy/kbAuo4C4TF/MOW75orCMz5qwhzAFP+A4SSLP9OQjP4+2faZ1lJaPPrmjB/JSHm11s/vB4msOcvECzkKwQr+YBgKV8gWMufEgzmjwkm84cEo/n924Lh/P4qGM6/XAXT+T4+Pj4+Pj4+5PMXV0bKQ/j0pF0AAAAASUVORK5CYII=";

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

/***/ 5814
(module) {

"use strict";
module.exports = "{\"meta\":{\"format_version\":\"5.0\",\"model_format\":\"eme_entity\",\"box_uv\":false},\"name\":\"patchwork_traveller\",\"credit\":\"Markus Bordihn\",\"model_identifier\":\"patchwork_traveller\",\"visible_box\":[2,3,0],\"resolution\":{\"width\":32,\"height\":32},\"elements\":[{\"name\":\"torso\",\"box_uv\":false,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"allow_mirror_modeling\":true,\"from\":[-4,7,-2],\"to\":[4,16,2],\"autouv\":0,\"color\":1,\"origin\":[0,7,0],\"faces\":{\"north\":{\"uv\":[0,13,8,22],\"texture\":1},\"east\":{\"uv\":[10,13,14,22],\"texture\":1},\"south\":{\"uv\":[8,13,16,22],\"texture\":1},\"west\":{\"uv\":[9,13,13,22],\"texture\":1},\"up\":{\"uv\":[0,0,0,0],\"texture\":null},\"down\":{\"uv\":[0,0,0,0],\"texture\":null}},\"type\":\"cube\",\"uuid\":\"bacdfc69-0669-3261-8ae4-b4ba17cc6f3e\"},{\"name\":\"skirt\",\"box_uv\":false,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"allow_mirror_modeling\":true,\"from\":[-5,6,-3],\"to\":[5,9,3],\"autouv\":0,\"color\":1,\"origin\":[0,7,0],\"faces\":{\"north\":{\"uv\":[16,18,26,21],\"texture\":1},\"east\":{\"uv\":[24,10,30,13],\"texture\":1},\"south\":{\"uv\":[1,7,11,10],\"texture\":1},\"west\":{\"uv\":[26,18,32,21],\"texture\":1},\"up\":{\"uv\":[0,22,10,28],\"texture\":1},\"down\":{\"uv\":[10,22,20,28],\"texture\":1}},\"type\":\"cube\",\"uuid\":\"a873bf1a-0873-3766-8ebb-853afe4057e6\"},{\"name\":\"collar\",\"box_uv\":false,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"allow_mirror_modeling\":true,\"from\":[-5,15,-3],\"to\":[5,17,3],\"autouv\":0,\"color\":1,\"origin\":[0,7,0],\"faces\":{\"north\":{\"uv\":[6,28,16,30],\"texture\":1},\"east\":{\"uv\":[0,28,6,30],\"texture\":1},\"south\":{\"uv\":[2,0,12,2],\"texture\":1},\"west\":{\"uv\":[16,28,22,30],\"texture\":1},\"up\":{\"uv\":[20,22,30,28],\"texture\":1},\"down\":{\"uv\":[12,0,22,6],\"texture\":1}},\"type\":\"cube\",\"uuid\":\"e6b20488-7a7a-34fb-af29-5456cfd7ff2d\"},{\"name\":\"cape\",\"box_uv\":false,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"allow_mirror_modeling\":true,\"from\":[-6,3,2],\"to\":[6,16,3],\"autouv\":0,\"color\":3,\"origin\":[0,16,2.5],\"faces\":{\"north\":{\"uv\":[12,0,24,13],\"texture\":1},\"east\":{\"uv\":[0,0,1,13],\"texture\":1},\"south\":{\"uv\":[0,0,12,13],\"texture\":1},\"west\":{\"uv\":[0,0,1,13],\"texture\":1},\"up\":{\"uv\":[0,0,12,1],\"texture\":1},\"down\":{\"uv\":[12,0,24,1],\"texture\":1}},\"type\":\"cube\",\"uuid\":\"ba0e6251-c515-39ce-a337-b24b877ce337\"},{\"name\":\"head\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"allow_mirror_modeling\":true,\"from\":[-4,16,-4],\"to\":[4,24,4],\"autouv\":0,\"color\":4,\"origin\":[0,16,0],\"uv_offset\":[0,0],\"faces\":{\"north\":{\"uv\":[8,8,16,16],\"texture\":0},\"east\":{\"uv\":[0,8,8,16],\"texture\":0},\"south\":{\"uv\":[24,8,32,16],\"texture\":0},\"west\":{\"uv\":[16,8,24,16],\"texture\":0},\"up\":{\"uv\":[16,8,8,0],\"texture\":0},\"down\":{\"uv\":[24,0,16,8],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"f2c4ff24-b89d-3933-8558-6e2bdab4fd65\"},{\"name\":\"nose\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"allow_mirror_modeling\":true,\"from\":[-1,18,-5],\"to\":[1,20,-4],\"autouv\":0,\"color\":4,\"origin\":[0,16,0],\"uv_offset\":[13,25],\"faces\":{\"north\":{\"uv\":[14,26,16,28],\"texture\":0},\"east\":{\"uv\":[13,26,14,28],\"texture\":0},\"south\":{\"uv\":[0,0,0,0],\"texture\":null},\"west\":{\"uv\":[16,26,17,28],\"texture\":0},\"up\":{\"uv\":[16,26,14,25],\"texture\":0},\"down\":{\"uv\":[18,25,16,26],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"a9d35f95-3812-33f7-b5f8-2430da0a3f40\"},{\"name\":\"sleeve_left\",\"box_uv\":false,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"allow_mirror_modeling\":true,\"from\":[-8,11,-2],\"to\":[-4,16,2],\"autouv\":0,\"color\":6,\"origin\":[-6,15,0],\"faces\":{\"north\":{\"uv\":[28,0,32,5],\"texture\":1},\"east\":{\"uv\":[24,0,28,5],\"texture\":1},\"south\":{\"uv\":[28,5,32,10],\"texture\":1},\"west\":{\"uv\":[24,5,28,10],\"texture\":1},\"up\":{\"uv\":[28,13,32,17],\"texture\":1},\"down\":{\"uv\":[22,28,26,32],\"texture\":1}},\"type\":\"cube\",\"uuid\":\"ce5baa6a-c3c7-3e02-a5a4-96d7fde0a936\"},{\"name\":\"forearm_left\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"allow_mirror_modeling\":true,\"from\":[-7.5,6,-1.5],\"to\":[-4.5,11,1.5],\"autouv\":0,\"color\":6,\"origin\":[-6,15,0],\"uv_offset\":[0,24],\"faces\":{\"north\":{\"uv\":[3,27,6,32],\"texture\":0},\"east\":{\"uv\":[0,27,3,32],\"texture\":0},\"south\":{\"uv\":[9,27,12,32],\"texture\":0},\"west\":{\"uv\":[6,27,9,32],\"texture\":0},\"up\":{\"uv\":[0,0,0,0],\"texture\":null},\"down\":{\"uv\":[9,24,6,27],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"8a5199b7-c72b-3772-b2ba-c5ba4b86118e\"},{\"name\":\"sleeve_right\",\"box_uv\":false,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"allow_mirror_modeling\":true,\"from\":[4,11,-2],\"to\":[8,16,2],\"autouv\":0,\"color\":0,\"origin\":[6,15,0],\"faces\":{\"north\":{\"uv\":[20,13,24,18],\"texture\":1},\"east\":{\"uv\":[16,13,20,18],\"texture\":1},\"south\":{\"uv\":[24,13,28,18],\"texture\":1},\"west\":{\"uv\":[24,0,28,5],\"texture\":1},\"up\":{\"uv\":[28,13,32,17],\"texture\":1},\"down\":{\"uv\":[22,28,26,32],\"texture\":1}},\"type\":\"cube\",\"uuid\":\"f8064143-f53c-3c1a-876b-0497623da840\"},{\"name\":\"forearm_right\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"allow_mirror_modeling\":true,\"from\":[4.5,6,-1.5],\"to\":[7.5,11,1.5],\"autouv\":0,\"color\":0,\"mirror_uv\":true,\"origin\":[6,15,0],\"uv_offset\":[0,24],\"faces\":{\"north\":{\"texture\":0},\"east\":{\"texture\":0},\"south\":{\"texture\":0},\"west\":{\"texture\":0},\"up\":{\"texture\":null},\"down\":{\"texture\":0}},\"type\":\"cube\",\"uuid\":\"8b92145c-dbad-3aec-a3b1-730249eadcf0\"},{\"name\":\"leg_left\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"allow_mirror_modeling\":true,\"from\":[-4,3,-2],\"to\":[-1,7,2],\"autouv\":0,\"color\":1,\"origin\":[-2.5,7,0],\"uv_offset\":[0,16],\"faces\":{\"north\":{\"uv\":[4,20,7,24],\"texture\":0},\"east\":{\"uv\":[0,20,4,24],\"texture\":0},\"south\":{\"uv\":[11,20,14,24],\"texture\":0},\"west\":{\"uv\":[7,20,11,24],\"texture\":0},\"up\":{\"uv\":[7,20,4,16],\"texture\":0},\"down\":{\"uv\":[0,0,0,0],\"texture\":null}},\"type\":\"cube\",\"uuid\":\"ce9480fa-32f9-3368-8ca2-5fac3d8b65d4\"},{\"name\":\"leg_right\",\"box_uv\":true,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"allow_mirror_modeling\":true,\"from\":[1,3,-2],\"to\":[4,7,2],\"autouv\":0,\"color\":2,\"origin\":[2.5,7,0],\"uv_offset\":[14,16],\"faces\":{\"north\":{\"uv\":[18,20,21,24],\"texture\":0},\"east\":{\"uv\":[14,20,18,24],\"texture\":0},\"south\":{\"uv\":[25,20,28,24],\"texture\":0},\"west\":{\"uv\":[21,20,25,24],\"texture\":0},\"up\":{\"uv\":[21,20,18,16],\"texture\":0},\"down\":{\"uv\":[0,0,0,0],\"texture\":null}},\"type\":\"cube\",\"uuid\":\"8ac3dc38-a5be-3b7d-9b30-8a237616a8f9\"}],\"groups\":[{\"name\":\"root\",\"uuid\":\"8573f021-c8f4-3662-b40e-0cf615963f18\",\"origin\":[0,0,0],\"rotation\":[0,0,0],\"export\":true,\"color\":0},{\"name\":\"body\",\"uuid\":\"a66d4036-33a3-3a0c-a8d0-46fd07d668c4\",\"origin\":[0,7,0],\"rotation\":[0,0,0],\"export\":true,\"color\":1},{\"name\":\"cape\",\"uuid\":\"ee942433-f2b6-37c5-a154-b68680efc1e1\",\"origin\":[0,16,2.5],\"rotation\":[0,0,0],\"export\":true,\"color\":3},{\"name\":\"head\",\"uuid\":\"cbc5299c-d880-3368-a5ca-233084cf521b\",\"origin\":[0,16,0],\"rotation\":[0,0,0],\"export\":true,\"color\":4},{\"name\":\"left_arm\",\"uuid\":\"3a52a847-beb9-31bf-80ca-89b63979f78b\",\"origin\":[-6,15,0],\"rotation\":[0,0,0],\"export\":true,\"color\":6},{\"name\":\"right_arm\",\"uuid\":\"70f572ea-6dfb-3a08-bcdb-f14cbf4aace7\",\"origin\":[6,15,0],\"rotation\":[0,0,0],\"export\":true,\"color\":0},{\"name\":\"left_leg\",\"uuid\":\"52ae16a0-d43c-3288-90a0-508610995fa5\",\"origin\":[-2.5,7,0],\"rotation\":[0,0,0],\"export\":true,\"color\":1},{\"name\":\"right_leg\",\"uuid\":\"151c70f8-e1f9-31bb-9ed9-20e969bb72c5\",\"origin\":[2.5,7,0],\"rotation\":[0,0,0],\"export\":true,\"color\":2}],\"outliner\":[{\"uuid\":\"8573f021-c8f4-3662-b40e-0cf615963f18\",\"children\":[{\"uuid\":\"a66d4036-33a3-3a0c-a8d0-46fd07d668c4\",\"children\":[\"bacdfc69-0669-3261-8ae4-b4ba17cc6f3e\",\"a873bf1a-0873-3766-8ebb-853afe4057e6\",\"e6b20488-7a7a-34fb-af29-5456cfd7ff2d\",{\"uuid\":\"ee942433-f2b6-37c5-a154-b68680efc1e1\",\"children\":[\"ba0e6251-c515-39ce-a337-b24b877ce337\"]}]},{\"uuid\":\"cbc5299c-d880-3368-a5ca-233084cf521b\",\"children\":[\"f2c4ff24-b89d-3933-8558-6e2bdab4fd65\",\"a9d35f95-3812-33f7-b5f8-2430da0a3f40\"]},{\"uuid\":\"3a52a847-beb9-31bf-80ca-89b63979f78b\",\"children\":[\"ce5baa6a-c3c7-3e02-a5a4-96d7fde0a936\",\"8a5199b7-c72b-3772-b2ba-c5ba4b86118e\"]},{\"uuid\":\"70f572ea-6dfb-3a08-bcdb-f14cbf4aace7\",\"children\":[\"f8064143-f53c-3c1a-876b-0497623da840\",\"8b92145c-dbad-3aec-a3b1-730249eadcf0\"]},{\"uuid\":\"52ae16a0-d43c-3288-90a0-508610995fa5\",\"children\":[\"ce9480fa-32f9-3368-8ca2-5fac3d8b65d4\"]},{\"uuid\":\"151c70f8-e1f9-31bb-9ed9-20e969bb72c5\",\"children\":[\"8ac3dc38-a5be-3b7d-9b30-8a237616a8f9\"]}]}],\"textures\":[{\"name\":\"patchwork_traveller_skin.png\",\"relative_path\":\"../../textures/entity/patchwork_traveller_skin.png\",\"folder\":\"entity\",\"namespace\":\"\",\"id\":\"0\",\"width\":32,\"height\":32,\"uv_width\":32,\"uv_height\":32,\"file_format\":\"png\",\"render_mode\":\"default\",\"render_sides\":\"auto\",\"wrap_mode\":\"limited\",\"internal\":true,\"saved\":true,\"uuid\":\"7392cb44-c859-3ac3-8150-60402beeab6b\",\"source\":\"data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAABZ0lEQVR4XsWWvU0DQRCFrw5SCMhICCwXQIggcu6YGAmJCgiogBwKoAQCeoCQPtYaSyONv52ZY3et85Oe5Juf957P9q2naQab1XnJ+La9SUm9ZqjR0/3VnicNQPNFA0SkIUm9ZtBQaO8GDUnqNcMzP2kAkoYk9ZpBQ5KGJPUqUHBpHgTg5ztXj+jNRhrVHfCGhF8v24qc0f1Iw6tPq4uzqii0Rn+/30XmousojMxE+tp3A8iXh+92jrJDnX8H4NAxAqiup2/7VYDInD8v9hmiOYAOWfHMzOtrAJozhK3xsTCtry+Lkr0MvXsVeoV69yr0CvXuVegV6t07WFyC9J82d+tyDD4+3O7JOkn/KoCkzK6jmgbwerZG/6EAelu9XlSjfwj71GNvEcwF+Hl/LsJsZghZAHnsagB5zX4TPj9eSwtlh2cCNZsgovIHwzKrcX8YmZlX4/4w7HFqP9eI3B9Gdt4LeeZzfxQ7meHFBTmyejYAAAAASUVORK5CYII=\"},{\"name\":\"patchwork_traveller_coat.png\",\"relative_path\":\"../../textures/entity/patchwork_traveller_coat.png\",\"folder\":\"entity\",\"namespace\":\"\",\"id\":\"1\",\"width\":32,\"height\":32,\"uv_width\":32,\"uv_height\":32,\"file_format\":\"png\",\"render_mode\":\"default\",\"render_sides\":\"auto\",\"wrap_mode\":\"limited\",\"internal\":true,\"saved\":true,\"uuid\":\"db56ecb2-b19b-3871-956e-39e814c15a88\",\"source\":\"data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAABbUlEQVR4Xu2WMW7CQBBFfZIUKSEFTVqC0qVLldIHoEnPERBVDkKdS+QAOU2isfKt8dtZvIuxRCRWesL27Mw8zK5xs39e/dTQLu+r2Ly9J7S7Q4cdN1b02K6TRjnYYAw2J0UCVuhSAsvH1+5T9a5DgE3IFIH99iHh8+OpZ3YB3gFSJGDoZ1LhUhk2JLMLKP/765g0t/UQCthk41wBzisS8PhFwljUhPjYoFawIMNtOEj4KzYmkIutF3c925dVT6MRCQwsJwr42z1YfBos4vExFiZnC1hgClxYhv+zIYqJRhcjU/smPjnXkOSaKxYKKElb0I5LBXwO5zMnFGCSjksFoka564mA36dswmSeG/xzGd33HBTwt5MNeW74vW2oFq97/LOhE5CdbxLdPp7n0Dw+zhk3wjXgYYzzI6oE2LAW/qTVg/Y52DiHPdZLuAncBK5HgO8AnMh49N4QMvYI1vAvESXYXMmdzC0VmGv8G4Ff+SkI92uvJmQAAAAASUVORK5CYII=\"}],\"animations\":[{\"uuid\":\"c63dbdcb-ab3b-3618-a36a-a0bdc714b524\",\"name\":\"idle\",\"loop\":\"loop\",\"override\":false,\"length\":2,\"snapping\":24,\"selected\":false,\"anim_time_update\":\"\",\"blend_weight\":\"\",\"start_delay\":\"\",\"loop_delay\":\"\",\"animators\":{\"cbc5299c-d880-3368-a5ca-233084cf521b\":{\"name\":\"head\",\"type\":\"bone\",\"rotation_global\":false,\"quaternion_interpolation\":false,\"keyframes\":[{\"channel\":\"rotation\",\"data_points\":[{\"x\":0,\"y\":0,\"z\":0}],\"uuid\":\"f6f387d6-beb0-3fb7-8c4e-9de5270ffed1\",\"time\":0,\"color\":-1,\"interpolation\":\"linear\"},{\"channel\":\"rotation\",\"data_points\":[{\"x\":0,\"y\":5,\"z\":0}],\"uuid\":\"a7c882bc-72e6-32da-b863-4ed17144eb09\",\"time\":0.5,\"color\":-1,\"interpolation\":\"linear\"},{\"channel\":\"rotation\",\"data_points\":[{\"x\":0,\"y\":-5,\"z\":0}],\"uuid\":\"18754858-632a-3737-9d3e-4eca1b546ebc\",\"time\":1.5,\"color\":-1,\"interpolation\":\"linear\"},{\"channel\":\"rotation\",\"data_points\":[{\"x\":0,\"y\":0,\"z\":0}],\"uuid\":\"73a10aad-ac02-3c12-845f-1fdbb1641382\",\"time\":2,\"color\":-1,\"interpolation\":\"linear\"}]},\"a33caab5-4526-3662-91b3-1c9a256f57b6\":{\"name\":\"lamp\",\"type\":\"bone\",\"rotation_global\":false,\"quaternion_interpolation\":false,\"keyframes\":[{\"channel\":\"rotation\",\"data_points\":[{\"x\":0,\"y\":0,\"z\":0}],\"uuid\":\"8b412f41-152d-3b55-93bc-0f3df85116fb\",\"time\":0,\"color\":-1,\"interpolation\":\"linear\"},{\"channel\":\"rotation\",\"data_points\":[{\"x\":0,\"y\":0,\"z\":5}],\"uuid\":\"ca136ab5-3036-38a2-bf09-2b53ad5ba02d\",\"time\":0.5,\"color\":-1,\"interpolation\":\"linear\"},{\"channel\":\"rotation\",\"data_points\":[{\"x\":0,\"y\":0,\"z\":-5}],\"uuid\":\"b97b528d-bd53-30dc-aa5d-13eeb4b3426b\",\"time\":1.5,\"color\":-1,\"interpolation\":\"linear\"},{\"channel\":\"rotation\",\"data_points\":[{\"x\":0,\"y\":0,\"z\":0}],\"uuid\":\"f190d7ed-2681-3817-a0a8-7d62fcd5f9e9\",\"time\":2,\"color\":-1,\"interpolation\":\"linear\"}]},\"ee942433-f2b6-37c5-a154-b68680efc1e1\":{\"name\":\"cape\",\"type\":\"bone\",\"rotation_global\":false,\"quaternion_interpolation\":false,\"keyframes\":[{\"channel\":\"rotation\",\"data_points\":[{\"x\":0,\"y\":0,\"z\":0}],\"uuid\":\"da610909-8e7f-3d68-beb1-59be0fed0a01\",\"time\":0,\"color\":-1,\"interpolation\":\"linear\"},{\"channel\":\"rotation\",\"data_points\":[{\"x\":3,\"y\":0,\"z\":0}],\"uuid\":\"5880d03c-22b5-345b-8416-54e0151c46e3\",\"time\":1,\"color\":-1,\"interpolation\":\"linear\"},{\"channel\":\"rotation\",\"data_points\":[{\"x\":0,\"y\":0,\"z\":0}],\"uuid\":\"2a531005-4596-3b05-9781-8cfbc56d5472\",\"time\":2,\"color\":-1,\"interpolation\":\"linear\"}]}}},{\"uuid\":\"71ea8f78-82a9-3cbf-8a7b-5bf7cd6c6683\",\"name\":\"walk\",\"loop\":\"loop\",\"override\":false,\"length\":1,\"snapping\":24,\"selected\":false,\"anim_time_update\":\"\",\"blend_weight\":\"\",\"start_delay\":\"\",\"loop_delay\":\"\",\"animators\":{\"52ae16a0-d43c-3288-90a0-508610995fa5\":{\"name\":\"left_leg\",\"type\":\"bone\",\"rotation_global\":false,\"quaternion_interpolation\":false,\"keyframes\":[{\"channel\":\"rotation\",\"data_points\":[{\"x\":-25,\"y\":0,\"z\":0}],\"uuid\":\"a0741b26-733b-3555-9610-e2af7844489b\",\"time\":0,\"color\":-1,\"interpolation\":\"linear\"},{\"channel\":\"rotation\",\"data_points\":[{\"x\":25,\"y\":0,\"z\":0}],\"uuid\":\"306bad0b-c09a-3a21-bafa-b764ba37cc06\",\"time\":0.5,\"color\":-1,\"interpolation\":\"linear\"},{\"channel\":\"rotation\",\"data_points\":[{\"x\":-25,\"y\":0,\"z\":0}],\"uuid\":\"569f8b79-18db-3135-a1f5-99594d211678\",\"time\":1,\"color\":-1,\"interpolation\":\"linear\"}]},\"151c70f8-e1f9-31bb-9ed9-20e969bb72c5\":{\"name\":\"right_leg\",\"type\":\"bone\",\"rotation_global\":false,\"quaternion_interpolation\":false,\"keyframes\":[{\"channel\":\"rotation\",\"data_points\":[{\"x\":25,\"y\":0,\"z\":0}],\"uuid\":\"430bfcca-a107-3cdf-bcb0-fef22ac09c06\",\"time\":0,\"color\":-1,\"interpolation\":\"linear\"},{\"channel\":\"rotation\",\"data_points\":[{\"x\":-25,\"y\":0,\"z\":0}],\"uuid\":\"54d7543b-76e8-3fc3-a006-bfe22aae53e9\",\"time\":0.5,\"color\":-1,\"interpolation\":\"linear\"},{\"channel\":\"rotation\",\"data_points\":[{\"x\":25,\"y\":0,\"z\":0}],\"uuid\":\"56e3ab41-5d46-3e7a-a6e6-a94309b564ea\",\"time\":1,\"color\":-1,\"interpolation\":\"linear\"}]},\"3a52a847-beb9-31bf-80ca-89b63979f78b\":{\"name\":\"left_arm\",\"type\":\"bone\",\"rotation_global\":false,\"quaternion_interpolation\":false,\"keyframes\":[{\"channel\":\"rotation\",\"data_points\":[{\"x\":15,\"y\":0,\"z\":0}],\"uuid\":\"ae56f524-f04c-3bed-a1a4-a1984b0988b2\",\"time\":0,\"color\":-1,\"interpolation\":\"linear\"},{\"channel\":\"rotation\",\"data_points\":[{\"x\":-15,\"y\":0,\"z\":0}],\"uuid\":\"c42f3ca4-e48f-30a7-a628-d5029ec474a7\",\"time\":0.5,\"color\":-1,\"interpolation\":\"linear\"},{\"channel\":\"rotation\",\"data_points\":[{\"x\":15,\"y\":0,\"z\":0}],\"uuid\":\"9f091989-85fb-36a9-b79c-7c0a0aa8b94b\",\"time\":1,\"color\":-1,\"interpolation\":\"linear\"}]},\"70f572ea-6dfb-3a08-bcdb-f14cbf4aace7\":{\"name\":\"right_arm\",\"type\":\"bone\",\"rotation_global\":false,\"quaternion_interpolation\":false,\"keyframes\":[{\"channel\":\"rotation\",\"data_points\":[{\"x\":-25,\"y\":0,\"z\":0}],\"uuid\":\"edde33bc-dd27-3c00-a142-f3283b080278\",\"time\":0,\"color\":-1,\"interpolation\":\"linear\"},{\"channel\":\"rotation\",\"data_points\":[{\"x\":25,\"y\":0,\"z\":0}],\"uuid\":\"6015c117-6376-3c8d-8e20-888fcc81369c\",\"time\":0.5,\"color\":-1,\"interpolation\":\"linear\"},{\"channel\":\"rotation\",\"data_points\":[{\"x\":-25,\"y\":0,\"z\":0}],\"uuid\":\"f5900f8a-fd18-3eef-bd70-0c6e93f99dc7\",\"time\":1,\"color\":-1,\"interpolation\":\"linear\"}]},\"a33caab5-4526-3662-91b3-1c9a256f57b6\":{\"name\":\"lamp\",\"type\":\"bone\",\"rotation_global\":false,\"quaternion_interpolation\":false,\"keyframes\":[{\"channel\":\"rotation\",\"data_points\":[{\"x\":-10,\"y\":0,\"z\":0}],\"uuid\":\"0514e0ce-2331-3928-b449-4b4bc9c5f565\",\"time\":0,\"color\":-1,\"interpolation\":\"linear\"},{\"channel\":\"rotation\",\"data_points\":[{\"x\":10,\"y\":0,\"z\":0}],\"uuid\":\"497adb5e-bf03-3a77-bbf8-256dc03eaad0\",\"time\":0.5,\"color\":-1,\"interpolation\":\"linear\"},{\"channel\":\"rotation\",\"data_points\":[{\"x\":-10,\"y\":0,\"z\":0}],\"uuid\":\"e442b2e5-6c79-3945-a4f7-9fa06150df79\",\"time\":1,\"color\":-1,\"interpolation\":\"linear\"}]},\"ee942433-f2b6-37c5-a154-b68680efc1e1\":{\"name\":\"cape\",\"type\":\"bone\",\"rotation_global\":false,\"quaternion_interpolation\":false,\"keyframes\":[{\"channel\":\"rotation\",\"data_points\":[{\"x\":6,\"y\":0,\"z\":0}],\"uuid\":\"d9b5bd25-9d3f-3cf2-9819-9e27da49272b\",\"time\":0,\"color\":-1,\"interpolation\":\"linear\"},{\"channel\":\"rotation\",\"data_points\":[{\"x\":10,\"y\":0,\"z\":0}],\"uuid\":\"26c6c258-6f18-39f7-b6b7-171c2f5a7b0b\",\"time\":0.25,\"color\":-1,\"interpolation\":\"linear\"},{\"channel\":\"rotation\",\"data_points\":[{\"x\":6,\"y\":0,\"z\":0}],\"uuid\":\"53829dae-f422-3b5f-a330-597be126eaa9\",\"time\":0.5,\"color\":-1,\"interpolation\":\"linear\"},{\"channel\":\"rotation\",\"data_points\":[{\"x\":10,\"y\":0,\"z\":0}],\"uuid\":\"ef8eced9-2e26-3453-9b5c-4f446ff7e6cf\",\"time\":0.75,\"color\":-1,\"interpolation\":\"linear\"},{\"channel\":\"rotation\",\"data_points\":[{\"x\":6,\"y\":0,\"z\":0}],\"uuid\":\"dea04e58-d413-305d-9329-da5ec8c65f72\",\"time\":1,\"color\":-1,\"interpolation\":\"linear\"}]},\"0f40f217-3bb3-3180-a05c-744894c189ab\":{\"name\":\"bag\",\"type\":\"bone\",\"rotation_global\":false,\"quaternion_interpolation\":false,\"keyframes\":[{\"channel\":\"position\",\"data_points\":[{\"x\":0,\"y\":0,\"z\":0}],\"uuid\":\"359b1257-06c5-382f-9e68-38907a725cbb\",\"time\":0,\"color\":-1,\"interpolation\":\"linear\"},{\"channel\":\"position\",\"data_points\":[{\"x\":0,\"y\":0.5,\"z\":0}],\"uuid\":\"cee2c696-19f0-3ec3-9ada-beb45699261f\",\"time\":0.25,\"color\":-1,\"interpolation\":\"linear\"},{\"channel\":\"position\",\"data_points\":[{\"x\":0,\"y\":0,\"z\":0}],\"uuid\":\"545f7769-7f51-3376-85bc-3bb3fcc6bffb\",\"time\":0.5,\"color\":-1,\"interpolation\":\"linear\"},{\"channel\":\"position\",\"data_points\":[{\"x\":0,\"y\":0.5,\"z\":0}],\"uuid\":\"b943325f-3dd9-3859-ba07-94c78d3a91c6\",\"time\":0.75,\"color\":-1,\"interpolation\":\"linear\"},{\"channel\":\"position\",\"data_points\":[{\"x\":0,\"y\":0,\"z\":0}],\"uuid\":\"0f124588-67b9-3f7f-8b05-2166a841bb95\",\"time\":1,\"color\":-1,\"interpolation\":\"linear\"}]}}}],\"emeLinkedModels\":{\"addOns\":[\"patchwork_traveller_gear.bbmodel\"]}}";

/***/ },

/***/ 7346
(module) {

"use strict";
module.exports = "{\"meta\":{\"format_version\":\"5.0\",\"model_format\":\"eme_entity\",\"box_uv\":false},\"name\":\"patchwork_traveller_gear\",\"credit\":\"Markus Bordihn\",\"model_identifier\":\"patchwork_traveller_gear\",\"visible_box\":[2,3,0],\"resolution\":{\"width\":32,\"height\":32},\"elements\":[{\"name\":\"satchel\",\"box_uv\":false,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"allow_mirror_modeling\":true,\"from\":[-3,8,3],\"to\":[3,13,6],\"autouv\":0,\"color\":2,\"origin\":[0,13,3],\"faces\":{\"north\":{\"uv\":[12,0,24,10],\"texture\":0},\"east\":{\"uv\":[24,0,30,10],\"texture\":0},\"south\":{\"uv\":[0,0,12,10],\"texture\":0},\"west\":{\"uv\":[24,0,30,10],\"texture\":0},\"up\":{\"uv\":[12,10,24,16],\"rotation\":180,\"texture\":0},\"down\":{\"uv\":[12,0,24,6],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"2013ceaa-2513-3b3b-92fc-626037cf8e85\"},{\"name\":\"pouch\",\"box_uv\":false,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"allow_mirror_modeling\":true,\"from\":[1,6,-4],\"to\":[4,9,-3],\"autouv\":0,\"color\":2,\"origin\":[0,13,3],\"faces\":{\"north\":{\"uv\":[16,26,22,32],\"texture\":0},\"east\":{\"uv\":[12,0,14,6],\"texture\":0},\"south\":{\"uv\":[12,0,18,6],\"texture\":0},\"west\":{\"uv\":[12,0,14,6],\"texture\":0},\"up\":{\"uv\":[16,26,22,28],\"texture\":0},\"down\":{\"uv\":[12,0,18,2],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"8faa2e27-948a-37d8-a216-9e7f9c182b07\"},{\"name\":\"bedroll\",\"box_uv\":false,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"allow_mirror_modeling\":true,\"from\":[-4,13,3],\"to\":[4,15,5],\"autouv\":0,\"color\":2,\"rotation\":[0,0,-10],\"origin\":[0,14,4],\"faces\":{\"north\":{\"uv\":[0,24,16,28],\"texture\":0},\"east\":{\"uv\":[28,16,32,20],\"texture\":0},\"south\":{\"uv\":[12,16,28,20],\"texture\":0},\"west\":{\"uv\":[28,16,32,20],\"texture\":0},\"up\":{\"uv\":[0,20,16,24],\"texture\":0},\"down\":{\"uv\":[0,24,16,28],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"1a3201a0-9b6c-3910-ad5c-1aef862e527f\"},{\"name\":\"brim\",\"box_uv\":false,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"allow_mirror_modeling\":true,\"from\":[-5,24,-5],\"to\":[5,25,5],\"autouv\":0,\"color\":5,\"origin\":[0,24,0],\"faces\":{\"north\":{\"uv\":[0,20,20,21],\"texture\":1},\"east\":{\"uv\":[0,21,20,22],\"texture\":1},\"south\":{\"uv\":[0,22,20,23],\"texture\":1},\"west\":{\"uv\":[0,23,20,24],\"texture\":1},\"up\":{\"uv\":[0,0,20,10],\"texture\":1},\"down\":{\"uv\":[0,10,20,20],\"texture\":1}},\"type\":\"cube\",\"uuid\":\"a3e2c390-cb2c-3c89-9ff3-2c9b60c838ab\"},{\"name\":\"crown\",\"box_uv\":false,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"allow_mirror_modeling\":true,\"from\":[-3,25,-3],\"to\":[3,29,3],\"autouv\":0,\"color\":5,\"origin\":[0,24,0],\"faces\":{\"north\":{\"uv\":[20,10,32,14],\"texture\":1},\"east\":{\"uv\":[20,14,32,18],\"texture\":1},\"south\":{\"uv\":[20,18,32,22],\"texture\":1},\"west\":{\"uv\":[20,22,32,26],\"texture\":1},\"up\":{\"uv\":[20,0,32,6],\"rotation\":90,\"texture\":1},\"down\":{\"uv\":[0,0,0,0],\"texture\":null}},\"type\":\"cube\",\"uuid\":\"75532743-7569-3e3f-baa0-e50f02f6cb5d\"},{\"name\":\"tip\",\"box_uv\":false,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"allow_mirror_modeling\":true,\"from\":[-2,28,-2],\"to\":[2,31,2],\"autouv\":0,\"color\":5,\"rotation\":[0,0,15],\"origin\":[0,28,0],\"faces\":{\"north\":{\"uv\":[0,29,8,32],\"texture\":1},\"east\":{\"uv\":[8,29,16,32],\"texture\":1},\"south\":{\"uv\":[16,29,24,32],\"texture\":1},\"west\":{\"uv\":[24,29,32,32],\"texture\":1},\"up\":{\"uv\":[20,6,28,10],\"texture\":1},\"down\":{\"uv\":[0,0,0,0],\"texture\":null}},\"type\":\"cube\",\"uuid\":\"34474706-e2bd-381b-81f3-2b0303d8a745\"},{\"name\":\"lamp_cage\",\"box_uv\":false,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"allow_mirror_modeling\":true,\"from\":[-9,0,-2],\"to\":[-5,4,2],\"autouv\":0,\"color\":7,\"origin\":[-7,6,0],\"faces\":{\"north\":{\"uv\":[0,0,8,8],\"texture\":2},\"east\":{\"uv\":[8,0,16,8],\"texture\":2},\"south\":{\"uv\":[16,0,24,8],\"texture\":2},\"west\":{\"uv\":[24,0,32,8],\"texture\":2},\"up\":{\"uv\":[0,8,8,16],\"texture\":2},\"down\":{\"uv\":[8,8,16,16],\"texture\":2}},\"type\":\"cube\",\"uuid\":\"bd9c5d50-85ff-38a2-abcc-b422aec86348\"},{\"name\":\"lamp_flame\",\"box_uv\":false,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"allow_mirror_modeling\":true,\"from\":[-8,1,-1],\"to\":[-6,3,1],\"autouv\":0,\"color\":7,\"origin\":[-7,6,0],\"faces\":{\"north\":{\"uv\":[16,8,20,12],\"texture\":2},\"east\":{\"uv\":[20,8,24,12],\"texture\":2},\"south\":{\"uv\":[24,8,28,12],\"texture\":2},\"west\":{\"uv\":[28,8,32,12],\"texture\":2},\"up\":{\"uv\":[16,12,20,16],\"texture\":2},\"down\":{\"uv\":[20,12,24,16],\"texture\":2}},\"type\":\"cube\",\"uuid\":\"79330950-135f-3542-ba57-026c1b3a745c\"},{\"name\":\"lamp_roof\",\"box_uv\":false,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"allow_mirror_modeling\":true,\"from\":[-10,4,-3],\"to\":[-4,5,3],\"autouv\":0,\"color\":7,\"origin\":[-7,6,0],\"faces\":{\"north\":{\"uv\":[0,16,12,18],\"texture\":2},\"east\":{\"uv\":[12,16,24,18],\"texture\":2},\"south\":{\"uv\":[0,18,12,20],\"texture\":2},\"west\":{\"uv\":[12,18,24,20],\"texture\":2},\"up\":{\"uv\":[0,20,12,32],\"texture\":2},\"down\":{\"uv\":[12,20,24,32],\"texture\":2}},\"type\":\"cube\",\"uuid\":\"616020e3-eb1c-3749-915b-4469c6a8e325\"},{\"name\":\"lamp_handle\",\"box_uv\":false,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"allow_mirror_modeling\":true,\"from\":[-7.5,5,-0.5],\"to\":[-6.5,6,0.5],\"autouv\":0,\"color\":7,\"origin\":[-7,6,0],\"faces\":{\"north\":{\"uv\":[24,12,26,14],\"texture\":2},\"east\":{\"uv\":[26,12,28,14],\"texture\":2},\"south\":{\"uv\":[28,12,30,14],\"texture\":2},\"west\":{\"uv\":[30,12,32,14],\"texture\":2},\"up\":{\"uv\":[0,0,0,0],\"texture\":null},\"down\":{\"uv\":[0,0,0,0],\"texture\":null}},\"type\":\"cube\",\"uuid\":\"32f53317-f7d5-3364-80f4-730fd9a3088f\"},{\"name\":\"boot_left\",\"box_uv\":false,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"allow_mirror_modeling\":true,\"from\":[-4,0,-3],\"to\":[-1,3,2],\"autouv\":0,\"color\":1,\"origin\":[-2.5,7,0],\"faces\":{\"north\":{\"uv\":[24,10,30,16],\"texture\":0},\"east\":{\"uv\":[16,20,26,26],\"texture\":0},\"south\":{\"uv\":[26,20,32,26],\"texture\":0},\"west\":{\"uv\":[22,26,32,32],\"texture\":0},\"up\":{\"uv\":[0,10,6,20],\"texture\":0},\"down\":{\"uv\":[6,10,12,20],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"205bc80a-bff5-3c92-bd38-c9358a9bf00a\"},{\"name\":\"boot_right\",\"box_uv\":false,\"render_order\":\"default\",\"locked\":false,\"export\":true,\"allow_mirror_modeling\":true,\"from\":[1,0,-3],\"to\":[4,3,2],\"autouv\":0,\"color\":2,\"origin\":[2.5,7,0],\"faces\":{\"north\":{\"uv\":[24,10,30,16],\"texture\":0},\"east\":{\"uv\":[16,20,26,26],\"texture\":0},\"south\":{\"uv\":[26,20,32,26],\"texture\":0},\"west\":{\"uv\":[22,26,32,32],\"texture\":0},\"up\":{\"uv\":[0,10,6,20],\"texture\":0},\"down\":{\"uv\":[6,10,12,20],\"texture\":0}},\"type\":\"cube\",\"uuid\":\"8f5bf924-f501-361f-8d2a-baba5d2a101a\"}],\"groups\":[{\"name\":\"root\",\"uuid\":\"8573f021-c8f4-3662-b40e-0cf615963f18\",\"origin\":[0,0,0],\"rotation\":[0,0,0],\"export\":true,\"color\":0},{\"name\":\"body\",\"uuid\":\"a66d4036-33a3-3a0c-a8d0-46fd07d668c4\",\"origin\":[0,7,0],\"rotation\":[0,0,0],\"export\":true,\"color\":1},{\"name\":\"bag\",\"uuid\":\"0f40f217-3bb3-3180-a05c-744894c189ab\",\"origin\":[0,13,3],\"rotation\":[0,0,0],\"export\":true,\"color\":2},{\"name\":\"head\",\"uuid\":\"cbc5299c-d880-3368-a5ca-233084cf521b\",\"origin\":[0,16,0],\"rotation\":[0,0,0],\"export\":true,\"color\":4},{\"name\":\"hat\",\"uuid\":\"c209c375-9c94-35f4-bf6a-424a096d1494\",\"origin\":[0,24,0],\"rotation\":[0,0,0],\"export\":true,\"color\":5},{\"name\":\"left_arm\",\"uuid\":\"3a52a847-beb9-31bf-80ca-89b63979f78b\",\"origin\":[-6,15,0],\"rotation\":[0,0,0],\"export\":true,\"color\":6},{\"name\":\"lamp\",\"uuid\":\"a33caab5-4526-3662-91b3-1c9a256f57b6\",\"origin\":[-7,6,0],\"rotation\":[0,0,0],\"export\":true,\"color\":7},{\"name\":\"left_leg\",\"uuid\":\"52ae16a0-d43c-3288-90a0-508610995fa5\",\"origin\":[-2.5,7,0],\"rotation\":[0,0,0],\"export\":true,\"color\":1},{\"name\":\"right_leg\",\"uuid\":\"151c70f8-e1f9-31bb-9ed9-20e969bb72c5\",\"origin\":[2.5,7,0],\"rotation\":[0,0,0],\"export\":true,\"color\":2}],\"outliner\":[{\"uuid\":\"8573f021-c8f4-3662-b40e-0cf615963f18\",\"children\":[{\"uuid\":\"a66d4036-33a3-3a0c-a8d0-46fd07d668c4\",\"children\":[{\"uuid\":\"0f40f217-3bb3-3180-a05c-744894c189ab\",\"children\":[\"2013ceaa-2513-3b3b-92fc-626037cf8e85\",\"8faa2e27-948a-37d8-a216-9e7f9c182b07\",\"1a3201a0-9b6c-3910-ad5c-1aef862e527f\"]}]},{\"uuid\":\"cbc5299c-d880-3368-a5ca-233084cf521b\",\"children\":[{\"uuid\":\"c209c375-9c94-35f4-bf6a-424a096d1494\",\"children\":[\"a3e2c390-cb2c-3c89-9ff3-2c9b60c838ab\",\"75532743-7569-3e3f-baa0-e50f02f6cb5d\",\"34474706-e2bd-381b-81f3-2b0303d8a745\"]}]},{\"uuid\":\"3a52a847-beb9-31bf-80ca-89b63979f78b\",\"children\":[{\"uuid\":\"a33caab5-4526-3662-91b3-1c9a256f57b6\",\"children\":[\"bd9c5d50-85ff-38a2-abcc-b422aec86348\",\"79330950-135f-3542-ba57-026c1b3a745c\",\"616020e3-eb1c-3749-915b-4469c6a8e325\",\"32f53317-f7d5-3364-80f4-730fd9a3088f\"]}]},{\"uuid\":\"52ae16a0-d43c-3288-90a0-508610995fa5\",\"children\":[\"205bc80a-bff5-3c92-bd38-c9358a9bf00a\"]},{\"uuid\":\"151c70f8-e1f9-31bb-9ed9-20e969bb72c5\",\"children\":[\"8f5bf924-f501-361f-8d2a-baba5d2a101a\"]}]}],\"textures\":[{\"name\":\"patchwork_traveller_bag.png\",\"relative_path\":\"../../textures/entity/patchwork_traveller_bag.png\",\"folder\":\"entity\",\"namespace\":\"\",\"id\":\"0\",\"width\":16,\"height\":16,\"uv_width\":32,\"uv_height\":32,\"file_format\":\"png\",\"render_mode\":\"default\",\"render_sides\":\"auto\",\"wrap_mode\":\"limited\",\"internal\":true,\"saved\":true,\"uuid\":\"f2805c5a-92fd-31cf-a976-f469c54330b2\",\"source\":\"data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAYAAAAf8/9hAAAAo0lEQVR4XmOIs9f6jw1bqclgxSC5hkgrMM0AAjABmCBZBoDwjkn2YEyyATCJriwdMEbXgA/DDUB2Oj7b0dWieAGElcT54RjdUGyGk2UAMibLAGQ1eA3ocjIAO/PItgkoGCQGkoPxCRowp78ABcMMgPEZCNmE7gWMmCBkALYoRIkJQk5F9hY2TNAAWD4BYXTng71ACIAU4cto6OoxALJGdOeDMAD5zJ209tp9DgAAAABJRU5ErkJggg==\"},{\"name\":\"patchwork_traveller_hat.png\",\"relative_path\":\"../../textures/entity/patchwork_traveller_hat.png\",\"folder\":\"entity\",\"namespace\":\"\",\"id\":\"1\",\"width\":16,\"height\":32,\"uv_width\":32,\"uv_height\":32,\"file_format\":\"png\",\"render_mode\":\"default\",\"render_sides\":\"auto\",\"wrap_mode\":\"limited\",\"internal\":true,\"saved\":true,\"uuid\":\"dd6f54e5-2204-38b4-8b63-d657c52095cd\",\"source\":\"data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABAAAAAgCAYAAAAbifjMAAAAuUlEQVR4XmNISSv6jwu7uweBMbo4MmZAF0DHRBugo22MFaNrQMcj2QAGGKDYAELRBMPo6lAMQJfEhtHVwQ1AdzIuDDMAHRNtALpLYIaSZACyzSQb0OVkgBUTbQC630kOA5ghOybZg/HNs+vobECcthIYUyUMkPmUGwBjoCcUYjHcAEIYFgbomGgDkDEsBkAYpwG4vISsGWwAsYBiA9DjHx4GwwDgCm1iMdgAdEFSMEY6QE/7uPIEjA8AfKgxAFOXzmkAAAAASUVORK5CYII=\"},{\"name\":\"patchwork_traveller_lamp.png\",\"relative_path\":\"../../textures/entity/patchwork_traveller_lamp.png\",\"folder\":\"entity\",\"namespace\":\"\",\"id\":\"2\",\"width\":16,\"height\":16,\"uv_width\":32,\"uv_height\":32,\"file_format\":\"png\",\"render_mode\":\"default\",\"render_sides\":\"auto\",\"wrap_mode\":\"limited\",\"internal\":true,\"saved\":true,\"uuid\":\"2779630d-b61a-31bc-ab6f-ff85b47ca66f\",\"source\":\"data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAYAAAAf8/9hAAAAiElEQVR4XmNITcr672DnRjRGV88AEmCAArggEhvGh4nBDIDxKTdAVUXrPyUYxSYQRlfw+/UGMP500A8Fw8QJGgDT8KLdCgXDxAkaALMJphFdPUED0F0AC1A4AIUqetziw+j6SY4FdP0YXsDlFbwGYPMGukaCBlDkAnSNZBsAU0S2AdgMQ8fo+gH29XdizOOAkQAAAABJRU5ErkJggg==\"}],\"emeLinkedModels\":{\"base\":\"patchwork_traveller.bbmodel\",\"addOns\":[]}}";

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
const {Validator: index_Validator} = __webpack_require__(5229);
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
  isExportFormat,
  registerEmeFormat,
  unregisterEmeFormat
} = __webpack_require__(1995);
const {registerEmeCodecHooks, unregisterEmeCodecHooks} = __webpack_require__(
    9670);
const {
  registerAnimationInheritance,
  unregisterAnimationInheritance
} = __webpack_require__(1982);
const {
  buildLinkedAddOns,
  linkedAddOnBoxes,
  linkedModelIssues,
  refreshLinkedModels,
  registerLinkedModels,
  sharedTextureOf,
  unregisterLinkedModels
} = __webpack_require__(8572);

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
const announcedProjects = new WeakSet();

function settingEnabled(name) {
  return pluginSettings.get(name)?.value === true;
}

function resolveDialogState() {
  const storedSettings = BlockbenchAdapter.loadSettings();
  const stats = BlockbenchAdapter.getModelStats();
  const bounds = BlockbenchAdapter.getModelBounds();
  const visibleBounds = VisibleBounds.derive(
      [...BlockbenchAdapter.getModelCubes(), ...linkedAddOnBoxes()]);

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
  const result = index_Validator.validateSettings(settings, {
    ...BlockbenchAdapter.getModelStats(),
    modelFileSize: BlockbenchAdapter.getModelFileSize(),
    textureIssues: [...textureResolution.issues,
      ...buildLinkedAddOns(settings).issues],
    referencedTextures: textureResolution.referencedOnly
  });
  const linkedIssues = linkedModelIssues();
  const errors = [...result.errors, ...linkedIssues.errors];
  const warnings = [...result.warnings, ...pairingWarnings(settings),
    ...targetVersionWarnings(settings), ...linkedIssues.warnings];

  if (errors.length > 0) {
    Blockbench.showMessageBox({
      title: t('eme.dialog.title'),
      message: `${t('eme.message.exportBlocked')}\n\n${formatIssues(errors)}`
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

function modelFixes() {
  return new Map([
    ['CUBE_OUTSIDE_GROUP', {
      label: t('eme.action.wrapInRootBone'),
      icon: 'create_new_folder',
      apply: () => BlockbenchAdapter.wrapInRootBone(
          t('eme.action.wrapInRootBone'))
    }],
    ['MIXED_TEXTURES_PER_CUBE', {
      label: t('eme.action.keepOneTexture'),
      icon: 'texture',
      apply: () => BlockbenchAdapter.keepOneTexturePerCube(
          t('eme.action.keepOneTexture'))
    }]
  ]);
}

function withFixes(issues) {
  const fixes = modelFixes();

  return issues.map((issue) => fixes.has(issue.code)
      ? {...issue, fixes: [fixes.get(issue.code)]} : issue);
}

function announceMixedTextures(warnings) {
  if (!warnings.some(({code}) => code === 'MIXED_TEXTURES_PER_CUBE')) {
    announcedProjects.delete(Project);
    return;
  }

  if (!announcedProjects.has(Project)) {
    announcedProjects.add(Project);
    BlockbenchAdapter.showMessage('eme.message.mixedTextures');
  }
}

function checkModelLoad() {
  const stats = BlockbenchAdapter.getModelStats();
  if (!stats.hasModel) {
    return {errors: [], warnings: []};
  }

  const storedSettings = BlockbenchAdapter.loadSettings();
  // Until a preset was exported, the body type is unknown; a static one skips
  // the body part check instead of reporting parts of a guessed preset.
  const settings = storedSettings ? expandModelSettings(storedSettings)
      : applyTemplate(STATIC_PRESET);
  const textureResolution = resolveTextures(
      BlockbenchAdapter.collectTextureLocations(), settings);

  const {errors, warnings} = index_Validator.validateModelLoad(settings,
      {...stats, textureIssues: textureResolution.issues});
  announceMixedTextures(warnings);

  return {errors: withFixes(errors), warnings: withFixes(warnings)};
}

function openDialog(formValues) {
  if (!Project) {
    Blockbench.showQuickMessage(t('eme.message.openProjectFirst'), 1500);
    return;
  }

  refreshLinkedModels({askPermission: true});
  const state = resolveDialogState();
  const {errors, warnings} = index_Validator.validateGeometry(state.geometry);
  const linkedIssues = linkedModelIssues();
  openExportDialog({
    ...state,
    showCustomization: settingEnabled('enable_customization'),
    experimental: settingEnabled('enable_experimental'),
    issues: {
      errors: [...errors, ...linkedIssues.errors],
      warnings: [...warnings, ...linkedIssues.warnings]
    },
    fixes: withFixes([...errors, ...warnings]).flatMap(
        ({fixes}) => fixes || []),
    formValues,
    onFix(fix, currentValues) {
      fix.apply();
      openDialog(currentValues);
    },
    onExport: runExport
  });
}

BBPlugin.register('easy_model_entities', {
  title: 'Easy Model Entities',
  icon: 'icon.png',
  author: 'Markus Bordihn',
  description: 'Export Blockbench models for the Easy Model Entities mod (Minecraft: Java Edition) as ready-to-install Data Pack and Resource Pack files.',
  tags: ['Minecraft: Java Edition', 'Format', 'Entity'],
  version: '1.2.0',
  min_version: '5.0.0',
  variant: 'both',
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
      condition: isExportFormat,
      click() {
        openDialog();
      }
    });

    MenuBar.addAction(exportAction, 'file.export');

    modelLoadCheck = BlockbenchAdapter.registerValidatorCheck(
        VALIDATOR_CHECK_ID, t('eme.validator.modelLoad'), EXPORT_FORMAT_IDS,
        checkModelLoad);

    patchTexturePanel(sharedTextureOf);
    registerAnimationInheritance();
    registerLinkedModels();
  },
  onunload() {
    unregisterLinkedModels();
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