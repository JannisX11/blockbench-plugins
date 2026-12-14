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

const {BlockbenchAdapter} = require('../BlockbenchAdapter');
const {
  EXAMPLE_MODELS,
  exampleDetails,
  exampleGroups,
  exampleModel,
  loadExample
} = require('../ui/exampleDialog');

describe('example models', () => {
  test.each(EXAMPLE_MODELS.map((example) => example.id))(
      '%s opens without files and has no vanilla texture', (id) => {
        const model = exampleModel(id);
        expect(['eme_entity', 'modded_entity']).toContain(model.meta.model_format);
        expect(model.textures.length).toBeGreaterThan(0);
        model.textures.forEach((texture) => {
          expect(texture.source).toMatch(/^data:image\/png;base64,/);
          expect(texture.namespace).not.toBe('minecraft');
        });
      });

  test.each(EXAMPLE_MODELS.map((example) => example.id))(
      '%s has a preview, a description and translated details', (id) => {
        const details = exampleDetails(id);
        expect(details.preview).toMatch(/^data:image\/png;base64,/);
        Object.values(details).forEach((value) => expect(value).not.toMatch(/^eme\./));
      });

  test('groups keep the list order and contain every example once', () => {
    const groups = exampleGroups();
    expect(groups.map((group) => group.id)[0]).toBe('biped');
    expect(groups.map((group) => group.id).slice(-2)).toEqual(['block_entity', 'helper']);
    expect(groups.flatMap((group) => group.examples.map((example) => example.id)).sort())
    .toEqual(EXAMPLE_MODELS.map((example) => example.id).sort());
  });

  test('details list the clips of the model', () => {
    expect(exampleDetails('little_explorer').name).toBe('Little Explorer');
    expect(exampleDetails('music_box').clips).toBe('idle');
    expect(exampleDetails('training_dummy').clips).toBe('none');
  });

  test.each([
    ['scarecrow', 'block_entity', 'static'],
    ['stone_turtle', 'entity', 'amphibious_wandering'],
    ['wisp_lantern', 'entity', 'floating_still']
  ])('%s opens with the type and preset the dialog shows', (id, modelType, presetType) => {
    global.Codecs = {project: {load: () => {
      global.Project = {};
    }}};
    loadExample(id);
    expect(BlockbenchAdapter.loadSettings()).toMatchObject({modelType, presetType, profileId: id});
    expect(global.Project.name).toBe(id);
    delete global.Codecs;
    delete global.Project;
  });

  test('unknown examples return nothing', () => {
    expect(exampleModel('does_not_exist')).toBeNull();
    expect(exampleDetails('does_not_exist')).toBeNull();
  });
});
