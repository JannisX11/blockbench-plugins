/*
 * Creative Mode Plus, a Blockbench plugin.
 *
 * Based on "Creative Mode" 1.0.0 by Caio Raphael:
 * https://github.com/JannisX11/blockbench-plugins/tree/master/plugins/creative_mode
 * which contains parts of "WASD Controls" by JannisX11 and caioraphael1.
 *
 * Copyright (C) 2024 Caio Raphael
 * Copyright (C) 2026 Steffen Bahrmann
 *
 * Modification notice (GPL-3.0, section 5a): this file was modified by
 * Steffen Bahrmann in December 2026, last change on 2026-12-18 (version
 * 1.0.0 of Creative Mode Plus). The changes are listed in CHANGELOG.md.
 * In short:
 * - Works with Blockbench 5 (movement runs on a timer instead of window.animate).
 * - Left click places, right click removes, middle click picks.
 * - Hotbar with ten slots (keys 1 to 9 and 0, scroll wheel). A slot holds a
 *   cube or a whole top level group and is saved with the project.
 * - Collection on slot 0: an area between two corners, or single parts,
 *   placed as one with the same spacing. X clears it, Del deletes it.
 * - Rotate (R), tilt (F) and mirror (M) before placing.
 * - Key overview in the viewport (H toggles it), English and German texts.
 * - All listeners and timers are removed when the plugin is unloaded.
 *
 * This program is free software: you can redistribute it and/or modify it
 * under the terms of the GNU General Public License version 3 as published
 * by the Free Software Foundation.
 *
 * This program is distributed in the hope that it will be useful, but
 * WITHOUT ANY WARRANTY; without even the implied warranty of MERCHANTABILITY
 * or FITNESS FOR A PARTICULAR PURPOSE. See the GNU General Public License
 * for more details. You should have received a copy of the GNU General
 * Public License along with this program (file LICENSE). If not, see
 * <https://www.gnu.org/licenses/>.
 *
 * SPDX-License-Identifier: GPL-3.0-only
 */
(function() {

const PLUGIN_ID = 'creative_mode_plus';
const faceNormals = {
    north: { x: 0, y: 0, z: -1 },
    south: { x: 0, y: 0, z: 1 },
    west: { x: -1, y: 0, z: 0 },
    east: { x: 1, y: 0, z: 0 },
    up: { x: 0, y: 1, z: 0 },
    down: { x: 0, y: -1, z: 0 }
};
const SLOTS = 10;           // slots 1 to 9 and 0
const COLLECTION_SLOT = 9;  // key 0
const KEY_LABEL = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'];
const HELP_ROWS = ['move', 'updown', 'speed', 'place', 'remove', 'pick', 'area', 'single', 'clear', 'delete', 'slot', 'wheel', 'rotate', 'tilt', 'mirror', 'help', 'cancel', 'exit'];

// User facing texts. English is the default, German is used when Blockbench runs in German.
const TEXTS = {
    en: {
        'tool': 'Creative Mode Plus',
        'help.title': 'Creative Mode Plus',
        'setting.sensitivity': 'Creative Mode Plus: Camera Sensitivity',
        'setting.base_speed': 'Creative Mode Plus: Base Speed',
        'setting.faster_mult': 'Creative Mode Plus: Move Faster Multiplier',
        'setting.slower_mult': 'Creative Mode Plus: Move Slower Multiplier',
        'setting.y_level': 'Creative Mode Plus: Navigate at Y Level',
        'setting.y_level.desc': 'Navigate using WASD at consistent Y level rather than on camera plane',
        'keybind.forward': 'Creative Mode Plus: Move Forward',
        'keybind.backward': 'Creative Mode Plus: Move Backward',
        'keybind.left': 'Creative Mode Plus: Move Left',
        'keybind.right': 'Creative Mode Plus: Move Right',
        'keybind.down': 'Creative Mode Plus: Move Down',
        'keybind.up': 'Creative Mode Plus: Move Up',
        'keybind.faster': 'Creative Mode Plus: Move Faster',
        'keybind.slower': 'Creative Mode Plus: Move Slower',
        'msg.meshes_unsupported': 'Meshes are not supported.',
        'msg.collection_empty': 'Collection empty',
        'msg.collection_cleared': 'Collection cleared',
        'msg.area_corner1': 'Corner 1: %0. Now Shift+middle click on corner 2.',
        'msg.area_result': 'Area: %0',
        'msg.area_nothing': 'No complete part lies inside the area.',
        'msg.area_cancelled': 'Corner 1 discarded',
        'msg.delete_nothing': 'Collection empty, nothing to delete.',
        'msg.deleted_one': '1 part deleted',
        'msg.deleted_many': '%0 parts deleted',
        'msg.templates_kept': ', %0 hotbar template(s) kept',
        'msg.tilted': 'Tilted %0°',
        'msg.mirror_on': 'Mirrored',
        'msg.mirror_off': 'Not mirrored',
        'msg.rotation': 'Rotation %0°',
        'msg.template_kept': 'Template in slot %0, not removed',
        'msg.collection_part_kept': 'Part of the collection, not removed. X clears the collection.',
        'msg.collection_slot_empty': 'Collection empty. Shift+middle click selects an area, Shift+Ctrl+middle click adds single parts.',
        'msg.slot_empty': 'Slot empty. Middle click a part to put it here.',
        'slot.collection_one': 'Collection (1 part)',
        'slot.collection_many': 'Collection (%0 parts)',
        'hud.tilted': 'tilted %0°',
        'hud.mirrored': 'mirrored',
        'undo.place_collection': 'Place collection',
        'undo.place_group': 'Place group',
        'undo.place_cube': 'Place cube',
        'undo.remove_cube': 'Remove cube',
        'undo.delete_collection': 'Delete collection',
        'help.move.key': 'WASD', 'help.move.text': 'move',
        'help.updown.key': 'Q / E', 'help.updown.text': 'down / up',
        'help.speed.key': 'Shift / Alt', 'help.speed.text': 'faster / slower',
        'help.place.key': 'Left click', 'help.place.text': 'place',
        'help.remove.key': 'Right click', 'help.remove.text': 'remove',
        'help.pick.key': 'Middle click', 'help.pick.text': 'pick into slot',
        'help.area.key': 'Shift+middle click', 'help.area.text': 'area: corner 1, then corner 2',
        'help.single.key': 'Shift+Ctrl+middle click', 'help.single.text': 'single part to collection (0)',
        'help.clear.key': 'X', 'help.clear.text': 'clear collection',
        'help.delete.key': 'Del', 'help.delete.text': 'delete collection from model',
        'help.slot.key': '1 to 9, 0', 'help.slot.text': 'select slot',
        'help.wheel.key': 'Scroll wheel', 'help.wheel.text': 'change slot',
        'help.rotate.key': 'R / Shift+R', 'help.rotate.text': 'rotate',
        'help.tilt.key': 'F / Shift+F', 'help.tilt.text': 'tilt (forward / back)',
        'help.mirror.key': 'M', 'help.mirror.text': 'mirror (left / right)',
        'help.help.key': 'H', 'help.help.text': 'overview off / on',
        'help.cancel.key': 'Esc', 'help.cancel.text': 'discard corner 1',
        'help.exit.key': 'Esc / T', 'help.exit.text': 'exit'
    },
    de: {
        'tool': 'Creative Mode Plus',
        'help.title': 'Creative Mode Plus',
        'setting.sensitivity': 'Creative Mode Plus: Kameraempfindlichkeit',
        'setting.base_speed': 'Creative Mode Plus: Grundgeschwindigkeit',
        'setting.faster_mult': 'Creative Mode Plus: Faktor schneller',
        'setting.slower_mult': 'Creative Mode Plus: Faktor langsamer',
        'setting.y_level': 'Creative Mode Plus: Auf gleicher Höhe bewegen',
        'setting.y_level.desc': 'WASD bewegt auf gleicher Y-Höhe statt entlang der Kameraebene',
        'keybind.forward': 'Creative Mode Plus: Vorwärts',
        'keybind.backward': 'Creative Mode Plus: Rückwärts',
        'keybind.left': 'Creative Mode Plus: Links',
        'keybind.right': 'Creative Mode Plus: Rechts',
        'keybind.down': 'Creative Mode Plus: Runter',
        'keybind.up': 'Creative Mode Plus: Hoch',
        'keybind.faster': 'Creative Mode Plus: Schneller',
        'keybind.slower': 'Creative Mode Plus: Langsamer',
        'msg.meshes_unsupported': 'Meshes werden nicht unterstützt.',
        'msg.collection_empty': 'Sammlung leer',
        'msg.collection_cleared': 'Sammlung geleert',
        'msg.area_corner1': 'Ecke 1: %0. Jetzt Umschalt+Mittelklick auf Ecke 2.',
        'msg.area_result': 'Bereich: %0',
        'msg.area_nothing': 'Im Bereich liegt kein ganzes Teil.',
        'msg.area_cancelled': 'Ecke 1 verworfen',
        'msg.delete_nothing': 'Sammlung leer, nichts zu löschen.',
        'msg.deleted_one': '1 Teil gelöscht',
        'msg.deleted_many': '%0 Teile gelöscht',
        'msg.templates_kept': ', %0 Vorlage(n) aus der Hotbar bleiben stehen',
        'msg.tilted': 'Gekippt %0°',
        'msg.mirror_on': 'Gespiegelt',
        'msg.mirror_off': 'Nicht gespiegelt',
        'msg.rotation': 'Drehung %0°',
        'msg.template_kept': 'Vorlage in Platz %0, bleibt stehen',
        'msg.collection_part_kept': 'Teil der Sammlung, bleibt stehen. X leert die Sammlung.',
        'msg.collection_slot_empty': 'Sammlung leer. Umschalt+Mittelklick wählt einen Bereich, Umschalt+Strg+Mittelklick nimmt einzelne Teile auf.',
        'msg.slot_empty': 'Platz leer. Mittelklick auf ein Teil legt es hinein.',
        'slot.collection_one': 'Sammlung (1 Teil)',
        'slot.collection_many': 'Sammlung (%0 Teile)',
        'hud.tilted': 'gekippt %0°',
        'hud.mirrored': 'gespiegelt',
        'undo.place_collection': 'Sammlung setzen',
        'undo.place_group': 'Gruppe setzen',
        'undo.place_cube': 'Würfel setzen',
        'undo.remove_cube': 'Würfel löschen',
        'undo.delete_collection': 'Sammlung löschen',
        'help.move.key': 'WASD', 'help.move.text': 'bewegen',
        'help.updown.key': 'Q / E', 'help.updown.text': 'runter / hoch',
        'help.speed.key': 'Umschalt / Alt', 'help.speed.text': 'schneller / langsamer',
        'help.place.key': 'Linksklick', 'help.place.text': 'setzen',
        'help.remove.key': 'Rechtsklick', 'help.remove.text': 'löschen',
        'help.pick.key': 'Mittelklick', 'help.pick.text': 'in Platz aufnehmen',
        'help.area.key': 'Umschalt+Mittelklick', 'help.area.text': 'Bereich: Ecke 1, dann Ecke 2',
        'help.single.key': 'Umschalt+Strg+Mittelklick', 'help.single.text': 'einzeln zur Sammlung (0)',
        'help.clear.key': 'X', 'help.clear.text': 'Sammlung leeren',
        'help.delete.key': 'Entf', 'help.delete.text': 'Sammlung aus dem Modell löschen',
        'help.slot.key': '1 bis 9, 0', 'help.slot.text': 'Platz wählen',
        'help.wheel.key': 'Scrollrad', 'help.wheel.text': 'Platz wechseln',
        'help.rotate.key': 'R / Umschalt+R', 'help.rotate.text': 'drehen',
        'help.tilt.key': 'F / Umschalt+F', 'help.tilt.text': 'kippen (nach vorn / hinten)',
        'help.mirror.key': 'M', 'help.mirror.text': 'spiegeln (links / rechts)',
        'help.help.key': 'H', 'help.help.text': 'Übersicht aus / ein',
        'help.cancel.key': 'Esc', 'help.cancel.text': 'Ecke 1 verwerfen',
        'help.exit.key': 'Esc / T', 'help.exit.text': 'beenden'
    }
};
function registerTexts() {
    // Language.addTranslations only keeps the strings of the active language,
    // English fills in every key the active language does not have.
    for (let lang in TEXTS) {
        let strings = {};
        for (let key in TEXTS[lang]) strings[PLUGIN_ID + '.' + key] = TEXTS[lang][key];
        Language.addTranslations(lang, strings);
    }
}
function t(key, variables) {
    return tl(PLUGIN_ID + '.' + key, variables);
}

let just_enabled = false;
let listeners = [];
let intervals = [];
let hotbar_property;
let custom_canvas;
let creativeToolAction;
let press_key_handler;
let outline_root;

BBPlugin.register('creative_mode_plus', {
    title: 'Creative Mode Plus',
    author: 'Caio Raphael, Steffen Bahrmann',
    icon: 'icon.png',
    description: 'Build like in Minecraft creative mode: fly with WASD, place, remove and pick cubes and groups, with a hotbar, area selection, rotate, tilt and mirror.',
    tags: ['Modeling', 'Viewport'],
    version: '1.0.0',
    min_version: '5.0.0',
    variant: 'both',
    has_changelog: true,
    creation_date: '2026-12-18',
    website: 'https://github.com/Bahrmann-Development/blockbench-creative-mode-plus',
    repository: 'https://github.com/Bahrmann-Development/blockbench-creative-mode-plus',
    bug_tracker: 'https://github.com/Bahrmann-Development/blockbench-creative-mode-plus/issues',
    onload() {
        registerTexts();

        // The 3D viewport. Not simply the first canvas in the document, that can be a texture.
        function viewCanvas() { return (Preview.selected && Preview.selected.canvas) || document.querySelector('canvas'); }

        function on(target, type, fn, opts) {
            target.addEventListener(type, fn, opts);
            listeners.push([target, type, fn, opts]);
        }

        // SETTINGS
        new Setting('creative_mode_plus_camera_sensitivity', {
            name: t('setting.sensitivity'), description: '-', category: 'preview',
            type: 'number', value: 1, max: 5.0, min: 0.1
        });
        new Setting('creative_mode_plus_base_speed', {
            name: t('setting.base_speed'), description: '-', category: 'preview',
            type: 'number', value: 50, min: 1
        });
        new Setting('creative_mode_plus_move_faster_mult', {
            name: t('setting.faster_mult'), description: '-', category: 'preview',
            type: 'number', value: 2.5, max: 10, min: 1
        });
        new Setting('creative_mode_plus_move_slower_mult', {
            name: t('setting.slower_mult'), description: '-', category: 'preview',
            type: 'number', value: 0.5, max: 1, min: 0.1
        });
        new Setting('creative_mode_plus_wasd_y_level', {
            name: t('setting.y_level'),
            description: t('setting.y_level.desc'),
            category: 'preview', value: true
        });

        // HOTBAR: data, saved with the project
        function emptyHotbar() {
            return {slot: 0, rot: 0, items: [], collection: []};
        }
        hotbar_property = new Property(ModelProject, 'object', 'creative_mode_plus_hotbar', {
            default: () => emptyHotbar()
        });
        function hotbarData() {
            if (!Project) return emptyHotbar();
            if (!Project.creative_mode_plus_hotbar || !Array.isArray(Project.creative_mode_plus_hotbar.items)) {
                Project.creative_mode_plus_hotbar = emptyHotbar();
            }
            let d = Project.creative_mode_plus_hotbar;
            while (d.items.length < SLOTS) d.items.push(null);
            if (!Array.isArray(d.collection)) d.collection = [];
            d.items[COLLECTION_SLOT] = null;
            return d;
        }
        function nodeOf(uuid) {
            if (!uuid) return null;
            let n = OutlinerNode.uuids[uuid];
            if (!n) return null;
            if (n instanceof Group && Group.all.includes(n)) return n;
            if (n instanceof Cube && Cube.all.includes(n)) return n;
            return null;
        }
        function collectionParts() {
            return hotbarData().collection.map(nodeOf).filter(n => n);
        }
        // A slot yields a list of parts: one part, or the whole collection.
        function partsOfSlot(i) {
            let d = hotbarData();
            if (i === COLLECTION_SLOT) return collectionParts();
            let n = nodeOf(d.items[i]);
            return n ? [n] : [];
        }
        function currentParts() {
            return partsOfSlot(hotbarData().slot);
        }
        function slotName(i) {
            let parts = partsOfSlot(i);
            if (!parts.length) return '';
            if (i === COLLECTION_SLOT) return parts.length === 1 ? t('slot.collection_one') : t('slot.collection_many', [parts.length]);
            return parts[0].name;
        }
        function slotOf(node) {
            return hotbarData().items.findIndex(u => u && node && u === node.uuid);
        }
        function inCollection(node) {
            return hotbarData().collection.includes(node.uuid);
        }
        function topNode(cube) {
            // Top level group above the cube, otherwise the cube itself.
            let n = cube;
            while (n.parent && n.parent instanceof Group) n = n.parent;
            return n;
        }
        function putInSlot(node) {
            if (!node) return;
            let d = hotbarData();
            // Without Shift a part never goes into the collection. If slot 0 is
            // selected, the last used normal slot takes the part.
            if (d.slot === COLLECTION_SLOT) d.slot = lastNormalSlot(d);
            let i = slotOf(node);
            if (i >= 0) {
                d.slot = i;
            } else {
                d.items[d.slot] = node.uuid;
            }
            d.last = d.slot;
            drawHud();
            Blockbench.showQuickMessage(KEY_LABEL[d.slot] + ': ' + node.name, 1200);
        }
        function lastNormalSlot(d) {
            let l = d.last;
            return (Number.isInteger(l) && l >= 0 && l < COLLECTION_SLOT) ? l : 0;
        }
        function toggleCollection(node) {
            if (!node) return;
            let d = hotbarData();
            if (inCollection(node)) {
                d.collection.remove(node.uuid);
            } else {
                d.collection.push(node.uuid);
            }
            d.slot = COLLECTION_SLOT;
            drawHud();
            Blockbench.showQuickMessage(slotName(COLLECTION_SLOT) || t('msg.collection_empty'), 900);
        }
        function clearCollection() {
            let d = hotbarData();
            d.collection = [];
            drawHud();
            Blockbench.showQuickMessage(t('msg.collection_cleared'), 900);
        }

        // AREA: two corners span a box, every part inside goes into the collection.
        let area_start = null;
        let area_hover = null;
        function areaBox(a, b) {
            let ba = boundsOf(a), bb = boundsOf(b);
            return {
                min: [0, 1, 2].map(i => Math.min(ba.min[i], bb.min[i])),
                max: [0, 1, 2].map(i => Math.max(ba.max[i], bb.max[i]))
            };
        }
        function liesInside(node, box) {
            let b = boundsOf(node);
            if (!isFinite(b.min[0])) return false;
            const eps = 0.01;
            for (let i = 0; i < 3; i++) {
                if (b.min[i] < box.min[i] - eps || b.max[i] > box.max[i] + eps) return false;
            }
            return true;
        }
        function partsInBox(box) {
            return Outliner.root.filter(n => (n instanceof Cube || n instanceof Group) && liesInside(n, box));
        }
        function areaClick(node) {
            if (!node) return;
            if (!area_start) {
                area_start = node;
                area_hover = node;
                updateOutlines();
                Blockbench.showQuickMessage(t('msg.area_corner1', [node.name]), 1600);
                return;
            }
            let box = areaBox(area_start, node);
            let parts = partsInBox(box);
            area_start = null;
            area_hover = null;
            let d = hotbarData();
            d.collection = parts.map(n => n.uuid);
            d.slot = COLLECTION_SLOT;
            drawHud();
            Blockbench.showQuickMessage(parts.length
                ? t('msg.area_result', [slotName(COLLECTION_SLOT)])
                : t('msg.area_nothing'), 1600);
        }
        function cancelArea() {
            if (!area_start) return false;
            area_start = null;
            area_hover = null;
            updateOutlines();
            Blockbench.showQuickMessage(t('msg.area_cancelled'), 900);
            return true;
        }
        function targetUnderCrosshair() {
            if (!Preview.selected) return null;
            let hit = Preview.selected.raycast({clientX: window.innerWidth / 2, clientY: window.innerHeight / 2});
            return hit && hit.element instanceof Cube ? topNode(hit.element) : null;
        }
        function updateAreaPreview() {
            if (!area_start || !isCreativeModeEnabled()) return;
            let n = targetUnderCrosshair();
            if (n && n !== area_hover) {
                area_hover = n;
                updateOutlines();
            }
        }

        // Del: delete every part of the collection from the model, in one undo step.
        function deleteCollection() {
            let parts = collectionParts();
            if (!parts.length) {
                Blockbench.showQuickMessage(t('msg.delete_nothing'), 1200);
                return;
            }
            let templates = parts.filter(p => slotOf(p) >= 0);
            let removable = parts.filter(p => slotOf(p) < 0);
            let cubes = [], groups = [];
            removable.forEach(p => {
                cubesOf(p).forEach(c => cubes.push(c));
                if (p instanceof Group) {
                    groups.push(p);
                    p.forEachChild(g => groups.push(g), Group);
                }
            });
            Undo.initEdit({outliner: true, elements: cubes, groups: groups, selection: true});
            removable.forEach(p => {
                if (p instanceof Group) p.remove(false);
                else p.remove();
            });
            Undo.finishEdit(t('undo.delete_collection'), {outliner: true, elements: [], groups: [], selection: true});
            let d = hotbarData();
            d.collection = templates.map(p => p.uuid);
            drawHud();
            let text = removable.length === 1 ? t('msg.deleted_one') : t('msg.deleted_many', [removable.length]);
            if (templates.length) text += t('msg.templates_kept', [templates.length]);
            Blockbench.showQuickMessage(text, 1800);
        }

        function selectSlot(i) {
            let d = hotbarData();
            d.slot = ((i % SLOTS) + SLOTS) % SLOTS;
            if (d.slot !== COLLECTION_SLOT) d.last = d.slot;
            drawHud();
            let name = slotName(d.slot);
            if (name) Blockbench.showQuickMessage(KEY_LABEL[d.slot] + ': ' + name, 900);
        }

        // HOTBAR: geometry
        function cubesOf(node) {
            if (node instanceof Cube) return [node];
            let list = [];
            node.forEachChild(c => { if (c instanceof Cube) list.push(c); }, Cube);
            return list;
        }
        function boundsOf(node) {
            let min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
            cubesOf(node).forEach(c => {
                for (let i = 0; i < 3; i++) {
                    min[i] = Math.min(min[i], c.from[i], c.to[i]);
                    max[i] = Math.max(max[i], c.from[i], c.to[i]);
                }
            });
            return {min, max};
        }
        function boundsOfParts(parts) {
            let min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
            parts.forEach(p => {
                let b = boundsOf(p);
                for (let i = 0; i < 3; i++) {
                    min[i] = Math.min(min[i], b.min[i]);
                    max[i] = Math.max(max[i], b.max[i]);
                }
            });
            return {min, max};
        }
        function rotateY90(parts, times) {
            // Rotates parts in steps of 90 degrees around the vertical axis, around the
            // center of their common footprint. Cubes stay axis aligned, their side faces
            // move along (south becomes east, east becomes north, and so on).
            times = ((times % 4) + 4) % 4;
            if (!times) return;
            let b = boundsOfParts(parts);
            let cx = (b.min[0] + b.max[0]) / 2, cz = (b.min[2] + b.max[2]) / 2;
            let rot = (x, z) => [cx + (z - cz), cz - (x - cx)];
            for (let step = 0; step < times; step++) {
                parts.forEach(part => {
                    cubesOf(part).forEach(c => {
                        let a = rot(c.from[0], c.from[2]), e = rot(c.to[0], c.to[2]);
                        c.from = [Math.min(a[0], e[0]), c.from[1], Math.min(a[1], e[1])];
                        c.to = [Math.max(a[0], e[0]), c.to[1], Math.max(a[1], e[1])];
                        let o = rot(c.origin[0], c.origin[2]);
                        c.origin = [o[0], c.origin[1], o[1]];
                        let copy = f => ({uv: c.faces[f].uv.slice(), texture: c.faces[f].texture, rotation: c.faces[f].rotation || 0});
                        let old = {north: copy('north'), east: copy('east'), south: copy('south'), west: copy('west')};
                        let to = {south: 'east', east: 'north', north: 'west', west: 'south'};
                        for (let f in to) {
                            let dst = c.faces[to[f]];
                            dst.uv = old[f].uv; dst.texture = old[f].texture; dst.rotation = old[f].rotation;
                        }
                        c.faces.up.rotation = ((c.faces.up.rotation || 0) + 270) % 360;
                        c.faces.down.rotation = ((c.faces.down.rotation || 0) + 90) % 360;
                    });
                    if (part instanceof Group) {
                        let o = rot(part.origin[0], part.origin[2]);
                        part.origin = [o[0], part.origin[1], o[1]];
                    }
                });
            }
        }
        function mirrorX(parts) {
            // Mirrors parts left / right (at the vertical plane through their center, across the X axis).
            // East and west faces swap, all textures are flipped horizontally.
            let b = boundsOfParts(parts);
            let m = b.min[0] + b.max[0];
            let flipU = uv => [uv[2], uv[1], uv[0], uv[3]];
            let flipV = uv => [uv[0], uv[3], uv[2], uv[1]];
            parts.forEach(part => {
                cubesOf(part).forEach(c => {
                    let f0 = m - c.to[0], t0 = m - c.from[0];
                    c.from = [f0, c.from[1], c.from[2]];
                    c.to = [t0, c.to[1], c.to[2]];
                    c.origin = [m - c.origin[0], c.origin[1], c.origin[2]];
                    if (c.rotation && (c.rotation[1] || c.rotation[2])) c.rotation = [c.rotation[0], -c.rotation[1], -c.rotation[2]];
                    let e = c.faces.east, w = c.faces.west;
                    let ce = {uv: e.uv.slice(), texture: e.texture, rotation: e.rotation || 0};
                    e.uv = w.uv.slice(); e.texture = w.texture; e.rotation = w.rotation || 0;
                    w.uv = ce.uv; w.texture = ce.texture; w.rotation = ce.rotation;
                    for (let f in c.faces) {
                        let face = c.faces[f];
                        let r = (face.rotation || 0) % 180;
                        face.uv = r ? flipV(face.uv) : flipU(face.uv);
                    }
                });
                if (part instanceof Group) {
                    part.origin = [m - part.origin[0], part.origin[1], part.origin[2]];
                }
            });
        }
        function rotateX90(parts, times) {
            // Tilts parts in steps of 90 degrees around the X axis, around the center of their side view.
            // One step: the top moves to the front (south). Cubes use Blockbench's roll(),
            // which carries faces and texture rotation along correctly.
            times = ((times % 4) + 4) % 4;
            if (!times) return;
            let b = boundsOfParts(parts);
            let pivot = [0, (b.min[1] + b.max[1]) / 2, (b.min[2] + b.max[2]) / 2];
            let tiltPoint = v => [v[0], pivot[1] - (v[2] - pivot[2]), pivot[2] + (v[1] - pivot[1])];
            parts.forEach(part => {
                cubesOf(part).forEach(c => c.roll(0, times, pivot));
                if (part instanceof Group) {
                    let o = part.origin;
                    for (let step = 0; step < times; step++) o = tiltPoint(o);
                    part.origin = o;
                }
            });
        }
        function tilt(step) {
            let d = hotbarData();
            d.tilt = (((d.tilt || 0) + step) % 4 + 4) % 4;
            drawHud();
            Blockbench.showQuickMessage(t('msg.tilted', [d.tilt * 90]), 800);
        }
        function toggleMirror() {
            let d = hotbarData();
            d.mirror = !d.mirror;
            drawHud();
            Blockbench.showQuickMessage(d.mirror ? t('msg.mirror_on') : t('msg.mirror_off'), 800);
        }
        function placeAdjacent(target, face_normal, parts) {
            if (!Array.isArray(parts)) parts = [parts];
            if (!parts.length) return;
            let tb = boundsOf(target);
            let n = [Math.round(face_normal.x), Math.round(face_normal.y), Math.round(face_normal.z)];

            Undo.initEdit({outliner: true, elements: [], groups: [], selection: true});
            // Copies in place, then mirror, tilt and rotate, then move them together to the clicked face.
            let created = parts.map(p => p.duplicate());
            if (hotbarData().mirror) mirrorX(created);
            rotateX90(created, hotbarData().tilt || 0);
            rotateY90(created, hotbarData().rot || 0);
            let ib = boundsOfParts(created);
            let size = [0, 1, 2].map(i => ib.max[i] - ib.min[i]);
            let new_min = [0, 1, 2].map(i => {
                if (n[i] > 0) return tb.max[i];
                if (n[i] < 0) return tb.min[i] - size[i];
                return tb.min[i];
            });
            let delta = [0, 1, 2].map(i => new_min[i] - ib.min[i]);
            let els = [], groups = [];
            created.forEach(part => {
                if (part instanceof Group) {
                    part.origin = part.origin.map((v, i) => v + delta[i]);
                    groups.push(part);
                }
                cubesOf(part).forEach(c => {
                    c.from = c.from.map((v, i) => v + delta[i]);
                    c.to = c.to.map((v, i) => v + delta[i]);
                    c.origin = c.origin.map((v, i) => v + delta[i]);
                    els.push(c);
                });
            });
            let label = parts.length > 1 ? t('undo.place_collection') : (groups.length ? t('undo.place_group') : t('undo.place_cube'));
            Undo.finishEdit(label, {outliner: true, elements: els, groups: groups, selection: true});
            // Only redraw the new parts. Canvas.updateAll() rebuilds the whole model
            // and takes about half a second per click with 2000 cubes.
            Canvas.updateView({
                elements: els,
                groups: groups,
                element_aspects: {geometry: true, faces: true, uv: true, transform: true, visibility: true},
                group_aspects: {transform: true}
            });
            updateOutlines();
        }
        function turn(step) {
            let d = hotbarData();
            d.rot = (((d.rot || 0) + step) % 4 + 4) % 4;
            drawHud();
            Blockbench.showQuickMessage(t('msg.rotation', [d.rot * 90]), 800);
        }
        function removeNode(node) {
            let i = slotOf(node);
            if (i >= 0) {
                Blockbench.showQuickMessage(t('msg.template_kept', [KEY_LABEL[i]]), 1500);
                return;
            }
            if (inCollection(node)) {
                Blockbench.showQuickMessage(t('msg.collection_part_kept'), 1800);
                return;
            }
            if (node instanceof Group) {
                // remove(true) creates and finishes its own undo step.
                node.remove(true);
            } else {
                Undo.initEdit({outliner: true, elements: [node]});
                node.remove();
                Undo.finishEdit(t('undo.remove_cube'), {outliner: true, elements: []});
            }
            // remove() already takes the meshes out of the scene, no rebuild needed.
        }

        // OUTLINES of the collection and the area (only visible while the tool is active)
        outline_root = new THREE.Group();
        outline_root.name = 'creative_mode_plus_outlines';
        scene.add(outline_root);
        function updateOutlines() {
            while (outline_root.children.length) {
                let c = outline_root.children[0];
                outline_root.remove(c);
                if (c.geometry) c.geometry.dispose();
                if (c.material) c.material.dispose();
            }
            if (!isCreativeModeEnabled()) return;
            function drawBox(min, max, color, pad) {
                let box = new THREE.Box3(
                    new THREE.Vector3(min[0] - pad, min[1] - pad, min[2] - pad),
                    new THREE.Vector3(max[0] + pad, max[1] + pad, max[2] + pad)
                );
                let helper = new THREE.Box3Helper(box, new THREE.Color(color));
                helper.material.depthTest = false;
                helper.material.transparent = true;
                helper.renderOrder = 999;
                outline_root.add(helper);
            }
            if (area_start && area_start.parent !== undefined) {
                // Orange: corner 1 and the area up to the part under the crosshair.
                let s0 = boundsOf(area_start);
                drawBox(s0.min, s0.max, 0xffa030, 0.12);
                if (area_hover && area_hover !== area_start) {
                    let box = areaBox(area_start, area_hover);
                    drawBox(box.min, box.max, 0xffa030, 0.2);
                    partsInBox(box).forEach(p => {
                        let b = boundsOf(p);
                        drawBox(b.min, b.max, 0xff2a2a, 0.08);
                    });
                    return;
                }
            }
            // Red: parts of the collection.
            collectionParts().forEach(p => {
                let b = boundsOf(p);
                drawBox(b.min, b.max, 0xff2a2a, 0.08);
            });
        }

        // FUNCTIONS: Behavior
        function manageActions(event) {
            let intersection = Canvas.raycast(event);

            if (intersection && intersection.element instanceof Mesh) {
                if (event.button === 0 || event.button == 2) {
                    Blockbench.showQuickMessage(t('msg.meshes_unsupported'), 2000);
                }
                return;
            }
            if (!(intersection && intersection.element instanceof Cube)) return;

            let cube = intersection.element;
            let node = topNode(cube);

            // Middle click: pick. With Shift: area. With Shift+Ctrl: add to or remove from the collection.
            if (event.button === 1) {
                if (event.shiftKey && event.ctrlKey) toggleCollection(node);
                else if (event.shiftKey) areaClick(node);
                else putInSlot(node);
                return;
            }
            // Right click: remove.
            if (event.button === 2) {
                removeNode(node);
                return;
            }
            // Left click: place.
            if (event.button === 0) {
                let parts = currentParts();
                if (!parts.length) {
                    Blockbench.showQuickMessage(hotbarData().slot === COLLECTION_SLOT
                        ? t('msg.collection_slot_empty')
                        : t('msg.slot_empty'), 2000);
                    return;
                }
                let face_normal = getRotatedVector(faceNormals[intersection.face], cube.rotation);
                placeAdjacent(node, face_normal, parts);
            }
        }
        function isCreativeModeEnabled() {
            return Preview.selected && Toolbox.selected && (BarItems.creative_mode_plus_tool === BarItems[Toolbox.selected.id]);
        }
        function setupWASDMovement(preview, length = 1) {
            let pos = new THREE.Vector3().copy(preview.camera.position);
            pos.add(preview.camera.getWorldDirection(new THREE.Vector3()).normalize().multiplyScalar(length));
            preview.controls.target.copy(pos);
        }
        function move_camera(event) {
            // The orbit target has to sit right in front of the camera, otherwise the camera
            // circles around a distant point. That happens when the camera was moved from outside.
            let pv = Preview.selected;
            if (pv && pv.camera.position.distanceTo(pv.controls.target) > 1.5) setupWASDMovement(pv, 1);
            let movementX = event.movementX || 0;
            let movementY = event.movementY || 0;
            Preview.selected.controls.rotateLeft(movementX * 0.004 * settings.creative_mode_plus_camera_sensitivity.value);
            Preview.selected.controls.rotateUp(movementY * 0.004 * settings.creative_mode_plus_camera_sensitivity.value);
        }
        function helper_hide_context_menu() {
            let rect = viewCanvas().getBoundingClientRect();
            let centerX = rect.left + window.innerWidth / 2;
            let centerY = rect.top + window.innerHeight / 2;
            let opts = {bubbles: true, cancelable: true, view: window, clientX: centerX, clientY: centerY, button: 1};
            let mousedown_event = new MouseEvent('mousedown', opts);
            let mouseup_event = new MouseEvent('mouseup', opts);
            mousedown_event.selection_helper = true;
            mouseup_event.selection_helper = true;
            viewCanvas().dispatchEvent(mousedown_event);
            viewCanvas().dispatchEvent(mouseup_event);
        }
        function click_on_center(b, shift, ctrl) {
            let opts = {bubbles: true, cancelable: true, view: window, clientX: window.innerWidth / 2, clientY: window.innerHeight / 2, button: b, shiftKey: !!shift, ctrlKey: !!ctrl};
            let mousedown_event = new MouseEvent('mousedown', opts);
            let mouseup_event = new MouseEvent('mouseup', opts);
            mousedown_event.click_on_center = true;
            mouseup_event.click_on_center = true;
            viewCanvas().dispatchEvent(mousedown_event);
            viewCanvas().dispatchEvent(mouseup_event);
        }

        // FUNCTIONS: Geometry
        function getRotatedVector(vector, rotation) {
            let radX = rotation[0] * Math.PI / 180;
            let radY = rotation[1] * Math.PI / 180;
            let radZ = rotation[2] * Math.PI / 180;
            let cosX = Math.cos(radX), sinX = Math.sin(radX);
            let cosY = Math.cos(radY), sinY = Math.sin(radY);
            let cosZ = Math.cos(radZ), sinZ = Math.sin(radZ);
            let r = {...vector};
            let tempY = r.y;
            r.y = tempY * cosX - r.z * sinX;
            r.z = tempY * sinX + r.z * cosX;
            let tempZ = r.z;
            r.z = tempZ * cosY - r.x * sinY;
            r.x = tempZ * sinY + r.x * cosY;
            let tempX = r.x;
            r.x = tempX * cosZ - r.y * sinZ;
            r.y = tempX * sinZ + r.y * cosZ;
            return r;
        }

        // FUNCTIONS: Draw
        const crosshair_size = 10;
        custom_canvas = document.createElement('canvas');
        custom_canvas.width = window.innerWidth;
        custom_canvas.height = window.innerHeight;
        custom_canvas.style.position = 'absolute';
        custom_canvas.style.top = '0';
        custom_canvas.style.left = '0';
        custom_canvas.style.pointerEvents = 'none';
        custom_canvas.style.zIndex = '9999';
        document.body.appendChild(custom_canvas);
        const ctx = custom_canvas.getContext('2d');
        let help_visible = localStorage.getItem('creative_mode_plus_help') !== 'off';

        function textureImage(uuid) {
            let tex = Texture.all.find(tex => tex.uuid === uuid);
            if (!tex) return null;
            return tex.canvas || tex.img || null;
        }
        function drawIcon(parts, x, y, s) {
            // Front faces (south) of the cubes, back to front, fitted into the slot.
            let cubes = [];
            parts.forEach(p => cubes.push(...cubesOf(p)));
            cubes.sort((a, b) => a.to[2] - b.to[2]);
            if (!cubes.length) return;
            let b = boundsOfParts(parts);
            let w = b.max[0] - b.min[0], h = b.max[1] - b.min[1];
            let k = (s - 8) / Math.max(w, h, 0.001);
            let ox = x + (s - w * k) / 2, oy = y + (s - h * k) / 2;
            ctx.imageSmoothingEnabled = false;
            cubes.forEach(c => {
                let f = c.faces.south;
                let img = f && textureImage(f.texture);
                let dx = ox + (c.from[0] - b.min[0]) * k;
                let dy = oy + (b.max[1] - c.to[1]) * k;
                let dw = (c.to[0] - c.from[0]) * k, dh = (c.to[1] - c.from[1]) * k;
                if (img && f.uv) {
                    let sx = Math.min(f.uv[0], f.uv[2]), sy = Math.min(f.uv[1], f.uv[3]);
                    let sw = Math.max(1, Math.abs(f.uv[2] - f.uv[0])), sh = Math.max(1, Math.abs(f.uv[3] - f.uv[1]));
                    let scale = img.width / (Project.texture_width || img.width);
                    try {
                        ctx.drawImage(img, sx * scale, sy * scale, sw * scale, sh * scale, dx, dy, Math.max(1, dw), Math.max(1, dh));
                        return;
                    } catch (e) {}
                }
                ctx.fillStyle = '#888';
                ctx.fillRect(dx, dy, Math.max(1, dw), Math.max(1, dh));
            });
        }
        function drawHelp() {
            const pad = 12, line = 19;
            const rows = HELP_ROWS.map(id => [t('help.' + id + '.key'), t('help.' + id + '.text')]);
            ctx.font = '13px sans-serif';
            let wKey = 0, wText = 0;
            rows.forEach(([k, text]) => {
                wKey = Math.max(wKey, ctx.measureText(k).width);
                wText = Math.max(wText, ctx.measureText(text).width);
            });
            const w = pad * 3 + wKey + wText;
            const h = pad * 2 + 22 + rows.length * line;
            // Pinned to the top right of the 3D viewport.
            const vr = viewCanvas().getBoundingClientRect();
            const x = vr.right - w - 16;
            const y = vr.top + 44;
            ctx.fillStyle = 'rgba(20,18,24,0.78)';
            ctx.fillRect(x, y, w, h);
            ctx.fillStyle = 'white';
            ctx.font = 'bold 14px sans-serif';
            ctx.fillText(t('help.title'), x + pad, y + pad + 12);
            ctx.font = '13px sans-serif';
            rows.forEach(([k, text], i) => {
                let ty = y + pad + 22 + (i + 1) * line - 4;
                ctx.fillStyle = '#ffd28a';
                ctx.fillText(k, x + pad, ty);
                ctx.fillStyle = 'rgba(255,255,255,0.88)';
                ctx.fillText(text, x + pad * 2 + wKey, ty);
            });
        }
        function drawHud() {
            if (!ctx) return;
            ctx.clearRect(0, 0, custom_canvas.width, custom_canvas.height);
            updateOutlines();
            if (!isCreativeModeEnabled()) return;
            const cx = custom_canvas.width / 2, cy = custom_canvas.height / 2;
            ctx.beginPath();
            ctx.moveTo(cx - crosshair_size, cy); ctx.lineTo(cx + crosshair_size, cy);
            ctx.moveTo(cx, cy - crosshair_size); ctx.lineTo(cx, cy + crosshair_size);
            ctx.strokeStyle = 'white'; ctx.lineWidth = 2; ctx.stroke();

            let d = hotbarData();
            const s = 52, gap = 4;
            const total = SLOTS * s + (SLOTS - 1) * gap;
            // Hotbar at the bottom center of the 3D viewport.
            const vr = viewCanvas().getBoundingClientRect();
            const bx = vr.left + vr.width / 2;
            const x0 = bx - total / 2, y0 = vr.bottom - s - 28;
            ctx.fillStyle = 'rgba(20,18,24,0.72)';
            ctx.fillRect(x0 - 6, y0 - 6, total + 12, s + 12);
            for (let i = 0; i < SLOTS; i++) {
                let x = x0 + i * (s + gap);
                ctx.fillStyle = i === COLLECTION_SLOT ? 'rgba(96,52,58,0.85)' : 'rgba(70,66,78,0.85)';
                ctx.fillRect(x, y0, s, s);
                let parts = partsOfSlot(i);
                if (parts.length) drawIcon(parts, x, y0, s);
                ctx.fillStyle = 'rgba(255,255,255,0.75)';
                ctx.font = '11px sans-serif';
                ctx.fillText(KEY_LABEL[i], x + 3, y0 + 12);
                if (i === d.slot) {
                    ctx.strokeStyle = i === COLLECTION_SLOT ? '#ff5a5a' : 'white';
                    ctx.lineWidth = 3;
                    ctx.strokeRect(x - 1.5, y0 - 1.5, s + 3, s + 3);
                }
            }
            let name = slotName(d.slot);
            if (name) {
                ctx.font = '14px sans-serif';
                let label = name
                    + ((d.rot || 0) ? '  ' + (d.rot * 90) + '°' : '')
                    + ((d.tilt || 0) ? '  ' + t('hud.tilted', [d.tilt * 90]) : '')
                    + (d.mirror ? '  ' + t('hud.mirrored') : '');
                let tw = ctx.measureText(label).width;
                ctx.fillStyle = 'rgba(20,18,24,0.72)';
                ctx.fillRect(bx - tw / 2 - 8, y0 - 34, tw + 16, 22);
                ctx.fillStyle = 'white';
                ctx.fillText(label, bx - tw / 2, y0 - 18);
            }
            if (help_visible) drawHelp();
        }
        on(window, 'resize', () => {
            custom_canvas.width = window.innerWidth;
            custom_canvas.height = window.innerHeight;
            drawHud();
        });

        // INPUT: Keybinds
        let navigate_forward = new KeybindItem('creative_mode_plus_navigate_forward', {
            name: t('keybind.forward'), icon: 'arrow_upward', category: 'navigate',
            keybind: new Keybind({key: 'w', ctrl: null})
        });
        let navigate_backward = new KeybindItem('creative_mode_plus_navigate_backward', {
            name: t('keybind.backward'), icon: 'arrow_downward', category: 'navigate',
            keybind: new Keybind({key: 's', ctrl: null})
        });
        let navigate_left = new KeybindItem('creative_mode_plus_navigate_left', {
            name: t('keybind.left'), icon: 'arrow_back', category: 'navigate',
            keybind: new Keybind({key: 'a', ctrl: null})
        });
        let navigate_right = new KeybindItem('creative_mode_plus_navigate_right', {
            name: t('keybind.right'), icon: 'arrow_forward', category: 'navigate',
            keybind: new Keybind({key: 'd', ctrl: null})
        });
        let navigate_down = new KeybindItem('creative_mode_plus_navigate_down', {
            name: t('keybind.down'), icon: 'expand_more', category: 'navigate',
            keybind: new Keybind({key: 'q', ctrl: null})
        });
        let navigate_up = new KeybindItem('creative_mode_plus_navigate_up', {
            name: t('keybind.up'), icon: 'expand_less', category: 'navigate',
            keybind: new Keybind({key: 'e', ctrl: null})
        });
        let navigate_faster = new KeybindItem('creative_mode_plus_navigate_faster', {
            name: t('keybind.faster'), icon: 'expand_less', category: 'navigate',
            keybind: new Keybind({key: 16, ctrl: null})
        });
        let navigate_slower = new KeybindItem('creative_mode_plus_navigate_slower', {
            name: t('keybind.slower'), icon: 'expand_less', category: 'navigate',
            keybind: new Keybind({key: 18, ctrl: null})
        });
        let plugin_keybinds = [navigate_forward, navigate_backward, navigate_left, navigate_right, navigate_down, navigate_up, navigate_faster, navigate_slower];

        // INPUT: Check
        let pressed_keys = [];
        press_key_handler = data => {
            let ev = data.event;
            let key = ev.which;
            if (isCreativeModeEnabled() && !getFocusedTextInput()) {
                if (key === 82) {
                    // R rotates by 90 degrees, Shift+R back.
                    if (!ev.repeat) turn(ev.shiftKey ? -1 : 1);
                    data.capture();
                    return;
                }
                if (key === 70) {
                    // F tilts forward, Shift+F back.
                    if (!ev.repeat) tilt(ev.shiftKey ? -1 : 1);
                    data.capture();
                    return;
                }
                if (key === 77) {
                    // M toggles mirroring on placement.
                    if (!ev.repeat) toggleMirror();
                    data.capture();
                    return;
                }
                if (key === 88) {
                    // X clears the collection.
                    if (!ev.repeat) clearCollection();
                    data.capture();
                    return;
                }
                if (key === 46) {
                    // Del deletes the collection from the model.
                    if (!ev.repeat) deleteCollection();
                    data.capture();
                    return;
                }
                if (key === 72) {
                    // H toggles the key overview.
                    if (!ev.repeat) {
                        help_visible = !help_visible;
                        localStorage.setItem('creative_mode_plus_help', help_visible ? 'on' : 'off');
                        drawHud();
                    }
                    data.capture();
                    return;
                }
                if (key >= 48 && key <= 57) {
                    selectSlot(key === 48 ? COLLECTION_SLOT : key - 49);
                    data.capture();
                    return;
                }
            }
            if (plugin_keybinds.find(k => k.keybind.key == key) && !getFocusedTextInput()) {
                pressed_keys.safePush(key);
                if (isCreativeModeEnabled()) {
                    data.capture();
                }
            }
        };
        Blockbench.on('press_key', press_key_handler);
        on(document, 'keydown', event => {
            if (isCreativeModeEnabled()) {
                if (!just_enabled) {
                    if (event.key === 'Escape' && cancelArea()) {
                        event.preventDefault();
                        return;
                    }
                    if (event.keyCode == creativeToolAction.keybind.key || event.key === 'Escape') {
                        BarItems['move_tool'].select();
                    }
                }
                just_enabled = false;
            }
        });
        on(document, 'keyup', event => {
            pressed_keys.remove(event.which);
        });
        on(document, 'mousedown', event => {
            if (isCreativeModeEnabled()) {
                if (event.selection_helper) return;
                if (event.click_on_center) {
                    manageActions(event);
                } else if (event.button == 0 || event.button == 1 || event.button == 2) {
                    event.preventDefault();
                    click_on_center(event.button, event.shiftKey, event.ctrlKey);
                }
            }
        });
        on(document, 'mouseup', function(event) {
            if (isCreativeModeEnabled()) {
                if (event.selection_helper) return;
                if (event.button === 2) {
                    event.preventDefault();
                    helper_hide_context_menu();
                }
                unselectAllElements();
            }
        });
        on(document, 'mousemove', function(event) {
            if (isCreativeModeEnabled()) {
                move_camera(event);
            }
        });
        // One notch of the scroll wheel sends several small events on Linux.
        // They are summed up, and there is at most one step per 150 ms.
        let wheel_acc = 0, wheel_last_event = 0, wheel_last_step = 0;
        on(document, 'wheel', function(event) {
            if (isCreativeModeEnabled()) {
                event.preventDefault();
                event.stopPropagation();
                let now = performance.now();
                if (now - wheel_last_event > 250) wheel_acc = 0;
                wheel_last_event = now;
                wheel_acc += event.deltaMode === 1 ? event.deltaY * 40 : event.deltaY;
                if (Math.abs(wheel_acc) < 30) return;
                if (now - wheel_last_step > 150) {
                    selectSlot(hotbarData().slot + (wheel_acc > 0 ? 1 : -1));
                    wheel_last_step = now;
                }
                wheel_acc = 0;
            }
        }, {passive: false, capture: true});

        // TOOLS
        creativeToolAction = new Tool('creative_mode_plus_tool', {
            name: t('tool'),
            icon: 'fa-cube',
            category: 'tools',
            keybind: new Keybind({key: 't'}),
            modes: ['edit'],
            condition: {modes: ['edit']},
            onSelect: function() {
                setupWASDMovement(Preview.selected, 1);
                Preview.all.forEach(preview => {
                    preview.controls.enableZoom = false;
                });
                viewCanvas().requestPointerLock();
                // The selected part (cube or top level group) goes into the current slot.
                let picked = Group.selected && Group.selected[0] ? Group.selected[0] : (Cube.selected[0] ? topNode(Cube.selected[0]) : null);
                if (picked) putInSlot(picked);
                just_enabled = true;
                setTimeout(drawHud, 0);
            },
            onUnselect: function() {
                area_start = null;
                area_hover = null;
                setTimeout(drawHud, 0);
                setupWASDMovement(Preview.selected, 16);
                Preview.all.forEach(preview => {
                    preview.controls.enableZoom = true;
                });
                document.exitPointerLock();
            }
        });
        MenuBar.addAction(creativeToolAction, 'tools');

        // PROCESS
        // Movement scales with elapsed time, not with ticks. With large models the tick
        // comes less often than every 16 ms, the speed should stay the same anyway.
        let last_move_time = 0;
        function doWASDMovement() {
            let now = performance.now();
            let dt = last_move_time ? Math.min(now - last_move_time, 100) : 16;
            last_move_time = now;
            let movement = new THREE.Vector3(0, 0, 0);
            let uses_wasd_movement = false;
            function add(x, y, z) {
                movement.x += x; movement.y += y; movement.z += z;
                uses_wasd_movement = true;
            }
            if (pressed_keys.includes(navigate_forward.keybind.key)) add(0, 0, -1);
            if (pressed_keys.includes(navigate_backward.keybind.key)) add(0, 0, 1);
            if (pressed_keys.includes(navigate_left.keybind.key)) add(-1, 0, 0);
            if (pressed_keys.includes(navigate_right.keybind.key)) add(1, 0, 0);
            if (pressed_keys.includes(navigate_down.keybind.key)) add(0, -1, 0);
            if (pressed_keys.includes(navigate_up.keybind.key)) add(0, 1, 0);
            if (uses_wasd_movement) {
                setupWASDMovement(Preview.selected);
                let speedMultiplier = 1.0;
                if (pressed_keys.includes(navigate_faster.keybind.key)) speedMultiplier *= settings.creative_mode_plus_move_faster_mult.value;
                else if (pressed_keys.includes(navigate_slower.keybind.key)) speedMultiplier *= settings.creative_mode_plus_move_slower_mult.value;
                if (settings.creative_mode_plus_wasd_y_level.value) {
                    let vec = Preview.selected.controls.object.getWorldDirection(new THREE.Vector3()).normalize();
                    let angle = Math.atan2(-vec.x, -vec.z);
                    movement.applyAxisAngle(THREE.NormalY, angle);
                } else {
                    movement.applyEuler(Preview.selected.controls.object.rotation);
                }
                movement.multiplyScalar(Settings.get('creative_mode_plus_base_speed') * speedMultiplier / 100 * (dt / 16));
                Preview.selected.camera.position.add(movement);
                Preview.selected.controls.target.add(movement);
            }
        }
        function tick() {
            if (isCreativeModeEnabled() && pressed_keys.length) doWASDMovement();
            else last_move_time = 0;
        }
        intervals.push(setInterval(tick, 16));
        intervals.push(setInterval(updateAreaPreview, 100));
    },
    onunload() {
        intervals.forEach(id => clearInterval(id));
        intervals = [];
        listeners.forEach(([target, type, fn, opts]) => target.removeEventListener(type, fn, opts));
        listeners = [];
        if (press_key_handler) Blockbench.removeListener('press_key', press_key_handler);
        if (custom_canvas) custom_canvas.remove();
        if (outline_root && outline_root.parent) outline_root.parent.remove(outline_root);
        if (hotbar_property) hotbar_property.delete();
        MenuBar.removeAction('creative_mode_plus_tool');
        if (creativeToolAction) creativeToolAction.delete();
    }
});
})();
