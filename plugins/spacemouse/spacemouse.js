/**
 * SpaceMouse Navigation for Blockbench  v2.2.0
 *
 * Two input paths:
 *
 * 1. Driver mode (default, recommended)
 *    Talks to the 3DxWare "Navigation Library" server (3DxNLServer) over its local
 *    secure WebSocket, the same integration used by Onshape and other web CAD tools,
 *    and the same navigation engine Blender / NX get through the native SDK.
 *    The driver reads Blockbench's camera, computes the motion itself (filtering,
 *    speed curves, auto pivot on the model under the view center, zoom-to-pointer,
 *    named views, Fit) and writes the camera back, synchronised to Blockbench's
 *    animation frames. All tuning happens in the 3Dconnexion Properties panel, and
 *    every Blockbench action can be bound to SpaceMouse buttons there.
 *
 * 2. Direct HID mode (fallback)
 *    Reads the device through WebHID and drives the orbit controls directly.
 *    Used when 3DxWare is not installed / not running, or when forced in settings.
 *
 * Copyright (c) 2026 Enes ÇALDIR
 * Licensed under the MIT License. See LICENSE in the project root.
 * https://github.com/ecaldir/blockbench-spacemouse
 *
 * This plugin contains no 3Dconnexion SDK code; it implements the client side of
 * the locally running 3DxWare navigation server's protocol independently.
 * 3Dconnexion and SpaceMouse are trademarks of 3Dconnexion.
 */
(function () {
	'use strict';

	const PLUGIN_ID = 'spacemouse';
	const APP_NAME = 'Blockbench';

	/* ======================================================================
	 * Settings
	 * ==================================================================== */

	const created = { settings: [], actions: [] };

	// All settings belong to the plugin, so Blockbench lists them on the plugin's
	// Settings tab in File > Plugins. No separate settings category is added.
	function addSetting(id, opts) {
		const s = new Setting(id, Object.assign({ category: 'preview' }, opts, { plugin: PLUGIN_ID }));
		created.settings.push(s);
		return s;
	}
	function get(id) {
		const s = settings[id];
		return s ? s.value : undefined;
	}

	function createSettings() {
		addSetting('spacemouse_enabled', { name: 'SpaceMouse: Enabled', type: 'toggle', value: true, onChange: () => restart() });
		addSetting('spacemouse_mode', {
			name: 'SpaceMouse: Input mode',
			description: 'Driver mode uses the 3DxWare navigation engine (smoothest, configured in 3Dconnexion Properties). Direct mode reads the device itself.',
			type: 'select', value: 'auto',
			options: { auto: 'Auto (driver, fall back to direct)', driver: '3DxWare driver only', hid: 'Direct HID only' },
			onChange: () => restart(),
		});
		addSetting('spacemouse_fit_target', {
			name: 'SpaceMouse: Fit and named views frame',
			description: 'What Fit and the named views (Front, Top, Right, ...) zoom to.',
			type: 'select', value: 'all',
			options: { all: 'All visible parts', selection: 'Selected parts (all visible parts if nothing is selected)' },
		});
		addSetting('spacemouse_show_pivot', { name: 'SpaceMouse: Show rotation pivot (driver mode)', type: 'toggle', value: true });
		addSetting('spacemouse_unlock_views', {
			name: 'SpaceMouse: Rotating unlocks side views',
			description: 'Rotating with the SpaceMouse in a locked side view (picked with the X/Y/Z view gizmo) unlocks it, like dragging the gizmo does. When off, locked side views only pan and zoom.',
			type: 'toggle', value: true,
		});
		addSetting('spacemouse_unlock_keep_ortho', {
			name: 'SpaceMouse: Keep orthographic view when unlocking',
			description: 'When rotating unlocks a side view, stay in orthographic projection. When off, the view switches to perspective, like dragging the view gizmo does.',
			type: 'toggle', value: false,
		});
		// Direct-HID tuning (driver mode is tuned in 3Dconnexion Properties)
		addSetting('spacemouse_pan_speed', { name: 'SpaceMouse (direct): Pan speed', type: 'number', value: 1, min: 0, max: 10, step: 0.1 });
		addSetting('spacemouse_zoom_speed', { name: 'SpaceMouse (direct): Zoom speed', type: 'number', value: 1, min: 0, max: 10, step: 0.1 });
		addSetting('spacemouse_rotate_speed', { name: 'SpaceMouse (direct): Rotation speed', type: 'number', value: 1, min: 0, max: 10, step: 0.1 });
		addSetting('spacemouse_deadzone', { name: 'SpaceMouse (direct): Deadzone (0-1)', type: 'number', value: 0.03, min: 0, max: 0.9, step: 0.01 });
		addSetting('spacemouse_curve', { name: 'SpaceMouse (direct): Response curve exponent', type: 'number', value: 1.4, min: 1, max: 4, step: 0.1 });
		addSetting('spacemouse_smoothing', { name: 'SpaceMouse (direct): Smoothing time (s)', type: 'number', value: 0.06, min: 0, max: 0.5, step: 0.01 });
		addSetting('spacemouse_dominant', { name: 'SpaceMouse (direct): Dominant axis only', type: 'toggle', value: false });
		addSetting('spacemouse_invert_pan_x', { name: 'SpaceMouse (direct): Invert pan X', type: 'toggle', value: false });
		addSetting('spacemouse_invert_pan_y', { name: 'SpaceMouse (direct): Invert pan Y', type: 'toggle', value: false });
		addSetting('spacemouse_invert_zoom', { name: 'SpaceMouse (direct): Invert zoom', type: 'toggle', value: false });
		addSetting('spacemouse_invert_tilt', { name: 'SpaceMouse (direct): Invert tilt', type: 'toggle', value: false });
		addSetting('spacemouse_invert_spin', { name: 'SpaceMouse (direct): Invert twist', type: 'toggle', value: false });
		addSetting('spacemouse_button_1', { name: 'SpaceMouse (direct): Left button action ID', type: 'text', value: 'focus_on_selection' });
		addSetting('spacemouse_button_2', { name: 'SpaceMouse (direct): Right button action ID', type: 'text', value: 'toggle_camera_projection' });
	}

	/* ======================================================================
	 * Shared helpers
	 * ==================================================================== */

	function currentPreview() {
		const p = Preview.selected;
		return p && p.controls && p.camera ? p : null;
	}

	// Side views picked with the view gizmo (X/Y/Z) lock the orthographic camera to
	// an axis: Blockbench sets preview.angle and turns off orbiting. SpaceMouse
	// rotation unlocks such a view (unless turned off in settings), like dragging the
	// gizmo does. It stays orthographic, or switches to perspective like the gizmo,
	// depending on the "Keep orthographic view when unlocking" setting.
	function isAngleLocked(preview) {
		return preview.angle != null;
	}
	function canRotate(preview) {
		return !isAngleLocked(preview) || get('spacemouse_unlock_views') !== false;
	}
	// Returns true when the view switched to perspective: preview.camera is then a
	// different camera, placed by Blockbench to show the model at the same size.
	function unlockAngle(preview) {
		if (!isAngleLocked(preview) || typeof preview.setLockedAngle !== 'function') return false;
		if (get('spacemouse_unlock_keep_ortho') === false && preview.isOrtho && typeof preview.setProjectionMode === 'function') {
			// setProjectionMode aims the new camera with lookAt(target, camera.up).
			preview.camPers.up.copy(preview.camOrtho.up);
			preview.setProjectionMode(false, true); // also unlocks the angle
			return true;
		}
		preview.setLockedAngle();
		return false;
	}

	function triggerAction(id) {
		if (!id) return;
		const action = BarItems[id];
		if (action && typeof action.trigger === 'function') {
			action.trigger(new Event('click'));
		} else {
			console.warn('[SpaceMouse] Unknown action id:', id);
		}
	}

	function boxToArray(box) {
		return [box.min.x, box.min.y, box.min.z, box.max.x, box.max.y, box.max.z];
	}

	// Selected elements, including everything inside selected groups. Selecting a
	// group in the outliner selects the group only (its children are unselected),
	// so Outliner.selected alone misses them.
	function selectedElements() {
		const out = new Set(Outliner.selected || []);
		let groups = typeof Group === 'undefined' ? [] : (Group.multi_selected || Group.selected || []);
		if (!Array.isArray(groups)) groups = [groups];
		for (const group of groups) {
			if (group && typeof group.forEachChild === 'function') {
				group.forEachChild(child => { if (child && child.mesh) out.add(child); });
			}
		}
		return [...out];
	}

	function elementMeshes(onlySelected) {
		const list = onlySelected ? selectedElements() : Outliner.elements;
		const out = [];
		for (const el of list || []) {
			if (el && el.mesh && el.visibility !== false && el.mesh.visible !== false) out.push(el.mesh);
		}
		return out;
	}

	function boundsOf(meshes) {
		const box = new THREE.Box3();
		for (const m of meshes) {
			m.updateMatrixWorld(true);
			box.expandByObject(m);
		}
		return box;
	}

	let pointerClient = null;
	function onPointerMove(e) {
		pointerClient = { x: e.clientX, y: e.clientY };
		if (!levelDrag) return;
		if (!e.buttons) { levelDrag = null; return; }
		const moved = Math.hypot(e.clientX - levelDrag.x, e.clientY - levelDrag.y);
		levelDrag.x = e.clientX;
		levelDrag.y = e.clientY;
		if (moved > 0 && easeCameraUp(levelDrag.camera, moved / LEVEL_DRAG_PX)) levelDrag = null;
	}

	// Driver mode can leave the camera rolled or upside down (see applyViewMatrix).
	// Direct HID mode orbits like Blockbench and assumes an upright camera.
	// Mouse input levels it gradually instead (see onPointerDown).
	function levelCamera(camera) {
		if (camera && camera.up.y < 0.999999) camera.up.set(0, 1, 0);
	}
	// Frame the model in the preview, keeping the current view direction. Depending
	// on the "Fit and named views frame" setting this is all visible parts, or the
	// selected parts when there is a visible selection.
	// The distance (perspective) or zoom (orthographic) is solved from the model's
	// bounding box as seen through Blockbench's own camera, so it fills the viewport
	// with a small margin, whatever size or aspect ratio the viewport has.
	const FIT_MARGIN = 1.15;
	function fitToModel(preview) {
		let meshes = get('spacemouse_fit_target') === 'selection' ? elementMeshes(true) : [];
		if (!meshes.length) meshes = elementMeshes(false);
		const box = boundsOf(meshes);
		if (box.isEmpty()) return;
		const camera = preview.camera;
		const controls = preview.controls;
		const center = box.getCenter(new THREE.Vector3());
		const toView = camera.quaternion.clone().invert();
		const back = new THREE.Vector3(0, 0, 1).applyQuaternion(camera.quaternion);

		const pers = preview.camPers;
		const tanV = Math.tan(THREE.MathUtils.degToRad(pers.fov) / 2) / FIT_MARGIN;
		const tanH = tanV * pers.aspect;
		let halfW = 0, halfH = 0, depth = 0, dist = 0;
		const corner = new THREE.Vector3();
		for (let i = 0; i < 8; i++) {
			corner.set(
				i & 1 ? box.max.x : box.min.x,
				i & 2 ? box.max.y : box.min.y,
				i & 4 ? box.max.z : box.min.z
			).sub(center).applyQuaternion(toView);
			halfW = Math.max(halfW, Math.abs(corner.x));
			halfH = Math.max(halfH, Math.abs(corner.y));
			depth = Math.max(depth, corner.z);
			// Camera sits at center + back * dist; this corner is (dist - z) in front of it.
			dist = Math.max(dist, corner.z + Math.abs(corner.x) / tanH, corner.z + Math.abs(corner.y) / tanV);
		}

		if (preview.isOrtho) {
			const c = preview.camOrtho;
			const zoom = Math.min(
				(c.right - c.left) / (2 * Math.max(halfW, 1e-3) * FIT_MARGIN),
				(c.top - c.bottom) / (2 * Math.max(halfH, 1e-3) * FIT_MARGIN)
			);
			if (isFinite(zoom) && zoom > 0) {
				c.zoom = zoom;
				c.updateProjectionMatrix();
			}
			// Keep the camera well outside the model so nothing is clipped.
			dist = Math.max(camera.position.distanceTo(controls.target), depth + c.near + 16);
		} else {
			dist = Math.max(dist, depth + pers.near * 2);
		}
		camera.position.copy(center).addScaledVector(back, dist);
		camera.updateMatrixWorld(true);
		controls.target.copy(center);
	}

	// Level the camera gradually while the user drags in a preview, instead of
	// snapping it upright on click: a plain click must never move the view.
	// The roll eases out over LEVEL_DRAG_PX pixels of mouse movement.
	const LEVEL_DRAG_PX = 300;
	const WORLD_UP = new THREE.Vector3(0, 1, 0);
	let levelDrag = null; // { camera, x, y }
	function easeCameraUp(camera, t) {
		const up = camera.up;
		const angle = Math.acos(Math.max(-1, Math.min(1, up.y)));
		if (angle < 1e-4) { up.copy(WORLD_UP); return true; }
		const axis = new THREE.Vector3().crossVectors(up, WORLD_UP);
		// Upside down: up and world up are opposite, so roll around the view axis.
		if (axis.lengthSq() < 1e-10) camera.getWorldDirection(axis);
		up.applyAxisAngle(axis.normalize(), angle * Math.min(t, 1)).normalize();
		return t >= 1;
	}
	function onPointerDown(e) {
		levelDrag = null;
		if (!(e.target instanceof HTMLCanvasElement)) return;
		const preview = (Preview.all || []).find(p => p.canvas === e.target);
		if (preview && preview.camera.up.y < 0.999999) {
			levelDrag = { camera: preview.camera, x: e.clientX, y: e.clientY };
		}
	}
	function onPointerUp() {
		levelDrag = null;
	}

	// View presets (the X/Y/Z gizmo sides, the angle menu, a view restored with a tab)
	// put the camera at an exact position, and Blockbench's orbit controls aim it
	// with camera.lookAt(target), which uses camera.up. After driver motion camera.up
	// can still carry the driver's roll, which would show the preset rotated about
	// the view axis. Presets assume an upright camera, so level it first.
	const presetPatches = [];
	function patchPreviewPresets() {
		const proto = typeof Preview !== 'undefined' && Preview.prototype;
		if (!proto) return;
		const wrap = (name, shouldLevel) => {
			const original = proto[name];
			if (typeof original !== 'function') return;
			proto[name] = function (...args) {
				if (shouldLevel(args[0]) && this.camera) {
					levelDrag = null;
					levelCamera(this.camera);
				}
				return original.apply(this, args);
			};
			presetPatches.push(() => { proto[name] = original; });
		};
		wrap('loadAnglePreset', preset => !!preset);
		wrap('setLockedAngle', angle => typeof angle === 'string');
	}
	function unpatchPreviewPresets() {
		while (presetPatches.length) presetPatches.pop()();
	}

	/* ======================================================================
	 * Minimal WAMP v1 client (protocol spoken by 3DxNLServer)
	 * ==================================================================== */

	const WAMP = { WELCOME: 0, PREFIX: 1, CALL: 2, CALLRESULT: 3, CALLERROR: 4, SUBSCRIBE: 5, EVENT: 8 };

	class WampSession {
		constructor(url) {
			this.url = url;
			this.calls = new Map();
			this.onEvent = null;
			this.onClose = null;
			this.ws = null;
			this.closed = false;
		}
		open() {
			return new Promise((resolve, reject) => {
				let welcomed = false;
				const ws = new WebSocket(this.url, ['wamp']);
				this.ws = ws;
				ws.onmessage = (msg) => {
					let m;
					try { m = JSON.parse(msg.data); } catch (e) { return; }
					switch (m[0]) {
						case WAMP.WELCOME:
							welcomed = true;
							resolve(this);
							break;
						case WAMP.CALLRESULT:
						case WAMP.CALLERROR: {
							const pending = this.calls.get(m[1]);
							if (!pending) break;
							this.calls.delete(m[1]);
							if (m[0] === WAMP.CALLRESULT) pending.resolve(m[2]);
							else pending.reject(new Error(m[2] + ': ' + m[3]));
							break;
						}
						case WAMP.EVENT:
							if (this.onEvent) this.onEvent(m[1], m[2]);
							break;
					}
				};
				ws.onerror = () => { if (!welcomed) reject(new Error('WebSocket error')); };
				ws.onclose = () => {
					this.closed = true;
					for (const p of this.calls.values()) p.reject(new Error('connection closed'));
					this.calls.clear();
					if (!welcomed) reject(new Error('connection closed'));
					else if (this.onClose) this.onClose();
				};
			});
		}
		send(msg) {
			if (this.ws && this.ws.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(msg));
		}
		prefix(p, uri) { this.send([WAMP.PREFIX, p, uri]); }
		subscribe(topic) { this.send([WAMP.SUBSCRIBE, topic]); }
		call(proc, ...args) {
			const id = Math.random().toString(36).slice(2) + Date.now().toString(36);
			return new Promise((resolve, reject) => {
				this.calls.set(id, { resolve, reject });
				this.send([WAMP.CALL, id, proc, ...args]);
			});
		}
		close() {
			this.closed = true;
			try { this.ws && this.ws.close(); } catch (e) { /* ignore */ }
		}
	}

	/* ======================================================================
	 * Driver mode: 3DxWare Navigation Library client
	 * ==================================================================== */

	const NL_HOST = '127.51.68.120';
	const NL_HTTP_PORT = 8181;
	const NL_DEFAULT_WS_PORT = 8182;
	// Smallest view rotation (radians) that counts as the user turning the view,
	// above the float noise of a pure pan or zoom.
	const UNLOCK_ANGLE_EPS = 1e-5;

	const Driver = {
		session: null,
		connexion: null,
		controller: null,
		active: false,       // controller created and ready
		moving: false,
		frameRaf: null,
		fitRaf: null,
		frameTime: 0,
		// Set when a motion switched a locked orthographic view to perspective:
		// { scale } maps the driver's orthographic camera distance to the perspective one.
		projSwitch: null,
		pivot: null,         // THREE.Vector3
		pivotVisible: false,
		pivotMesh: null,
		hit: { from: new THREE.Vector3(), dir: new THREE.Vector3(0, 0, -1), aperture: 0, selectionOnly: false },

		async connect() {
			let port = NL_DEFAULT_WS_PORT;
			try {
				const res = await fetch(`https://${NL_HOST}:${NL_HTTP_PORT}/3dconnexion/nlproxy`, { cache: 'no-store' });
				const info = await res.json();
				if (info && info.port) port = info.port;
			} catch (e) {
				throw new Error('3DxWare navigation server not reachable');
			}

			const session = new WampSession(`wss://${NL_HOST}:${port}`);
			await session.open();
			this.session = session;
			session.onEvent = (topic, ev) => this.onEvent(ev);
			session.onClose = () => this.onDisconnected();

			session.prefix('3dx_rpc', `wss://${NL_HOST}/3dconnexion#`);
			session.prefix('3dconnexion', `wss://${NL_HOST}/3dconnexion`);
			session.prefix('self', location.href);

			const r1 = await session.call('3dx_rpc:create', '3dconnexion:3dmouse', '0.8.1');
			this.connexion = r1.connexion;
			const r2 = await session.call('3dx_rpc:create', '3dconnexion:3dcontroller', this.connexion, {
				version: 0.8, name: APP_NAME, rowMajorOrder: false,
			});
			this.controller = r2.instance;
			session.subscribe('3dconnexion:3dcontroller/' + this.controller);
			this.active = true;

			// We provide the frame timing: the driver advances the motion once per rendered frame.
			this.update({ frame: { timingSource: 1 } });
			this.update({ focus: document.hasFocus() });
			this.exportCommands();
		},

		update(value) {
			if (!this.session || this.controller == null) return Promise.resolve();
			return this.session.call('3dx_rpc:update', '3dconnexion:3dcontroller/' + this.controller, value)
				.catch(err => console.warn('[SpaceMouse] update failed', err.message));
		},

		disconnect() {
			this.stopFrames();
			this.setPivotVisible(false);
			const session = this.session;
			const connexion = this.connexion;
			this.active = false;
			this.session = null;
			this.connexion = null;
			this.controller = null;
			if (session && !session.closed) {
				if (connexion) {
					session.call('3dx_rpc:delete', '3dconnexion:3dmouse/' + connexion)
						.catch(() => {}).finally(() => session.close());
				} else {
					session.close();
				}
			}
		},

		onDisconnected() {
			const wasActive = this.active;
			this.active = false;
			this.session = null;
			this.connexion = null;
			this.controller = null;
			this.stopFrames();
			this.setPivotVisible(false);
			if (wasActive) {
				Blockbench.showQuickMessage('SpaceMouse: 3DxWare connection lost', 2000);
				scheduleReconnect();
			}
		},

		/* ---------- frame loop (driver advances motion per frame) ---------- */

		startFrames() {
			if (this.frameRaf !== null) return;
			const tick = (now) => {
				if (!this.moving || !this.active) { this.frameRaf = null; return; }
				this.frameRaf = requestAnimationFrame(tick);
				this.frameTime = now;
				this.update({ frame: { time: now } });
				this.updatePivotScale();
			};
			this.frameRaf = requestAnimationFrame(tick);
		},
		stopFrames() {
			if (this.frameRaf !== null) cancelAnimationFrame(this.frameRaf);
			this.frameRaf = null;
			if (this.fitRaf != null && !this.active) {
				cancelAnimationFrame(this.fitRaf);
				this.fitRaf = null;
			}
		},

		/* ---------- RPC dispatch from the navigation library ---------- */

		onEvent(ev) {
			if (!Array.isArray(ev) || ev[0] !== WAMP.CALL) return;
			const callId = ev[1], proc = ev[2], prop = ev[4], value = ev[5];
			let result = null;
			try {
				if (proc === 'self:read') {
					result = this.read(prop);
				} else if (proc === 'self:update') {
					result = this.write(prop, value);
				}
			} catch (err) {
				console.error('[SpaceMouse] navlib', proc, prop, err);
				this.session && this.session.send([WAMP.CALLERROR, callId, proc + '#generic', String(err && err.message || err)]);
				return;
			}
			this.session && this.session.send([WAMP.CALLRESULT, callId, result === undefined ? null : result]);
		},

		read(prop) {
			const preview = currentPreview();
			const camera = preview && preview.camera;
			switch (prop) {
				case 'coordinateSystem':
				case 'views.front':
					return [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
				case 'frame.timingSource':
					return 1;
				case 'frame.time':
					return this.frameTime;
				case 'model.unitsToMeters':
					return 1 / 16; // 16 Blockbench units = 1 block = 1 m
				case 'model.floorPlane':
					return [0, 1, 0, 0];
				case 'view.constructionPlane':
					return null;
			}
			if (!preview) return null;
			const controls = preview.controls;
			switch (prop) {
				case 'view.affine':
					camera.updateMatrixWorld(true);
					return Array.from(camera.matrixWorld.elements);
				case 'view.perspective':
					return !preview.isOrtho;
				case 'view.rotatable':
					// A locked side view reports rotatable so the driver still sends rotation;
					// applyViewMatrix unlocks the view when that rotation arrives.
					return canRotate(preview);
				case 'view.fov':
					return THREE.MathUtils.degToRad(preview.camPers.fov);
				case 'view.frustum': {
					const c = preview.camPers;
					const top = c.near * Math.tan(THREE.MathUtils.degToRad(c.fov) / 2);
					const right = top * c.aspect;
					return [-right, right, -top, top, c.near, c.far];
				}
				case 'view.extents': {
					const c = preview.camOrtho;
					return [c.left / c.zoom, c.bottom / c.zoom, -c.far, c.right / c.zoom, c.top / c.zoom, c.far];
				}
				case 'view.target':
					return controls.target.toArray();
				case 'model.extents': {
					const box = boundsOf(elementMeshes(false));
					return box.isEmpty() ? [-8, 0, -8, 8, 16, 8] : boxToArray(box);
				}
				case 'selection.empty':
					// The driver's Fit and named views frame the selection when there is one.
					// With "All visible parts" chosen, report no selection so they frame the
					// whole model instead.
					if (get('spacemouse_fit_target') !== 'selection') return true;
					return elementMeshes(true).length === 0;
				case 'selection.extents': {
					const box = boundsOf(elementMeshes(true));
					return box.isEmpty() ? null : boxToArray(box);
				}
				case 'selection.affine':
					return [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
				case 'pivot.position':
					return (this.pivot || controls.target).toArray();
				case 'hit.lookat':
					return this.hitTest();
				case 'pointer.position':
					return this.pointerWorld(preview);
			}
			return null;
		},

		write(prop, value) {
			switch (prop) {
				case 'motion':
					this.moving = !!value;
					this.projSwitch = null;
					if (this.moving) this.startFrames(); else this.stopFrames();
					return null;
				case 'transaction':
				case 'settings.changed':
				case 'events.keyPress':
				case 'events.keyRelease':
					return null;
				case 'commands.activeCommand':
					if (value) triggerAction(value);
					return null;
				case 'pivot.position':
					this.pivot = new THREE.Vector3().fromArray(value);
					if (this.pivotMesh) this.pivotMesh.position.copy(this.pivot);
					this.updatePivotScale();
					return null;
				case 'pivot.visible':
					this.setPivotVisible(!!value);
					return null;
				case 'hit.lookfrom':
					this.hit.from.fromArray(value);
					return null;
				case 'hit.direction':
					this.hit.dir.fromArray(value).normalize();
					return null;
				case 'hit.aperture':
					this.hit.aperture = value;
					return null;
				case 'hit.selectionOnly':
					this.hit.selectionOnly = !!value;
					return null;
			}
			const preview = currentPreview();
			if (!preview) return null;
			switch (prop) {
				case 'view.affine':
					this.applyViewMatrix(preview, value);
					if (!this.moving) this.scheduleFit();
					return null;
				case 'view.extents': {
					const c = preview.camOrtho;
					const width = value[3] - value[0];
					if (width > 1e-9) {
						const zoom = (c.right - c.left) / width;
						// The driver still zooms the orthographic view it started this motion
						// with: turn the zoom into a dolly of the perspective camera. Folding it
						// into the scale keeps it when the next driver pose is scaled.
						if (this.projSwitch && !preview.isOrtho && c.zoom > 0) {
							const controls = preview.controls;
							const dolly = c.zoom / zoom;
							this.projSwitch.scale *= dolly;
							preview.camPers.position.sub(controls.target)
								.multiplyScalar(dolly).add(controls.target);
						}
						c.zoom = zoom;
						c.updateProjectionMatrix();
					}
					if (!this.moving) this.scheduleFit();
					return null;
				}
				case 'view.fov':
					if (typeof preview.setFOV === 'function') preview.setFOV(THREE.MathUtils.radToDeg(value));
					return null;
				case 'view.target':
					preview.controls.target.fromArray(value);
					return null;
			}
			return null;
		},

		/* ---------- camera ---------- */

		// View changes outside of a motion come from driver commands: Fit and the
		// named views (Front, Top, Right, ...). The driver's framing doesn't match
		// Blockbench's viewport, so keep its view direction and re-frame the model
		// ourselves once the command's writes for this frame are done.
		scheduleFit() {
			if (this.fitRaf != null) return;
			this.fitRaf = requestAnimationFrame(() => {
				this.fitRaf = null;
				const preview = currentPreview();
				if (preview && !this.moving) fitToModel(preview);
			});
		},

		applyViewMatrix(preview, elements) {
			let camera = preview.camera;
			const controls = preview.controls;
			const m = new THREE.Matrix4().fromArray(elements);
			const pos = new THREE.Vector3();
			const quat = new THREE.Quaternion();
			const scale = new THREE.Vector3();
			m.decompose(pos, quat, scale);

			// The driver turned the view: release a locked side view so Blockbench shows
			// the new orientation and mouse orbiting works again. Pan and zoom keep the
			// orientation, so they leave the lock in place.
			if (isAngleLocked(preview) && canRotate(preview) && camera.quaternion.angleTo(quat) > UNLOCK_ANGLE_EPS) {
				const orthoDist = camera.position.distanceTo(controls.target);
				if (unlockAngle(preview)) {
					camera = preview.camera;
					const persDist = camera.position.distanceTo(controls.target);
					if (orthoDist > 1e-6 && persDist > 1e-6) this.projSwitch = { scale: persDist / orthoDist };
				}
			}
			// The driver began this motion with the orthographic camera, which sits much
			// farther away than the perspective one. Until it reads the perspective camera
			// again, scale its poses about the pivot so the view keeps its framing.
			// Poses already near the perspective camera mean it has caught up.
			if (this.projSwitch && !preview.isOrtho) {
				const ref = this.pivot || controls.target;
				const k = this.projSwitch.scale;
				const ratio = pos.distanceTo(ref) / Math.max(camera.position.distanceTo(ref), 1e-6);
				if (Math.abs(Math.log(ratio * k)) < Math.abs(Math.log(ratio))) {
					pos.sub(ref).multiplyScalar(k).add(ref);
				}
			}

			const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(quat);
			// Keep the orbit target on the view axis so Blockbench's controls.update()
			// (run every render) reproduces this exact pose and mouse orbiting continues seamlessly.
			let dist = camera.position.distanceTo(controls.target);
			if (this.pivot) {
				const d = this.pivot.clone().sub(pos).dot(forward);
				if (d > 1e-3) dist = d;
			}
			if (!(dist > 1e-3)) dist = 1;

			camera.position.copy(pos);
			camera.quaternion.copy(quat);
			// Make the camera's up vector follow the pose the driver wrote. Blockbench's
			// controls.update() re-orients the camera with lookAt(target, camera.up) every
			// render; with a fixed world-up it strips roll and flips the view when the
			// model is turned over the top. The driver keeps navigating from its own
			// (rolled / upside-down) pose, so the screen and the driver disagree and the
			// controls feel mirrored after turning the model ~180°. Keeping up in sync
			// makes Blockbench show exactly what the driver computes, so every motion is
			// relative to the view on screen.
			camera.up.set(0, 1, 0).applyQuaternion(quat);
			camera.updateMatrixWorld(true);
			controls.target.copy(pos).addScaledVector(forward, dist);
		},

		hitTest() {
			const meshes = elementMeshes(this.hit.selectionOnly);
			if (!meshes.length) return null;
			const ray = new THREE.Raycaster(this.hit.from.clone(), this.hit.dir.clone());
			const hits = ray.intersectObjects(meshes, false);
			for (const h of hits) {
				if (h.object && h.object.isMesh) return h.point.toArray();
			}
			return null;
		},

		pointerWorld(preview) {
			const rect = preview.canvas.getBoundingClientRect();
			const p = pointerClient || { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
			const ndc = new THREE.Vector3(
				((p.x - rect.left) / rect.width) * 2 - 1,
				-((p.y - rect.top) / rect.height) * 2 + 1,
				-1
			);
			preview.camera.updateMatrixWorld(true);
			ndc.unproject(preview.camera);
			return ndc.toArray();
		},

		/* ---------- pivot marker ---------- */

		setPivotVisible(visible) {
			this.pivotVisible = visible && !!get('spacemouse_show_pivot');
			if (this.pivotVisible) {
				if (!this.pivotMesh) {
					this.pivotMesh = new THREE.Mesh(
						new THREE.SphereGeometry(1, 16, 12),
						new THREE.MeshBasicMaterial({ color: 0x3e90ff, transparent: true, opacity: 0.85, depthTest: false })
					);
					this.pivotMesh.renderOrder = 999;
					this.pivotMesh.name = 'spacemouse_pivot';
				}
				if (this.pivot) this.pivotMesh.position.copy(this.pivot);
				if (!this.pivotMesh.parent && Canvas.scene) Canvas.scene.add(this.pivotMesh);
				this.updatePivotScale();
			} else if (this.pivotMesh && this.pivotMesh.parent) {
				this.pivotMesh.parent.remove(this.pivotMesh);
			}
		},

		updatePivotScale() {
			if (!this.pivotMesh || !this.pivotMesh.parent) return;
			const preview = currentPreview();
			if (!preview) return;
			let size;
			if (preview.isOrtho) {
				const c = preview.camOrtho;
				size = (c.top - c.bottom) / c.zoom * 0.006;
			} else {
				size = preview.camera.position.distanceTo(this.pivotMesh.position) * 0.006;
			}
			this.pivotMesh.scale.setScalar(Math.max(size, 1e-4));
		},

		/* ---------- expose Blockbench actions to the 3Dconnexion button editor ---------- */

		exportCommands() {
			const categories = new Map();
			for (const id in BarItems) {
				const item = BarItems[id];
				if (!item || typeof item.trigger !== 'function' || !(item instanceof Action)) continue;
				if (id.startsWith('spacemouse_')) continue;
				const catId = item.category || 'misc';
				if (!categories.has(catId)) {
					let label = catId;
					try { const t = tl('category.' + catId); if (t && !t.startsWith('category.')) label = t; } catch (e) { /* ignore */ }
					categories.set(catId, { id: 'CAT_' + catId, label: label.charAt(0).toUpperCase() + label.slice(1), type: 1, nodes: [] });
				}
				categories.get(catId).nodes.push({
					id,
					label: String(item.name || id),
					type: 2,
					description: String(item.description || ''),
				});
			}
			const set = { id: 'Default', label: APP_NAME, type: 0, nodes: [...categories.values()] };
			this.update({ commands: { activeSet: 'Default', tree: { nodes: [set] } } });
		},
	};

	function onWindowFocus() { if (Driver.active) Driver.update({ focus: true }); }
	function onWindowBlur() {
		if (Driver.active) Driver.update({ focus: false });
		Hid.resetAxes();
	}

	/* ======================================================================
	 * Direct HID mode (fallback)
	 * ==================================================================== */

	const VENDOR_3DCONNEXION = 0x256f;
	const VENDOR_LOGITECH = 0x046d;
	const HID_FILTERS = [
		{ vendorId: VENDOR_3DCONNEXION, usagePage: 0x01, usage: 0x08 },
		{ vendorId: VENDOR_LOGITECH, usagePage: 0x01, usage: 0x08 },
	];
	const AXIS_RANGE = 350;

	const Hid = {
		device: null,
		raw: { tx: 0, ty: 0, tz: 0, rx: 0, ry: 0, rz: 0 },
		filt: { tx: 0, ty: 0, tz: 0, rx: 0, ry: 0, rz: 0 },
		buttons: 0,
		raf: null,
		last: 0,

		available() { return typeof navigator !== 'undefined' && !!navigator.hid; },

		isSpaceMouse(d) {
			if (d.vendorId !== VENDOR_3DCONNEXION && d.vendorId !== VENDOR_LOGITECH) return false;
			return d.collections.some(c => c.usagePage === 0x01 && c.usage === 0x08);
		},

		async connect(interactive) {
			if (!this.available()) {
				if (interactive) Blockbench.showMessageBox({ title: 'SpaceMouse', message: 'WebHID is not available here.' });
				return false;
			}
			let devices = (await navigator.hid.getDevices()).filter(d => this.isSpaceMouse(d));
			if (!devices.length && interactive) devices = await navigator.hid.requestDevice({ filters: HID_FILTERS });
			if (!devices.length) return false;
			await this.open(devices[0]);
			return true;
		},

		async open(d) {
			if (this.device === d && d.opened) return;
			await this.disconnect();
			if (!d.opened) await d.open();
			this.device = d;
			d.addEventListener('inputreport', this.onReport);
			this.startLoop();
			Blockbench.showQuickMessage('SpaceMouse (direct): ' + (d.productName || 'connected'), 2000);
		},

		async disconnect() {
			this.stopLoop();
			this.resetAxes();
			if (this.device) {
				this.device.removeEventListener('inputreport', this.onReport);
				try { if (this.device.opened) await this.device.close(); } catch (e) { /* ignore */ }
				this.device = null;
			}
		},

		resetAxes() {
			for (const k in this.raw) { this.raw[k] = 0; this.filt[k] = 0; }
		},

		onReport(e) {
			const self = Hid;
			const { reportId, data } = e;
			const len = data.byteLength;
			const i16 = o => data.getInt16(o, true);
			const r = self.raw;
			if (reportId === 1) {
				if (len >= 12) {
					r.tx = i16(0); r.ty = i16(2); r.tz = i16(4);
					r.rx = i16(6); r.ry = i16(8); r.rz = i16(10);
				} else if (len >= 6) {
					r.tx = i16(0); r.ty = i16(2); r.tz = i16(4);
				}
			} else if (reportId === 2 && len >= 6) {
				r.rx = i16(0); r.ry = i16(2); r.rz = i16(4);
			} else if (reportId === 3) {
				let mask = 0;
				for (let i = 0; i < Math.min(len, 4); i++) mask |= data.getUint8(i) << (8 * i);
				mask >>>= 0;
				const pressed = mask & ~self.buttons;
				self.buttons = mask;
				if (Driver.active || !get('spacemouse_enabled')) return;
				if (pressed & 1) triggerAction(get('spacemouse_button_1'));
				if (pressed & 2) triggerAction(get('spacemouse_button_2'));
			}
		},

		shape(v) {
			v = Math.max(-1, Math.min(1, v / AXIS_RANGE));
			const dz = get('spacemouse_deadzone') || 0;
			const a = Math.abs(v);
			if (a <= dz) return 0;
			return Math.sign(v) * Math.pow((a - dz) / (1 - dz), get('spacemouse_curve') || 1);
		},

		startLoop() {
			if (this.raf !== null) return;
			this.last = performance.now();
			const tick = (now) => {
				this.raf = requestAnimationFrame(tick);
				const dt = Math.min((now - this.last) / 1000, 0.05);
				this.last = now;
				this.step(dt);
			};
			this.raf = requestAnimationFrame(tick);
		},
		stopLoop() {
			if (this.raf !== null) cancelAnimationFrame(this.raf);
			this.raf = null;
		},

		step(dt) {
			if (Driver.active || !get('spacemouse_enabled')) return;
			if (!document.hasFocus()) return;
			const preview = currentPreview();
			if (!preview || preview.controls.unlinked) return;

			// Low-pass filter the raw axes so motion eases in and out smoothly.
			const tau = get('spacemouse_smoothing') || 0;
			const k = tau > 0 ? 1 - Math.exp(-dt / tau) : 1;
			const v = {};
			for (const key of ['tx', 'ty', 'tz', 'rx', 'rz']) {
				this.filt[key] += (this.raw[key] - this.filt[key]) * k;
				v[key] = this.shape(this.filt[key]);
			}
			if (get('spacemouse_dominant')) {
				let max = 'tx';
				for (const key in v) if (Math.abs(v[key]) > Math.abs(v[max])) max = key;
				for (const key in v) if (key !== max) v[key] = 0;
			}
			if (!v.tx && !v.ty && !v.tz && !v.rx && !v.rz) return;

			const inv = id => (get(id) ? -1 : 1);
			const rot = (get('spacemouse_rotate_speed') || 0) * 2.5 * dt;
			const rotating = (v.rx || v.rz) && rot && canRotate(preview);
			// Unlock first: switching to perspective changes preview.camera.
			if (rotating) unlockAngle(preview);
			const camera = preview.camera;
			const controls = preview.controls;
			levelCamera(camera);

			if (rotating) {
				controls.rotateLeft(v.rz * rot * inv('spacemouse_invert_spin'));
				controls.rotateUp(v.rx * rot * inv('spacemouse_invert_tilt'));
			}
			const pan = (get('spacemouse_pan_speed') || 0) * dt;
			if ((v.tx || v.tz) && pan) {
				const h = camera.isOrthographicCamera
					? (camera.top - camera.bottom) / camera.zoom
					: 2 * camera.position.distanceTo(controls.target) * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
				camera.updateMatrix();
				controls.panLeft(v.tx * h * pan * inv('spacemouse_invert_pan_x'), camera.matrix);
				controls.panUp(v.tz * h * pan * inv('spacemouse_invert_pan_y'), camera.matrix);
			}
			const zoom = (get('spacemouse_zoom_speed') || 0) * 2 * dt;
			if (v.ty && zoom) controls.dollyOut(Math.exp(-v.ty * zoom * inv('spacemouse_invert_zoom')));
			controls.update();
		},
	};

	function onHidConnect(e) {
		if (!Hid.device && Hid.isSpaceMouse(e.device) && !Driver.active && get('spacemouse_mode') !== 'driver') {
			Hid.open(e.device).catch(err => console.error('[SpaceMouse]', err));
		}
	}
	function onHidDisconnect(e) {
		if (e.device === Hid.device) Hid.disconnect();
	}

	/* ======================================================================
	 * Orchestration
	 * ==================================================================== */

	let reconnectTimer = null;
	let starting = false;

	function scheduleReconnect() {
		clearTimeout(reconnectTimer);
		if (!get('spacemouse_enabled') || get('spacemouse_mode') === 'hid') return;
		reconnectTimer = setTimeout(() => start(false), 5000);
	}

	async function start(interactive) {
		if (starting) return;
		starting = true;
		try {
			if (!get('spacemouse_enabled')) return;
			const mode = get('spacemouse_mode') || 'auto';

			if (mode !== 'hid' && !Driver.active) {
				try {
					await Driver.connect();
					await Hid.disconnect();
					Blockbench.showQuickMessage('SpaceMouse: connected to 3DxWare', 2000);
					return;
				} catch (err) {
					Driver.disconnect();
					console.info('[SpaceMouse] Driver mode unavailable:', err.message);
					if (mode === 'driver') {
						if (interactive) Blockbench.showQuickMessage('SpaceMouse: 3DxWare not reachable. Is 3DxWare 10 running?', 3000);
						scheduleReconnect();
						return;
					}
				}
			}
			if (Driver.active) return;
			if (mode !== 'driver') {
				const ok = await Hid.connect(interactive).catch(err => {
					console.error('[SpaceMouse]', err);
					if (interactive) Blockbench.showQuickMessage('SpaceMouse: ' + err.message, 3000);
					return false;
				});
				if (!ok && interactive) Blockbench.showQuickMessage('No SpaceMouse found', 2000);
				if (mode === 'auto') scheduleReconnect(); // keep trying to upgrade to driver mode
			}
		} finally {
			starting = false;
		}
	}

	async function stopAll() {
		clearTimeout(reconnectTimer);
		Driver.disconnect();
		await Hid.disconnect();
	}

	async function restart() {
		await stopAll();
		start(false);
	}

	/* ======================================================================
	 * Plugin registration
	 * ==================================================================== */

	Plugin.register(PLUGIN_ID, {
		title: 'SpaceMouse Navigation',
		author: 'Enes ÇALDIR',
		icon: '3d_rotation',
		description: 'Smooth 6DoF viewport navigation with 3Dconnexion SpaceMouse devices, using the 3DxWare navigation engine (with direct WebHID fallback).',
		version: '2.2.0',
		variant: 'both',
		min_version: '4.8.0',
		tags: ['Utility', 'Workflow'],
		creation_date: '2026-12-20',
		website: 'https://github.com/ecaldir/blockbench-spacemouse',
		repository: 'https://github.com/ecaldir/blockbench-spacemouse',
		bug_tracker: 'https://github.com/ecaldir/blockbench-spacemouse/issues',
		onload() {
			createSettings();
			patchPreviewPresets();

			const connectAction = new Action('spacemouse_connect', {
				name: 'Connect SpaceMouse',
				description: 'Connect to 3DxWare, or pair the device directly',
				icon: '3d_rotation',
				category: 'view',
				click() { stopAll().then(() => start(true)); },
			});
			const disconnectAction = new Action('spacemouse_disconnect', {
				name: 'Disconnect SpaceMouse',
				icon: 'link_off',
				category: 'view',
				click() {
					stopAll();
					Blockbench.showQuickMessage('SpaceMouse disconnected', 1500);
				},
			});
			created.actions.push(connectAction, disconnectAction);
			MenuBar.addAction(connectAction, 'view');
			MenuBar.addAction(disconnectAction, 'view');

			if (Hid.available()) {
				navigator.hid.addEventListener('connect', onHidConnect);
				navigator.hid.addEventListener('disconnect', onHidDisconnect);
			}
			window.addEventListener('focus', onWindowFocus);
			window.addEventListener('blur', onWindowBlur);
			document.addEventListener('pointermove', onPointerMove, { capture: true, passive: true });
			document.addEventListener('pointerdown', onPointerDown, { capture: true, passive: true });
			document.addEventListener('pointerup', onPointerUp, { capture: true, passive: true });

			start(false);
		},
		onunload() {
			stopAll();
			unpatchPreviewPresets();
			if (Hid.available()) {
				navigator.hid.removeEventListener('connect', onHidConnect);
				navigator.hid.removeEventListener('disconnect', onHidDisconnect);
			}
			window.removeEventListener('focus', onWindowFocus);
			window.removeEventListener('blur', onWindowBlur);
			document.removeEventListener('pointermove', onPointerMove, { capture: true });
			document.removeEventListener('pointerdown', onPointerDown, { capture: true });
			document.removeEventListener('pointerup', onPointerUp, { capture: true });
			if (Driver.pivotMesh) {
				if (Driver.pivotMesh.parent) Driver.pivotMesh.parent.remove(Driver.pivotMesh);
				Driver.pivotMesh.geometry.dispose();
				Driver.pivotMesh.material.dispose();
				Driver.pivotMesh = null;
			}
			created.actions.forEach(a => a.delete());
			created.settings.forEach(s => s.delete());
			created.actions = [];
			created.settings = [];
		},
	});
})();
