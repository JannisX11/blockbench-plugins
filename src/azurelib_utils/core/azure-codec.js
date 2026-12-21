/**
 * AzureLib Animator — Codec & Format Registration
 * -----------------------------------------------
 * Defines the Blockbench model format for AzureLib (.geo / .animation)
 * and handles project load, save, and import/export utilities.
 *
 * Animation handling is fully owned by azure-animation-tab.js.
 * The animation codec is now created lazily at runtime so validation
 * does not execute AnimationCodec construction during module evaluation.
 *
 * © 2026 AzureDoom — MIT License
 */

import omit from 'lodash/omit';
import AzureConfig, { DEFAULT_CONFIG, onSettingsChanged } from './azure-settings.js';
import { invertMolang as localInvert } from './azure-utils.js';
import { registerKeyframeOverrides, unregisterKeyframeOverrides } from '../animation/azure-keyframes.js';
import {
  createAzureAnimationCodec,
  registerAzureAnimationFormat,
  unregisterAzureAnimationFormat,
} from '../animation/azure-animation-tab.js';
import { initializeAnimationUI, unloadAnimationUI } from '../animation/azure-animation-ui.js';
import {
  injectMeshGeometry,
  registerMeshSupport,
  unregisterMeshSupport,
} from './azure-mesh.js';
import { ensureSettingsCategory, registerMeshImport, unregisterMeshImport } from './azure-mesh-import.js';
import { injectInvertFaces, registerInvertFaces, unregisterInvertFaces } from './azure-invert-faces.js';
import { RigStore } from '../rig/azure-rig-state.js';
import { registerTextureMode, unregisterTextureMode } from './azure-texture-mode.js';

const invertMolang = globalThis.invertMolang || localInvert;
const OFFSET_Y = 8.0; // BB changed how it's grid is centered in like 4.8 so this is needed.

function displayGridOffset(rotation, scale, sign) {
  const r = Array.isArray(rotation) ? rotation : [0, 0, 0];
  const s = Array.isArray(scale) ? scale : [1, 1, 1];
  const v = new THREE.Vector3(0, sign * OFFSET_Y * Number(s[1] ?? 1), 0);
  v.applyEuler(new THREE.Euler(
    THREE.MathUtils.degToRad(Number(r[0] || 0)),
    THREE.MathUtils.degToRad(Number(r[1] || 0)),
    THREE.MathUtils.degToRad(Number(r[2] || 0)),
    'XYZ'
  ));
  return [v.x, v.y, v.z];
}

const round2 = n => Math.round(n * 100) / 100;

let hasNotifiedConversion = false;
let azureCodecRegistered = false;
let format = null;

function getBedrockCodec() {
  return globalThis.Codecs?.bedrock || null;
}

function getProjectCodec() {
  return globalThis.Codecs?.project || null;
}

export function ensureAzureFormat() {
  if (format) return format;

  if (typeof ModelFormat === 'undefined' || !globalThis.Codecs?.project) {
    console.warn('[AzureLib] ModelFormat or Codecs.project unavailable');
    return null;
  }

  format = new ModelFormat({
    id: 'azure_model',
    name: 'AzureLib Animated Model',
    category: 'minecraft',
    description: 'Animated model for Java mods using AzureLib.',
    icon: 'view_in_ar',
    rotate_cubes: true,
    box_uv: true,
    optional_box_uv: true,
    single_texture: false,
    bone_rig: true,
    centered_grid: true,
    animated_textures: true,
    meshes: true,
    armature_rig: true,
    select_texture_for_particles: true,
    animation_mode: true,
    animation_files: true,
    animation_codec: undefined,
    locators: true,
    codec: getProjectCodec(),
    display_mode: true,
    onActivation() {},
  });

  return format;
}

export function getAzureFormat() {
  return format;
}

// ---------------------------------------------------------------------------
// Lifecycle registration
// ---------------------------------------------------------------------------

export function registerAzureCodec() {
  if (azureCodecRegistered) return;
  azureCodecRegistered = true;

  const projectCodec = globalThis.Codecs?.project;
  const bedrockCodec = globalThis.Codecs?.bedrock;
  const azureFormat = ensureAzureFormat();

  if (!projectCodec || !bedrockCodec || !azureFormat) {
    console.warn('[AzureLib] Required codec APIs are unavailable');
    return;
  }

  projectCodec.on('compile', handleProjectCompile);
  projectCodec.on('parse', handleProjectParse);
  bedrockCodec.on('compile', handleBedrockCompile);
  registerMeshSupport();
  registerMeshImport();
  registerTextureMode();
  registerInvertFaces(azureFormat, ensureSettingsCategory());

  registerAzureAnimationFormat();
  azureFormat.animation_codec = createAzureAnimationCodec() || undefined;

  registerKeyframeOverrides();
  initializeAnimationUI();

  Blockbench.on('close_project', resetDefaults);
  Blockbench.on('new_project', resetDefaults);

  console.log('[AzureLib] Azure codec registered (AnimationCodec-backed)');
}

export function unregisterAzureCodec() {
  if (!azureCodecRegistered) return;
  azureCodecRegistered = false;

  const projectCodec = globalThis.Codecs?.project;
  const bedrockCodec = globalThis.Codecs?.bedrock;

  projectCodec?.events?.compile?.remove?.(handleProjectCompile);
  projectCodec?.events?.parse?.remove?.(handleProjectParse);
  bedrockCodec?.events?.compile?.remove?.(handleBedrockCompile);
  unregisterInvertFaces(format);
  unregisterTextureMode();
  unregisterMeshImport();
  unregisterMeshSupport();

  unloadAnimationUI();
  unregisterKeyframeOverrides();
  unregisterAzureAnimationFormat();

  if (format) {
    format.animation_codec = undefined;
  }

  console.log('[AzureLib] Azure codec unregistered');
}

function resetDefaults() {
  Object.assign(AzureConfig, DEFAULT_CONFIG);
  hasNotifiedConversion = false;
  console.log('[AzureLib] Settings reset to defaults');
}

// ---------------------------------------------------------------------------
// Project compile/parse hooks
// ---------------------------------------------------------------------------

function handleProjectCompile(event) {
  if (Format?.id !== 'azure_model') return;

  if (AzureConfig.objectType === 'AZURE_ITEM_BLOCK') {
    AzureConfig.objectType = 'AZURE_ENTITY';
    AzureConfig.entityType = 'Entity/Block/Item';
  }

  event.model.azurelibSettings = AzureConfig;
}

function handleProjectParse(event) {
  const model = event.model || {};
  const formatId = model?.meta?.model_format || model?.model_format;
  if (formatId !== 'azure_model') return;

  const settings = model.azurelibSettings;
  if (settings && typeof settings === 'object') {
    const wasDeprecated = settings.objectType === 'AZURE_ITEM_BLOCK';
    Object.assign(AzureConfig, omit(settings, ['formatVersion']));

    if (wasDeprecated) {
      AzureConfig.objectType = 'AZURE_ENTITY';
      AzureConfig.entityType = 'Entity/Block/Item';
      console.warn('[AzureLib] Converted deprecated AZURE_ITEM_BLOCK -> AZURE_ENTITY');
    }

    onSettingsChanged({ fromLoad: true });

    if (wasDeprecated && !hasNotifiedConversion) {
      hasNotifiedConversion = true;
      Blockbench.showMessageBox({
        title: 'AzureLib Conversion',
        message:
          'This project used an older "Block/Item" type.\n\nIt has been updated to the unified "Entity/Block/Item" type (AZURE_ENTITY).',
        buttons: ['OK'],
      });
    }
  } else if (formatId === 'azure_model' && !model.azurelibSettings) {
    console.debug('[AzureLib] Azure model detected but no settings loaded yet.');
  }

  if (Blockbench.isNewerThan('4.99') && model.animations) {
    console.log('[AzureLib] Applying legacy animation inversion fix for Blockbench 5.0+');
    for (const [, anim] of Object.entries(model.animations)) {
      for (const bone of Object.values(anim.bones || {})) {
        for (const [channel, frames] of Object.entries(bone)) {
          if (channel === 'rotation' || channel === 'position') {
            for (const kf of Object.values(frames)) {
              if (kf?.vector) {
                if (channel === 'rotation') {
                  kf.vector[0] = invertMolang(kf.vector[0]);
                  kf.vector[1] = invertMolang(kf.vector[1]);
                } else if (channel === 'position') {
                  kf.vector[0] = invertMolang(kf.vector[0]);
                }
              }
            }
          }
        }
      }
    }
  }
}

function handleBedrockCompile(event) {
  if (Format?.id !== 'azure_model') return;

  const geometry = event.model?.['minecraft:geometry'];
  if (geometry) {
    geometry.forEach(geo => {
      delete geo.item_display_transforms;
    });
    injectInvertFaces(geometry[0]);
    injectMeshGeometry(geometry[0]);
    stripPreviewGround(geometry[0]);
  }
}

function stripPreviewGround(geometry) {
  const name = RigStore.rig?.previewGround?.bone;
  if (!name || !Array.isArray(geometry?.bones)) return;
  const removed = new Set([name]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const bone of geometry.bones) {
      if (bone.parent && removed.has(bone.parent) && !removed.has(bone.name)) {
        removed.add(bone.name);
        grew = true;
      }
    }
  }
  geometry.bones = geometry.bones.filter(bone => !removed.has(bone.name));
}

// ---------------------------------------------------------------------------
// Export helpers
// ---------------------------------------------------------------------------

export function maybeExportItemJson(options = {}, as) {
  const should = (key, fallback) => (options[key] === undefined ? fallback : options[key]);
  const model = {};
  const bedrockCodec = getBedrockCodec();

  if (should('comment', settings.credit.value)) model.credit = settings.credit.value;
  model.parent = 'builtin/entity';

  if (should('ambientocclusion', Project.ambientocclusion === false)) model.ambientocclusion = false;
  if (Project.texture_width !== 16 || Project.texture_height !== 16) {
    model.texture_size = [Project.texture_width, Project.texture_height];
  }
  if (should('front_gui_light', Project.front_gui_light)) model.gui_light = 'front';
  if (should('overrides', Project.overrides)) model.overrides = Project.overrides;

  if (should('display', Object.keys(Project.display_settings).length >= 1)) {
    const display = {};
    for (const key in DisplayMode.slots) {
      const slot = DisplayMode.slots[key];
      if (DisplayMode.slots.hasOwnProperty(key) && Project.display_settings[slot]?.export) {
        display[slot] = Project.display_settings[slot].export();
      }
    }
    if (Object.keys(display).length) {
      model.display = display;
      for (const [, data] of Object.entries(display)) {
        if (!data) continue;
        const t = Array.isArray(data.translation) ? data.translation : [0, 0, 0];
        const o = displayGridOffset(data.rotation, data.scale, -1);
        data.translation = [
          round2(Number(t[0] || 0) + o[0]),
          round2(Number(t[1] || 0) + o[1]),
          round2(Number(t[2] || 0) + o[2]),
        ];
      }
    }
  }

  if (Project.textures && should('textures', Object.keys(Project.textures).length >= 1)) {
    for (const tex of Object.values(Project.textures)) {
      if (tex.particle || Object.keys(Project.textures).length === 1) {
        const name = tex.name.replace('.png', '');
        if (/^[-._a-z0-9/]+$/.test(name)) {
          model.textures = { particle: name };
          break;
        }
      }
    }
  }

  const jsonStr = JSON.stringify(model, null, 2);
  const path = AzureConfig.itemModelPath;

  Blockbench.export({
    resource_id: 'model',
    type: Codecs.java_block.name,
    extensions: ['json'],
    name: (bedrockCodec?.fileName?.() || 'model.geo').replace('.geo', '.item'),
    startpath: path,
    content: jsonStr,
  }, realPath => {
    AzureConfig.itemModelPath = realPath;
  });

  return this;
}

export function maybeImportItemJson() {
  Blockbench.import({
    resource_id: 'model',
    type: 'json',
    extensions: ['json'],
    readtype: 'text',
    multiple: false,
  }, files => {
    if (!files?.[0]) return;

    let json;
    try {
      json = JSON.parse(files[0].content);
    } catch {
      return Blockbench.showQuickMessage('[AzureLib] Invalid JSON file.');
    }

    if (json.parent !== 'builtin/entity' || typeof json.display !== 'object') {
      return Blockbench.showQuickMessage('[AzureLib] Not a valid AzureLib display file.');
    }

    Project.display_settings = {};

    for (const [slot, data] of Object.entries(json.display)) {
      if (!DisplayMode.slots.includes(slot)) continue;

      const rotation = Array.isArray(data.rotation) ? data.rotation.slice() : [0, 0, 0];
      const translation = Array.isArray(data.translation) ? data.translation.slice() : [0, 0, 0];
      const scale = Array.isArray(data.scale) ? data.scale.slice() : [1, 1, 1];

      const o = displayGridOffset(rotation, scale, +1);
      for (let i = 0; i < 3; i++) translation[i] = round2(Number(translation[i] || 0) + o[i]);

      const slotObj = new DisplaySlot(slot);
      Object.assign(slotObj, { rotation, translation, scale });
      Project.display_settings[slot] = slotObj;
    }

    Project.saved = false;
    DisplayMode.vue.$forceUpdate();
    DisplayMode.updateDisplayBase();
    Blockbench.showQuickMessage('[AzureLib] Display settings imported.');
  });
}

export default getBedrockCodec();