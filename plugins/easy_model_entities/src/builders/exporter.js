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

const {buildServerProfile} = require('./serverProfile');
const {buildRenderProfile} = require('./renderProfile');
const {buildDataPackMcmeta, buildResourcePackMcmeta} = require('./packMeta');
const {buildReadme} = require('./readme');
const {hashString} = require('../utils/hash');
const {MODEL_TYPE_ENTITY} = require('../model/presetTypes');
const {
  EXPORT_TYPE_PACKS,
  EXPORT_TYPE_MODEL_ONLY,
  includesDataPack,
  includesResourcePack,
  isSinglePackExport
} = require('../model/exportTypes');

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
