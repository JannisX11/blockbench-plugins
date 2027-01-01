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
const {
  canReadFiles,
  modelFileOf,
  otherOpenModels,
  resolveLinkedPath,
  toLinkedPath
} = require('../linked/openModels');
const {fileLabel, samePath} = require('../utils/desktopFiles');

const FILES_CHOICE = 'files';
const MAX_ADD_ONS = 8;

function linkForm(profiles, link) {
  const usesFiles = (form) => profiles.length === 0
      || form.source === FILES_CHOICE;
  const linkedFile = (file) => file ? resolveLinkedPath(file, Project) : '';
  const tabs = Object.fromEntries(otherOpenModels().map(
      (project) => [modelFileOf(project), project.name]));
  const fileField = (label, value, condition) => ({
    label: label,
    value: value,
    condition: condition,
    ...(canReadFiles() ? {
      type: 'file',
      extensions: ['bbmodel'],
      filetype: 'Blockbench Model'
    } : {
      type: 'select',
      options: {'': '-', ...(value ? {[value]: fileLabel(value)} : {}), ...tabs}
    })
  });
  const form = {info: {type: 'info', text: t('eme.linked.dialogInfo')}};
  if (profiles.length > 0) {
    form.source = {
      label: t('eme.linked.source'),
      type: 'select',
      options: {
        ...Object.fromEntries(
            profiles.map((profile) => [profile.id, profile.id])),
        [FILES_CHOICE]: t('eme.linked.source.files')
      },
      value: link?.base || link?.addOns?.length ? FILES_CHOICE
          : link?.profile || profiles[0].id
    };
  }
  form.base = fileField(t('eme.linked.base'), linkedFile(link?.base),
      usesFiles);
  for (let index = 0; index < MAX_ADD_ONS; index++) {
    form[`addOn_${index}`] = fileField(t('eme.linked.addOn', index + 1),
        linkedFile(link?.addOns?.[index]),
        (result) => usesFiles(result)
            && (index === 0 || !!result[`addOn_${index - 1}`]));
  }

  return form;
}

function linkFromForm(result, hasProfiles) {
  if (hasProfiles && result.source !== FILES_CHOICE) {
    return {profile: result.source};
  }

  const toLink = (file) => {
    const chosen = String(file || '').trim();
    const isItself = canReadFiles() && samePath(chosen, Project.save_path);

    return chosen && !isItself ? toLinkedPath(chosen, Project) : '';
  };
  const base = toLink(result.base);
  const addOns = Array.from({length: MAX_ADD_ONS},
      (_, index) => toLink(result[`addOn_${index}`])).filter(Boolean);

  return base || addOns.length > 0
      ? {...(base ? {base: base} : {}), addOns: addOns} : null;
}

module.exports = {MAX_ADD_ONS, linkForm, linkFromForm};
