import { isGroupMesh, normalizedGroupWeights } from './azure-group-weights.js';

const activeMeshes = new Map();
const dirtyMeshes = new Set();
let dirtyAll = true;

export function groupHeatmapColor(weight) {
  const value = Math.max(0, Math.min(1, Number(weight) || 0));
  if (value === 0) return [0, 0.03, 0.08];
  if (value < 0.25) return [0, 0, value * 4];
  if (value < 0.5) {
    const fade = (value - 0.25) * 4;
    return [0, fade, 1 - fade];
  }
  if (value < 0.75) return [(value - 0.5) * 4, 1, 0];
  return [1, 1 - (value - 0.75) * 4, 0];
}

export function buildGroupHeatmapColors(element, target, groups, position) {
  if (!isGroupMesh(element) || !position || position.itemSize !== 3) return null;
  const colors = new Float32Array(position.count * 3);
  const cache = new Map();
  let index = 0;

  for (const face of Object.values(element.faces || {})) {
    const keys = face?.vertices;
    if (!Array.isArray(keys) || (keys.length !== 3 && keys.length !== 4)) continue;
    for (const key of keys) {
      const vertex = element.vertices[key];
      if (!vertex || index >= position.count) return null;
      const offset = index * 3;
      if (position.array && vertex.some((value, axis) => Math.abs(Math.fround(value) - position.array[offset + axis]) > 1e-4)) return null;
      let color = cache.get(key);
      if (!color) {
        const weight = target ? normalizedGroupWeights(element, key, groups).find(([id]) => id === target)?.[1] || 0 : 0;
        color = groupHeatmapColor(weight);
        cache.set(key, color);
      }
      colors.set(color, offset);
      index++;
    }
  }
  return index === position.count ? colors : null;
}

function attribute(geometry, name) {
  return geometry?.getAttribute?.(name) || geometry?.attributes?.[name];
}

function restore(element, state) {
  if (state.object.material === state.material) state.object.material = state.originalMaterial;
  if (attribute(state.geometry, 'color') === state.heatColor) {
    if (state.originalColor) state.geometry.setAttribute('color', state.originalColor);
    else state.geometry.deleteAttribute?.('color');
  }
  activeMeshes.delete(element);
}

export function clearGroupHeatmap() {
  for (const [element, state] of activeMeshes) restore(element, state);
  dirtyMeshes.clear();
  dirtyAll = true;
}

export function invalidateGroupHeatmap(element = null) {
  if (element) dirtyMeshes.add(element);
  else dirtyAll = true;
}

export function syncGroupHeatmap(elements, target, groups, material) {
  if (!material || typeof THREE === 'undefined') {
    clearGroupHeatmap();
    return;
  }
  const current = new Set(elements.filter(element => isGroupMesh(element) && element.mesh?.geometry));
  for (const [element, state] of activeMeshes) {
    if (!current.has(element) || element.mesh !== state.object || element.mesh.geometry !== state.geometry) restore(element, state);
  }

  for (const element of current) {
    const object = element.mesh;
    const geometry = object.geometry;
    const position = attribute(geometry, 'position');
    const color = attribute(geometry, 'color');
    const previous = activeMeshes.get(element);
    if (!position || !geometry.setAttribute) {
      if (previous) restore(element, previous);
      continue;
    }

    if (previous && !dirtyAll && !dirtyMeshes.has(element) &&
        previous.target === target && previous.position === position &&
        previous.heatColor === color && previous.material === material && object.material === material) continue;

    const colors = buildGroupHeatmapColors(element, target, groups, position);
    if (!colors) {
      if (previous) restore(element, previous);
      continue;
    }

    const originalMaterial = previous && object.material === previous.material ? previous.originalMaterial : object.material;
    const originalColor = previous && color === previous.heatColor ? previous.originalColor : color;
    let heatColor = previous?.heatColor;
    if (!heatColor || heatColor.array.length !== colors.length) {
      heatColor = new THREE.BufferAttribute(colors, 3);
    } else {
      heatColor.array.set(colors);
      heatColor.needsUpdate = true;
    }
    geometry.setAttribute('color', heatColor);
    object.material = material;
    activeMeshes.set(element, {
      object, geometry, position, target, originalMaterial, originalColor, heatColor, material,
    });
  }
  dirtyMeshes.clear();
  dirtyAll = false;
}
