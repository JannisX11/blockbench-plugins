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

const {t} = require('../i18n/translations');

const PANEL_ID = 'eme_linked_models';
const ROLE_ICONS = {
  base: 'accessibility_new',
  addOn: 'extension',
  animations: 'animation'
};
const PANEL_STYLES = `
  #panel_eme_linked_models li { display: flex; align-items: center; gap: 6px; padding: 3px 8px; }
  #panel_eme_linked_models li:not(.current) { cursor: pointer; }
  #panel_eme_linked_models li:not(.current):hover { background-color: var(--color-button); }
  #panel_eme_linked_models li:not(.current) .name { text-decoration: underline; }
  #panel_eme_linked_models .name { flex: 1; overflow: hidden; text-overflow: ellipsis;
    white-space: nowrap; }
  #panel_eme_linked_models .role { font-size: 0.85em; opacity: 0.8; }
  #panel_eme_linked_models .links { display: flex; flex-wrap: wrap; gap: 2px 14px;
    padding: 0 8px 8px; font-size: 0.9em; }
  #panel_eme_linked_models .links a { display: flex; align-items: center; gap: 4px;
    cursor: pointer; text-decoration: none; }
  #panel_eme_linked_models .links i { font-size: 16px; }
  #panel_eme_linked_models p { padding: 2px 8px 6px; font-size: 0.85em; opacity: 0.8; }
`;

function createLinkedModelsPanel({condition, listModels, openModel}) {
  const styles = Blockbench.addCSS(PANEL_STYLES);
  const panel = new Panel(PANEL_ID, {
    name: t('eme.linked.title'),
    icon: 'extension',
    condition: condition,
    default_position: {
      slot: 'right_bar',
      float_position: [0, 0],
      float_size: [300, 200],
      height: 200
    },
    insert_before: 'outliner',
    component: {
      data: () => ({
        models: [],
        isShown: true,
        labels: {
          hint: t('eme.linked.hint'),
          empty: t('eme.linked.empty'),
          open: t('eme.linked.open'),
          show: t('eme.linked.action.show'),
          link: t('eme.linked.action.link')
        }
      }),
      methods: {
        icon: ({role}) => ROLE_ICONS[role],
        roleLabel: ({role, current}) => t(
            current ? 'eme.linked.role.current' : `eme.linked.role.${role}`),
        trigger: (action) => BarItems[action].trigger(),
        open(model) {
          if (!model.current) {
            openModel(model);
          }
        }
      },
      template: `
        <div>
          <ul>
            <li v-for="model in models" :key="model.role + model.file"
                :class="{current: model.current}"
                :title="model.current ? model.name : labels.open + ': ' + model.file"
                @click="open(model)">
              <i class="material-icons">{{ icon(model) }}</i>
              <span class="name">{{ model.name }}</span>
              <span class="role">{{ roleLabel(model) }}</span>
              <i class="material-icons" v-if="model.missing">warning</i>
            </li>
          </ul>
          <p>{{ models.length > 0 ? labels.hint : labels.empty }}</p>
          <div class="links">
            <a v-if="models.length > 0" @click="trigger('eme_show_linked_models')">
              <i class="material-icons">{{ isShown ? 'check_box' : 'check_box_outline_blank' }}</i>
              {{ labels.show }}</a>
            <a @click="trigger('eme_linked_models')">
              <i class="material-icons">settings</i>{{ labels.link }}</a>
          </div>
        </div>`
    }
  });

  return {
    update() {
      panel.inside_vue.models = listModels();
      panel.inside_vue.isShown = BarItems.eme_show_linked_models.value;
      updateInterfacePanels();
    },
    delete() {
      panel.delete();
      styles.delete();
    }
  };
}

module.exports = {createLinkedModelsPanel};
