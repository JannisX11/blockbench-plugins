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

const {Validator} = require('../model/Validator');
const {normalizeName} = require('../model/presetTypes');
const {t} = require('../i18n/translations');
const {collectBones} = require('./modelTree');

function clipLengths(animations) {
  return new Map((animations || []).map(
      ({name, length}) => [normalizeName(name), length]));
}

function clipsWithOtherLength(baseClips, addOnClips) {
  return [...addOnClips]
  .filter(([name, length]) => baseClips.has(name)
      && baseClips.get(name) !== length)
  .map(([name]) => name);
}

function exceededBudgets(bones) {
  const {maxBoneCount, maxCubeCount} = Validator.BUDGETS;
  const cubeCount = bones.reduce((sum, bone) => sum + bone.cubeCount, 0);

  return [
    [bones.length, maxBoneCount, 'eme.validation.budget.boneCount'],
    [cubeCount, maxCubeCount, 'eme.validation.budget.cubeCount']
  ]
  .filter(([count, limit]) => count > limit)
  .map(([, limit, key]) => t(key, limit));
}

function findAddOnIssues(name, base, addOn, differences) {
  const geometry = addOn.geometry
      ? Validator.validateGeometry(addOn.geometry) : {errors: [], warnings: []};
  const withName = ({code, message}) => ({
    code: code, message: t('eme.linked.issue', name, message)
  });
  const mismatches = Object.entries({
    ...differences,
    clipLengths: clipsWithOtherLength(base.clips, addOn.clips)
  }).filter(([, names]) => names.length > 0);

  return {
    errors: [
      ...geometry.errors.map(withName),
      ...exceededBudgets(collectBones(base.bones)).map((budget) => ({
        code: 'LINKED_MODEL_BUDGET',
        message: t('eme.linked.error.budget', name, budget)
      }))
    ],
    warnings: [
      ...geometry.warnings.map(withName),
      ...mismatches.map(([difference, names]) => ({
        code: 'LINKED_MODEL',
        message: t(`eme.linked.warning.${difference}`, name, names.join(', '))
      }))
    ]
  };
}

module.exports = {clipLengths, findAddOnIssues};
