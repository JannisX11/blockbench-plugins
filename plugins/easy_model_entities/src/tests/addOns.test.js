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

const {buildAddOns} = require('../builders/addOns');
const {
  buildModProjectFiles,
  buildPackBundle
} = require('../builders/exporter');
const {fixtureExportOptions, fixtureSettings} = require('./fixtureData');

const MODEL_PATH = 'assets/example/easy_model_entities/models/';
const TEXTURE_PATH = 'assets/example/textures/entity/';

function texture(index, properties = {}) {
  return {
    index, name: `texture_${index}.png`, namespace: '', folder: '', path: '',
    bytes: `own ${index}`, sharedWithBase: false, ...properties
  };
}

function addOn(id, textures = [texture(0)]) {
  const faces = {
    north: {texture: 0}, south: {texture: 1}, up: {texture: null}
  };

  return {
    id, textures, modelBytes: `model ${id}`, model: {elements: [{faces}]}
  };
}

function pathsOf(files) {
  return files.map((file) => file.path);
}

describe('buildAddOns', () => {
  test('writes the model, its used textures and the render profile entry',
      () => {
        const result = buildAddOns(fixtureSettings(),
            [addOn('Red Bag', [texture(0), texture(1), texture(2)])]);

        expect(result.entries).toEqual([{
          model: 'example:easy_model_entities/models/red_bag',
          textures: {
            0: 'example:textures/entity/red_bag.png',
            1: 'example:textures/entity/red_bag_1.png'
          }
        }]);
        expect(pathsOf(result.files)).toEqual([`${MODEL_PATH}red_bag.bbmodel`,
          `${TEXTURE_PATH}red_bag.png`, `${TEXTURE_PATH}red_bag_1.png`]);
        expect(result.files[0].content).toBe('model Red Bag');
        expect(result.issues).toEqual([]);
      });

  test('leaves out textures the mod shares with the base model', () => {
    const result = buildAddOns(fixtureSettings(),
        [addOn('hat', [texture(0, {sharedWithBase: true})])]);

    expect(result.entries).toEqual(
        [{model: 'example:easy_model_entities/models/hat'}]);
  });

  test('keeps the textures of the render profile', () => {
    const result = buildAddOns(fixtureSettings(), [addOn('bag', [
      texture(0, {
        override: {location: 'other:textures/entity/red.png', bytes: 'red'}
      }),
      texture(1, {
        override: {location: 'minecraft:textures/block/stone.png', bytes: null}
      })
    ])]);

    expect(result.entries[0].textures).toEqual({
      0: 'example:textures/entity/red.png',
      1: 'minecraft:textures/block/stone.png'
    });
    expect(result.files[1]).toEqual(
        {path: `${TEXTURE_PATH}red.png`, content: 'red', binary: true});
  });

  test('never overwrites the base model or another add-on', () => {
    const result = buildAddOns(fixtureSettings(),
        [addOn('lizard'), addOn('hat'), addOn('hat')]);

    expect(result.entries.map(({model}) => model.split('/').pop()))
    .toEqual(['lizard_2', 'hat', 'hat_2']);
  });

  test('keeps the entry of an add-on that already is in the target', () => {
    const keptEntry = {model: 'shared:easy_model_entities/models/hat'};

    expect(buildAddOns(fixtureSettings(), [{keptEntry}])).toEqual(
        {entries: [keptEntry], files: [], issues: []});
  });

  test('reports a used texture that could not be read', () => {
    const {issues} = buildAddOns(fixtureSettings(),
        [addOn('hat', [texture(0, {bytes: null}), texture(2, {bytes: null})])]);

    expect(issues.map(({code}) => code)).toEqual(['ADD_ON_TEXTURE_UNREADABLE']);
  });
});

describe('exports with add-ons', () => {
  test('the resource pack holds the add-on, the readme names the mod version',
      () => {
        const settings = fixtureSettings();
        const bundle = buildPackBundle(settings, {
          ...fixtureExportOptions(settings),
          addOns: buildAddOns(settings, [addOn('hat')])
        });

        expect(pathsOf(bundle.resourcepack)).toEqual(expect.arrayContaining(
            [`${MODEL_PATH}hat.bbmodel`, `${TEXTURE_PATH}hat.png`]));
        expect(bundle.renderProfile.add_ons).toHaveLength(1);
        expect(bundle.readme.content).toContain('2.8.0 or newer');
      });

  test('fields written by hand survive an export into the mod project', () => {
    const settings = fixtureSettings();
    const existing = {
      add_ons: [{model: 'example:easy_model_entities/models/horns'}],
      texture_blends: {eyes: 'emissive'},
      rendering: {scale: 3}
    };
    const {renderProfile} = buildModProjectFiles(settings, {
      ...fixtureExportOptions(settings), existingRenderProfile: existing
    });

    expect(renderProfile.add_ons).toEqual(existing.add_ons);
    expect(renderProfile.texture_blends).toEqual(existing.texture_blends);
    expect(renderProfile.rendering).not.toEqual(existing.rendering);
  });

  test('linked add-ons replace the ones of the existing render profile', () => {
    const settings = fixtureSettings();
    const {renderProfile} = buildModProjectFiles(settings, {
      ...fixtureExportOptions(settings),
      addOns: buildAddOns(settings, [addOn('hat')]),
      existingRenderProfile: {add_ons: [{model: 'example:old'}]}
    });

    expect(renderProfile.add_ons[0].model).toBe(
        'example:easy_model_entities/models/hat');
  });
});
