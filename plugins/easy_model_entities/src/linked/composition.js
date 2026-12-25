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

const {BlockbenchAdapter} = require('../BlockbenchAdapter');
const {describeModelFile} = require('../model/modelGeometry');
const {normalizeName} = require('../model/presetTypes');
const {fileLabel, getFileSystem, path} = require('../utils/desktopFiles');
const {t} = require('../i18n/translations');
const {clipLengths, findAddOnIssues} = require('./addOnIssues');
const {
  findAddOnProfiles,
  findBaseTexture,
  overrideTexture,
  ownTextureSource,
  resolveTextureSources,
  textureLocation
} = require('./linkedFiles');
const {
  collectBones,
  mergeAddOn,
  readModelTree,
  withRootBone
} = require('./modelTree');
const {
  canReadFiles,
  findOpenModel,
  readModelFile,
  resolveLinkedPath
} = require('./openModels');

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
