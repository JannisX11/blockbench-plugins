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

// The light terms match the cube shader of Blockbench, so both look the same.
const VERTEX_SHADER = `
uniform bool SHADE;
centroid varying vec2 vUv;
varying float light;
void main() {
  light = 1.0;
  if (SHADE) {
    vec3 N = normalize(vec3(modelMatrix * vec4(normal, 0.0)));
    light = (1.0 + N.y) * 0.25 - N.x * N.x * 0.15 + N.z * N.z * 0.05 + 0.5;
  }
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const FRAGMENT_SHADER = `
uniform sampler2D map;
uniform bool textured;
uniform float opacity;
centroid varying vec2 vUv;
varying float light;
void main() {
  vec4 color = textured ? texture2D(map, vUv) : vec4(0.6, 0.6, 0.6, 1.0);
  if (color.a < 0.01) discard;
  gl_FragColor = vec4(color.rgb * light, color.a * opacity);
}`;

const FACE_INDICES = [0, 2, 1, 2, 3, 1];
const DEPTH_RENDER_ORDER = 10;
const COLOR_RENDER_ORDER = 11;

function createTexture(source) {
  const image = new Image();
  const texture = new THREE.Texture(image);
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  image.onload = () => {
    texture.needsUpdate = true;
  };
  image.src = source;

  return texture;
}

function createMaterial(texture, opacity, writesColor) {
  return new THREE.ShaderMaterial({
    uniforms: {
      SHADE: {value: settings.shading.value},
      map: {value: texture},
      textured: {value: !!texture},
      opacity: {value: opacity}
    },
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
    side: THREE.DoubleSide,
    transparent: true,
    colorWrite: writesColor,
    depthWrite: !writesColor,
    polygonOffset: true,
    polygonOffsetFactor: 0,
    polygonOffsetUnits: 4
  });
}

function createGeometry(faces) {
  const geometry = new THREE.BufferGeometry();
  const floats = (values) => new THREE.Float32BufferAttribute(values, 3);
  geometry.setAttribute('position',
      floats(faces.flatMap((face) => face.positions.flat())));
  geometry.setAttribute('normal',
      floats(faces.flatMap((face) => face.positions.flatMap(
          () => face.normal))));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(
      faces.flatMap((face) => face.uvs.flat()), 2));
  geometry.setIndex(faces.flatMap((face, position) => FACE_INDICES.map(
      (index) => index + position * 4)));

  return geometry;
}

function playingAnimators(key) {
  if (!Animator.open) {
    return [];
  }

  return Animation.all.filter((animation) => animation.playing)
  .flatMap((animation) => Object.values(animation.animators))
  .filter((animator) => animator.type === 'bone'
      && normalizeName(animator.name) === key);
}

class GhostModel {
  #materials = new Map();
  #bones = [];

  constructor(bones, {opacity, findGroup}) {
    this.opacity = opacity;
    this.findGroup = findGroup;
    this.root = new THREE.Object3D();
    this.root.no_export = true;
    bones.forEach((bone) => this.root.add(this.#createBone(bone)));

    const updateMatrixWorld = this.root.updateMatrixWorld;
    this.root.updateMatrixWorld = (force) => {
      if (this.root.visible) {
        this.#followProjectBones();
      }
      updateMatrixWorld.call(this.root, force);
    };
  }

  #materialsOf(source) {
    if (!this.#materials.has(source)) {
      const texture = source ? createTexture(source) : null;
      this.#materials.set(source, [
        createMaterial(texture, this.opacity, false),
        createMaterial(texture, this.opacity, true)
      ]);
    }

    return this.#materials.get(source);
  }

  #createBone(bone) {
    const node = new THREE.Object3D();
    node.rotation.order = 'ZYX';
    node.position.fromArray(bone.offset);
    node.rotation.set(...bone.rotation.map(
        (degrees) => degrees * Math.PI / 180));
    this.#bones.push({
      node: node,
      bone: bone,
      position: node.position.clone(),
      rotation: node.rotation.clone()
    });

    Map.groupBy(bone.faces, (face) => face.texture)
    .forEach((faces, source) => this.#addMeshes(node, faces, source));
    bone.children.forEach((child) => node.add(this.#createBone(child)));

    return node;
  }

  // Two passes: the first one only fills the depth, so faces inside of the ghost stay hidden.
  #addMeshes(node, faces, source) {
    const geometry = createGeometry(faces);
    const orders = [DEPTH_RENDER_ORDER, COLOR_RENDER_ORDER];
    this.#materialsOf(source).forEach((material, pass) => {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.renderOrder = orders[pass];
      mesh.raycast = () => {
      };
      node.add(mesh);
    });
  }

  // The clips of the open model can move bones that only exist in an add-on.
  #playOwnClips({node, bone, position, rotation}) {
    node.position.copy(position);
    node.rotation.copy(rotation);
    node.scale.set(1, 1, 1);
    playingAnimators(bone.key).forEach((animator) => {
      const [x, y, z] = animator.interpolate('position') || [0, 0, 0];
      const angles = animator.interpolate('rotation') || [0, 0, 0];
      const scale = animator.interpolate('scale') || [1, 1, 1];
      node.position.set(node.position.x + x, node.position.y + y,
          node.position.z + z);
      node.rotation.set(node.rotation.x + Math.degToRad(angles[0]),
          node.rotation.y + Math.degToRad(angles[1]),
          node.rotation.z + Math.degToRad(angles[2]));
      node.scale.multiply(new THREE.Vector3(...scale));
    });
  }

  #followProjectBones() {
    this.#bones.forEach((ghostBone) => {
      const {node, bone, position, rotation} = ghostBone;
      const object = bone.follows && this.findGroup(bone.key);
      if (!object) {
        this.#playOwnClips(ghostBone);
        return;
      }

      if (bone.follows === 'place') {
        node.position.copy(object.position);
        node.rotation.copy(object.rotation);
      } else {
        node.position.copy(position).add(object.position)
        .sub(object.fix_position);
        node.rotation.set(
            rotation.x + object.rotation.x - object.fix_rotation.x,
            rotation.y + object.rotation.y - object.fix_rotation.y,
            rotation.z + object.rotation.z - object.fix_rotation.z);
      }
      node.scale.copy(object.scale);
    });
  }

  dispose() {
    this.root.removeFromParent();
    this.root.traverse((node) => node.geometry?.dispose());
    this.#materials.forEach((materials) => materials.forEach((material) => {
      material.uniforms.map.value?.dispose();
      material.dispose();
    }));
  }
}

module.exports = {GhostModel};
