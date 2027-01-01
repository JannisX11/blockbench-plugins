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
const path = require('path');
const vm = require('vm');

const packageInfo = require('../package.json');

const PLUGIN_ID = 'easy_model_entities';
const BUNDLE = path.join(__dirname, '..', '..', `${PLUGIN_ID}.js`);
const PLUGIN_LIST = path.join(__dirname, '..', '..', '..', '..',
    'plugins.json');

function loadBundle(globals) {
  let registered;
  vm.runInNewContext(fs.readFileSync(BUNDLE, 'utf8'), {
    BBPlugin: {
      register: (id, options) => {
        registered = {id, ...options};
      }
    },
    ...globals
  });

  return registered;
}

describe('built plugin', () => {
  test('loads in the web app, which has no require', () => {
    expect(loadBundle({isApp: false}).id).toBe(PLUGIN_ID);
  });

  test('loads in the desktop app', () => {
    expect(loadBundle({isApp: true, require}).id).toBe(PLUGIN_ID);
  });

  test('has the same version and variant everywhere', () => {
    const listed = JSON.parse(fs.readFileSync(PLUGIN_LIST, 'utf8'))[PLUGIN_ID];
    const plugin = loadBundle({isApp: false});

    expect(plugin.version).toBe(packageInfo.version);
    expect(listed.version).toBe(packageInfo.version);
    expect(listed.variant).toBe(plugin.variant);
  });
});
