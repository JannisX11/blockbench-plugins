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

const {cubeTexture} = require('../model/modelGeometry');
const {normalizeName} = require('../model/presetTypes');

const ROOT_BONE = 'root';
const PIVOT_TOLERANCE = 1.0e-3;

// Vertex order of THREE.BoxGeometry, which the UV corners of Blockbench rely on.
const FACE_CORNERS = {
  east: {normal: [1, 0, 0], corners: ['111', '110', '101', '100']},
  west: {normal: [-1, 0, 0], corners: ['010', '011', '000', '001']},
  up: {normal: [0, 1, 0], corners: ['010', '110', '011', '111']},
  down: {normal: [0, -1, 0], corners: ['001', '101', '000', '100']},
  south: {normal: [0, 0, 1], corners: ['011', '111', '001', '101']},
  north: {normal: [0, 0, -1], corners: ['110', '010', '100', '000']}
};

function subtract(first, second) {
  return first.map((value, axis) => value - second[axis]);
}

function isSameVector(first, second) {
  return first.every(
      (value, axis) => Math.abs(value - second[axis]) < PIVOT_TOLERANCE);
}

function toRadians(rotation) {
  return rotation.map((degrees) => degrees * Math.PI / 180);
}

function rotateZyx(vector, [angleX, angleY, angleZ]) {
  let [x, y, z] = vector;
  [y, z] = [y * Math.cos(angleX) - z * Math.sin(angleX),
    y * Math.sin(angleX) + z * Math.cos(angleX)];
  [x, z] = [x * Math.cos(angleY) + z * Math.sin(angleY),
    -x * Math.sin(angleY) + z * Math.cos(angleY)];
  [x, y] = [x * Math.cos(angleZ) - y * Math.sin(angleZ),
    x * Math.sin(angleZ) + y * Math.cos(angleZ)];

  return [x, y, z];
}

function boxUvFace(cube, faceName) {
  const [width, height, depth] = subtract(cube.to, cube.from).map(
      (length) => Math.floor(Math.abs(length) + 1.0e-7));
  const [u, v] = cube.uv_offset || [0, 0];
  const east = [u, v + depth, u + depth, v + depth + height];
  const west = [u + depth + width, v + depth,
    u + 2 * depth + width, v + depth + height];
  const faces = {
    east: cube.mirror_uv ? west : east,
    west: cube.mirror_uv ? east : west,
    up: [u + depth + width, v + depth, u + depth, v],
    down: [u + depth + 2 * width, v, u + depth + width, v + depth],
    south: [u + 2 * depth + width, v + depth,
      u + 2 * depth + 2 * width, v + depth + height],
    north: [u + depth, v + depth, u + depth + width, v + depth + height]
  };
  const [left, top, right, bottom] = faces[faceName];

  return cube.mirror_uv ? [right, top, left, bottom]
      : [left, top, right, bottom];
}

function faceUvCorners(uv, rotation, resolution) {
  const [left, top, right, bottom] = uv;
  let corners = [[left, top], [right, top], [left, bottom], [right, bottom]]
  .map(([u, v]) => [u / resolution.width, 1 - v / resolution.height]);
  for (let turns = Math.round((rotation || 0) / 90) % 4; turns > 0; turns--) {
    corners = [corners[2], corners[0], corners[3], corners[1]];
  }

  return corners;
}

function readCube(cube, bonePivot, resolution, texture) {
  const pivot = cube.origin || [0, 0, 0];
  const rotation = toRadians(cube.rotation || [0, 0, 0]);
  const offset = subtract(pivot, bonePivot);
  const inflate = cube.inflate || 0;
  const from = cube.from.map((value) => value - inflate);
  const to = cube.to.map((value) => value + inflate);

  return Object.entries(FACE_CORNERS)
  .filter(([faceName]) => {
    const face = cube.faces?.[faceName];
    return face ? face.texture !== null
        && (cube.box_uv || face.texture !== undefined) : !!cube.box_uv;
  })
  .map(([faceName, {normal, corners}]) => {
    const face = cube.faces?.[faceName];
    const positions = corners.map((corner) => {
      const point = [...corner].map(
          (side, axis) => (side === '1' ? to : from)[axis] - pivot[axis]);
      return rotateZyx(point, rotation)
      .map((value, axis) => value + offset[axis]);
    });

    return {
      texture: texture || null,
      normal: rotateZyx(normal, rotation),
      positions: positions,
      uvs: faceUvCorners(face?.uv || boxUvFace(cube, faceName),
          face?.rotation, resolution)
    };
  });
}

function readModelTree(model, textures) {
  const elements = new Map((model.elements || []).map(
      (element) => [element.uuid, element]));
  const groups = new Map((model.groups || []).map(
      (group) => [group.uuid, group]));
  const resolution = {
    width: model.resolution?.width || 16,
    height: model.resolution?.height || 16
  };

  const hasTexturePerCube = model.meta?.model_format !== 'modded_entity';
  const textureOf = (cube) => {
    const index = hasTexturePerCube ? cubeTexture(cube) : 0;

    return textures[index ?? 0];
  };

  const readBone = (node, parentPivot) => {
    const group = {...groups.get(node.uuid), ...node};
    if (group.export === false) {
      return null;
    }

    const pivot = group.origin || [0, 0, 0];
    const children = node.children || [];
    const cubes = children
    .map((child) => typeof child === 'string' && elements.get(child))
    .filter((element) => element && element.export !== false
        && (element.type || 'cube') === 'cube');

    return {
      key: normalizeName(group.name),
      name: String(group.name || '').trim(),
      pivot: pivot,
      offset: subtract(pivot, parentPivot),
      rotation: group.rotation || [0, 0, 0],
      cubeCount: cubes.length,
      faces: cubes.flatMap(
          (cube) => readCube(cube, pivot, resolution, textureOf(cube))),
      children: children
      .filter((child) => typeof child === 'object')
      .map((child) => readBone(child, pivot))
      .filter(Boolean)
    };
  };

  return withRootBone((model.outliner || [])
  .filter((node) => typeof node === 'object')
  .map((node) => readBone(node, [0, 0, 0]))
  .filter(Boolean));
}

function collectBones(bones, collected = []) {
  bones.forEach((bone) => {
    collected.push(bone);
    collectBones(bone.children, collected);
  });

  return collected;
}

function withRootBone(bones) {
  if (collectBones(bones).some((bone) => bone.key === ROOT_BONE)) {
    return bones;
  }

  return [{
    key: ROOT_BONE,
    name: ROOT_BONE,
    pivot: [0, 0, 0],
    offset: [0, 0, 0],
    rotation: [0, 0, 0],
    cubeCount: 0,
    faces: [],
    children: bones
  }];
}

/**
 * Same rule as in the mod: shared bones keep the pivot and rotation of the base model.
 * Changes baseBones in place.
 */
function mergeAddOn(baseBones, addOnBones) {
  const basesByKey = new Map();
  collectBones(baseBones).forEach((bone) => {
    if (!basesByKey.has(bone.key)) {
      basesByKey.set(bone.key, bone);
    }
  });
  const newChildren = [];
  const differences = {pivots: [], rotations: [], addedToRoot: []};

  const newBone = (addOnBone) => {
    const children = [];
    addOnBone.children.forEach((child) => {
      if (basesByKey.has(child.key)) {
        mergeBone(child, basesByKey.get(child.key));
      } else {
        children.push(newBone(child));
      }
    });

    return {...addOnBone, children: children};
  };
  const mergeBone = (addOnBone, parent) => {
    const base = basesByKey.get(addOnBone.key);
    if (!base) {
      if (parent.key === ROOT_BONE) {
        differences.addedToRoot.push(addOnBone.name);
      }
      newChildren.push([parent, newBone(addOnBone)]);
      return;
    }

    const movesParts = addOnBone.cubeCount > 0
        || addOnBone.children.some((child) => !basesByKey.has(child.key));
    if (movesParts && !isSameVector(base.pivot, addOnBone.pivot)) {
      differences.pivots.push(addOnBone.name);
    }
    if (movesParts && !isSameVector(base.rotation, addOnBone.rotation)) {
      differences.rotations.push(addOnBone.name);
    }
    base.cubeCount += addOnBone.cubeCount;
    base.faces.push(...addOnBone.faces);
    addOnBone.children.forEach((child) => mergeBone(child, base));
  };

  addOnBones.forEach((bone) => mergeBone(bone, basesByKey.get(ROOT_BONE)));
  newChildren.forEach(([parent, bone]) => parent.children.push(bone));

  return differences;
}

function collectBoxes(bones, parentPosition = [0, 0, 0]) {
  return bones.flatMap((bone) => {
    const position = bone.offset.map(
        (value, axis) => value + parentPosition[axis]);
    const axisValues = (face, axis) => face.positions.map(
        (point) => point[axis] + position[axis]);

    return [
      ...bone.faces.map((face) => ({
        from: [0, 1, 2].map((axis) => Math.min(...axisValues(face, axis))),
        to: [0, 1, 2].map((axis) => Math.max(...axisValues(face, axis)))
      })),
      ...collectBoxes(bone.children, position)
    ];
  });
}

module.exports = {
  collectBones,
  collectBoxes,
  mergeAddOn,
  readModelTree,
  withRootBone
};
