/// <reference path="../../types/index.d.ts" />

/*
	Alf Tools para Blockbench
	===========================
	Encosta um mesh na face de outro mesh, já alinhado à angulação da face,
	sem precisar procurar posição nem rotação na mão.

	Como usar:
	1. Selecione o mesh que você quer mover (ex.: o cristal de cobre).
	2. Ative a ferramenta "Alf Tools" na barra de ferramentas da esquerda
	   (ícone de mira), ou pelo menu Tools > Alf Tools.
	3. Clique numa face do outro mesh (ex.: a pedra). O mesh selecionado
	   pula para o ponto clicado, com a base encostada na face e o eixo Y
	   alinhado à normal dela.
	4. Clique em outros pontos para deslizar pela superfície.
	   Ctrl+Z desfaz normalmente.

	Opções na barra superior quando a ferramenta está ativa:
	- Anchor: Base (parte de baixo do mesh encosta), Center ou Pivot.
	- Alinhar: liga/desliga o alinhamento à normal da face.
	   Shift+clique também só move, sem girar.
	- Offset: distância extra a partir da face (negativo enterra um pouco).

	A ferramenta também aparece em Customize Toolbar (busque "Alf Tools"),
	então dá para arrastar o ícone para onde quiser na toolbar.
*/

(function () {
	let tool, menu_action, create_texture_action, anchor_select, align_toggle, offset_slider, spin_slider, drag_toggle, uv_toggle, tool_toolbar;
	let uv_listener = null;
	let last_spin = 0;
	let last_offset = 0;
	let last_snap_normal = {};
	// Mesh ancorado: depois do snap ele fica preso à superfície do outro
	// mesh, e o modo arrastar desliza ele por ela sem reajustar nada.
	let anchors = {};
	let dragging = null;
	let deletables = [];

	function anchorPoint(mesh, mode) {
		if (mode === 'pivot') return new THREE.Vector3(0, 0, 0);
		let min = [Infinity, Infinity, Infinity];
		let max = [-Infinity, -Infinity, -Infinity];
		for (let key in mesh.vertices) {
			let v = mesh.vertices[key];
			for (let i = 0; i < 3; i++) {
				if (v[i] < min[i]) min[i] = v[i];
				if (v[i] > max[i]) max[i] = v[i];
			}
		}
		if (!isFinite(min[0])) return new THREE.Vector3(0, 0, 0);
		if (mode === 'center') {
			return new THREE.Vector3(
				(min[0] + max[0]) / 2,
				(min[1] + max[1]) / 2,
				(min[2] + max[2]) / 2
			);
		}
		// base: centro em X/Z, ponto mais baixo em Y
		return new THREE.Vector3(
			(min[0] + max[0]) / 2,
			min[1],
			(min[2] + max[2]) / 2
		);
	}

	// Se o mesh tem uma face selecionada (selecionada antes de ativar a
	// ferramenta), essa face vira a face de contato: é ela que encosta na
	// face clicada, virada contra ela. Sem face selecionada, vale a âncora.
	function contactFace(mesh) {
		if (!mesh.getSelectedFaces || !mesh.faces) return null;
		let keys = mesh.getSelectedFaces();
		if (!keys || !keys.length) return null;
		let face = mesh.faces[keys[0]];
		if (!face || !face.vertices || face.vertices.length < 3) return null;
		let center = new THREE.Vector3();
		face.vertices.forEach(vkey => {
			let v = mesh.vertices[vkey];
			if (v) center.add(new THREE.Vector3(v[0], v[1], v[2]));
		});
		center.divideScalar(face.vertices.length);
		let normal = null;
		if (face.getNormal) {
			let n = face.getNormal();
			if (n) normal = new THREE.Vector3(n[0], n[1], n[2]).normalize();
		}
		if (!normal || !normal.lengthSq()) return null;
		// A normal tem que apontar para fora do mesh: se a face foi criada
		// com a ordem dos vértices invertida, ela vem virada e a inclinação
		// sai errada, com o corpo entrando no outro mesh. Corrige pelo
		// centro do mesh: normal boa aponta para longe dele.
		let centroid = new THREE.Vector3();
		let count = 0;
		for (let key in mesh.vertices) {
			let v = mesh.vertices[key];
			centroid.add(new THREE.Vector3(v[0], v[1], v[2]));
			count++;
		}
		if (count) {
			centroid.divideScalar(count);
			if (normal.dot(centroid.clone().sub(center)) > 0) normal.negate();
		}
		return {center: center, normal: normal};
	}

	// Mesh que vai mover: o selecionado no Outliner OU o dono da face
	// selecionada (selecionar só a face nem sempre marca o mesh inteiro).
	function movingMeshes() {
		let list = Mesh.selected.slice();
		if (Mesh.all) {
			Mesh.all.forEach(mesh => {
				if (!list.includes(mesh) && mesh.getSelectedFaces && mesh.getSelectedFaces().length) {
					list.push(mesh);
				}
			});
		}
		return list;
	}

	function placeOnFace(data) {
		// Alt+clique gira 15° no próprio eixo (Alt+Shift+clique gira para o outro lado)
		if (data && data.event && data.event.altKey) {
			spinSelected(data.event.shiftKey ? -15 : 15);
			return;
		}
		if (!data || !data.element || !data.intersects || !data.intersects[0] || !data.intersects[0].face) return;
		let selected = movingMeshes().filter(mesh => mesh !== data.element);
		if (!selected.length) {
			Blockbench.showQuickMessage('Alf Tools: select the mesh to move first', 2500);
			return;
		}

		let intersect = data.intersects[0];
		let point = intersect.point.clone();
		let normal = intersect.face.normal.clone()
			.transformDirection(intersect.object.matrixWorld)
			.normalize();

		let anchor_mode = anchor_select ? anchor_select.value : 'base';
		let align = align_toggle ? align_toggle.value : true;
		if (data.event && data.event.shiftKey) align = false;
		let offset = offset_slider ? offset_slider.value : 0;
		point.add(normal.clone().multiplyScalar(offset));

		Undo.initEdit({elements: selected});

		selected.forEach(mesh => {
			last_snap_normal[mesh.uuid] = normal.clone();
			anchors[mesh.uuid] = {
				target: data.element,
				normal: normal.clone(),
				offset: offset
			};
			let contact = contactFace(mesh);
			// Rotação desejada no mundo: com face de contato selecionada,
			// ela fica virada contra a face clicada; senão, alinha o
			// "para cima" (+Y) do mesh com a normal da face.
			let world_quat = mesh.mesh.getWorldQuaternion(new THREE.Quaternion());
			if (align) {
				let from = contact
					? contact.normal.clone().applyQuaternion(world_quat)
					: new THREE.Vector3(0, 1, 0).applyQuaternion(world_quat);
				let to = contact ? normal.clone().negate() : normal;
				let align_quat = new THREE.Quaternion().setFromUnitVectors(from, to);
				world_quat = align_quat.multiply(world_quat);

				// Corrige a inclinação: gira em volta da normal até o mesh
				// ficar "em pé" em relação ao mundo, sem tombar de lado.
				let ref_local = new THREE.Vector3(0, 1, 0);
				if (contact && Math.abs(contact.normal.y) > 0.9) ref_local.set(0, 0, 1);
				let ref_world = ref_local.clone().applyQuaternion(world_quat);
				let ref_flat = ref_world.clone().sub(normal.clone().multiplyScalar(ref_world.dot(normal)));
				let up_flat = new THREE.Vector3(0, 1, 0).sub(normal.clone().multiplyScalar(normal.y));
				if (ref_flat.lengthSq() > 0.0001 && up_flat.lengthSq() > 0.0001) {
					ref_flat.normalize();
					up_flat.normalize();
					let angle = Math.atan2(
						new THREE.Vector3().crossVectors(ref_flat, up_flat).dot(normal),
						ref_flat.dot(up_flat)
					);
					let upright_quat = new THREE.Quaternion().setFromAxisAngle(normal, angle);
					world_quat = upright_quat.multiply(world_quat);
				}
			}

			// Converte para a rotação local do elemento
			let parent_quat = new THREE.Quaternion();
			if (mesh.mesh.parent) mesh.mesh.parent.getWorldQuaternion(parent_quat);
			let local_quat = parent_quat.invert().multiply(world_quat);
			let euler = new THREE.Euler().setFromQuaternion(local_quat, 'XYZ');
			mesh.extend({rotation: [
				THREE.MathUtils.radToDeg(euler.x),
				THREE.MathUtils.radToDeg(euler.y),
				THREE.MathUtils.radToDeg(euler.z)
			]});

			// Pivot para a âncora (ou o centro da face de contato) encostar
			// exatamente no ponto clicado
			let anchor_local = contact ? contact.center.clone() : anchorPoint(mesh, anchor_mode);
			let pivot_world = point.clone().sub(anchor_local.applyQuaternion(world_quat));

			// Anti-penetração: com afastamento no mínimo, a face fica
			// totalmente colada e nenhuma parte do mesh entra no objeto.
			let deepest = 0;
			for (let key in mesh.vertices) {
				let v = mesh.vertices[key];
				let v_world = new THREE.Vector3(v[0], v[1], v[2])
					.applyQuaternion(world_quat).add(pivot_world);
				let depth = v_world.clone().sub(point).dot(normal);
				if (depth < deepest) deepest = depth;
			}
			if (deepest < 0) pivot_world.add(normal.clone().multiplyScalar(-deepest));
			pivot_world.sub(Canvas.scene.position);
			let origin = pivot_world.toArray();
			if (mesh.parent && mesh.parent.origin) {
				origin[0] += mesh.parent.origin[0];
				origin[1] += mesh.parent.origin[1];
				origin[2] += mesh.parent.origin[2];
			}
			mesh.extend({origin: origin});
		});

		Canvas.updateView({
			elements: selected,
			element_aspects: {transform: true, geometry: true},
			selection: true
		});
		Undo.finishEdit('Alf Tools');
	}

	// Gira o mesh em volta do eixo que sai da face de contato (ou do
	// próprio Y, sem face selecionada): ele roda no plano da face, tipo
	// losango virando quadrado, sem perder a angulação. A âncora fica parada.
	function spinSelected(degrees, record_undo = true) {
		let selected = movingMeshes();
		if (!selected.length || !degrees) return;
		let anchor_mode = anchor_select ? anchor_select.value : 'base';

		if (record_undo) Undo.initEdit({elements: selected});
		selected.forEach(mesh => {
			let world_quat = mesh.mesh.getWorldQuaternion(new THREE.Quaternion());
			let contact = contactFace(mesh);
			let anchor_local = contact ? contact.center.clone() : anchorPoint(mesh, anchor_mode);
			let pivot_world = new THREE.Vector3();
			mesh.mesh.getWorldPosition(pivot_world);
			let anchor_world = anchor_local.clone().applyQuaternion(world_quat).add(pivot_world);

			// Rotação em volta do eixo da face de contato: mantém a face
			// flush na superfície, só muda a orientação dentro do plano dela
			if (contact) {
				let spin_quat = new THREE.Quaternion().setFromAxisAngle(
					contact.normal.clone().negate(),
					THREE.MathUtils.degToRad(degrees)
				);
				world_quat = world_quat.clone().multiply(spin_quat);
			} else if (last_snap_normal[mesh.uuid]) {
				// Sem face selecionada, gira em volta da normal da última
				// face onde ele foi encostado
				let spin_quat = new THREE.Quaternion().setFromAxisAngle(
					last_snap_normal[mesh.uuid],
					THREE.MathUtils.degToRad(degrees)
				);
				world_quat = spin_quat.multiply(world_quat);
			} else {
				let spin_quat = new THREE.Quaternion().setFromAxisAngle(
					new THREE.Vector3(0, 1, 0),
					THREE.MathUtils.degToRad(degrees)
				);
				world_quat = world_quat.clone().multiply(spin_quat);
			}

			let parent_quat = new THREE.Quaternion();
			if (mesh.mesh.parent) mesh.mesh.parent.getWorldQuaternion(parent_quat);
			let local_quat = parent_quat.invert().multiply(world_quat);
			let euler = new THREE.Euler().setFromQuaternion(local_quat, 'XYZ');
			mesh.extend({rotation: [
				THREE.MathUtils.radToDeg(euler.x),
				THREE.MathUtils.radToDeg(euler.y),
				THREE.MathUtils.radToDeg(euler.z)
			]});

			let new_pivot_world = anchor_world.sub(anchor_local.clone().applyQuaternion(world_quat));
			new_pivot_world.sub(Canvas.scene.position);
			let origin = new_pivot_world.toArray();
			if (mesh.parent && mesh.parent.origin) {
				origin[0] += mesh.parent.origin[0];
				origin[1] += mesh.parent.origin[1];
				origin[2] += mesh.parent.origin[2];
			}
			mesh.extend({origin: origin});
		});
		Canvas.updateView({
			elements: selected,
			element_aspects: {transform: true, geometry: true},
			selection: true
		});
		if (record_undo) Undo.finishEdit('Alf Tools spin');
	}

	// Drag on Surface: segura e arrasta, o mesh ancorado desliza
	// pelo outro mesh mantendo afastamento, giro e inclinação relativos
	// à superfície — ao passar para outra face, ele acompanha a angulação.
	function dragMove(event) {
		// Só arrasta com o botão esquerdo segurado: girar a câmera
		// (botão direito/meio) nunca move o mesh.
		if (!dragging || event.buttons !== 1) return;
		let data = Preview.selected && Preview.selected.raycast(event);
		if (!data || !data.intersects || !data.intersects[0]) return;
		let mesh = dragging.mesh;
		let anchor = anchors[mesh.uuid];
		if (!anchor || data.element !== anchor.target) return;

		let intersect = data.intersects[0];
		let point = intersect.point.clone();
		let normal = intersect.face.normal.clone()
			.transformDirection(intersect.object.matrixWorld)
			.normalize();
		point.add(normal.clone().multiplyScalar(anchor.offset));

		let world_quat = mesh.mesh.getWorldQuaternion(new THREE.Quaternion());
		let delta_quat = new THREE.Quaternion().setFromUnitVectors(anchor.normal, normal);
		world_quat = delta_quat.multiply(world_quat);
		anchor.normal = normal.clone();
		last_snap_normal[mesh.uuid] = normal.clone();

		let parent_quat = new THREE.Quaternion();
		if (mesh.mesh.parent) mesh.mesh.parent.getWorldQuaternion(parent_quat);
		let local_quat = parent_quat.invert().multiply(world_quat);
		let euler = new THREE.Euler().setFromQuaternion(local_quat, 'XYZ');
		mesh.extend({rotation: [
			THREE.MathUtils.radToDeg(euler.x),
			THREE.MathUtils.radToDeg(euler.y),
			THREE.MathUtils.radToDeg(euler.z)
		]});

		let contact = contactFace(mesh);
		let anchor_mode = anchor_select ? anchor_select.value : 'base';
		let anchor_local = contact ? contact.center.clone() : anchorPoint(mesh, anchor_mode);
		let pivot_world = point.clone().sub(anchor_local.applyQuaternion(world_quat));
		let deepest = 0;
		for (let key in mesh.vertices) {
			let v = mesh.vertices[key];
			let v_world = new THREE.Vector3(v[0], v[1], v[2])
				.applyQuaternion(world_quat).add(pivot_world);
			let depth = v_world.clone().sub(point).dot(normal);
			if (depth < deepest) deepest = depth;
		}
		if (deepest < 0) pivot_world.add(normal.clone().multiplyScalar(-deepest));
		pivot_world.sub(Canvas.scene.position);
		let origin = pivot_world.toArray();
		if (mesh.parent && mesh.parent.origin) {
			origin[0] += mesh.parent.origin[0];
			origin[1] += mesh.parent.origin[1];
			origin[2] += mesh.parent.origin[2];
		}
		mesh.extend({origin: origin});
		Canvas.updateView({
			elements: [mesh],
			element_aspects: {transform: true, geometry: true},
			selection: true
		});
	}

	function dragEnd() {
		if (!dragging) return;
		dragging = null;
		document.removeEventListener('pointermove', dragMove);
		document.removeEventListener('pointerup', dragEnd);
		Undo.finishEdit('Alf Tools drag');
	}

	function startDrag(data) {
		// O arrasto só começa clicando com o botão esquerdo no próprio
		// mesh ancorado — clicar na superfície ou girar a câmera não move.
		if (!data || !data.event || data.event.button !== 0) return;
		let mesh = movingMeshes().find(m => anchors[m.uuid] && data.element === m);
		if (!mesh) {
			if (movingMeshes().some(m => anchors[m.uuid])) {
				Blockbench.showQuickMessage('Alf Tools: click the mesh itself to drag it across the surface', 2500);
			} else {
				Blockbench.showQuickMessage('Alf Tools: snap first to anchor the mesh', 2500);
			}
			return;
		}
		dragging = {mesh: mesh};
		Undo.initEdit({elements: [mesh]});
		document.addEventListener('pointermove', dragMove);
		document.addEventListener('pointerup', dragEnd);
	}

	// UV Border: cria uma camada por cima da textura marcando os pixels
	// da borda de cada UV, para enxergar onde cada face cai na textura
	// mesmo quando ela é toda preta ou vazia. Desligar remove a camada.
	const UV_LAYER_NAME = 'Alf Tools - UV Border';

	function drawUVBorder(texture) {
		if (!texture.layers_enabled) texture.activateLayers(false);
		let layer = texture.layers.find(l => l.name === UV_LAYER_NAME);
		if (!layer) {
			layer = new TextureLayer({name: UV_LAYER_NAME}, texture);
			layer.setSize(texture.width, texture.height);
			layer.addForEditing();
		}
		let ctx = layer.ctx;
		ctx.clearRect(0, 0, layer.canvas.width, layer.canvas.height);
		ctx.strokeStyle = '#ff00ff';
		ctx.lineWidth = 1;

		let uv_w = texture.uv_width || Project.texture_width || texture.width;
		let uv_h = texture.uv_height || Project.texture_height || texture.height;
		let sx = texture.width / uv_w;
		let sy = texture.height / uv_h;

		function strokePolygon(points) {
			if (points.length < 2) return;
			ctx.beginPath();
			points.forEach((p, i) => {
				let x = p[0] * sx;
				let y = p[1] * sy;
				if (i === 0) ctx.moveTo(x, y);
				else ctx.lineTo(x, y);
			});
			ctx.closePath();
			ctx.stroke();
		}

		// Faces de mesh: UV por vértice
		if (Mesh.all) Mesh.all.forEach(mesh => {
			for (let fkey in mesh.faces) {
				let face = mesh.faces[fkey];
				if (!face.uv || (face.getTexture && face.getTexture() !== texture)) continue;
				let points = face.getSortedVertices
					? face.getSortedVertices().map(vkey => face.uv[vkey]).filter(Boolean)
					: Object.values(face.uv);
				strokePolygon(points);
			}
		});
		// Faces de cubo: retângulo de UV
		if (typeof Cube !== 'undefined' && Cube.all) Cube.all.forEach(cube => {
			for (let side in cube.faces) {
				let face = cube.faces[side];
				if (!face.uv || (face.getTexture && face.getTexture() !== texture)) continue;
				let [x1, y1, x2, y2] = face.uv;
				strokePolygon([[x1, y1], [x2, y1], [x2, y2], [x1, y2]]);
			}
		});

		// Borda sempre por cima, mas quem fica selecionada para pintar é a
		// camada de baixo — senão a pintura cai na camada da borda e some
		// no próximo redesenho dela.
		// Mantém a borda por cima de qualquer camada nova, sem trocar a
		// camada que tu está pintando
		let selected_before = texture.selected_layer;
		texture.layers.remove(layer);
		texture.layers.push(layer);
		if (selected_before && selected_before !== layer && selected_before.select) {
			selected_before.select();
		} else {
			let base = texture.layers.find(l => l !== layer && l.type === 'pixel_layer');
			if (base && base.select) base.select();
		}
		texture.updateLayerChanges(true);
	}

	function setUVBorder(enabled) {
		if (!Texture.all || !Texture.all.length) return;
		if (enabled) {
			Texture.all.forEach(drawUVBorder);
			if (!uv_listener) {
				// Mantém a borda atualizada quando o UV muda
				uv_listener = Blockbench.on('finished_edit', () => {
					if (uv_toggle && uv_toggle.value) Texture.all.forEach(drawUVBorder);
				});
			}
		} else {
			Texture.all.forEach(texture => {
				if (!texture.layers_enabled) return;
				let layer = texture.layers.find(l => l.name === UV_LAYER_NAME);
				if (layer) {
					texture.layers.remove(layer);
					texture.updateLayerChanges(true);
				}
			});
		}
	}

	// UV conectado: desdobra o mesh mantendo juntas as faces que compartilham
	// aresta (partes coincidentes), em vez de espalhar cada face sozinha.
	// 1 unidade do modelo = 1 unidade de UV = px_por_unidade pixels.
	function unwrapMesh(mesh) {
		let faces = {};
		for (let fkey in mesh.faces) {
			let face = mesh.faces[fkey];
			let verts = face.getSortedVertices ? face.getSortedVertices() : face.vertices;
			if (verts.length >= 3) faces[fkey] = verts;
		}
		// Adjacência por aresta compartilhada
		let edge_map = {};
		for (let fkey in faces) {
			let verts = faces[fkey];
			verts.forEach((vkey, i) => {
				let next = verts[(i + 1) % verts.length];
				let key = [vkey, next].sort().join('|');
				(edge_map[key] = edge_map[key] || []).push(fkey);
			});
		}
		let pos = vkey => new THREE.Vector3().fromArray(mesh.vertices[vkey]);
		let islands = [];
		let visited = new Set();

		for (let seed in faces) {
			if (visited.has(seed)) continue;
			let island = {}; // fkey -> {vkey: [u, v]}
			let queue = [seed];
			visited.add(seed);
			// Projeção plana da face semente
			let sverts = faces[seed];
			let origin = pos(sverts[0]);
			let axis_u = pos(sverts[1]).sub(origin).normalize();
			let normal = new THREE.Vector3().crossVectors(
				pos(sverts[1]).sub(origin), pos(sverts[2]).sub(origin)).normalize();
			let axis_v = new THREE.Vector3().crossVectors(normal, axis_u);
			island[seed] = {};
			sverts.forEach(vkey => {
				let d = pos(vkey).sub(origin);
				island[seed][vkey] = [d.dot(axis_u), d.dot(axis_v)];
			});
			// BFS desdobrando vizinhos em volta da aresta comum
			while (queue.length) {
				let fkey = queue.shift();
				let verts = faces[fkey];
				verts.forEach((vkey, i) => {
					let next = verts[(i + 1) % verts.length];
					let key = [vkey, next].sort().join('|');
					(edge_map[key] || []).forEach(other => {
						if (other === fkey || visited.has(other)) return;
						visited.add(other);
						queue.push(other);
						// Aresta comum já posicionada no UV
						let a_uv = island[fkey][vkey];
						let b_uv = island[fkey][next];
						let a3 = pos(vkey), b3 = pos(next);
						let edge3 = b3.clone().sub(a3);
						let edge_len = edge3.length() || 1;
						let edge_dir = edge3.clone().divideScalar(edge_len);
						// Normal da face vizinha e direção "para fora" da aresta nela
						let o_verts = faces[other];
						let o_normal = new THREE.Vector3().crossVectors(
							pos(o_verts[1]).sub(pos(o_verts[0])),
							pos(o_verts[2]).sub(pos(o_verts[0]))).normalize();
						let out3 = new THREE.Vector3().crossVectors(o_normal, edge_dir).normalize();
						// No UV, para fora é o lado oposto ao interior da face atual
						let e_uv = [b_uv[0] - a_uv[0], b_uv[1] - a_uv[1]];
						let e_len = Math.hypot(e_uv[0], e_uv[1]) || 1;
						let out_uv = [-e_uv[1] / e_len, e_uv[0] / e_len];
						let centroid_uv = [0, 0];
						verts.forEach(vk => {
							centroid_uv[0] += island[fkey][vk][0] / verts.length;
							centroid_uv[1] += island[fkey][vk][1] / verts.length;
						});
						let mid_uv = [(a_uv[0] + b_uv[0]) / 2, (a_uv[1] + b_uv[1]) / 2];
						if ((centroid_uv[0] - mid_uv[0]) * out_uv[0] +
							(centroid_uv[1] - mid_uv[1]) * out_uv[1] > 0) {
							out_uv = [-out_uv[0], -out_uv[1]];
						}
						island[other] = {};
						o_verts.forEach(vk => {
							let d = pos(vk).sub(a3);
							let along = d.dot(edge_dir);
							let out = Math.abs(d.dot(out3));
							island[other][vk] = [
								a_uv[0] + (e_uv[0] / e_len) * along + out_uv[0] * out,
								a_uv[1] + (e_uv[1] / e_len) * along + out_uv[1] * out
							];
						});
					});
				});
			}
			islands.push(island);
		}
		return islands;
	}

	function createTextureWithUV(form) {
		let width = Math.max(1, Math.round(form.width));
		let height = Math.max(1, Math.round(form.height));
		let px = form.px === 'custom' ? Math.max(1, form.px_custom) : parseInt(form.px);
		let uv_w = width / px;
		let uv_h = height / px;

		let meshes = Mesh.all ? Mesh.all.slice() : [];
		Undo.initEdit({elements: meshes, textures: [], outliner: true});

		let canvas = document.createElement('canvas');
		canvas.width = width;
		canvas.height = height;
		// Textura nasce transparente, sem camada preta por cima da pintura
		let ctx = canvas.getContext('2d');
		ctx.clearRect(0, 0, width, height);
		let texture = new Texture({internal: true, keep_size: true, name: form.name || 'texture.png'});
		texture.fromDataURL(canvas.toDataURL()).add(false).select();
		texture.uv_width = uv_w;
		texture.uv_height = uv_h;

		// Ilhas de todos os meshes, empacotadas em prateleiras
		let islands = [];
		meshes.forEach(mesh => {
			unwrapMesh(mesh).forEach(island => islands.push({mesh, island}));
		});
		let boxes = islands.map(({mesh, island}) => {
			let min = [Infinity, Infinity], max = [-Infinity, -Infinity];
			for (let fkey in island) for (let vkey in island[fkey]) {
				let [u, v] = island[fkey][vkey];
				min[0] = Math.min(min[0], u); min[1] = Math.min(min[1], v);
				max[0] = Math.max(max[0], u); max[1] = Math.max(max[1], v);
			}
			return {mesh, island, min, w: max[0] - min[0], h: max[1] - min[1]};
		}).sort((a, b) => b.h - a.h);

		let pad = 2 / px;
		let x = pad, y = pad, row_h = 0, overflow = false;
		boxes.forEach(box => {
			if (x + box.w > uv_w - pad && x > pad) {
				x = pad;
				y += row_h + pad;
				row_h = 0;
			}
			if (y + box.h > uv_h - pad) overflow = true;
			let ox = x - box.min[0];
			let oy = y - box.min[1];
			for (let fkey in box.island) {
				let face = box.mesh.faces[fkey];
				face.texture = texture.uuid;
				if (!face.uv) face.uv = {};
				for (let vkey in box.island[fkey]) {
					let [u, v] = box.island[fkey][vkey];
					face.uv[vkey] = [u + ox, v + oy];
				}
			}
			x += box.w + pad;
			row_h = Math.max(row_h, box.h);
		});

		Canvas.updateView({elements: meshes, element_aspects: {uv: true, faces: true}});
		Undo.finishEdit('Alf Tools create texture');
		if (overflow) {
			Blockbench.showQuickMessage('Alf Tools: UV did not fully fit — increase the texture size or lower the px/unit', 4000);
		} else {
			Blockbench.showQuickMessage(`Alf Tools: texture ${width}x${height} created, connected UV organized (${px}px/unit)`, 3500);
		}
		if (uv_toggle && uv_toggle.value) {
			// A imagem da textura nova carrega de forma assíncrona: redesenha
			// a borda quando ela estiver pronta, sem precisar desligar/ligar
			setUVBorder(true);
			setTimeout(() => setUVBorder(true), 300);
			setTimeout(() => setUVBorder(true), 1000);
		}
	}

	function openCreateTextureDialog() {
		new Dialog({
			id: 'alf_tools_create_texture',
			title: 'Create Texture + UV conectado',
			form: {
				name: {label: 'Name', type: 'text', value: 'texture.png'},
				width: {label: 'Width (px)', type: 'number', value: 1024, min: 1},
				height: {label: 'Height (px)', type: 'number', value: 1024, min: 1},
				px: {
					label: 'Pixels per unit', type: 'select', value: '32',
					options: {'8': '8x', '16': '16x', '32': '32x', '64': '64x', 'custom': 'Custom'}
				},
				px_custom: {
					label: 'Custom px/unit', type: 'number', value: 32, min: 1,
					condition: result => result.px === 'custom'
				}
			},
			onConfirm(form) {
				createTextureWithUV(form);
				this.hide();
			}
		}).show();
	}

	BBPlugin.register('alf_tools', {
		title: 'Alf Tools',
		author: 'Davi',
		description: 'Adds a few features to make texture creation and snap to face easier',
		about: [
			'HOW TO USE',
			'1. Select the mesh you want to move (e.g. a crystal). Optionally select its face that should touch the surface first: that face becomes the contact face.',
			'2. Activate the Alf Tools tool in the left toolbar (target icon, after Vertex Snap) or via Tools > Alf Tools.',
			'3. Click a face of the other mesh (e.g. the rock). The mesh jumps to the clicked point, flush against the face, with its inclination corrected: aligned to the face normal and upright relative to the world.',
			'4. Click other points to slide across the surface. Ctrl+Z undoes.',
			'',
			'OPTIONS (top bar, while the tool is active)',
			'- Anchor: which part touches the clicked point — Base, Center or Pivot. If a face of the mesh is selected, it takes over and the anchor is ignored.',
			'- Align to Face: toggles inclination correction. Off, the mesh only changes position, keeping its current rotation.',
			'- Offset: distance from the face, always visible while the tool is active. At minimum the face is fully flush, without entering the object; increasing it lifts the mesh off the surface.',
			'- Spin: rotates the mesh in the plane of the face, without losing its angle. The whole spin is a single Ctrl+Z action.',
			'- UV Border: creates a layer on top of the texture marking the border pixels of each UV (magenta), updating when the UV changes. Turning it off removes the layer, without touching the original texture.',
			'- Drag on Surface: after snapping, the mesh stays anchored to the other one. With this on, hold and drag to slide it across the surface keeping offset, spin and inclination — crossing to another face, it follows the angle by itself. Releasing the mouse closes the action as a single Ctrl+Z.',
			'',
			'SHORTCUTS',
			'- Shift+click: only moves, without rotating or correcting inclination.',
			'- Alt+click: spins 15° in the plane of the face. Alt+Shift+click spins the other way.',
			'',
			'The tool appears in the Customize Toolbar search (search "Alf Tools"), so you can drag its icon anywhere on the toolbar.'
		].join('\n'),
		icon: 'icon.png',
		tags: ['Mesh', 'Tool', 'Snap'],
		version: '1.0.0',
		min_version: '4.9.0',
		variant: 'both',
		onload() {
			anchor_select = new BarSelect('alf_tools_anchor', {
				name: 'Anchor',
				description: 'Which part of the mesh touches the clicked point',
				category: 'tools',
				options: {
					base: 'Base',
					center: 'Center',
					pivot: 'Pivot'
				},
				value: 'base'
			});
			align_toggle = new Toggle('alf_tools_align', {
				name: 'Align to Face',
				description: 'Aligns the mesh Y axis to the clicked face normal',
				category: 'tools',
				icon: 'screen_rotation',
				default: true
			});
			offset_slider = new BarSlider('alf_tools_offset', {
				name: 'Offset',
				description: 'Distance from the face. At minimum, the face is fully flush, without entering the object.',
				category: 'tools',
				min: 0,
				max: 4,
				step: 0.05,
				value: 0,
				width: 110,
				// Mexer no afastamento já move o mesh ancorado na hora,
				// como uma ação só no Ctrl+Z ao soltar o mouse.
				onBefore() {
					last_offset = offset_slider.value;
					if (movingMeshes().some(m => anchors[m.uuid])) {
						Undo.initEdit({elements: movingMeshes()});
					}
				},
				onChange() {
					let delta = offset_slider.value - last_offset;
					last_offset = offset_slider.value;
					if (!delta) return;
					movingMeshes().forEach(mesh => {
						let anchor = anchors[mesh.uuid];
						if (!anchor) return;
						anchor.offset = offset_slider.value;
						let move = anchor.normal.clone().multiplyScalar(delta);
						mesh.extend({origin: [
							mesh.origin[0] + move.x,
							mesh.origin[1] + move.y,
							mesh.origin[2] + move.z
						]});
					});
					Canvas.updateView({
						elements: movingMeshes(),
						element_aspects: {transform: true, geometry: true},
						selection: true
					});
				},
				onAfter() {
					if (movingMeshes().some(m => anchors[m.uuid])) {
						Undo.finishEdit('Alf Tools offset');
					}
				}
			});
			spin_slider = new BarSlider('alf_tools_spin', {
				name: 'Spin',
				description: 'Spins the selected mesh in the plane of the face, without losing its angle. Alt+click spins 15°.',
				category: 'tools',
				min: -180,
				max: 180,
				step: 1,
				value: 0,
				// O giro inteiro vira uma ação só: começa ao apertar o mouse
				// e só fecha (pro Ctrl+Z) quando solta.
				onBefore() {
					if (movingMeshes().length) Undo.initEdit({elements: movingMeshes()});
				},
				onChange() {
					let delta = spin_slider.value - last_spin;
					last_spin = spin_slider.value;
					spinSelected(delta, false);
				},
				onAfter() {
					if (movingMeshes().length) Undo.finishEdit('Alf Tools spin');
					spin_slider.set(0);
					last_spin = 0;
				}
			});
			drag_toggle = new Toggle('alf_tools_drag', {
				name: 'Drag on Surface',
				description: 'With the mesh anchored by the snap, hold and drag to slide it across the surface without readjusting spin or offset',
				category: 'tools',
				icon: 'drag_pan',
				value: false
			});
			uv_toggle = new Toggle('alf_tools_uv_border', {
				name: 'UV Border',
				description: 'Creates a layer on the texture marking the border of each UV, so you can see where each face lands even on a black or empty texture. Turning it off removes the layer.',
				category: 'tools',
				icon: 'border_outer',
				value: false,
				onChange() {
					setUVBorder(uv_toggle.value);
				}
			});
			create_texture_action = new Action('alf_tools_create_texture', {
				name: 'Create Texture + UV',
				description: 'Creates a texture at the chosen size and px/unit and organizes the connected UV right away, keeping faces that share an edge together',
				icon: 'add_photo_alternate',
				category: 'tools',
				click() {
					openCreateTextureDialog();
				}
			});
			deletables.push(anchor_select, align_toggle, offset_slider, spin_slider, drag_toggle, uv_toggle, create_texture_action);

			tool_toolbar = new Toolbar('alf_tools', {
				children: [
					'alf_tools_anchor',
					'alf_tools_align',
					'alf_tools_offset',
					'alf_tools_spin',
					'alf_tools_drag',
					'alf_tools_uv_border',
					'alf_tools_create_texture'
				]
			});
			// Se a barra já existia de uma versão anterior, o layout salvo
			// pode não ter os itens novos: garante todos visíveis.
			[anchor_select, align_toggle, offset_slider, spin_slider, drag_toggle, uv_toggle, create_texture_action].forEach(item => {
				if (!tool_toolbar.children.includes(item)) tool_toolbar.add(item);
			});

			tool = new Tool('alf_tools_tool', {
				name: 'Alf Tools',
				description: 'Click a face: the selected mesh snaps onto it, aligned to its normal. Shift+click only moves, without rotating.',
				icon: 'ads_click',
				category: 'tools',
				modes: ['edit'],
				toolbar: 'alf_tools',
				selectElements: false,
				transformerMode: 'hidden',
				cursor: 'crosshair',
				condition: () => Modes.edit && Mesh.hasAny(),
				onCanvasClick(data) {
					if (drag_toggle && drag_toggle.value && !(data && data.event && data.event.altKey)) {
						startDrag(data);
					} else {
						placeOnFace(data);
					}
				},
				onSelect() {
					Blockbench.showQuickMessage('Alf Tools: click a face to snap the selected mesh onto it', 2500);
				}
			});
			deletables.push(tool);

			// Coloca o ícone na barra de ferramentas, logo depois do Vertex Snap.
			// Como a ferramenta tem categoria "tools", ela também aparece na
			// busca do Customize Toolbar para ser arrastada para qualquer lugar.
			if (Toolbars.tools && !Toolbars.tools.children.includes(tool)) {
				let index = Toolbars.tools.children.indexOf(BarItems.vertex_snap_tool);
				Toolbars.tools.add(tool, index >= 0 ? index + 1 : undefined);
			}

			menu_action = new Action('alf_tools_activate', {
				name: 'Alf Tools',
				description: 'Activates the tool to snap the selected mesh onto a face',
				icon: 'ads_click',
				category: 'tools',
				condition: () => Modes.edit && Mesh.hasAny(),
				click() {
					tool.select();
				}
			});
			deletables.push(menu_action);
			MenuBar.addAction(menu_action, 'tools');
		},
		onunload() {
			MenuBar.removeAction('tools.alf_tools_activate');
			if (Toolbars.tools && tool) Toolbars.tools.remove(tool);
			deletables.forEach(item => item.delete());
			deletables = [];
		}
	});
})();
