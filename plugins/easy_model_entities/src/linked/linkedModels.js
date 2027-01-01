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
const {EXPORT_FORMAT_IDS, isExportFormat} = require('../format/EmeFormat');
const {normalizeName} = require('../model/presetTypes');
const {
  fileLabel,
  getFileSystem,
  isDesktop
} = require('../utils/desktopFiles');
const {parentPathOf} = require('../animation/animationParentLink');
const {buildAddOns} = require('../builders/addOns');
const {MAX_ADD_ONS, linkForm, linkFromForm} = require('../ui/linkedModelsForm');
const {createLinkedModelsPanel} = require('../ui/linkedModelsPanel');
const {refreshTexturePanel} = require('../ui/texturePanel');
const {t, validationIssue} = require('../i18n/translations');
const {
  collectAddOns,
  composeModels,
  discoverProfiles,
  linkedModelName,
  resolveComposition,
  skeletonSignature
} = require('./composition');
const {GhostModel} = require('./ghostModel');
const {
  findSharedTexture,
  packLocation,
  textureLocation
} = require('./linkedFiles');
const {collectBoxes} = require('./modelTree');
const {
  canReadFiles,
  findOpenModel,
  modelFileOf,
  otherOpenModels,
  toLinkedPath,
  trackUnsavedModels
} = require('./openModels');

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
