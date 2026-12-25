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

const {clipLengths, findAddOnIssues} = require('../linked/addOnIssues');
const {mergeAddOn, readModelTree} = require('../linked/modelTree');
const {describeModelFile} = require('../model/modelGeometry');

function cube(uuid, faces) {
  return {
    uuid, name: uuid, type: 'cube', from: [0, 0, 0], to: [1, 1, 1],
    origin: [0, 0, 0], faces
  };
}

function modelFile({elements = [], loose = [], animations = []}) {
  return {
    meta: {model_format: 'eme_entity'},
    resolution: {width: 16, height: 16},
    textures: [{name: 'cloth.png'}, {name: 'gold.png'}],
    elements: [...elements, ...loose],
    outliner: [
      {
        uuid: 'body', name: 'body', origin: [0, 0, 0],
        children: elements.map((element) => element.uuid)
      },
      ...loose.map((element) => element.uuid)
    ],
    animations
  };
}

function linkedModel(contents) {
  const model = modelFile(contents);

  return {
    bones: readModelTree(model, ['cloth', 'gold']),
    clips: clipLengths(model.animations),
    geometry: describeModelFile(model, ['root', 'body'])
  };
}

function issuesOf(base, addOn) {
  return findAddOnIssues('gear', base, addOn,
      mergeAddOn(base.bones, addOn.bones));
}

const codes = (issues) => issues.map(({code}) => code);
const textured = {north: {texture: 0}};

describe('findAddOnIssues', () => {
  test('finds nothing for a matching add-on', () => {
    expect(issuesOf(linkedModel({elements: [cube('torso', textured)]}),
        linkedModel({elements: [cube('belt', textured)]})))
    .toEqual({errors: [], warnings: []});
  });

  test('names the add-on in problems of its cubes', () => {
    const {errors, warnings} = issuesOf(linkedModel({}), linkedModel({
      elements: [cube('satchel', {north: {texture: 0}, up: {texture: 1}}),
        cube('strap', {north: {texture: 0}, up: {}})],
      loose: [cube('buckle', textured)]
    }));

    expect(codes(errors)).toEqual(['CUBE_OUTSIDE_GROUP']);
    expect(errors[0].message).toMatch(/gear.*buckle/s);
    expect(codes(warnings)).toEqual(
        ['MIXED_TEXTURES_PER_CUBE', 'UNTEXTURED_FACES']);
    expect(warnings[0].message).toMatch(/gear.*satchel/s);
    expect(warnings[1].message).toMatch(/gear.*strap/s);
  });

  test('reports an add-on that exceeds the cube limit with its base', () => {
    const cubes = (name, count) => Array.from({length: count},
        (_, index) => cube(`${name}${index}`, textured));
    const base = () => linkedModel({elements: cubes('base', 500)});

    expect(codes(issuesOf(base(),
        linkedModel({elements: cubes('gear', 12)})).errors)).toEqual([]);
    expect(codes(issuesOf(base(),
        linkedModel({elements: cubes('gear', 13)})).errors))
    .toEqual(['LINKED_MODEL_BUDGET']);
  });

  test('reports shared animations with another length', () => {
    const {warnings} = issuesOf(
        linkedModel({
          animations: [{name: 'walk', length: 1}, {name: 'idle', length: 2}]
        }),
        linkedModel({
          animations: [{name: ' Walk', length: 1.5}, {name: 'idle', length: 2},
            {name: 'sit', length: 3}]
        }));

    expect(warnings).toHaveLength(1);
    expect(warnings[0].message).toContain('walk');
    expect(warnings[0].message).not.toContain('idle');
  });
});

describe('preview textures', () => {
  const mixed = cube('satchel', {up: {texture: 0}, north: {texture: 1}});
  const shownTextures = (format) => {
    const model = modelFile({elements: [mixed]});
    model.meta.model_format = format;

    return readModelTree(model, ['cloth', 'gold'])[0].children[0].faces.map(
        (face) => face.texture);
  };

  test('shows one texture per cube like the mod', () => {
    expect(shownTextures('eme_entity')).toEqual(['gold', 'gold']);
    expect(shownTextures('modded_entity')).toEqual(['cloth', 'cloth']);
  });
});
