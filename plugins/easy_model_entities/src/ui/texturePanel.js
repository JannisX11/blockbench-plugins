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

const {isEmeFormat} = require('../format/EmeFormat');
const {t} = require('../i18n/translations');
const {describeTextureSource} = require('../utils/TextureResolver');

let entryMethods = null;
let originalGetDescription = null;

function texturesPanelVue() {
  return (typeof Interface !== 'undefined'
      && Interface.Panels?.textures?.inside_vue) || null;
}

function describeSharedTexture({replacedBy, usedBy}) {
  return replacedBy ? t('eme.texture.replacedBy', replacedBy)
      : t('eme.texture.usedBy', usedBy.join(', '));
}

function patchTexturePanel(findSharedTexture) {
  // Blockbench 5 builds every texture entry from its own component.
  const methods =
      texturesPanelVue()?.$options.components.Texture?.options?.methods;
  if (!methods?.getDescription || entryMethods) {
    return;
  }

  const original = methods.getDescription;
  entryMethods = methods;
  originalGetDescription = original;
  methods.getDescription = function (texture) {
    const size = original.call(this, texture);
    const shared = findSharedTexture(texture);
    if (shared) {
      return `${describeSharedTexture(shared)} - ${size}`;
    }

    return isEmeFormat() ? `${size} - ${describeTextureSource(texture).label}`
        : size;
  };
}

function refreshTexturePanel() {
  texturesPanelVue()?.$children.forEach((entry) => entry.$forceUpdate());
}

function unpatchTexturePanel() {
  if (entryMethods) {
    entryMethods.getDescription = originalGetDescription;
  }
  entryMethods = null;
  originalGetDescription = null;
}

module.exports = {patchTexturePanel, refreshTexturePanel, unpatchTexturePanel};
