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

const isDesktop = typeof isApp === 'undefined' || isApp;

function fileLabel(file) {
  return file.split(/[\\/]/).pop().replace(/\.[^.]*$/, '');
}

// The web app has no require, a call while loading would stop the whole plugin.
const path = isDesktop ? require('path') : null;
let nativeFileSystem;

function samePath(first, second) {
  const normalize = (file) => SystemInfo.platform === 'win32'
      ? path.resolve(file).toLowerCase() : path.resolve(file);

  return normalize(first) === normalize(second);
}

function getFileSystem(permissionMessage) {
  nativeFileSystem ||= requireNativeModule('fs', permissionMessage
      ? {message: permissionMessage} : {show_permission_dialog: false});

  return nativeFileSystem;
}

function readJson(fs, file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf-8'));
  } catch (error) {
    console.warn(`[Easy Model Entities] Skipped unreadable ${file}:`, error);
    return null;
  }
}

function toRelativePath(file, modelFile) {
  return path.relative(path.dirname(modelFile), file)
  .split(path.sep).join('/');
}

module.exports = {
  fileLabel,
  getFileSystem,
  isDesktop,
  path,
  readJson,
  samePath,
  toRelativePath
};
