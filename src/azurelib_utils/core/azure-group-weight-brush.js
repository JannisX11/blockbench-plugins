import {
  GROUP_WEIGHT_PROPERTY,
  GROUP_SKIN_MAX_INFLUENCES,
  assignGroupWeight,
  isGroupMesh,
  normalizedGroupWeights,
  setGroupWeights,
} from './azure-group-weights.js';
import { clearGroupHeatmap, invalidateGroupHeatmap, syncGroupHeatmap } from './azure-group-weight-heatmap.js';

const TOOL_ID = 'azurelib_group_weight_brush';
const TOOLBAR_ID = 'azurelib_group_weight_brush_options';
const settings = { radius: 48, strength: 35, limit: 100, xray: false };
const targets = new WeakMap();
let tool = null;
let optionsAction = null;
let toolbar = null;
let sliders = [];
let xrayToggle = null;
let overlay = null;
let pointer = null;
let stroke = null;
let active = false;
let raycaster = null;

const clamp = (n, min, max) => Math.max(min, Math.min(max, n));

export function brushFalloff(distance, radius) {
  if (!(radius > 0)) return 0;
  const t = clamp(1 - distance / radius, 0, 1);
  return t * t * (3 - 2 * t);
}

export function brushWeight(current, influence, limit, subtract) {
  const amount = clamp(influence, 0, 1);
  return clamp(subtract ? current * (1 - amount) : current + (limit - current) * amount, 0, 1);
}

export function paintGroupVertex(mesh, key, target, desired, groups) {
  if (!isGroupMesh(mesh) || !groups.has(target)) return false;
  const old = new Map(normalizedGroupWeights(mesh, key, groups, Infinity));
  if (Math.abs((old.get(target) || 0) - desired) < 1e-6) return false;
  assignGroupWeight(mesh, key, target, desired, groups);
  const weights = normalizedGroupWeights(mesh, key, groups, Infinity);
  if (weights.length > GROUP_SKIN_MAX_INFLUENCES) {
    const selected = weights.find(([id]) => id === target);
    const others = weights.filter(([id]) => id !== target).slice(0, GROUP_SKIN_MAX_INFLUENCES - (selected ? 1 : 0));
    const sum = others.reduce((total, [, weight]) => total + weight, 0);
    const remaining = 1 - (selected?.[1] || 0);
    const result = Object.fromEntries(others.map(([id, weight]) => [id, weight / sum * remaining]));
    if (selected) result[selected[0]] = selected[1];
    setGroupWeights(mesh, key, result);
  }
  return true;
}

function eligible(mesh) {
  return typeof Mesh !== 'undefined' && mesh instanceof Mesh && isGroupMesh(mesh) &&
    mesh.visibility !== false && !mesh.locked && !!mesh.mesh;
}

function isAvailable() {
  return typeof Format !== 'undefined' && Format?.id === 'azure_model' &&
    typeof Modes !== 'undefined' && Modes.edit && typeof Mesh !== 'undefined' &&
    Mesh.all.some(eligible);
}

function groupMap() {
  return new Map(Group.all.map(group => [group.uuid, group]));
}

function selectedGroup() {
  const selection = Group.first_selected || (Array.isArray(Group.selected) ? Group.selected[0] : Group.selected);
  return selection instanceof Group && selection.export !== false ? selection : null;
}

function targetGroup() {
  const id = typeof Project !== 'undefined' && Project ? targets.get(Project) : null;
  if (id) return Group.all.find(group => group.uuid === id && group.export !== false) || null;
  return selectedGroup();
}

function configure() {
  if (!isAvailable()) return;
  const project = Project;
  const options = { auto: 'Selected Outliner group' };
  for (const group of Group.all) {
    if (group.export !== false) options[group.uuid] = group.name;
  }
  const chosen = targets.get(project);
  new Dialog({
    id: 'azurelib_group_weight_brush_settings',
    title: 'Group Weight Brush Settings',
    width: 440,
    form: {
      target: { label: 'Target group', type: 'select', options, value: options[chosen] ? chosen : 'auto' },
      radius: { label: 'Radius (px)', type: 'number', value: settings.radius, min: 4, max: 300 },
      strength: { label: 'Strength (%)', type: 'number', value: settings.strength, min: 1, max: 100 },
      limit: { label: 'Target weight (%)', type: 'number', value: settings.limit, min: 0, max: 100 },
      xray: { label: 'Paint through mesh', type: 'checkbox', value: settings.xray },
    },
    onConfirm(values) {
      if (values.target === 'auto') targets.delete(project);
      else if (Group.all.some(group => group.uuid === values.target)) targets.set(project, values.target);
      settings.radius = clamp(Number(values.radius) || 48, 4, 300);
      settings.strength = clamp(Number(values.strength) || 35, 1, 100);
      settings.limit = clamp(Number(values.limit) || 0, 0, 100);
      settings.xray = !!values.xray;
      sliders.forEach(slider => slider.update());
      if (xrayToggle && xrayToggle.value !== settings.xray) xrayToggle.set(settings.xray);
      invalidateGroupHeatmap();
      render();
    },
  }).show();
}

function previewRect(preview) {
  if (!preview?.canvas?.isConnected || !preview.camera) return null;
  const rect = preview.canvas.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0 ? rect : null;
}

function projectedVertices(mesh, preview, rect) {
  mesh.mesh.updateWorldMatrix?.(true, false);
  preview.camera.updateMatrixWorld?.();
  const result = [];
  const vector = new THREE.Vector3();
  for (const [key, position] of Object.entries(mesh.vertices)) {
    const world = mesh.mesh.localToWorld(vector.fromArray(position).clone());
    const ndc = world.clone().project(preview.camera);
    if (![ndc.x, ndc.y, ndc.z].every(Number.isFinite) || ndc.z < -1 || ndc.z > 1 ||
        Math.abs(ndc.x) > 1 || Math.abs(ndc.y) > 1) continue;
    result.push({ key, world, ndc, x: (ndc.x + 1) * rect.width / 2, y: (1 - ndc.y) * rect.height / 2 });
  }
  return result;
}

function visibleVertex(mesh, preview, point) {
  if (settings.xray) return true;
  if (!raycaster) raycaster = new THREE.Raycaster();
  raycaster.setFromCamera(new THREE.Vector2(point.ndc.x, point.ndc.y), preview.camera);
  const distance = raycaster.ray.origin.distanceTo(point.world);
  const hit = raycaster.intersectObject(mesh.mesh, false)[0];
  return !hit || hit.distance >= distance - Math.max(0.025, distance * 1e-5);
}

function applyDab(state, x, y, event) {
  const subtract = !!(event.ctrlKey || event.metaKey || event.ctrlOrCmd);
  const strength = settings.strength / 100 * (event.shiftKey ? 0.125 : 1);
  for (const point of state.points) {
    const falloff = brushFalloff(Math.hypot(point.x - x, point.y - y), settings.radius);
    if (!falloff || !visibleVertex(state.mesh, state.preview, point)) continue;
    const old = new Map(normalizedGroupWeights(state.mesh, point.key, state.groups, Infinity));
    const current = old.get(state.target) || 0;
    const next = brushWeight(current, falloff * strength, settings.limit / 100, subtract);
    if (Math.abs(next - current) < 1e-6) continue;
    if (!state.undoStarted) {
      if (!state.mesh[GROUP_WEIGHT_PROPERTY]) state.mesh[GROUP_WEIGHT_PROPERTY] = {};
      state.undoSave = state.undo.initEdit({ elements: [state.mesh], mirror_modeling: false });
      state.undoStarted = true;
    }
    if (paintGroupVertex(state.mesh, point.key, state.target, next, state.groups)) invalidateGroupHeatmap(state.mesh);
  }
}

function moveStroke(event, first = false) {
  const state = stroke;
  if (!state || (!first && state.pointerId != null && event.pointerId !== state.pointerId)) return;
  if (Project !== state.project || !active || !eligible(state.mesh) || !Mesh.all.includes(state.mesh)) {
    finishStroke();
    return;
  }
  if (!first && event.buttons === 0 && event.pointerType !== 'touch') {
    finishStroke();
    return;
  }
  const rect = previewRect(state.preview);
  if (!rect || !Number.isFinite(event.clientX) || !Number.isFinite(event.clientY)) return;
  const x = event.clientX - rect.left;
  const y = event.clientY - rect.top;
  pointer = { preview: state.preview, x: event.clientX, y: event.clientY };
  if (x < 0 || y < 0 || x > rect.width || y > rect.height || event.altKey || state.preview.controls?.hasMoved) {
    state.last = null;
    return;
  }
  state.points = projectedVertices(state.mesh, state.preview, rect);
  if (!state.last || first) {
    applyDab(state, x, y, event);
    state.last = { x, y };
  } else {
    const dx = x - state.last.x;
    const dy = y - state.last.y;
    const length = Math.hypot(dx, dy);
    const spacing = Math.max(2, settings.radius * 0.18);
    if (length >= spacing) {
      const steps = Math.min(128, Math.floor(length / spacing));
      for (let i = 1; i <= steps; i++) {
        const fraction = steps === 128 ? i / steps : i * spacing / length;
        applyDab(state, state.last.x + dx * fraction, state.last.y + dy * fraction, event);
      }
      const fraction = steps === 128 ? 1 : steps * spacing / length;
      state.last = { x: state.last.x + dx * fraction, y: state.last.y + dy * fraction };
    }
  }
  render();
}

function finishStroke(event) {
  const state = stroke;
  if (!state || (event?.pointerId != null && state.pointerId != null && event.pointerId !== state.pointerId)) return;
  stroke = null;
  document.removeEventListener('pointermove', moveStroke);
  document.removeEventListener('pointerup', finishStroke);
  document.removeEventListener('pointercancel', finishStroke);
  document.removeEventListener('mousemove', moveMouseStroke);
  document.removeEventListener('mouseup', finishStroke);
  window.removeEventListener('blur', finishStroke);
  if (state.preview.controls && state.rotate !== undefined) state.preview.controls.enableRotate = state.rotate;
  if (state.undoStarted && (!state.undoSave || state.undo.current_save === state.undoSave)) {
    if (Project === state.project) {
      state.undo.finishEdit('Paint AzureLib group vertex weights');
    } else {
      if (state.undo.current_save === state.undoSave) delete state.undo.current_save;
      state.project.saved = false;
    }
  }
}

function moveMouseStroke(event) {
  moveStroke(event);
}

function startStroke(data) {
  if (!active || stroke || !data?.event || data.event.altKey || data.event.button > 0) return;
  const mesh = data.element;
  if (!eligible(mesh)) return;
  const group = targetGroup();
  if (!group) {
    Blockbench.showQuickMessage('Select a regular group or choose a target in Group Weight Brush Settings.');
    return;
  }
  const preview = Preview.selected;
  if (!previewRect(preview)) return;
  const event = data.event;
  stroke = { mesh, target: group.uuid, groups: groupMap(), preview, project: Project, undo: Undo,
    pointerId: event.pointerId, undoStarted: false, last: null, points: [], rotate: undefined };
  if (preview.controls) {
    stroke.rotate = preview.controls.enableRotate;
    preview.controls.enableRotate = false;
  }
  if (event.pointerId != null) {
    document.addEventListener('pointermove', moveStroke);
    document.addEventListener('pointerup', finishStroke);
    document.addEventListener('pointercancel', finishStroke);
  } else {
    document.addEventListener('mousemove', moveMouseStroke);
    document.addEventListener('mouseup', finishStroke);
  }
  window.addEventListener('blur', finishStroke);
  moveStroke(event, true);
}

function trackPointer(event) {
  if (!active || stroke) return;
  pointer = { preview: Preview.selected, x: event.clientX, y: event.clientY };
}

function ensureOverlay() {
  if (overlay) return overlay;
  overlay = document.createElement('canvas');
  overlay.id = 'azurelib_group_weight_brush_overlay';
  Object.assign(overlay.style, { position: 'fixed', pointerEvents: 'none', zIndex: '20', display: 'none' });
  document.body.appendChild(overlay);
  return overlay;
}

function render() {
  if (!active || !isAvailable() || Toolbox.selected !== tool) {
    clearGroupHeatmap();
    if (overlay) overlay.style.display = 'none';
    return;
  }
  const group = targetGroup();
  if (typeof Canvas !== 'undefined') {
    syncGroupHeatmap(Mesh.all.filter(eligible), stroke?.target || group?.uuid || null, groupMap(), Canvas.vertexWeightHelperMaterial);
  }
  if (!pointer) {
    if (overlay) overlay.style.display = 'none';
    return;
  }
  const preview = pointer.preview;
  const rect = previewRect(preview);
  if (!rect || pointer.x < rect.left || pointer.x > rect.right || pointer.y < rect.top || pointer.y > rect.bottom) {
    if (overlay) overlay.style.display = 'none';
    return;
  }
  const canvas = ensureOverlay();
  const dpr = window.devicePixelRatio || 1;
  const width = Math.round(rect.width * dpr);
  const height = Math.round(rect.height * dpr);
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;
  Object.assign(canvas.style, { left: `${rect.left}px`, top: `${rect.top}px`, width: `${rect.width}px`, height: `${rect.height}px`, display: 'block' });
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, rect.width, rect.height);
  ctx.beginPath();
  ctx.arc(pointer.x - rect.left, pointer.y - rect.top, settings.radius, 0, Math.PI * 2);
  ctx.strokeStyle = '#151515';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.font = '12px sans-serif';
  const label = group ? `${group.name} · ${settings.strength}% strength · ${settings.limit}% target` : 'Select a group to paint';
  const widthText = ctx.measureText(label).width;
  ctx.fillStyle = 'rgba(20,20,20,0.85)';
  ctx.fillRect(8, 8, widthText + 16, 26);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(label, 16, 25);
}

function activate() {
  if (active) return;
  active = true;
  sliders.forEach(slider => slider.update());
  document.addEventListener('pointermove', trackPointer);
  document.addEventListener('mousemove', trackPointer);
  invalidateGroupHeatmap();
  render();
}

function deactivate() {
  finishStroke();
  active = false;
  clearGroupHeatmap();
  pointer = null;
  document.removeEventListener('pointermove', trackPointer);
  document.removeEventListener('mousemove', trackPointer);
  overlay?.remove();
  overlay = null;
}

function leaveProject() {
  if (active) deactivate();
}

function resumeProject() {
  if (Toolbox.selected === tool && isAvailable()) activate();
}

function invalidateHeatmap() {
  if (active) invalidateGroupHeatmap();
}

function finishProjectEdit() {
  if (stroke && Project === stroke.project) finishStroke();
}

export function registerGroupWeightBrush() {
  if (tool || typeof Tool === 'undefined' || typeof Toolbar === 'undefined' ||
      typeof Toolbars === 'undefined' || typeof Action === 'undefined') return;
  optionsAction = new Action('azurelib_group_weight_brush_settings_action', {
    name: 'Group Weight Brush Settings',
    icon: 'tune',
    condition: isAvailable,
    click: configure,
  });
  const children = [optionsAction.id];
  if (typeof NumSlider !== 'undefined') {
    const definitions = [
      ['radius', 'Brush Radius (px)', 4, 300],
      ['strength', 'Brush Strength (%)', 1, 100],
      ['limit', 'Target Weight (%)', 0, 100],
    ];
    for (const [key, name, min, max] of definitions) {
      const slider = new NumSlider(`azurelib_group_weight_brush_${key}`, {
        name,
        category: 'edit',
        condition: () => Toolbox.selected === tool,
        settings: { min, max, default: settings[key], interval: 1, show_bar: key !== 'radius' },
        get: () => settings[key],
        onChange(value) {
          settings[key] = clamp(Number(value) || 0, min, max);
          render();
        },
      });
      sliders.push(slider);
      children.push(slider.id);
    }
  }
  if (typeof Toggle !== 'undefined') {
    xrayToggle = new Toggle('azurelib_group_weight_brush_xray', {
      name: 'Paint Through Mesh',
      category: 'edit',
      icon: 'disabled_visible',
      default: settings.xray,
      condition: () => Toolbox.selected === tool,
      onChange(value) { settings.xray = value; render(); },
    });
    children.push(xrayToggle.id);
  }
  toolbar = new Toolbar({ id: TOOLBAR_ID, no_wrap: true, children });
  tool = new Tool(TOOL_ID, {
    name: 'Group Weight Brush',
    description: 'Paint vertex weights against regular Blockbench groups (Ctrl: subtract; Shift: reduced strength).',
    icon: 'brush',
    category: 'tools',
    cursor: 'crosshair',
    toolbar: TOOLBAR_ID,
    transformerMode: 'hidden',
    selectElements: false,
    modes: ['edit'],
    condition: isAvailable,
    onCanvasClick: startStroke,
    onSelect: activate,
    onUnselect: deactivate,
  });
  Toolbars.tools?.add(tool);
  MenuBar.addAction(tool, 'edit');
  MenuBar.addAction(optionsAction, 'edit');
  Blockbench.on('render_frame', render);
  Blockbench.on('finished_edit', invalidateHeatmap);
  Blockbench.on('undo', invalidateHeatmap);
  Blockbench.on('redo', invalidateHeatmap);
  Blockbench.on('save_editor_state', finishProjectEdit);
  Blockbench.on('close_project', finishProjectEdit);
  Blockbench.on('unselect_project', leaveProject);
  Blockbench.on('unselect_mode', leaveProject);
  Blockbench.on('select_project', resumeProject);
  Blockbench.on('select_mode', resumeProject);
}

export function unregisterGroupWeightBrush() {
  if (!tool) return;
  deactivate();
  if (Toolbox.selected === tool) BarItems.move_tool?.select();
  Blockbench.removeListener('render_frame', render);
  Blockbench.removeListener('finished_edit', invalidateHeatmap);
  Blockbench.removeListener('undo', invalidateHeatmap);
  Blockbench.removeListener('redo', invalidateHeatmap);
  Blockbench.removeListener('save_editor_state', finishProjectEdit);
  Blockbench.removeListener('close_project', finishProjectEdit);
  Blockbench.removeListener('unselect_project', leaveProject);
  Blockbench.removeListener('unselect_mode', leaveProject);
  Blockbench.removeListener('select_project', resumeProject);
  Blockbench.removeListener('select_mode', resumeProject);
  tool.delete();
  optionsAction?.delete();
  sliders.forEach(slider => slider.delete());
  sliders = [];
  xrayToggle?.delete();
  xrayToggle = null;
  toolbar?.node?.remove();
  if (Toolbars[TOOLBAR_ID] === toolbar) delete Toolbars[TOOLBAR_ID];
  tool = null;
  optionsAction = null;
  toolbar = null;
  raycaster = null;
}
