(function() {
	'use strict';

	const AXES = [0, 1, 2];
	const SIDES = ['from', 'to'];
	const EPSILON = 1e-9;

	// Manual layer controls move one face by LAYER_STEP per press.
	// Faces within LAYER_TOLERANCE of each other still count as overlapping,
	// so pressing the same button again stacks another step (up to 10 steps).
	const LAYER_STEP = 0.001;
	const LAYER_TOLERANCE = LAYER_STEP * 10;

	const MAX_FIX_PASSES = 64;

	let zfix_dialog;
	let zfix_action;
	let zfix_forward_action;
	let zfix_backward_action;

	// ── Cube helpers ────────────────────────────────────────────────────────

	function cloneCube(cube) {
		return { from: cube.from.slice(), to: cube.to.slice() };
	}

	function boundsDiffer(a, b) {
		return a.from[0] !== b.from[0] || a.from[1] !== b.from[1] || a.from[2] !== b.from[2] ||
		       a.to[0]   !== b.to[0]   || a.to[1]   !== b.to[1]   || a.to[2]   !== b.to[2];
	}

	function isFlatOnAxis(cube, axis) {
		return Math.abs(cube.to[axis] - cube.from[axis]) <= EPSILON;
	}

	// A flat cube has one plane on this axis; both of its faces sit on that plane.
	function faceSides(cube, axis) {
		return isFlatOnAxis(cube, axis) ? ['to'] : SIDES;
	}

	function faceCoord(cube, axis, side) {
		return cube[side][axis];
	}

	// Strict 2D rectangle overlap on the two axes other than `axis`.
	// Edge-touching faces give a zero-width overlap and are ignored.
	function footprintsOverlap(cubeA, cubeB, axis) {
		for (const other of AXES) {
			if (other === axis) continue;
			const start = Math.max(cubeA.from[other], cubeB.from[other]);
			const end   = Math.min(cubeA.to[other],   cubeB.to[other]);
			if (end - start <= EPSILON) return false;
		}
		return true;
	}

	function faceOverlapsAny(cubeList, index, axis, side, tolerance) {
		const cube = cubeList[index];
		const coord = faceCoord(cube, axis, side);

		for (let other = 0; other < cubeList.length; other++) {
			if (other === index) continue;
			const otherCube = cubeList[other];
			if (!footprintsOverlap(cube, otherCube, axis)) continue;

			for (const otherSide of faceSides(otherCube, axis)) {
				if (Math.abs(coord - faceCoord(otherCube, axis, otherSide)) <= tolerance + EPSILON) {
					return true;
				}
			}
		}
		return false;
	}

	// ── Manual layer controls ───────────────────────────────────────────────

	// direction: +1 = bring forward (push out along the face normal),
	//            -1 = send backward (pull in against the face normal).
	// Only faces that overlap another cube's coplanar face move.
	function layerSelectedCubes(cubeList, selectedIndices, direction, step, tolerance) {
		const plans = [];

		for (const index of selectedIndices) {
			const cube = cubeList[index];
			for (const axis of AXES) {
				if (isFlatOnAxis(cube, axis)) {
					if (faceOverlapsAny(cubeList, index, axis, 'to', tolerance)) {
						plans.push({ index, axis, side: 'to', flat: true });
					}
					continue;
				}
				for (const side of SIDES) {
					if (faceOverlapsAny(cubeList, index, axis, side, tolerance)) {
						plans.push({ index, axis, side, flat: false });
					}
				}
			}
		}

		const delta = direction * step;
		const moves = [];
		const skipped = [];

		for (const plan of plans) {
			const cube = cubeList[plan.index];

			if (plan.flat) {
				// Keep flat cubes flat: shift the whole plane on this axis.
				cube.from[plan.axis] += delta;
				cube.to[plan.axis]   += delta;
				moves.push(plan);
				continue;
			}

			if (plan.side === 'to') {
				const next = cube.to[plan.axis] + delta;
				if (direction < 0 && next <= cube.from[plan.axis] + EPSILON) {
					skipped.push(plan);
					continue;
				}
				cube.to[plan.axis] = next;
			} else {
				const next = cube.from[plan.axis] - delta;
				if (direction < 0 && next >= cube.to[plan.axis] - EPSILON) {
					skipped.push(plan);
					continue;
				}
				cube.from[plan.axis] = next;
			}
			moves.push(plan);
		}

		return { moves, skipped };
	}

	// ── One-click z-fighting fix ────────────────────────────────────────────

	function findConflicts(cubeList, threshold) {
		const conflicts = [];

		for (let i = 0; i < cubeList.length; i++) {
			for (let j = i + 1; j < cubeList.length; j++) {
				for (const axis of AXES) {
					if (!footprintsOverlap(cubeList[i], cubeList[j], axis)) continue;

					for (const sideI of faceSides(cubeList[i], axis)) {
						for (const sideJ of faceSides(cubeList[j], axis)) {
							const gap = Math.abs(
								faceCoord(cubeList[i], axis, sideI) -
								faceCoord(cubeList[j], axis, sideJ)
							);
							if (gap <= threshold + EPSILON) {
								conflicts.push({ i, j, axis, sideI, sideJ });
							}
						}
					}
				}
			}
		}

		return conflicts;
	}

	// Move one face to `target`. Normal cubes keep their other face fixed.
	// Flat cubes shift both bounds so they stay flat. Returns false if the
	// move would invert or collapse a normal cube.
	function moveFace(cube, axis, side, target) {
		const old = cube[side][axis];
		if (Math.abs(target - old) <= 1e-12) return false;

		if (isFlatOnAxis(cube, axis)) {
			const delta = target - old;
			cube.from[axis] += delta;
			cube.to[axis]   += delta;
			return true;
		}

		if (side === 'to') {
			if (target <= cube.from[axis] + EPSILON) return false;
			cube.to[axis] = target;
			return true;
		}

		if (target >= cube.to[axis] - EPSILON) return false;
		cube.from[axis] = target;
		return true;
	}

	function faceLockKey(cubeIndex, axis, side, cube) {
		return isFlatOnAxis(cube, axis)
			? `${cubeIndex}:${axis}`
			: `${cubeIndex}:${axis}:${side}`;
	}

	// Separates every pair of conflicting faces by at least threshold + offset.
	// Because the final gap is larger than the threshold, running the fix again
	// with the same settings finds no conflicts and changes nothing.
	function fixOverlappingFaces(cubeList, threshold, offset) {
		const separation = threshold + offset;
		let fixes = 0;

		for (let pass = 0; pass < MAX_FIX_PASSES; pass++) {
			const conflicts = findConflicts(cubeList, threshold);
			if (!conflicts.length) break;

			const locked = new Set();
			let changesThisPass = 0;

			for (const conflict of conflicts) {
				const { i, j, axis, sideI, sideJ } = conflict;
				const cubeI = cubeList[i];
				const cubeJ = cubeList[j];
				const coordI = faceCoord(cubeI, axis, sideI);
				const coordJ = faceCoord(cubeJ, axis, sideJ);

				// A move earlier in this pass may have already separated this pair.
				if (Math.abs(coordI - coordJ) > threshold + EPSILON) continue;

				const keyI = faceLockKey(i, axis, sideI, cubeI);
				const keyJ = faceLockKey(j, axis, sideJ, cubeJ);
				let movedKey = null;

				if (sideI === 'to' && sideJ === 'to') {
					if (!locked.has(keyJ) && moveFace(cubeJ, axis, 'to', coordI + separation)) {
						movedKey = keyJ;
					}
				} else if (sideI === 'from' && sideJ === 'from') {
					if (!locked.has(keyJ) && moveFace(cubeJ, axis, 'from', coordI - separation)) {
						movedKey = keyJ;
					}
				} else if (sideI === 'to' && sideJ === 'from') {
					// Faces point toward each other. Pull j's face inward first
					// to leave a clean gap; expand i's face if j is too thin.
					if (!locked.has(keyJ)) {
						const target = coordI + separation;
						if (isFlatOnAxis(cubeJ, axis) || target < cubeJ.to[axis] - EPSILON) {
							if (moveFace(cubeJ, axis, 'from', target)) movedKey = keyJ;
						}
					}
					if (!movedKey && !locked.has(keyI)) {
						if (moveFace(cubeI, axis, 'to', coordJ + separation)) movedKey = keyI;
					}
				} else { // sideI === 'from' && sideJ === 'to'
					// Faces point toward each other. Pull j's face inward first
					// to leave a clean gap; expand i's face if j is too thin.
					if (!locked.has(keyJ)) {
						const target = coordI - separation;
						if (isFlatOnAxis(cubeJ, axis) || target > cubeJ.from[axis] + EPSILON) {
							if (moveFace(cubeJ, axis, 'to', target)) movedKey = keyJ;
						}
					}
					if (!movedKey && !locked.has(keyI)) {
						if (moveFace(cubeI, axis, 'from', coordJ - separation)) movedKey = keyI;
					}
				}

				if (movedKey) {
					locked.add(movedKey);
					changesThisPass++;
					fixes++;
				}
			}

			if (changesThisPass === 0) break;
		}

		return {
			fixes,
			remaining: findConflicts(cubeList, threshold).length,
		};
	}

	// ── Blockbench integration ──────────────────────────────────────────────

	function applyBounds(affected, undoName) {
		const cubeList = affected.map(entry => entry.cube);

		Undo.initEdit({ elements: cubeList });

		for (const { cube, bounds } of affected) {
			for (const axis of AXES) {
				cube.from[axis] = bounds.from[axis];
				cube.to[axis]   = bounds.to[axis];
			}
		}

		Canvas.updateView({
			elements:        cubeList,
			element_aspects: { geometry: true },
			selection:       true,
		});

		Undo.finishEdit(undoName);
	}

	function runLayerAction(direction) {
		const selected = Cube.selected.slice();
		if (!selected.length) {
			Blockbench.showStatusMessage('Select a cube first.', 2500);
			return;
		}

		const allCubes = Cube.all.slice();
		const working = allCubes.map(cloneCube);
		const selectedIndices = [];

		for (const cube of selected) {
			const index = allCubes.indexOf(cube);
			if (index >= 0 && !selectedIndices.includes(index)) selectedIndices.push(index);
		}

		if (!selectedIndices.length) {
			Blockbench.showStatusMessage('Select a cube first.', 2500);
			return;
		}

		const { moves, skipped } = layerSelectedCubes(
			working, selectedIndices, direction, LAYER_STEP, LAYER_TOLERANCE
		);

		if (!moves.length) {
			const msg = skipped.length
				? 'Overlapping faces found, but the cubes are too thin to pull back safely.'
				: 'No overlapping faces to move.';
			Blockbench.showStatusMessage(msg, 3000);
			return;
		}

		const affected = [];
		for (const index of selectedIndices) {
			if (boundsDiffer(working[index], allCubes[index])) {
				affected.push({ cube: allCubes[index], bounds: working[index] });
			}
		}

		applyBounds(affected, direction > 0 ? 'Bring face forward' : 'Send face backward');

		const verb = direction > 0 ? 'Brought' : 'Sent';
		const word = direction > 0 ? 'forward' : 'backward';
		const faceCount = moves.length;
		const cubeCount = affected.length;
		let msg = `${verb} ${faceCount} overlapping face${faceCount !== 1 ? 's' : ''} ${word} ` +
		          `by ${LAYER_STEP} on ${cubeCount} cube${cubeCount !== 1 ? 's' : ''}`;
		if (skipped.length) {
			msg += ` — ${skipped.length} skipped (cube too thin)`;
		}
		msg += ' — Ctrl+Z to undo';
		Blockbench.showStatusMessage(msg, 5000);
	}

	Plugin.register('z_fighter_fix', {
		title:       'Z-Fighting Fixer',
		author:      'TVcraft01',
		description: 'Fix z-fighting on overlapping cube faces, including flat/2D blocks. One-click fix plus Bring Face Forward / Send Face Backward layer controls. Safe on already-fixed models.',
		tags:        ['Minecraft', 'Utility', 'Editing'],
		icon:        'layers_clear',
		version:     '3.4.0',
		variant:     'both',
		min_version: '4.8.0',

		onload() {

			zfix_dialog = new Dialog('z_fighter_fix_dialog', {
				title: 'Fix Z-Fighting',
				form: {
					threshold: {
						label: 'Detection threshold (px) — faces closer than this are fixed',
						type:  'number',
						value: 0.0005,
						min:   0.000001,
						max:   2,
						step:  0.0001,
					},
					offset: {
						label: 'Offset gap (px) — extra separation added past the threshold',
						type:  'number',
						value: 0.0001,
						min:   0.000001,
						max:   1,
						step:  0.00001,
					},
					scope: {
						label: 'Apply to',
						type:  'select',
						value: 'auto',
						options: {
							auto:     'Selection (fall back to all cubes if nothing selected)',
							selected: 'Selected cubes only',
							all:      'All cubes in model',
						},
					},
				},

				onConfirm(form) {
					const threshold = form.threshold;
					const offset    = form.offset;
					const scope     = form.scope;

					let cubes;
					if      (scope === 'all')      cubes = Cube.all.slice();
					else if (scope === 'selected') cubes = Cube.selected.slice();
					else    cubes = Cube.selected.length ? Cube.selected.slice() : Cube.all.slice();

					if (!cubes.length) {
						Blockbench.showStatusMessage('No cubes to check.', 2500);
						return;
					}

					const working = cubes.map(cloneCube);
					const { fixes, remaining } = fixOverlappingFaces(working, threshold, offset);

					const affected = [];
					for (let i = 0; i < cubes.length; i++) {
						if (boundsDiffer(working[i], cubes[i])) {
							affected.push({ cube: cubes[i], bounds: working[i] });
						}
					}

					if (!affected.length) {
						const hint = remaining > 0
							? ` ${remaining} conflict${remaining !== 1 ? 's' : ''} could not be fixed.`
							: ` Try raising the threshold above ${threshold}.`;
						Blockbench.showStatusMessage(
							`No z-fighting fixed among ${cubes.length} cubes.${hint}`,
							5000
						);
						return;
					}

					applyBounds(affected, 'Fix z-fighting');

					let msg = `Fixed ${fixes} conflict${fixes !== 1 ? 's' : ''} ` +
					          `across ${affected.length} cube${affected.length !== 1 ? 's' : ''}`;
					if (remaining > 0) {
						msg += ` — ${remaining} conflict${remaining !== 1 ? 's' : ''} left`;
					}
					msg += ' — Ctrl+Z to undo';
					Blockbench.showStatusMessage(msg, 6000);
				},
			});

			zfix_action = new Action('fix_z_fighting', {
				name:        'Fix Z-Fighting…',
				description: 'Detect and fix near-coplanar overlapping cube faces, including flat/2D blocks',
				icon:        'layers_clear',
				condition:   () => !!Format,
				click()      { zfix_dialog.show(); },
			});

			zfix_forward_action = new Action('z_fighter_bring_face_forward', {
				name:        'Bring Face Forward',
				description: 'Push overlapping faces of the selected cubes out by 0.001 so they draw on top',
				icon:        'flip_to_front',
				condition:   () => !!Format && Cube.selected.length > 0,
				click()      { runLayerAction(1); },
			});

			zfix_backward_action = new Action('z_fighter_send_face_backward', {
				name:        'Send Face Backward',
				description: 'Pull overlapping faces of the selected cubes in by 0.001 so the other face draws on top',
				icon:        'flip_to_back',
				condition:   () => !!Format && Cube.selected.length > 0,
				click()      { runLayerAction(-1); },
			});

			MenuBar.menus.tools.addAction(zfix_action);
			MenuBar.menus.tools.addAction(zfix_forward_action);
			MenuBar.menus.tools.addAction(zfix_backward_action);

			Toolbars.edit.add(zfix_action);
			Toolbars.edit.add(zfix_forward_action);
			Toolbars.edit.add(zfix_backward_action);

			if (Cube.prototype.menu) {
				Cube.prototype.menu.addAction(zfix_forward_action);
				Cube.prototype.menu.addAction(zfix_backward_action);
			}
		},

		onunload() {
			if (zfix_action) {
				Toolbars.edit.remove(zfix_action);
				zfix_action.delete();
			}
			if (zfix_forward_action) {
				Toolbars.edit.remove(zfix_forward_action);
				zfix_forward_action.delete();
			}
			if (zfix_backward_action) {
				Toolbars.edit.remove(zfix_backward_action);
				zfix_backward_action.delete();
			}
			if (zfix_dialog) {
				zfix_dialog.delete();
			}
		},
	});
})();
