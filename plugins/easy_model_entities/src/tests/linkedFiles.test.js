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

const fs = require('fs');
const os = require('os');
const path = require('path');

const {
  findAddOnProfiles,
  findBaseTexture,
  findSharedTexture,
  resolveTextureSources
} = require('../linked/linkedFiles');
const {collectAddOns} = require('../linked/composition');

const PROFILE_FOLDER = 'example/easy_model_entities/render_profiles/entity/';

let packRoot;

function writeAsset(file, content) {
  const fullPath = path.join(packRoot, 'assets', file);
  fs.mkdirSync(path.dirname(fullPath), {recursive: true});
  fs.writeFileSync(fullPath, content);
}

function modelFile(id) {
  return path.join(packRoot, 'assets/example/easy_model_entities/models',
      `${id}.bbmodel`);
}

beforeEach(() => {
  packRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'eme-linked-'));
  writeAsset(`${PROFILE_FOLDER}guard.json`, JSON.stringify({
    model: 'example:easy_model_entities/models/guard',
    texture: 'example:textures/entity/guard.png',
    add_ons: [
      {model: 'example:easy_model_entities/models/beard'},
      {
        model: 'example:easy_model_entities/models/backpack',
        textures: {0: 'example:textures/entity/red.png'}
      }
    ]
  }));
  writeAsset(`${PROFILE_FOLDER}plain.json`,
      JSON.stringify({model: 'example:easy_model_entities/models/plain'}));
});

afterEach(() => {
  fs.rmSync(packRoot, {recursive: true, force: true});
});

describe('findAddOnProfiles', () => {
  test('lists the add-ons of a base model', () => {
    const [profile] = findAddOnProfiles(fs, modelFile('guard'));

    expect(profile.id).toBe('example:entity/guard');
    expect(profile.base).toBeNull();
    expect(profile.addOns.map(({file}) => path.resolve(file))).toEqual(
        [modelFile('beard'), modelFile('backpack')].map(
            (file) => path.resolve(file)));
    expect(profile.addOns[1].textures).toEqual(
        {0: 'example:textures/entity/red.png'});
  });

  test('finds the base model and the other add-ons of an add-on', () => {
    const [profile] = findAddOnProfiles(fs, modelFile('backpack'));

    expect(path.resolve(profile.base.file)).toBe(
        path.resolve(modelFile('guard')));
    expect(profile.base.textures).toEqual(
        {0: 'example:textures/entity/guard.png'});
    expect(profile.addOns.map(({current}) => current)).toEqual([false, true]);
  });

  test('ignores profiles without add-ons and models outside of a pack', () => {
    expect(findAddOnProfiles(fs, modelFile('plain'))).toEqual([]);
    expect(findAddOnProfiles(fs, path.join(packRoot, 'guard.bbmodel')))
    .toEqual([]);
  });

  test('skips a broken render profile', () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {
    });
    writeAsset(`${PROFILE_FOLDER}broken.json`, '{');

    expect(findAddOnProfiles(fs, modelFile('guard'))).toHaveLength(1);
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });
});

describe('collectAddOns', () => {
  const GLOBALS = ['Project', 'ModelProject', 'Texture', 'requireNativeModule'];

  beforeEach(() => {
    global.Project = {save_path: modelFile('guard')};
    global.ModelProject = {all: []};
    global.Texture = {all: []};
    global.requireNativeModule = () => fs;
  });

  afterEach(() => GLOBALS.forEach((name) => delete global[name]));

  function previewOf(...shownIds) {
    const [composition] = findAddOnProfiles(fs, modelFile('guard'));
    const shown = composition.addOns.filter(
        ({file}) => shownIds.includes(path.basename(file, '.bbmodel')));

    return {composition, shown};
  }

  test('skips add-ons the preview could not read', () => {
    writeAsset('example/easy_model_entities/models/beard.bbmodel', '{}');
    writeAsset('example/easy_model_entities/models/backpack.bbmodel', '{');

    expect(collectAddOns(previewOf('beard')).map(({id}) => id))
    .toEqual(['beard']);
  });

  test('finds a saved add-on tab from an unsaved base model', () => {
    writeAsset('example/easy_model_entities/models/beard.bbmodel', '{}');
    global.Project = {name: 'guard'};
    global.ModelProject.all = [{
      name: 'beard', saved: true, save_path: modelFile('beard'),
      format: {id: 'eme_entity'}
    }];
    const addOn = {file: 'beard.bbmodel', textures: {}};

    expect(collectAddOns({composition: {addOns: [addOn]}, shown: [addOn]}))
    .toHaveLength(1);
  });

  test('keeps the entry of a missing add-on inside the export folder', () => {
    expect(collectAddOns(previewOf(), packRoot)
    .map(({keptEntry}) => keptEntry.model)).toEqual([
      'example:easy_model_entities/models/beard',
      'example:easy_model_entities/models/backpack'
    ]);
  });
});

describe('findBaseTexture', () => {
  test('ignores textures without a name', () => {
    expect(findBaseTexture({name: ''}, modelFile('beard'),
        [{name: ''}])).toBeUndefined();
  });
});

describe('resolveTextureSources', () => {
  const baseTextures = [{name: 'guard.png', source: 'base'}];

  test('uses the texture of the render profile first', () => {
    writeAsset('example/textures/entity/red.png', 'red');

    expect(resolveTextureSources(fs,
        {textures: [{name: 'backpack.png', source: 'own'}]},
        modelFile('backpack'), {0: 'example:textures/entity/red.png'},
        baseTextures)).toEqual(['data:image/png;base64,cmVk']);
  });

  test('shares a texture without a path with the base model', () => {
    const textures = [
      {name: 'Guard', source: 'own'},
      {name: 'guard.png', namespace: 'other', source: 'located'},
      {name: 'beard.png', source: 'own'}
    ];

    expect(resolveTextureSources(fs, {textures}, modelFile('beard'), {},
        baseTextures)).toEqual(['base', 'located', 'own']);
  });

  test('reads a texture from its file when the model has no pixels', () => {
    writeAsset('example/textures/entity/beard.png', 'red');
    const textures = [
      {name: 'beard.png', relative_path: '../../textures/entity/beard.png'},
      {name: 'gone.png', relative_path: '../../textures/entity/gone.png'}
    ];

    expect(resolveTextureSources(fs, {textures}, modelFile('beard'), {},
        [])).toEqual(['data:image/png;base64,cmVk', null]);
  });
});

const LOCATION = 'example:textures/entity/skin.png';

describe('findSharedTexture', () => {
  test('a base texture is used by add-ons with the same texture name', () => {
    const gear = {name: 'gear', textures: [{name: 'Skin.png', location: ''}]};
    const hat = {name: 'hat', textures: [{name: 'hat.png', location: ''}]};

    expect(findSharedTexture({name: 'skin', location: ''}, [gear, hat], true))
    .toEqual({replacedBy: null, usedBy: ['gear']});
  });

  test('an add-on texture without a location is replaced by the base', () => {
    const body = {
      name: 'body', isBase: true, textures: [{name: 'skin.png', location: LOCATION}]
    };

    expect(findSharedTexture({name: 'skin.png', location: ''}, [body], false))
    .toEqual({replacedBy: 'body', usedBy: []});
  });

  test('the same texture file is shared in both directions', () => {
    const texture = {name: 'skin.png', location: LOCATION};
    const body = {name: 'body', isBase: true, textures: [texture]};

    expect(findSharedTexture(texture, [body], false))
    .toEqual({replacedBy: null, usedBy: ['body']});
    expect(findSharedTexture(texture, [{...body, isBase: false}], true))
    .toEqual({replacedBy: null, usedBy: ['body']});
  });

  test('add-ons do not share textures that only have the same name', () => {
    const hat = {name: 'hat', textures: [{name: 'skin.png', location: ''}]};

    expect(findSharedTexture({name: 'skin.png', location: ''}, [hat], false))
    .toBeNull();
  });
});
