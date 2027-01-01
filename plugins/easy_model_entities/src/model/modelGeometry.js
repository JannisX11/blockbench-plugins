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

// Same order as in the mod, which uses the texture of the first face for the whole cube.
const FACE_NAMES = ['north', 'east', 'south', 'west', 'up', 'down'];

function faceTextures(cube) {
  return FACE_NAMES.map((faceName) => cube.faces?.[faceName]?.texture)
  .filter((texture) => texture !== null && texture !== undefined
      && texture !== false);
}

function cubeTexture(cube) {
  return faceTextures(cube)[0];
}

function hasMixedTextures(cube) {
  return new Set(faceTextures(cube)).size > 1;
}

function hasUntexturedFaces(cube) {
  return !cube.box_uv && Object.values(cube.faces || {}).some(
      (face) => face.texture === undefined || face.texture === false);
}

function hasUnsupportedFaceRotation(cube) {
  return Object.values(cube.faces || {}).some(
      (face) => !!face?.rotation && face.rotation % 90 !== 0);
}

function namesOf(nodes) {
  return nodes.map((node) => node.name || '');
}

function describeElements(elements, rootNodes, hasTextures) {
  const cubes = elements.filter((element) => element.type === 'cube');

  return {
    unsupportedElements: elements
    .filter((element) => element.type !== 'cube')
    .map((element) => `${element.name || ''} (${element.type})`),
    rootCubes: namesOf(rootNodes.filter((node) => node.type === 'cube')),
    rotatedFaceCubes: namesOf(cubes.filter(hasUnsupportedFaceRotation)),
    mixedTextureCubes: namesOf(cubes.filter(hasMixedTextures)),
    untexturedCubes: hasTextures ? namesOf(cubes.filter(hasUntexturedFaces))
        : []
  };
}

function describeModelFile(model, groupNames) {
  const elements = (model.elements || []).map(
      (element) => ({...element, type: element.type || 'cube'}));
  const rootIds = new Set((model.outliner || []).filter(
      (node) => typeof node === 'string'));
  const textures = model.textures || [];

  return {
    formatId: model.meta?.model_format || '',
    ...describeElements(elements,
        elements.filter((element) => rootIds.has(element.uuid)),
        textures.length > 0),
    textureNames: namesOf(textures),
    exportedGroupNames: groupNames
  };
}

module.exports = {
  cubeTexture,
  describeElements,
  describeModelFile,
  FACE_NAMES,
  hasMixedTextures,
  namesOf
};
