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
const {t} = require('../i18n/translations');
const {MODEL_TYPE_BLOCK_ENTITY, MODEL_TYPE_ENTITY} = require('../model/presetTypes');
const {applyTemplate} = require('../model/templates');

const EXAMPLE_MODELS = [
  {id: 'little_explorer', group: 'biped', preset: 'humanoid_wandering'},
  {
    id: 'patchwork_traveller',
    group: 'biped',
    preset: 'humanoid_wandering',
    addOns: ['patchwork_traveller_gear']
  },
  {id: 'skybound_wanderer', group: 'winged_humanoid', preset: 'winged_humanoid_wandering'},
  {id: 'acorn_trotter', group: 'quadruped', preset: 'quadruped_wandering'},
  {id: 'stone_turtle', group: 'amphibious', preset: 'amphibious_wandering'},
  {id: 'dawn_sparrow', group: 'winged', preset: 'winged_wandering'},
  {id: 'dust_skitter', group: 'arthropod', preset: 'arthropod_wandering'},
  {id: 'coral_drifter', group: 'aquatic', preset: 'aquatic_swimming'},
  {id: 'rune_cube', group: 'cuboid', preset: 'cuboid_hopping'},
  {id: 'wisp_lantern', group: 'floating', preset: 'floating_still'},
  {id: 'training_dummy', group: 'static', preset: 'statue'},
  {id: 'scarecrow', group: 'block_entity', preset: 'static'},
  {id: 'shrine', group: 'block_entity', preset: 'animated'},
  {id: 'music_box', group: 'block_entity', preset: 'animated'},
  {id: 'text_example', group: 'helper', preset: 'statue'},
  {id: 'orientation_test', group: 'helper', preset: 'statue'}
];

const EXAMPLE_STYLES = `
  #eme_example_dialog .eme_examples { display: flex; gap: 16px; height: 520px; }
  #eme_example_dialog .eme_examples_list { flex: 1; overflow-y: auto; display: flex;
    flex-wrap: wrap; align-content: flex-start; gap: 8px 16px; }
  #eme_example_dialog .eme_examples_list h4 { margin: 0 0 4px; font-size: 1em; }
  #eme_example_dialog .eme_examples_list ul { display: flex; gap: 6px; }
  #eme_example_dialog .eme_examples_list li { width: 104px; padding: 4px; cursor: pointer;
    text-align: center; border: 2px solid transparent; background-color: var(--color-back); }
  #eme_example_dialog .eme_examples_list li:hover { background-color: var(--color-button); }
  #eme_example_dialog .eme_examples_list li.selected { border-color: var(--color-accent); }
  #eme_example_dialog .eme_examples_list img { width: 96px; height: 96px; }
  #eme_example_dialog .eme_examples_list label { display: block; font-size: 0.9em; cursor: pointer; }
  #eme_example_dialog .eme_examples_details { width: 300px; overflow-y: auto; }
  #eme_example_dialog .eme_examples_details img { display: block; width: 192px; height: 192px;
    margin: 0 auto; }
  #eme_example_dialog .eme_examples_details th { text-align: left; padding-right: 8px;
    vertical-align: top; }
  #eme_example_dialog .eme_examples_note { font-size: 0.85em; opacity: 0.8; }
`;

let exampleStyles = null;

function exampleName(example) {
  return example.id.split('_')
  .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
  .join(' ');
}

function groupLabel(group) {
  return ['block_entity', 'helper'].includes(group)
      ? t(`eme.example.group.${group}`) : t(`eme.body.${group}`);
}

function exampleModel(id) {
  return EXAMPLE_MODELS.some((example) => example.id === id
      || example.addOns?.includes(id))
      ? JSON.parse(require(`../resources/examples/${id}.bbmodel`)) : null;
}

function openModel(id) {
  Codecs.project.load(exampleModel(id), {path: '', no_file: true});
  if (!Project.name) {
    Project.name = id;
  }
}

function examplePreview(id) {
  return require(`../resources/examples/previews/${id}.png`);
}

function exampleDetails(id) {
  const example = EXAMPLE_MODELS.find((entry) => entry.id === id);
  if (!example) {
    return null;
  }

  const clips = (exampleModel(id).animations || []).map((animation) => animation.name);
  return {
    id,
    name: exampleName(example),
    preview: examplePreview(id),
    description: t(`eme.example.description.${id}`),
    type: groupLabel(example.group),
    preset: t(`eme.preset.${example.preset}`),
    clips: clips.length > 0 ? clips.join(', ') : t('eme.example.noClips')
  };
}

function exampleGroups() {
  const groups = [];
  EXAMPLE_MODELS.forEach((example) => {
    let group = groups.find((entry) => entry.id === example.group);
    if (!group) {
      group = {id: example.group, label: groupLabel(example.group), examples: []};
      groups.push(group);
    }
    group.examples.push({id: example.id, name: exampleName(example), preview: examplePreview(example.id)});
  });

  return groups;
}

function loadExample(id) {
  const example = EXAMPLE_MODELS.find((entry) => entry.id === id);
  if (!example) {
    return;
  }

  (example.addOns || []).forEach(openModel);
  openModel(id);
  const modelType = example.group === MODEL_TYPE_BLOCK_ENTITY
      ? MODEL_TYPE_BLOCK_ENTITY : MODEL_TYPE_ENTITY;
  BlockbenchAdapter.saveSettings({...applyTemplate(example.preset, modelType), profileId: id});
}

function openExampleDialog(onLoaded, onCancelled) {
  if (!exampleStyles) {
    exampleStyles = Blockbench.addCSS(EXAMPLE_STYLES);
  }

  const dialog = new Dialog({
    id: 'eme_example_dialog',
    title: t('eme.example.title'),
    width: 860,
    buttons: [t('eme.example.load'), 'dialog.cancel'],
    component: {
      data: () => ({
        groups: exampleGroups(),
        selected: EXAMPLE_MODELS[0].id,
        labels: {
          type: t('eme.field.bodyType'),
          preset: t('eme.field.preset'),
          clips: t('eme.example.clips'),
          info: t('eme.example.info'),
          license: t('eme.example.license')
        }
      }),
      computed: {
        details() {
          return exampleDetails(this.selected);
        }
      },
      methods: {
        open(id) {
          this.selected = id;
          dialog.confirm();
        }
      },
      template: `
        <div class="eme_examples">
          <div class="eme_examples_list">
            <section v-for="group in groups" :key="group.id">
              <h4>{{ group.label }}</h4>
              <ul>
                <li v-for="example in group.examples" :key="example.id"
                    :class="{selected: example.id === selected}"
                    @click="selected = example.id" @dblclick="open(example.id)">
                  <img :src="example.preview" alt="">
                  <label>{{ example.name }}</label>
                </li>
              </ul>
            </section>
          </div>
          <div class="eme_examples_details" v-if="details">
            <img :src="details.preview" alt="">
            <h2>{{ details.name }}</h2>
            <p>{{ details.description }}</p>
            <table>
              <tr><th>{{ labels.type }}</th><td>{{ details.type }}</td></tr>
              <tr><th>{{ labels.preset }}</th><td>{{ details.preset }}</td></tr>
              <tr><th>{{ labels.clips }}</th><td>{{ details.clips }}</td></tr>
            </table>
            <p class="eme_examples_note">{{ labels.info }}</p>
            <p class="eme_examples_note">{{ labels.license }}</p>
          </div>
        </div>`
    },
    onConfirm() {
      loadExample(this.content_vue.selected);
      if (onLoaded) {
        onLoaded();
      }
    },
    onCancel() {
      if (onCancelled) {
        onCancelled();
      }
    }
  });
  dialog.show();
}

function removeExampleStyles() {
  if (exampleStyles) {
    exampleStyles.delete();
    exampleStyles = null;
  }
}

module.exports = {
  EXAMPLE_MODELS,
  exampleDetails,
  exampleGroups,
  exampleModel,
  loadExample,
  openExampleDialog,
  removeExampleStyles
};
