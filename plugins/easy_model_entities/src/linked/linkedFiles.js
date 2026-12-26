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

const {normalizeName} = require('../model/presetTypes');
const {path, readJson} = require('../utils/desktopFiles');
const {parseExternalLocation} = require('../utils/TextureResolver');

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
