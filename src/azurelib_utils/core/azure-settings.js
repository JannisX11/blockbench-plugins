/**
 * AzureLib Animator — Settings & Templates
 * ----------------------------------------
 * Defines runtime configuration, SDK targets, and automatic
 * template loading for armor models.
 *
 * © 2026 AzureDoom — MIT License
 */

import armorTemplate from '../templates/armorTemplate.json';

const makeOptions = list => Object.fromEntries(list.map(x => [x, x]));

export const SDK_FORGE = 'Forge 1.12 - 1.16';
export const SDK_FABRIC = 'Fabric 1.15 - 1.16';
export const SDK_OPTIONS = makeOptions([SDK_FORGE, SDK_FABRIC]);

export const TYPE_ENTITY = 'AZURE_ENTITY';
export const TYPE_ARMOR = 'AZURE_ARMOR';
export const TYPE_ITEMBLOCK = 'AZURE_ITEM_BLOCK';

export const TYPE_OPTIONS = {
  [TYPE_ENTITY]: 'Entity/Block/Item',
  [TYPE_ARMOR]: 'Armor',
};

export const DEFAULT_CONFIG = Object.freeze({
  formatVersion: 2,
  modSDK: SDK_FORGE,
  objectType: TYPE_ENTITY,
  entityType: 'Entity/Block/Item',
  javaPackage: 'com.example.mod',
  animFileNamespace: 'modid',
  animFilePath: 'animations/animation.json',
});

export const AzureConfig = Object.assign({}, DEFAULT_CONFIG);

const projectConfigs = new WeakMap();
const ghostModels = new Map();
let lifecycleRegistered = false;

function replaceConfig(values) {
  for (const key of Object.keys(AzureConfig)) delete AzureConfig[key];
  Object.assign(AzureConfig, DEFAULT_CONFIG, values || {});
}

function buildGhostPlayer() {
  const refPlayer = displayReferenceObjects?.refmodels?.player;
  if (!refPlayer) {
    console.warn('[AzureLib] displayReferenceObjects.refmodels.player not available');
    return null;
  }

  if (!refPlayer.initialized) {
    for (const model of refPlayer.models) {
      refPlayer.buildModel(model);
    }
    refPlayer.setModelVariant('steve');
    updateDisplaySkin?.();
    refPlayer.initialized = true;
  }

  const ghost = refPlayer.model.clone();
  ghost.name = 'azurelib_ghost_player';
  ghost.children.forEach(mesh => {
    mesh.rotation.set(0, 0, 0);
  });
  return ghost;
}

function detachGhost(project) {
  const ghost = project && ghostModels.get(project);
  if (ghost?.parent) ghost.parent.remove(ghost);
}

function attachGhost(project) {
  const ghost = project && ghostModels.get(project);
  if (!ghost || project !== Project) return;
  ghost.visible = !Modes.display;
  if (ghost.parent !== scene) scene.add(ghost);
}

function removeGhostPlayer(project = Project) {
  if (!project) return;
  detachGhost(project);
  ghostModels.delete(project);
}

function injectGhostPlayer(project = Project) {
  if (!project) return;
  if (!ghostModels.has(project)) {
    const ghost = buildGhostPlayer();
    if (!ghost) return;
    ghostModels.set(project, ghost);
    console.log('[AzureLib] Ghost player injected using display refmodel.');
  }
  attachGhost(project);
}

function handleSelectProject(event) {
  const project = event?.project;
  replaceConfig(project && projectConfigs.get(project));
  attachGhost(project);
}

function handleUnselectProject(event) {
  const project = event?.project;
  if (!project) return;
  projectConfigs.set(project, Object.assign({}, AzureConfig));
  detachGhost(project);
}

function handleCloseProject(event) {
  const project = event?.project;
  if (!project) return;
  removeGhostPlayer(project);
  projectConfigs.delete(project);
}

function handleSelectMode() {
  const ghost = Project && ghostModels.get(Project);
  if (ghost) ghost.visible = !Modes.display;
}

export function registerSettingsLifecycle() {
  if (lifecycleRegistered) return;
  lifecycleRegistered = true;
  Blockbench.on('select_project', handleSelectProject);
  Blockbench.on('unselect_project', handleUnselectProject);
  Blockbench.on('close_project', handleCloseProject);
  Blockbench.on('select_mode', handleSelectMode);
}

export function unregisterSettingsLifecycle() {
  if (!lifecycleRegistered) return;
  lifecycleRegistered = false;
  Blockbench.removeListener('select_project', handleSelectProject);
  Blockbench.removeListener('unselect_project', handleUnselectProject);
  Blockbench.removeListener('close_project', handleCloseProject);
  Blockbench.removeListener('select_mode', handleSelectMode);
  for (const project of [...ghostModels.keys()]) removeGhostPlayer(project);
}

export function onSettingsChanged({ fromLoad = false } = {}) {
  if (!Project) return;
  Modes.selected?.select?.();

  if (AzureConfig.objectType === TYPE_ARMOR) {
    if (fromLoad || ghostModels.has(Project)) {
      injectGhostPlayer(Project);
    } else if (Outliner.root.length === 0) {
      Codecs.project.parse(armorTemplate);
      console.log('[AzureLib] Loaded armor template.');
      injectGhostPlayer(Project);
    } else {
      alert(
        'Cannot apply Armor Template — please select Armor type in an empty project.'
      );
    }
  } else {
    removeGhostPlayer(Project);
    if (AzureConfig.objectType === TYPE_ENTITY) {
      Project.parent = 'builtin/entity';
    }
  }
}

export default AzureConfig;