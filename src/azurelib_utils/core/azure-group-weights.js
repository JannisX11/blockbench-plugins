export const GROUP_WEIGHT_PROPERTY = 'azurelib_group_weights';
export const GROUP_SKIN_MAX_INFLUENCES = 4;

let property = null;
let action = null;
let clearAction = null;
const previewed = new Set();

export function isGroupMesh(mesh) {
  return typeof Group !== 'undefined' && mesh?.parent instanceof Group && !mesh.getArmature?.();
}

export function groupWeights(mesh, key) {
  const weights = mesh?.[GROUP_WEIGHT_PROPERTY]?.[key];
  return weights && typeof weights === 'object' ? weights : {};
}

export function normalizedGroupWeights(mesh, key, groups, limit = GROUP_SKIN_MAX_INFLUENCES) {
  const result = new Map();
  const owner = mesh.parent.uuid;
  for (const [id, value] of Object.entries(groupWeights(mesh, key))) {
    if (!Number.isFinite(value) || value <= 0) continue;
    const group = groups.get(id);
    const target = group ? id : owner;
    result.set(target, (result.get(target) || 0) + value);
  }
  if (!result.size) result.set(owner, 1);
  const sorted = [...result].sort((a, b) => b[1] - a[1]).slice(0, limit);
  const sum = sorted.reduce((total, entry) => total + entry[1], 0);
  return sorted.map(([id, weight]) => [id, weight / sum]);
}

export function assignGroupWeight(mesh, key, groupId, weight, groups) {
  const owner = mesh.parent.uuid;
  const amount = Math.max(0, Math.min(1, Number(weight) || 0));
  const previous = normalizedGroupWeights(mesh, key, groups, Infinity);
  const others = previous.filter(([id]) => id !== groupId);
  const sum = others.reduce((total, entry) => total + entry[1], 0);
  const result = {};

  if (sum > 0 && amount < 1) {
    for (const [id, value] of others) result[id] = value / sum * (1 - amount);
  } else if (amount < 1 && groupId !== owner) {
    result[owner] = 1 - amount;
  }

  if (amount > 0) result[groupId] = amount;
  if (!Object.keys(result).length) result[owner] = 1;
  const total = Object.values(result).reduce((a, b) => a + b, 0);
  for (const id of Object.keys(result)) result[id] /= total;

  setGroupWeights(mesh, key, result);
}

export function setGroupWeights(mesh, key, weights) {
  if (!mesh[GROUP_WEIGHT_PROPERTY]) mesh[GROUP_WEIGHT_PROPERTY] = {};
  const entries = Object.entries(weights).filter(([, value]) => Number.isFinite(value) && value > 0);
  if (!entries.length || (entries.length === 1 && entries[0][0] === mesh.parent.uuid)) {
    delete mesh[GROUP_WEIGHT_PROPERTY][key];
  } else {
    mesh[GROUP_WEIGHT_PROPERTY][key] = Object.fromEntries(entries);
  }
}

export function hasGroupWeights(mesh) {
  return isGroupMesh(mesh) && Object.keys(mesh[GROUP_WEIGHT_PROPERTY] || {}).some(key =>
    Object.prototype.hasOwnProperty.call(mesh.vertices, key) &&
    Object.values(groupWeights(mesh, key)).some(value => Number.isFinite(value) && value > 0)
  );
}

function selectedMesh() {
  if (typeof Mesh === 'undefined' || Mesh.selected?.length !== 1) return null;
  const mesh = Mesh.selected[0];
  return isGroupMesh(mesh) && mesh.getSelectedVertices?.().length ? mesh : null;
}

function canEdit() {
  return typeof Format !== 'undefined' && Format?.id === 'azure_model' &&
    typeof Modes !== 'undefined' && Modes.edit && !!selectedMesh();
}

function groupMap() {
  return new Map(Group.all.map(group => [group.uuid, group]));
}

function editWeights() {
  const mesh = selectedMesh();
  if (!mesh) return;
  const keys = mesh.getSelectedVertices().slice();
  const groups = groupMap();
  const existing = normalizedGroupWeights(mesh, keys[0], groups);
  const current = new Map(existing);
  const options = Object.fromEntries([...groups].filter(([, group]) => group.export !== false)
    .map(([id, group]) => [id, `${group.name} (${Math.round((current.get(id) || 0) * 100)}%)`]));
  if (!Object.keys(options).length) return;
  const defaultId = existing.find(([id]) => id !== mesh.parent.uuid)?.[0] || mesh.parent.uuid;
  const target = options[defaultId] ? defaultId : Object.keys(options)[0];
  const defaultWeight = existing.find(([id]) => id === target)?.[1] || 0;

  new Dialog({
    id: 'azurelib_group_vertex_weights_dialog',
    title: 'AzureLib Group Vertex Weights',
    width: 460,
    form: {
      bone: { label: 'Target group', type: 'select', options, value: target },
      weight: { label: 'Influence (%)', type: 'number', value: Math.round(defaultWeight * 100), min: 0, max: 100, description: 'The group list shows the first selected vertex’s weights. Other influences are rescaled to fill the remaining weight.' },
    },
    onConfirm(values) {
      if (!groups.has(values.bone) || !isGroupMesh(mesh) || !Mesh.all.includes(mesh)) return;
      if (!mesh[GROUP_WEIGHT_PROPERTY]) mesh[GROUP_WEIGHT_PROPERTY] = {};
      Undo.initEdit({ elements: [mesh] });
      for (const key of keys) {
        if (Object.prototype.hasOwnProperty.call(mesh.vertices, key)) {
          assignGroupWeight(mesh, key, values.bone, Number(values.weight) / 100, groups);
        }
      }
      Undo.finishEdit('Assign AzureLib group vertex weights');
      Blockbench.showQuickMessage('AzureLib group weights updated');
    },
  }).show();
}

function clearWeights() {
  const mesh = selectedMesh();
  if (!mesh || !mesh[GROUP_WEIGHT_PROPERTY]) return;
  Undo.initEdit({ elements: [mesh] });
  for (const key of mesh.getSelectedVertices()) delete mesh[GROUP_WEIGHT_PROPERTY][key];
  Undo.finishEdit('Clear AzureLib group vertex weights');
  Blockbench.showQuickMessage('Selected vertices now follow their parent group');
}

export function registerGroupWeights() {
  if (property || typeof Mesh === 'undefined' || typeof Property === 'undefined') return;
  property = new Property(Mesh, 'object', GROUP_WEIGHT_PROPERTY, { default: {}, exposed: false });
  for (const mesh of Mesh.all) {
    if (!mesh[GROUP_WEIGHT_PROPERTY]) mesh[GROUP_WEIGHT_PROPERTY] = {};
  }
  action = new Action('azurelib_assign_group_vertex_weights', {
    name: 'Assign Group Vertex Weight',
    icon: 'hub',
    description: 'Weight selected mesh vertices to a regular Blockbench group.',
    condition: canEdit,
    click: editWeights,
  });
  clearAction = new Action('azurelib_clear_group_vertex_weights', {
    name: 'Clear Group Vertex Weights',
    icon: 'backspace',
    condition: canEdit,
    click: clearWeights,
  });
  MenuBar.addAction(action, 'edit');
  MenuBar.addAction(clearAction, 'edit');
}

export function resetGroupWeightPreview() {
  for (const mesh of previewed) {
    if (mesh.mesh && Mesh.all.includes(mesh)) mesh.preview_controller?.updateGeometry?.(mesh);
  }
  previewed.clear();
}

export function previewGroupWeights(restWorldMatrix) {
  if (typeof Format === 'undefined' || Format?.id !== 'azure_model' ||
      typeof Animator === 'undefined' || !Animator.open || typeof Mesh === 'undefined') {
    resetGroupWeightPreview();
    return;
  }
  const groups = groupMap();
  const current = new Set();
  const jointMatrices = new Map();
  for (const mesh of Mesh.all) {
    if (!hasGroupWeights(mesh) || !mesh.mesh || typeof mesh.preview_controller?.updateGeometry !== 'function' || mesh.preview_controller.updateGeometry.length < 2) continue;
    mesh.mesh.updateWorldMatrix(true, false);
    const inverseMesh = mesh.mesh.matrixWorld.clone().invert();
    const restMesh = restWorldMatrix(mesh);
    const offsets = {};
    const source = new THREE.Vector3();
    const result = new THREE.Vector3();
    const transformed = new THREE.Vector3();
    for (const key of Object.keys(mesh.vertices)) {
      const weights = normalizedGroupWeights(mesh, key, groups);
      if (weights.length === 1 && weights[0][0] === mesh.parent.uuid) continue;
      source.fromArray(mesh.vertices[key]).applyMatrix4(restMesh);
      result.set(0, 0, 0);
      for (const [id, weight] of weights) {
        const joint = groups.get(id) || mesh.parent;
        let matrix = jointMatrices.get(joint);
        if (!matrix && joint.mesh) {
          joint.mesh.updateWorldMatrix(true, false);
          matrix = joint.mesh.matrixWorld.clone().multiply(restWorldMatrix(joint).invert());
          jointMatrices.set(joint, matrix);
        }
        if (matrix) {
          transformed.copy(source).applyMatrix4(matrix).applyMatrix4(inverseMesh);
        } else {
          transformed.fromArray(mesh.vertices[key]);
        }
        result.addScaledVector(transformed, weight);
      }
      offsets[key] = result.sub(transformed.fromArray(mesh.vertices[key])).toArray();
    }
    mesh.preview_controller.updateGeometry(mesh, offsets);
    if (mesh.shading === 'flat') mesh.mesh.geometry?.computeVertexNormals?.();
    current.add(mesh);
  }
  for (const mesh of previewed) {
    if (!current.has(mesh) && mesh.mesh && Mesh.all.includes(mesh)) mesh.preview_controller?.updateGeometry?.(mesh);
  }
  previewed.clear();
  for (const mesh of current) previewed.add(mesh);
}

export function unregisterGroupWeights() {
  resetGroupWeightPreview();
  action?.delete();
  clearAction?.delete();
  property?.delete();
  action = null;
  clearAction = null;
  property = null;
}
