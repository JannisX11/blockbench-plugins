export const TEXTURE_MODE_MULTIPLE = 'multiple';
export const TEXTURE_MODE_SINGLE = 'single';

export const TEXTURE_MODE_OPTIONS = {
  [TEXTURE_MODE_MULTIPLE]: 'Multiple Textures',
  [TEXTURE_MODE_SINGLE]: 'Single Texture',
};

const PROPERTY_NAME = 'azure_single_texture';

let property = null;
let registered = false;

function getFormat() {
  return globalThis.Formats?.azure_model || null;
}

function isAzureProject(project = Project) {
  const format = getFormat();
  return !!(project && format && project.format === format);
}

export function getTextureMode(project = Project) {
  return project?.[PROPERTY_NAME] ? TEXTURE_MODE_SINGLE : TEXTURE_MODE_MULTIPLE;
}

export function setTextureMode(mode, project = Project) {
  if (!project) return;
  const single = mode === TEXTURE_MODE_SINGLE;
  if (!!project[PROPERTY_NAME] !== single) {
    project[PROPERTY_NAME] = single;
    project.saved = false;
  }
  applyTextureMode();
}

function refreshTextures() {
  try {
    Canvas.updateAllFaces();
  } catch (err) {
    console.warn('[AzureLib] Failed to refresh faces', err);
  }
  try {
    UVEditor.loadData();
  } catch {}
  try {
    BARS.updateConditions();
  } catch {}
  try {
    updateSelection();
  } catch {}
}

export function applyTextureMode() {
  const format = getFormat();
  if (!format) return;
  const active = isAzureProject();
  format.single_texture = active && !!Project[PROPERTY_NAME];
  if (active) refreshTextures();
}

function handleParse() {
  const format = getFormat();
  if (format) format.single_texture = false;
}

function handleParsed() {
  if (isAzureProject()) applyTextureMode();
}

function handleSelectProject() {
  applyTextureMode();
}

function handleUnselectProject() {
  const format = getFormat();
  if (format) format.single_texture = false;
}

export function registerTextureMode() {
  if (registered) return;
  registered = true;

  property = new Property(ModelProject, 'boolean', PROPERTY_NAME, {
    label: 'Single Texture',
    description: 'Use one texture for the whole model instead of per-face textures.',
    default: false,
    condition: { formats: ['azure_model'] },
  });

  const projectCodec = globalThis.Codecs?.project;
  projectCodec?.on('parse', handleParse);
  projectCodec?.on('parsed', handleParsed);
  Blockbench.on('select_project', handleSelectProject);
  Blockbench.on('unselect_project', handleUnselectProject);
  Blockbench.on('update_project_settings', applyTextureMode);

  applyTextureMode();
}

export function unregisterTextureMode() {
  if (!registered) return;
  registered = false;

  const projectCodec = globalThis.Codecs?.project;
  projectCodec?.events?.parse?.remove?.(handleParse);
  projectCodec?.events?.parsed?.remove?.(handleParsed);
  Blockbench.removeListener('select_project', handleSelectProject);
  Blockbench.removeListener('unselect_project', handleUnselectProject);
  Blockbench.removeListener('update_project_settings', applyTextureMode);

  property?.delete();
  property = null;

  const format = getFormat();
  if (format) format.single_texture = false;
  if (isAzureProject()) refreshTextures();
}
