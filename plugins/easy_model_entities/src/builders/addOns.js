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

const {resolveTextures} = require('../utils/TextureResolver');
const {ResourceLocation} = require('../utils/ResourceLocation');
const {validationIssue} = require('../i18n/translations');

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
