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

const {
  collectBones,
  collectBoxes,
  mergeAddOn,
  readModelTree
} = require('../linked/modelTree');

function group(name, origin, children = [], properties = {}) {
  return {uuid: name, name, origin, children, ...properties};
}

function cube(uuid, from, to, properties = {}) {
  return {
    uuid, type: 'cube', from, to, origin: [0, 0, 0],
    faces: {north: {uv: [0, 0, 8, 8], texture: 0}}, ...properties
  };
}

function tree(outliner, elements = []) {
  return readModelTree({
    resolution: {width: 16, height: 16}, outliner, elements
  }, ['texture']);
}

function bone(bones, key) {
  return collectBones(bones).find((candidate) => candidate.key === key);
}

describe('readModelTree', () => {
  test('reads groups of the 5.0 file format from their own list', () => {
    const bones = readModelTree({
      groups: [{uuid: 'a', name: ' Root ', origin: [0, 1, 0]},
        {uuid: 'b', name: 'Head', origin: [0, 16, 0]}],
      outliner: [{uuid: 'a', children: [{uuid: 'b', children: []}]}],
      elements: []
    }, []);

    expect(bone(bones, 'root').offset).toEqual([0, 1, 0]);
    expect(bone(bones, 'head').offset).toEqual([0, 15, 0]);
  });

  test('adds a root bone like the mod when none exists', () => {
    const bones = tree([group('head', [0, 16, 0])]);

    expect(bones.map(({key}) => key)).toEqual(['root']);
    expect(bones[0].children.map(({key}) => key)).toEqual(['head']);
  });

  test('skips parts the mod does not export and faces without a texture',
      () => {
        const elements = [
          cube('hidden', [0, 0, 0], [1, 1, 1], {export: false}),
          cube('shown', [0, 0, 0], [2, 2, 2], {
            faces: {
              north: {uv: [0, 0, 1, 1], texture: 0},
              up: {uv: [0, 0, 1, 1], texture: null}
            }
          })
        ];
        const bones = tree([group('root', [0, 0, 0], ['hidden', 'shown',
          group('off', [0, 0, 0], ['shown'], {export: false})])], elements);

        expect(bones[0].faces).toHaveLength(1);
        expect(bones[0].children).toEqual([]);
      });

  test('places corners and turned UVs like Blockbench', () => {
    const [face] = tree([group('root', [1, 0, 0], ['box'])], [
      cube('box', [0, 0, 0], [2, 4, 6], {
        faces: {north: {uv: [0, 0, 8, 4], rotation: 90, texture: 0}}
      })])[0].faces;

    expect(face.positions).toEqual(
        [[1, 4, 0], [-1, 4, 0], [1, 0, 0], [-1, 0, 0]]);
    expect(face.uvs).toEqual([[0, 0.75], [0, 1], [0.5, 0.75], [0.5, 1]]);
  });

  test('derives missing face UVs from the box UV offset', () => {
    const face = tree([group('root', [0, 0, 0], ['box'])], [
      cube('box', [0, 0, 0], [4, 4, 4], {
        box_uv: true, uv_offset: [0, 0], faces: {north: {texture: 0}}
      })])[0].faces.at(-1);

    expect(face.uvs[0]).toEqual([0.25, 0.75]);
    expect(face.uvs[3]).toEqual([0.5, 0.5]);
  });
});

describe('mergeAddOn', () => {
  const base = () => tree([group('root', [0, 0, 0],
      [group('body', [0, 8, 0], ['torso'])])],
  [cube('torso', [0, 8, 0], [4, 16, 4])]);

  test('joins shared bones and adds new ones below them', () => {
    const bones = base();
    const differences = mergeAddOn(bones, tree([group('root', [0, 0, 0],
        [group('Body', [0, 8, 0], ['belt', group('bag', [0, 12, 4])])])],
    [cube('belt', [0, 8, 0], [4, 9, 4])]));

    expect(bone(bones, 'body').faces).toHaveLength(2);
    expect(bone(bones, 'body').children.map(({key}) => key)).toEqual(['bag']);
    expect(bone(bones, 'bag').offset).toEqual([0, 4, 4]);
    expect(differences).toEqual(
        {pivots: [], rotations: [], addedToRoot: []});
  });

  test('reports parts that move because the base pivot is used', () => {
    const bones = base();
    const differences = mergeAddOn(bones, tree([group('root', [0, 0, 0],
        [group('body', [0, 5, 0], ['belt'], {rotation: [0, 10, 0]})])],
    [cube('belt', [0, 8, 0], [4, 9, 4])]));

    expect(differences.pivots).toEqual(['body']);
    expect(differences.rotations).toEqual(['body']);
    expect(collectBoxes(bones)[1]).toEqual(
        {from: [0, 11, 0], to: [4, 12, 0]});
  });

  test('ignores other pivots of bones without own parts', () => {
    const differences = mergeAddOn(base(), tree([group('root', [0, 0, 0],
        [group('body', [0, 5, 0])])]));

    expect(differences.pivots).toEqual([]);
  });

  test('reports bones whose parent is missing in the base', () => {
    const bones = base();
    const differences = mergeAddOn(bones,
        tree([group('halo', [0, 30, 0])]));

    expect(differences.addedToRoot).toEqual(['halo']);
    expect(bone(bones, 'root').children.map(({key}) => key))
    .toEqual(['body', 'halo']);
  });

  test('a second add-on can use the bones of the first one', () => {
    const bones = base();
    mergeAddOn(bones, tree([group('body', [0, 8, 0],
        [group('bag', [0, 12, 4])])]));
    const differences = mergeAddOn(bones, tree([group('bag', [0, 12, 4],
        [group('charm', [0, 13, 4])])]));

    expect(differences.addedToRoot).toEqual([]);
    expect(bone(bones, 'bag').children.map(({key}) => key)).toEqual(['charm']);
  });
});
