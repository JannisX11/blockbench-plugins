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

const {EXPORT_FORMAT_IDS} = require('../format/EmeFormat');
const {
  getFileSystem,
  isDesktop,
  path,
  samePath,
  toRelativePath
} = require('../utils/desktopFiles');

const unsavedModels = new WeakMap();

function modelFileOf(project) {
  return project.save_path || `${project.name}.bbmodel`;
}

function isModelFile(project, file) {
  if (isDesktop && project.save_path && path.isAbsolute(file)) {
    return samePath(project.save_path, file);
  }

  const fileName = (value) => value.split(/[\\/]/).pop().toLowerCase();

  return fileName(file) === fileName(modelFileOf(project));
}

function otherOpenModels() {
  return ModelProject.all.filter((project) => project !== Project
      && EXPORT_FORMAT_IDS.includes(project.format?.id));
}

function findOpenModel(file) {
  return otherOpenModels().find((project) => isModelFile(project, file));
}

function hasUnsavedState(project) {
  return !project.saved || !project.save_path;
}

function rememberUnsavedState(project) {
  unsavedModels.delete(project);
  if (!EXPORT_FORMAT_IDS.includes(project.format?.id)
      || !hasUnsavedState(project)) {
    return;
  }

  try {
    unsavedModels.set(project,
        Codecs.project.compile({bitmaps: true, raw: false}));
  } catch (error) {
    console.warn(`[Easy Model Entities] ${project.name} not read:`, error);
  }
}

// Blockbench only sends unselect_project after the model is unloaded.
function trackUnsavedModels() {
  const unselect = ModelProject.prototype.unselect;
  ModelProject.prototype.unselect = function (closing) {
    if (!closing) {
      rememberUnsavedState(this);
    }

    return unselect.call(this, closing);
  };

  return {
    delete() {
      ModelProject.prototype.unselect = unselect;
    }
  };
}

function readModelFile(fs, file) {
  const project = findOpenModel(file);
  const unsaved = project && hasUnsavedState(project)
      && unsavedModels.get(project);
  if (unsaved) {
    return {text: unsaved, unsaved: true};
  }

  // An unsaved model has no folder, so it only knows the names of its linked models.
  const savedTab = isDesktop && project?.save_path;
  const source = savedTab || file;
  const fileSystem = fs || (savedTab ? getFileSystem() : null);

  return fileSystem?.existsSync(source)
      ? {text: fileSystem.readFileSync(source, 'utf-8'), unsaved: false} : null;
}

function toLinkedPath(file, project) {
  if (!isDesktop || !path.isAbsolute(file)) {
    return file;
  }

  return project.save_path ? toRelativePath(file, project.save_path)
      : path.basename(file);
}

function resolveLinkedPath(link, project) {
  return isDesktop && project.save_path
      ? path.resolve(path.dirname(project.save_path), link) : link;
}

function canReadFiles() {
  return isDesktop && !!Project.save_path;
}

module.exports = {
  canReadFiles,
  findOpenModel,
  modelFileOf,
  otherOpenModels,
  readModelFile,
  resolveLinkedPath,
  toLinkedPath,
  trackUnsavedModels
};
