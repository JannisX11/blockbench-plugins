(function() {
	'use strict';

	const PLUGIN_ID = 'cube_merge';
	const CUBE_DATA = 'cube_merge_data';
	const CODEC_HOOK = '__cube_merge_hook';
	const EPSILON = 1e-6;

	const TRANSLATIONS = {
		en: {
			'cube_merge.title': 'Cube Merge — merge cubes',
			'cube_merge.description': 'Right-click cubes or folders (or use the Outliner toolbar button) to merge them into one object while fully preserving appearance, geometry and UV; on split and export they become regular cubes again.',
			'cube_merge.about': 'Made for Minecraft modders (Java Block/Item, GeckoLib Modded Entity and other formats with cubes).\n\nMerge into one object: select cubes or folders with cubes and press "Merge into one object" (right-click the selection or use the Outliner toolbar button). All cubes in the selection (including cubes inside selected, nested and multiple folders) are replaced with one object that keeps the same look, textures, geometry and UV; it stays in the folder of the first cube (in rigged models, in the nearest common parent of the original cubes). The original cubes are stored inside with their folders, order, UUIDs, names, position, size, rotation, pivot, Box UV and per-face UV.\n\nIn the editor the merged object is a temporary Mesh container that preserves geometry, Box UV and per-face UV exactly. Right-click the merged object → "Split back into cubes" restores all cubes to their original folders with their previous settings and UUIDs, so animations and bindings keep working. On export the plugin temporarily substitutes the original cubes automatically, so the exported model is the same as before merging and contains no meshes.\n\nIf you move, rotate or resize the merged object, the changes are applied to the original cubes on split and export.\n\nIn animated rigs the merged object is attached to the nearest common parent of the original cubes, so it does not follow an unrelated bone when scrubbing the timeline.',
			'cube_merge.action.merge': 'Merge into one object',
			'cube_merge.action.merge.desc': 'Merge selected cubes or folders into one object preserving appearance, geometry and UV (exports as cubes again)',
			'cube_merge.action.split': 'Split back into cubes',
			'cube_merge.action.split.desc': 'Restore the original cubes from the merged object',
			'cube_merge.undo.merge': 'Merge cubes into one object',
			'cube_merge.undo.split': 'Split back into cubes',
			'cube_merge.message.old_version': 'Cube Merge: a newer version of Blockbench is required'
		},
		ru: {
			'cube_merge.title': 'Cube Merge — объединение кубов',
			'cube_merge.description': 'ПКМ по кубам или папкам (и кнопка на панели Outliner) объединяет их в один объект с полным сохранением вида, геометрии и UV; при разъединении и экспорте снова становятся обычными кубами.',
			'cube_merge.about': 'Плагин создан для моддеров Minecraft (Java Block/Item, GeckoLib Modded Entity и других форматов с кубами).\n\nОбъединение в один объект: выделите кубы или папки с кубами и нажмите «Объединить в один объект» (ПКМ по выделению или кнопка на панели Outliner). Все кубы из выделения (включая кубы внутри выделенных папок, вложенных папок и нескольких папок сразу) заменяются одним объектом с тем же внешним видом, текстурами, геометрией и UV; он остаётся в папке первого куба (в моделях со скелетом — в ближайшей общей родительской папке исходных кубов). Исходные кубы запоминаются внутри вместе с их папками, порядком, UUID, именами, положением, размером, поворотом, pivot, Box UV и per-face UV.\n\nВнутри редактора объединённый объект — временный Mesh-контейнер, который точно сохраняет геометрию, Box UV и per-face UV. ПКМ по объединённому объекту → «Разъединить обратно на кубы» возвращает все кубы в их исходные папки с прежними параметрами и UUID, поэтому анимации и привязки не ломаются. При экспорте модели плагин автоматически временно подставляет исходные кубы в их папки, поэтому экспорт получается таким же, как до объединения, и в экспортированном файле нет мешей.\n\nЕсли объединённый объект двигали, поворачивали или меняли ему размер, изменения переносятся на исходные кубы при разъединении и экспорте.\n\nВ анимированных моделях объединённый объект закрепляется за ближайшим общим родителем исходных кубов, поэтому при перемотке времени он не следует за посторонней костью.',
			'cube_merge.action.merge': 'Объединить в один объект',
			'cube_merge.action.merge.desc': 'Объединить выделенные кубы или папки в один объект с сохранением вида, геометрии и UV (при экспорте снова станут кубами)',
			'cube_merge.action.split': 'Разъединить обратно на кубы',
			'cube_merge.action.split.desc': 'Вернуть исходные кубы из объединённого объекта',
			'cube_merge.undo.merge': 'Объединить кубы в один объект',
			'cube_merge.undo.split': 'Разъединить куб обратно на кубы',
			'cube_merge.message.old_version': 'Cube Merge: требуется более новая версия Blockbench'
		},
		uk: {
			'cube_merge.title': 'Cube Merge — об\'єднання кубів',
			'cube_merge.description': 'ПКМ по кубах або папках (і кнопка на панелі Outliner) об\'єднує їх в один об\'єкт з повним збереженням вигляду, геометрії та UV; під час роз\'єднання й експорту знову стають звичайними кубами.',
			'cube_merge.about': 'Створено для моддерів Minecraft (Java Block/Item, GeckoLib Modded Entity та інших форматів з кубами).\n\nОб\'єднання в один об\'єкт: виділіть куби або папки з кубами й натисніть «Об\'єднати в один об\'єкт» (ПКМ по виділенню або кнопка на панелі Outliner). Усі куби замінюються одним об\'єктом із тим самим виглядом, текстурами, геометрією та UV; він залишається в папці першого куба (у моделях зі скелетом — у найближчій спільній батьківській папці оригінальних кубів). Оригінальні куби зберігаються всередині разом із папками, порядком, UUID, назвами, позицією, розміром, поворотом, pivot, Box UV і per-face UV.\n\nУ редакторі це тимчасовий контейнер Mesh. «Роз\'єднати назад на куби» повертає куби в їхні папки з попередніми параметрами та UUID, тому анімації й прив\'язки не ламаються. Під час експорту плагін автоматично підставляє оригінальні куби, тому експортована модель не містить мешів і збігається з моделлю до об\'єднання.\n\nЯкщо об\'єкт переміщали, повертали або змінювали йому розмір, зміни переносяться на куби під час роз\'єднання й експорту.',
			'cube_merge.action.merge': 'Об\'єднати в один об\'єкт',
			'cube_merge.action.merge.desc': 'Об\'єднати виділені куби або папки в один об\'єкт зі збереженням вигляду, геометрії та UV (під час експорту знову стануть кубами)',
			'cube_merge.action.split': 'Роз\'єднати назад на куби',
			'cube_merge.action.split.desc': 'Повернути оригінальні куби з об\'єднаного об\'єкта',
			'cube_merge.undo.merge': 'Об\'єднати куби в один об\'єкт',
			'cube_merge.undo.split': 'Роз\'єднати куби назад',
			'cube_merge.message.old_version': 'Cube Merge: потрібна новіша версія Blockbench'
		},
		de: {
			'cube_merge.title': 'Cube Merge — Würfel zusammenführen',
			'cube_merge.description': 'Rechtsklick auf Würfel oder Ordner (oder die Schaltfläche in der Outliner-Leiste) führt sie zu einem Objekt zusammen und erhält Aussehen, Geometrie und UV vollständig; beim Trennen und Export werden wieder normale Würfel daraus.',
			'cube_merge.about': 'Für Minecraft-Modder erstellt (Java Block/Item, GeckoLib Modded Entity und andere Formate mit Würfeln).\n\nWürfel oder Ordner mit Würfeln auswählen und „Zu einem Objekt zusammenführen“ ausführen (Rechtsklick auf die Auswahl oder Schaltfläche in der Outliner-Leiste). Alle Würfel werden durch ein Objekt mit gleichem Aussehen, Texturen, Geometrie und UV ersetzt; es bleibt im Ordner des ersten Würfels (in Rig-Modellen in der nächsten gemeinsamen übergeordneten Gruppe der Originalwürfel). Die Originalwürfel werden darin mit Ordnern, Reihenfolge, UUIDs, Namen, Position, Größe, Drehung, Pivot, Box UV und Per-Face-UV gespeichert.\n\nIm Editor ist das zusammengeführte Objekt ein temporärer Mesh-Container. „Zurück in Würfel trennen“ stellt alle Würfel in ihren Ordnern mit den bisherigen Einstellungen und UUIDs wieder her, sodass Animationen und Bindungen erhalten bleiben. Beim Export setzt das Plugin automatisch die Originalwürfel ein; die exportierte Datei enthält keine Meshes und entspricht dem Stand vor dem Zusammenführen.\n\nWenn das Objekt verschoben, gedreht oder skaliert wurde, werden die Änderungen beim Trennen und Export auf die Würfel übertragen.',
			'cube_merge.action.merge': 'Zu einem Objekt zusammenführen',
			'cube_merge.action.merge.desc': 'Ausgewählte Würfel oder Ordner zu einem Objekt zusammenführen und Aussehen, Geometrie und UV erhalten (beim Export werden wieder Würfel daraus)',
			'cube_merge.action.split': 'Zurück in Würfel trennen',
			'cube_merge.action.split.desc': 'Die ursprünglichen Würfel aus dem zusammengeführten Objekt wiederherstellen',
			'cube_merge.undo.merge': 'Würfel zu einem Objekt zusammenführen',
			'cube_merge.undo.split': 'Würfel wieder trennen',
			'cube_merge.message.old_version': 'Cube Merge: Eine neuere Blockbench-Version ist erforderlich'
		},
		es: {
			'cube_merge.title': 'Cube Merge — unir cubos',
			'cube_merge.description': 'Clic derecho en cubos o carpetas (o botón en la barra de Outliner) los une en un solo objeto conservando por completo el aspecto, la geometría y las UV; al separar y exportar vuelven a ser cubos normales.',
			'cube_merge.about': 'Creado para modders de Minecraft (Java Block/Item, GeckoLib Modded Entity y otros formatos con cubos).\n\nSelecciona cubos o carpetas con cubos y pulsa «Unir en un solo objeto» (clic derecho sobre la selección o botón en la barra de Outliner). Todos los cubos se sustituyen por un objeto con el mismo aspecto, texturas, geometría y UV; permanece en la carpeta del primer cubo (en modelos con esqueleto, en el ancestro común más cercano de los cubos originales). Los cubos originales se guardan dentro con sus carpetas, orden, UUID, nombres, posición, tamaño, rotación, pivot, Box UV y UV por cara.\n\nEn el editor el objeto unido es un contenedor Mesh temporal. «Separar de nuevo en cubos» devuelve los cubos a sus carpetas con sus ajustes y UUID anteriores, por lo que las animaciones y vínculos siguen funcionando. Al exportar, el plugin sustituye automáticamente los cubos originales; el archivo exportado no contiene mallas y coincide con el modelo anterior a la unión.\n\nSi moviste, rotaste o cambiaste el tamaño del objeto, los cambios se aplican a los cubos al separar y exportar.',
			'cube_merge.action.merge': 'Unir en un solo objeto',
			'cube_merge.action.merge.desc': 'Unir los cubos o carpetas seleccionados en un solo objeto conservando aspecto, geometría y UV (al exportar vuelven a ser cubos)',
			'cube_merge.action.split': 'Separar de nuevo en cubos',
			'cube_merge.action.split.desc': 'Restaurar los cubos originales del objeto unido',
			'cube_merge.undo.merge': 'Unir cubos en un solo objeto',
			'cube_merge.undo.split': 'Separar de nuevo en cubos',
			'cube_merge.message.old_version': 'Cube Merge: se requiere una versión más reciente de Blockbench'
		},
		fr: {
			'cube_merge.title': 'Cube Merge — fusionner les cubes',
			'cube_merge.description': 'Un clic droit sur des cubes ou des dossiers (ou le bouton de la barre Outliner) les fusionne en un seul objet en conservant aspect, géométrie et UV ; lors de la séparation et de l\'export, ils redeviennent des cubes normaux.',
			'cube_merge.about': 'Créé pour les moddeurs Minecraft (Java Block/Item, GeckoLib Modded Entity et autres formats avec cubes).\n\nSélectionnez des cubes ou des dossiers contenant des cubes et cliquez sur « Fusionner en un seul objet » (clic droit sur la sélection ou bouton dans la barre Outliner). Tous les cubes sont remplacés par un objet gardant le même aspect, les textures, la géométrie et les UV ; il reste dans le dossier du premier cube (dans les modèles riggés, dans l\'ancêtre commun le plus proche des cubes d\'origine). Les cubes d\'origine sont conservés à l\'intérieur avec leurs dossiers, ordre, UUID, noms, position, taille, rotation, pivot, Box UV et UV par face.\n\nDans l\'éditeur, l\'objet fusionné est un conteneur Mesh temporaire. « Séparer à nouveau en cubes » restaure les cubes dans leurs dossiers avec leurs réglages et UUID d\'origine, les animations et liaisons continuent donc de fonctionner. À l\'export, le plugin remplace automatiquement les cubes d\'origine ; le fichier exporté ne contient pas de maillages et correspond au modèle avant la fusion.\n\nSi l\'objet a été déplacé, tourné ou redimensionné, les modifications sont appliquées aux cubes lors de la séparation et de l\'export.',
			'cube_merge.action.merge': 'Fusionner en un seul objet',
			'cube_merge.action.merge.desc': 'Fusionner les cubes ou dossiers sélectionnés en un seul objet en conservant aspect, géométrie et UV (ils redeviennent des cubes à l\'export)',
			'cube_merge.action.split': 'Séparer à nouveau en cubes',
			'cube_merge.action.split.desc': 'Restaurer les cubes d\'origine depuis l\'objet fusionné',
			'cube_merge.undo.merge': 'Fusionner les cubes en un objet',
			'cube_merge.undo.split': 'Séparer à nouveau en cubes',
			'cube_merge.message.old_version': 'Cube Merge : une version plus récente de Blockbench est requise'
		},
		pl: {
			'cube_merge.title': 'Cube Merge — scalanie sześcianów',
			'cube_merge.description': 'Kliknięcie prawym przyciskiem na sześciany lub foldery (albo przycisk na pasku Outliner) scala je w jeden obiekt z pełnym zachowaniem wyglądu, geometrii i UV; przy rozdzielaniu i eksporcie znów stają się zwykłymi sześcianami.',
			'cube_merge.about': 'Stworzony dla modderów Minecrafta (Java Block/Item, GeckoLib Modded Entity i inne formaty ze sześcianami).\n\nZaznacz sześciany lub foldery ze sześcianami i wybierz „Scal w jeden obiekt” (kliknięcie prawym przyciskiem na zaznaczenie lub przycisk na pasku Outliner). Wszystkie sześciany zostaną zastąpione jednym obiektem o tym samym wyglądzie, teksturach, geometrii i UV; pozostanie on w folderze pierwszego sześcianu (w modelach z kośćmi — w najbliższym wspólnym rodzicu oryginalnych sześcianów). Oryginalne sześciany są zapisane wewnątrz wraz z folderami, kolejnością, UUID, nazwami, pozycją, rozmiarem, obrotem, pivotem, Box UV i UV dla każdej ściany.\n\nW edytorze scalony obiekt to tymczasowy kontener Mesh. „Rozdziel z powrotem na sześciany” przywraca sześciany do ich folderów z poprzednimi ustawieniami i UUID, więc animacje i powiązania działają dalej. Podczas eksportu wtyczka automatycznie podstawia oryginalne sześciany; eksportowany plik nie zawiera siatek i odpowiada modelowi sprzed scalenia.\n\nJeśli obiekt został przesunięty, obrócony lub przeskalowany, zmiany zostaną przeniesione na sześciany przy rozdzielaniu i eksporcie.',
			'cube_merge.action.merge': 'Scal w jeden obiekt',
			'cube_merge.action.merge.desc': 'Scal zaznaczone sześciany lub foldery w jeden obiekt, zachowując wygląd, geometrię i UV (przy eksporcie znów staną się sześcianami)',
			'cube_merge.action.split': 'Rozdziel z powrotem na sześciany',
			'cube_merge.action.split.desc': 'Przywróć oryginalne sześciany ze scalonego obiektu',
			'cube_merge.undo.merge': 'Scal sześciany w jeden obiekt',
			'cube_merge.undo.split': 'Rozdziel z powrotem na sześciany',
			'cube_merge.message.old_version': 'Cube Merge: wymagana jest nowsza wersja Blockbench'
		},
		zh: {
			'cube_merge.title': 'Cube Merge — 合并方块',
			'cube_merge.description': '右键点击方块或文件夹（或使用 Outliner 工具栏按钮）可将它们合并为一个对象，并完整保留外观、几何体和 UV；拆分和导出时会恢复为普通方块。',
			'cube_merge.about': '为 Minecraft 模组制作者打造（支持 Java Block/Item、GeckoLib Modded Entity 及其他方块格式）。\n\n选中方块或包含方块的文件夹，然后点击“合并为一个对象”（右键选中项或使用 Outliner 工具栏按钮）。所有方块会替换为一个对象，并完整保留外观、贴图、几何体和 UV；该对象保留在第一个方块所在的文件夹中（在骨骼模型中，保留在原始方块的最近公共父级中）。原始方块及其文件夹、顺序、UUID、名称、位置、大小、旋转、枢轴、Box UV 和逐面 UV 都保存在对象内部。\n\n在编辑器中，合并后的对象是临时的 Mesh 容器。右键选择“拆分为方块”可将所有方块恢复到原文件夹，并保留之前的设置和 UUID，因此动画和绑定不会损坏。导出时插件会自动替换回原始方块，导出的文件不包含网格，与合并前一致。\n\n如果移动、旋转或缩放了合并对象，拆分和导出时会将这些更改应用到原始方块。',
			'cube_merge.action.merge': '合并为一个对象',
			'cube_merge.action.merge.desc': '将选中的方块或文件夹合并为一个对象，保留外观、几何体和 UV（导出时恢复为方块）',
			'cube_merge.action.split': '拆分为方块',
			'cube_merge.action.split.desc': '从合并对象恢复原始方块',
			'cube_merge.undo.merge': '合并方块为一个对象',
			'cube_merge.undo.split': '拆分回方块',
			'cube_merge.message.old_version': 'Cube Merge：需要更新版本的 Blockbench'
		}
	};

	function setupTranslations() {
		if (typeof Language === 'undefined') return;
		for (const code in TRANSLATIONS) {
			if (typeof Language.addTranslations === 'function') {
				Language.addTranslations(code, TRANSLATIONS[code]);
			} else if (code === Language.code) {
				Object.assign(Language.data, TRANSLATIONS[code]);
			}
		}
	}

	function tr(key) {
		if (typeof tl === 'function') return tl(key);
		return (typeof Language !== 'undefined' && Language.data && Language.data[key]) || key;
	}

	setupTranslations();

	let mergeCubeAction = null;
	let splitAction = null;
	let cubeDataProperty = null;
	let meshDataProperty = null;
	let wrappedCodecs = [];
	let flattening = false;

	function isZeroRotation(rotation) {
		if (!rotation) return true;
		return Math.abs(rotation[0] || 0) < EPSILON
			&& Math.abs(rotation[1] || 0) < EPSILON
			&& Math.abs(rotation[2] || 0) < EPSILON;
	}

	function hasMergedData(element) {
		return !!(
			element
			&& (element instanceof Cube || (typeof Mesh !== 'undefined' && element instanceof Mesh))
			&& element[CUBE_DATA]
			&& Array.isArray(element[CUBE_DATA].cubes)
		);
	}

	function cloneData(value) {
		return JSON.parse(JSON.stringify(value));
	}

	function roundFloat(value) {
		return Math.round(value * 1000000) / 1000000;
	}

	function roundCoord(value) {
		return Format.integer_size ? Math.round(value) : roundFloat(value);
	}

	function getMergeableCubeSelection() {
		if (!Modes.edit || flattening) return null;
		const cubes = [];
		const locators = [];
		const addLocator = locator => {
			if (typeof Locator !== 'undefined' && locator instanceof Locator && !locators.includes(locator)) {
				locators.push(locator);
			}
		};
		(Outliner.selected || []).forEach(element => {
			if (element instanceof Cube && !cubes.includes(element)) cubes.push(element);
			if (typeof Locator !== 'undefined' && element instanceof Locator) addLocator(element);
		});
		const selectedGroups = (Group.multi_selected || []).filter(group => group instanceof Group);
		let invalid = false;
		selectedGroups.forEach(group => {
			if (typeof group.forEachChild === 'function') {
				group.forEachChild(child => {
					if (hasMergedData(child)) invalid = true;
					if (child instanceof Cube && !cubes.includes(child)) cubes.push(child);
					if (typeof Locator !== 'undefined' && child instanceof Locator) addLocator(child);
				});
			}
		});
		if (invalid) return null;
		if (cubes.length < 2) return null;
		if (cubes.some(cube => hasMergedData(cube))) return null;
		return { cubes, locators };
	}

	function getOutlinerOrderMap() {
		const ranks = new Map();
		let counter = 0;
		function visit(node) {
			ranks.set(node, counter++);
			if (node && Array.isArray(node.children)) {
				node.children.forEach(visit);
			}
		}
		(Outliner.root || []).forEach(visit);
		return ranks;
	}

	function getMergedCubesToSplit() {
		if (!Modes.edit || flattening) return [];
		const result = [];
		(Outliner.selected || []).forEach(element => {
			if (hasMergedData(element) && !result.includes(element)) result.push(element);
		});
		return result;
	}

	function snapshotCube(cube) {
		const faces = {};
		for (const key in cube.faces) {
			const face = cube.faces[key];
			faces[key] = face.getSaveCopy ? cloneData(face.getSaveCopy()) : {
				uv: face.uv.slice(),
				rotation: face.rotation || 0,
				texture: face.texture
			};
		}
		const parent = cube.parent;
		const parentArray = parent === 'root' ? Outliner.root : parent.children;
		let parentWorld = null;
		let parentOrigin = null;
		if (Format.bone_rig && parent instanceof Group && parent.mesh) {
			if (typeof parent.mesh.updateWorldMatrix === 'function') {
				parent.mesh.updateWorldMatrix(true, false);
			}
			let parentWorldMatrix = parent.mesh.matrixWorld.clone();
			if (Project.model_3d && Project.model_3d.matrixWorld) {
				parentWorldMatrix.premultiply(Project.model_3d.matrixWorld.clone().invert());
			}
			parentWorld = Array.from(parentWorldMatrix.elements);
			parentOrigin = [parent.origin[0], parent.origin[1], parent.origin[2]];
		}
		return {
			uuid: cube.uuid,
			name: cube.name,
			parentUuid: parent === 'root' ? null : parent.uuid,
			parentWorld,
			parentOrigin,
			index: parentArray.indexOf(cube),
			elementIndex: Project.elements.indexOf(cube),
			from: [cube.from[0], cube.from[1], cube.from[2]],
			to: [cube.to[0], cube.to[1], cube.to[2]],
			origin: [cube.origin[0], cube.origin[1], cube.origin[2]],
			rotation: [cube.rotation[0], cube.rotation[1], cube.rotation[2]],
			inflate: cube.inflate,
			stretch: [cube.stretch[0], cube.stretch[1], cube.stretch[2]],
			color: cube.color,
			visibility: cube.visibility,
			export: cube.export,
			shade: cube.shade,
			mirror_uv: cube.mirror_uv,
			autouv: cube.autouv,
			box_uv: cube.box_uv,
			uv_offset: [cube.uv_offset[0], cube.uv_offset[1]],
			faces
		};
	}

	function snapshotLocator(locator) {
		const parent = locator.parent;
		const isRoot = !parent || parent === 'root';
		const parentArray = isRoot ? Outliner.root : parent.children;
		let parentWorld = null;
		let parentOrigin = null;
		if (!isRoot && Format.bone_rig && parent instanceof Group && parent.mesh) {
			if (typeof parent.mesh.updateWorldMatrix === 'function') {
				parent.mesh.updateWorldMatrix(true, false);
			}
			let parentWorldMatrix = parent.mesh.matrixWorld.clone();
			if (Project.model_3d && Project.model_3d.matrixWorld) {
				parentWorldMatrix.premultiply(Project.model_3d.matrixWorld.clone().invert());
			}
			parentWorld = Array.from(parentWorldMatrix.elements);
			parentOrigin = [parent.origin[0], parent.origin[1], parent.origin[2]];
		}
		return {
			uuid: locator.uuid,
			name: locator.name,
			parentUuid: isRoot ? null : parent.uuid,
			parentWorld,
			parentOrigin,
			index: parentArray.indexOf(locator),
			elementIndex: Project.elements.indexOf(locator),
			position: [locator.position[0], locator.position[1], locator.position[2]],
			rotation: [
				locator.rotation[0] || 0,
				locator.rotation[1] || 0,
				locator.rotation[2] || 0
			],
			ignore_inherited_scale: !!locator.ignore_inherited_scale,
			visibility: locator.visibility !== false,
			export: locator.export !== false,
			locked: !!locator.locked
		};
	}

	function resolveSnapshotParent(snapshot, fallbackParent) {
		if (snapshot && snapshot.parentUuid) {
			const parent = OutlinerNode.uuids[snapshot.parentUuid];
			if (parent instanceof Group) return parent;
		} else if (snapshot && snapshot.parentUuid === null) {
			return 'root';
		}
		return fallbackParent || 'root';
	}

	function createCubeFromSnapshot(snapshot, targetParent, targetIndex) {
		const data = cloneData(snapshot);
		let uuid = data.uuid;
		if (uuid && OutlinerNode.uuids[uuid]) uuid = undefined;
		const cube = new Cube({
			name: data.name,
			from: data.from,
			to: data.to,
			origin: data.origin,
			rotation: data.rotation,
			inflate: data.inflate,
			stretch: data.stretch,
			color: data.color,
			visibility: data.visibility,
			export: data.export,
			shade: data.shade,
			mirror_uv: data.mirror_uv,
			autouv: data.autouv,
			box_uv: data.box_uv,
			uv_offset: data.uv_offset,
			faces: data.faces
		}, uuid);
		if (targetParent !== undefined && targetParent !== null) {
			const arr = targetParent === 'root' ? Outliner.root : targetParent.children;
			const index = typeof targetIndex === 'number' && targetIndex >= 0
				? Math.min(targetIndex, arr.length)
				: -1;
			cube.addTo(targetParent, index);
		} else {
			cube.addTo('root');
		}
		cube.init();
		cube.temp_data.cube_merge_element_index = data.elementIndex;
		return cube;
	}

	function createLocatorFromSnapshot(snapshot, targetParent, targetIndex) {
		if (typeof Locator === 'undefined') return null;
		const data = cloneData(snapshot);
		let uuid = data.uuid;
		if (uuid && typeof OutlinerNode !== 'undefined' && OutlinerNode.uuids && OutlinerNode.uuids[uuid]) uuid = undefined;
		const locator = new Locator({
			name: data.name,
			position: data.position,
			rotation: data.rotation,
			ignore_inherited_scale: data.ignore_inherited_scale,
			visibility: data.visibility,
			export: data.export,
			locked: data.locked
		}, uuid);
		if (targetParent !== undefined && targetParent !== null) {
			const arr = targetParent === 'root' ? Outliner.root : targetParent.children;
			const index = typeof targetIndex === 'number' && targetIndex >= 0
				? Math.min(targetIndex, arr.length)
				: -1;
			locator.addTo(targetParent, index);
		} else {
			locator.addTo('root');
		}
		locator.init();
		if (locator.temp_data) locator.temp_data.cube_merge_element_index = data.elementIndex;
		return locator;
	}

	function reorderRestoredElements(created) {
		const records = [];
		created.forEach(cube => {
			const iNow = Project.elements.indexOf(cube);
			if (iNow !== -1) Project.elements.splice(iNow, 1);
			records.push({ cube, elementIndex: cube.temp_data.cube_merge_element_index });
			delete cube.temp_data.cube_merge_element_index;
		});
		records.sort((a, b) => {
			const ai = typeof a.elementIndex === 'number' ? a.elementIndex : Infinity;
			const bi = typeof b.elementIndex === 'number' ? b.elementIndex : Infinity;
			return ai - bi;
		});
		records.forEach(record => {
			const insertAt = typeof record.elementIndex === 'number' && record.elementIndex >= 0
				? Math.min(record.elementIndex, Project.elements.length)
				: Project.elements.length;
			Project.elements.splice(insertAt, 0, record.cube);
		});
	}

	function adjustBoundsForMesh(from, to, cube) {
		const halfSize = [
			Math.abs(to[0] - from[0]) / 2,
			Math.abs(to[1] - from[1]) / 2,
			Math.abs(to[2] - from[2]) / 2
		];
		const center = [
			(from[0] + to[0]) / 2,
			(from[1] + to[1]) / 2,
			(from[2] + to[2]) / 2
		];
		for (let i = 0; i < 3; i++) {
			from[i] = center[i] - (halfSize[i] + cube.inflate) * cube.stretch[i];
			to[i] = center[i] + (halfSize[i] + cube.inflate) * cube.stretch[i];
		}
	}

	function computeMeshBBox(mesh) {
		const min = [Infinity, Infinity, Infinity];
		const max = [-Infinity, -Infinity, -Infinity];
		for (const key in mesh.vertices) {
			const vertex = mesh.vertices[key];
			for (let i = 0; i < 3; i++) {
				min[i] = Math.min(min[i], vertex[i]);
				max[i] = Math.max(max[i], vertex[i]);
			}
		}
		if (!isFinite(min[0])) return { min: [0, 0, 0], max: [0, 0, 0] };
		return { min, max };
	}

	function getCommonAncestorParent(cubes) {
		const firstParent = cubes[0].parent;
		if (!Format.bone_rig) return firstParent;
		const parents = cubes.map(cube => cube.parent);
		if (parents.every(parent => parent === firstParent)) return firstParent;

		function getChain(node) {
			const chain = [];
			const visited = new Set();
			let current = node;
			while (current && current !== 'root' && !visited.has(current)) {
				visited.add(current);
				chain.push(current);
				current = current.parent || 'root';
			}
			chain.push('root');
			return chain;
		}

		const chains = parents.map(getChain);
		for (const candidate of chains[0]) {
			if (chains.every(chain => chain.includes(candidate))) return candidate;
		}
		return 'root';
	}

	function mergeCubesIntoCube() {
		const selection = getMergeableCubeSelection();
		if (!selection) return;
		const cubes = selection.cubes;
		const locators = selection.locators || [];

		const orderMap = getOutlinerOrderMap();
		cubes.sort((a, b) => {
			const ai = orderMap.has(a) ? orderMap.get(a) : Infinity;
			const bi = orderMap.has(b) ? orderMap.get(b) : Infinity;
			return ai - bi;
		});
		locators.sort((a, b) => {
			const ai = orderMap.has(a) ? orderMap.get(a) : Infinity;
			const bi = orderMap.has(b) ? orderMap.get(b) : Infinity;
			return ai - bi;
		});
		const first = cubes[0];
		if (!first) return;
		const targetParent = getCommonAncestorParent(cubes);
		const THREE_NS = typeof THREE !== 'undefined' ? THREE : window.THREE;
		if (!THREE_NS) return;

		const wasAnimated = !!(Format.bone_rig && Modes.animate);

		if (Format.bone_rig && typeof Canvas !== 'undefined' && typeof Canvas.updateAllBones === 'function') {
			Canvas.updateAllBones();
			if (Canvas.scene && typeof Canvas.scene.updateMatrixWorld === 'function') {
				Canvas.scene.updateMatrixWorld(true);
			}
		}

		const snapshots = cubes.map(snapshotCube);
		const locatorSnapshots = locators.map(snapshotLocator);
		let targetOrigin = [0, 0, 0];
		let targetWorld;
		if (Format.bone_rig && targetParent instanceof Group) {
			if (targetParent.mesh && typeof targetParent.mesh.updateWorldMatrix === 'function') {
				targetParent.mesh.updateWorldMatrix(true, false);
				targetWorld = new THREE_NS.Matrix4().copy(targetParent.mesh.matrixWorld);
			} else {
				targetWorld = new THREE_NS.Matrix4();
			}
			targetOrigin = [targetParent.origin[0], targetParent.origin[1], targetParent.origin[2]];
		} else {
			if (Project.model_3d && typeof Project.model_3d.updateWorldMatrix === 'function') {
				Project.model_3d.updateWorldMatrix(true, true);
				targetWorld = new THREE_NS.Matrix4().copy(Project.model_3d.matrixWorld);
			} else {
				targetWorld = new THREE_NS.Matrix4();
			}
		}
		const invTarget = new THREE_NS.Matrix4().copy(targetWorld).invert();

		Undo.initEdit({ elements: cubes.concat(locators), outliner: true, selection: true });

		const mesh = new Mesh({
			name: 'merged_cubes',
			origin: targetOrigin.slice(),
			rotation: [0, 0, 0],
			vertices: [],
			color: first.color,
			visibility: first.visibility
		});
		mesh.origin.V3_set(targetOrigin);
		mesh.rotation.V3_set(0, 0, 0);

		const addFace = (cube, cubeFace, vertices) => {
			if (cubeFace.texture === null) return;
			const uvPoints = [
				[cubeFace.uv[0], cubeFace.uv[1]],
				[cubeFace.uv[2], cubeFace.uv[1]],
				[cubeFace.uv[2], cubeFace.uv[3]],
				[cubeFace.uv[0], cubeFace.uv[3]]
			];
			let rotation = cubeFace.rotation || 0;
			while (rotation > 0) {
				rotation -= 90;
				uvPoints.splice(0, 0, uvPoints.pop());
			}
			const uv = {
				[vertices[0]]: uvPoints[1],
				[vertices[1]]: uvPoints[0],
				[vertices[2]]: uvPoints[2],
				[vertices[3]]: uvPoints[3]
			};
			mesh.addFaces(new MeshFace(mesh, {
				vertices,
				uv,
				texture: cubeFace.texture
			}));
		};

		cubes.forEach(cube => {
			if (cube.box_uv && cube.preview_controller && typeof cube.preview_controller.updateUV === 'function') {
				cube.preview_controller.updateUV(cube);
			}
			if (cube.preview_controller && typeof cube.preview_controller.updateTransform === 'function') {
				cube.preview_controller.updateTransform(cube);
			}
			if (!cube.mesh) return;
			if (typeof cube.mesh.updateWorldMatrix === 'function') {
				cube.mesh.updateWorldMatrix(true, false);
			}
			const cubeWorld = new THREE_NS.Matrix4().copy(cube.mesh.matrixWorld);

			const adjustedFrom = [cube.from[0], cube.from[1], cube.from[2]];
			const adjustedTo = [cube.to[0], cube.to[1], cube.to[2]];
			adjustBoundsForMesh(adjustedFrom, adjustedTo, cube);
			for (let i = 0; i < 3; i++) {
				adjustedFrom[i] -= cube.origin[i];
				adjustedTo[i] -= cube.origin[i];
			}
			const corners = [
				[adjustedTo[0], adjustedTo[1], adjustedTo[2]],
				[adjustedTo[0], adjustedTo[1], adjustedFrom[2]],
				[adjustedTo[0], adjustedFrom[1], adjustedTo[2]],
				[adjustedTo[0], adjustedFrom[1], adjustedFrom[2]],
				[adjustedFrom[0], adjustedTo[1], adjustedTo[2]],
				[adjustedFrom[0], adjustedTo[1], adjustedFrom[2]],
				[adjustedFrom[0], adjustedFrom[1], adjustedTo[2]],
				[adjustedFrom[0], adjustedFrom[1], adjustedFrom[2]]
			];
			const vertexKeys = corners.map(corner => {
				const vec = new THREE_NS.Vector3().fromArray(corner);
				vec.applyMatrix4(cubeWorld);
				vec.applyMatrix4(invTarget);
				return mesh.addVertices(vec.toArray())[0];
			});
			const unused = vertexKeys.slice();
			const faceDefinitions = [
				['east', [1, 0, 3, 2]],
				['west', [4, 5, 6, 7]],
				['up', [1, 5, 0, 4]],
				['down', [2, 6, 3, 7]],
				['south', [0, 4, 2, 6]],
				['north', [5, 1, 7, 3]]
			];
			faceDefinitions.forEach(([direction, indices]) => {
				const vertices = indices.map(i => vertexKeys[i]);
				addFace(cube, cube.faces[direction], vertices);
				vertices.forEach(vkey => {
					const pos = unused.indexOf(vkey);
					if (pos !== -1) unused.splice(pos, 1);
				});
			});
			unused.forEach(vkey => {
				delete mesh.vertices[vkey];
			});
		});

		const baselineBox = computeMeshBBox(mesh);
		const baselineWorldMatrix = targetWorld.clone();
		if (Project.model_3d && Project.model_3d.matrixWorld) {
			baselineWorldMatrix.premultiply(Project.model_3d.matrixWorld.clone().invert());
		}
		if (targetParent === first.parent) {
			mesh.sortInBefore(first);
		} else {
			mesh.addTo(targetParent);
		}
		mesh.init();
		mesh[CUBE_DATA] = {
			version: 3,
			kind: 'mesh',
			baseline: {
				origin: targetOrigin.slice(),
				rotation: [0, 0, 0],
				min: baselineBox.min.slice(),
				max: baselineBox.max.slice(),
				world: Array.from(baselineWorldMatrix.elements),
				mapReady: true
			},
			cubes: snapshots,
			locators: locatorSnapshots
		};

		cubes.forEach(cube => cube.remove());
		locators.forEach(locator => locator.remove());

		unselectAllElements();
		(Group.multi_selected || []).slice().forEach(group => {
			if (group && typeof group.unselect === 'function') group.unselect();
		});
		mesh.markAsSelected();
		updateSelection();

		Undo.finishEdit(tr('cube_merge.undo.merge'), { elements: [mesh], outliner: true, selection: true });

		if (typeof Canvas !== 'undefined' && typeof Canvas.updateView === 'function') {
			Canvas.updateView({
				elements: [mesh],
				element_aspects: { geometry: true, uv: true, faces: true, transform: true },
				selection: true
			});
		}
		updateSelection();
		if (wasAnimated && typeof Animator !== 'undefined' && typeof Animator.preview === 'function') {
			Animator.preview();
		}
	}

	function mapSnapshotForCurrentCube(snapshot, data, mergedCube) {
		const result = cloneData(snapshot);
		const box = data.box;
		if (!box || !isZeroRotation(mergedCube.rotation)) return result;

		const unchanged = [0, 1, 2].every(i => (
			Math.abs(mergedCube.from[i] - box.from[i]) < 1e-6
			&& Math.abs(mergedCube.to[i] - box.to[i]) < 1e-6
		));
		if (unchanged) return result;

		for (let i = 0; i < 3; i++) {
			const oldSize = box.to[i] - box.from[i];
			const newSize = mergedCube.to[i] - mergedCube.from[i];
			const scale = Math.abs(oldSize) > 1e-9 ? newSize / oldSize : 1;
			const map = value => mergedCube.from[i] + (value - box.from[i]) * scale;
			result.from[i] = roundFloat(map(snapshot.from[i]));
			result.to[i] = roundFloat(map(snapshot.to[i]));
			result.origin[i] = roundFloat(map(snapshot.origin[i]));
		}
		applyBoxUVOffsetOnScale(result, snapshot.from, snapshot.to, result.from, result.to);
		return result;
	}

	function applyBoxUVOffsetOnScale(copy, oldFrom, oldTo, newFrom, newTo) {
		if (!copy.box_uv || !Array.isArray(copy.uv_offset)) return;
		let diffX = Math.abs(oldTo[0] - oldFrom[0]) - Math.abs(newTo[0] - newFrom[0]);
		let diffZ = Math.abs(oldTo[2] - oldFrom[2]) - Math.abs(newTo[2] - newFrom[2]);
		if (Math.abs(diffX) < 1e-6) diffX = 0;
		if (Math.abs(diffZ) < 1e-6) diffZ = 0;
		if (!Format.box_uv_float_size) {
			diffX = Math.ceil(diffX);
			diffZ = Math.ceil(diffZ);
		}
		if (diffX || diffZ) {
			copy.uv_offset = [
				roundFloat(copy.uv_offset[0] + diffX + diffZ),
				roundFloat(copy.uv_offset[1] + diffZ)
			];
		}
	}

	function collectTransformedGroups(copies, mergedMesh) {
		const transformed = new Set();
		const targetParent = mergedMesh.parent;
		if (typeof OutlinerNode === 'undefined') return transformed;
		copies.forEach(copy => {
			let parentNode = null;
			if (copy.parentUuid) parentNode = OutlinerNode.uuids[copy.parentUuid];
			let guard = 0;
			while (parentNode instanceof Group && parentNode !== targetParent && guard++ < 100) {
				transformed.add(parentNode);
				parentNode = parentNode.parent;
			}
		});
		return transformed;
	}

	function collectScaledGroupChanges(transformed, worldDelta, THREE_NS) {
		const groupChanges = [];
		if (!transformed.size) return groupChanges;
		const eulerOrder = Format.euler_order || 'ZYX';
		const radToDeg = 180 / Math.PI;
		const rotationMatrix = new THREE_NS.Matrix4().extractRotation(worldDelta);
		const worldQuat = new THREE_NS.Quaternion().setFromRotationMatrix(rotationMatrix);
		const inverseQuat = worldQuat.clone().invert();
		const hasRotation = Math.abs(Math.abs(worldQuat.w) - 1) > 1e-6;
		transformed.forEach(group => {
			const point = new THREE_NS.Vector3(
				group.origin[0],
				group.origin[1],
				group.origin[2]
			).applyMatrix4(worldDelta);
			let rotation = null;
			if (hasRotation && Array.isArray(group.rotation)) {
				const oldEuler = new THREE_NS.Euler(
					(group.rotation[0] || 0) * (Math.PI / 180),
					(group.rotation[1] || 0) * (Math.PI / 180),
					(group.rotation[2] || 0) * (Math.PI / 180),
					eulerOrder
				);
				const oldMatrix = new THREE_NS.Matrix4().makeRotationFromEuler(oldEuler);
				const newMatrix = new THREE_NS.Matrix4().makeRotationFromQuaternion(worldQuat)
					.multiply(oldMatrix)
					.multiply(new THREE_NS.Matrix4().makeRotationFromQuaternion(inverseQuat));
				const newEuler = new THREE_NS.Euler().setFromRotationMatrix(newMatrix, eulerOrder);
				rotation = [
					roundFloat(newEuler.x * radToDeg),
					roundFloat(newEuler.y * radToDeg),
					roundFloat(newEuler.z * radToDeg)
				];
			}
			groupChanges.push({
				group,
				origin: [roundFloat(point.x), roundFloat(point.y), roundFloat(point.z)],
				rotation
			});
		});
		return groupChanges;
	}

	function getSimilarityScale(matrix, THREE_NS) {
		const linear = new THREE_NS.Matrix3().setFromMatrix4(matrix);
		const e = linear.elements;
		const len0 = Math.sqrt(e[0] * e[0] + e[1] * e[1] + e[2] * e[2]);
		const len1 = Math.sqrt(e[3] * e[3] + e[4] * e[4] + e[5] * e[5]);
		const len2 = Math.sqrt(e[6] * e[6] + e[7] * e[7] + e[8] * e[8]);
		const dot01 = e[0] * e[3] + e[1] * e[4] + e[2] * e[5];
		const dot02 = e[0] * e[6] + e[1] * e[7] + e[2] * e[8];
		const dot12 = e[3] * e[6] + e[4] * e[7] + e[5] * e[8];
		if (
			len0 > 1e-9
			&& Math.abs(len0 - len1) < 1e-5
			&& Math.abs(len0 - len2) < 1e-5
			&& Math.abs(dot01) < 1e-5
			&& Math.abs(dot02) < 1e-5
			&& Math.abs(dot12) < 1e-5
			&& linear.determinant() > 0
		) {
			return len0;
		}
		return 0;
	}

	function mapSnapshotsForCurrentMesh(snapshots, data, mergedMesh) {
		const copies = snapshots.map(cloneData);
		const locatorCopies = Array.isArray(data.locators) ? data.locators.map(cloneData) : [];
		const groupChanges = [];
		const baseline = data.baseline;
		if (!baseline) return { snapshots: copies, locators: locatorCopies, groupChanges };
		const THREE_NS = typeof THREE !== 'undefined' ? THREE : window.THREE;
		if (!THREE_NS) return { snapshots: copies, locators: locatorCopies, groupChanges };

		const currentBox = computeMeshBBox(mergedMesh);
		const boxUnchanged = [0, 1, 2].every(i => (
			Math.abs(currentBox.min[i] - baseline.min[i]) < 1e-6
			&& Math.abs(currentBox.max[i] - baseline.max[i]) < 1e-6
		));

		let localPosition = [mergedMesh.origin[0], mergedMesh.origin[1], mergedMesh.origin[2]];
		const parent = mergedMesh.parent;
		if (
			Format.bone_rig
			&& parent instanceof Group
			&& typeof parent.getTypeBehavior === 'function'
			&& parent.getTypeBehavior('use_absolute_position')
		) {
			localPosition = [
				localPosition[0] - parent.origin[0],
				localPosition[1] - parent.origin[1],
				localPosition[2] - parent.origin[2]
			];
		}
		const localPositionUnchanged = [0, 1, 2].every(i => Math.abs(localPosition[i]) < 1e-6);
		const rotationUnchanged = isZeroRotation(mergedMesh.rotation);
		if (boxUnchanged && localPositionUnchanged && rotationUnchanged) {
			return { snapshots: copies, locators: locatorCopies, groupChanges };
		}

		const scale = [1, 1, 1];
		const boxOffset = [0, 0, 0];
		for (let i = 0; i < 3; i++) {
			const oldSize = baseline.max[i] - baseline.min[i];
			const newSize = currentBox.max[i] - currentBox.min[i];
			scale[i] = Math.abs(oldSize) > 1e-9 ? newSize / oldSize : 1;
			boxOffset[i] = currentBox.min[i] - baseline.min[i] * scale[i];
		}

		const vertexMatrix = new THREE_NS.Matrix4();
		vertexMatrix.makeScale(scale[0], scale[1], scale[2]);
		vertexMatrix.setPosition(boxOffset[0], boxOffset[1], boxOffset[2]);

		const localMatrix = new THREE_NS.Matrix4();
		localMatrix.makeTranslation(localPosition[0], localPosition[1], localPosition[2]);
		if (!rotationUnchanged) {
			const rotation = mergedMesh.rotation;
			const order = (mergedMesh.mesh && mergedMesh.mesh.rotation && mergedMesh.mesh.rotation.order)
				|| Format.euler_order
				|| 'ZYX';
			const degToRad = Math.PI / 180;
			const euler = new THREE_NS.Euler(
				(rotation[0] || 0) * degToRad,
				(rotation[1] || 0) * degToRad,
				(rotation[2] || 0) * degToRad,
				order
			);
			localMatrix.multiply(new THREE_NS.Matrix4().makeRotationFromEuler(euler));
		}
		localMatrix.multiply(vertexMatrix);

		const baselineWorld = new THREE_NS.Matrix4();
		if (Array.isArray(baseline.world) && baseline.world.length === 16) {
			baselineWorld.fromArray(baseline.world);
		}
		const worldDelta = baselineWorld.clone()
			.multiply(localMatrix)
			.multiply(baselineWorld.clone().invert());

		const transformedGroups = collectTransformedGroups(copies.concat(locatorCopies), mergedMesh);
		const cubeRotationOrder = Format.euler_order || 'ZYX';
		const radToDeg = 180 / Math.PI;
		const mapped = new THREE_NS.Vector3();

		function applyCubeRotation(copy, rotation4) {
			if (!Array.isArray(copy.rotation)) return;
			const cubeEuler = new THREE_NS.Euler(
				(copy.rotation[0] || 0) * (Math.PI / 180),
				(copy.rotation[1] || 0) * (Math.PI / 180),
				(copy.rotation[2] || 0) * (Math.PI / 180),
				cubeRotationOrder
			);
			const cubeMatrix = new THREE_NS.Matrix4().makeRotationFromEuler(cubeEuler);
			const newRotation = new THREE_NS.Matrix4().multiplyMatrices(rotation4, cubeMatrix);
			const newEuler = new THREE_NS.Euler().setFromRotationMatrix(newRotation, cubeRotationOrder);
			copy.rotation = [
				roundFloat(newEuler.x * radToDeg),
				roundFloat(newEuler.y * radToDeg),
				roundFloat(newEuler.z * radToDeg)
			];
		}

		function mapBox(copy, pointMatrix, factor, rotation4) {
			const oldFrom = [copy.from[0], copy.from[1], copy.from[2]];
			const oldTo = [copy.to[0], copy.to[1], copy.to[2]];
			const oldOrigin = [copy.origin[0], copy.origin[1], copy.origin[2]];
			mapped.set(oldOrigin[0], oldOrigin[1], oldOrigin[2]).applyMatrix4(pointMatrix);
			copy.origin = [roundFloat(mapped.x), roundFloat(mapped.y), roundFloat(mapped.z)];
			if (factor) {
				copy.from = [
					roundFloat(copy.origin[0] + (oldFrom[0] - oldOrigin[0]) * factor),
					roundFloat(copy.origin[1] + (oldFrom[1] - oldOrigin[1]) * factor),
					roundFloat(copy.origin[2] + (oldFrom[2] - oldOrigin[2]) * factor)
				];
				copy.to = [
					roundFloat(copy.origin[0] + (oldTo[0] - oldOrigin[0]) * factor),
					roundFloat(copy.origin[1] + (oldTo[1] - oldOrigin[1]) * factor),
					roundFloat(copy.origin[2] + (oldTo[2] - oldOrigin[2]) * factor)
				];
				applyCubeRotation(copy, rotation4);
			} else {
				mapped.set(oldFrom[0], oldFrom[1], oldFrom[2]).applyMatrix4(pointMatrix);
				copy.from = [roundFloat(mapped.x), roundFloat(mapped.y), roundFloat(mapped.z)];
				mapped.set(oldTo[0], oldTo[1], oldTo[2]).applyMatrix4(pointMatrix);
				copy.to = [roundFloat(mapped.x), roundFloat(mapped.y), roundFloat(mapped.z)];
			}
			applyBoxUVOffsetOnScale(copy, oldFrom, oldTo, copy.from, copy.to);
		}

		function resolveCopyDelta(copy, parentNode) {
			if (parentNode instanceof Group && transformedGroups.has(parentNode)) {
				const factor = getSimilarityScale(worldDelta, THREE_NS);
				return {
					pointMatrix: worldDelta,
					factor,
					rotation4: factor ? new THREE_NS.Matrix4().extractRotation(worldDelta) : null
				};
			}
			const parentWorld = new THREE_NS.Matrix4();
			if (Array.isArray(copy.parentWorld) && copy.parentWorld.length === 16) {
				parentWorld.fromArray(copy.parentWorld);
			}
			let parentOrigin = [0, 0, 0];
			if (Array.isArray(copy.parentOrigin) && copy.parentOrigin.length === 3) {
				parentOrigin = copy.parentOrigin;
			} else if (parentNode instanceof Group) {
				parentOrigin = [parentNode.origin[0], parentNode.origin[1], parentNode.origin[2]];
			}
			const localDelta = parentWorld.clone().invert()
				.multiply(worldDelta)
				.multiply(parentWorld);
			const pointMatrix = new THREE_NS.Matrix4().makeTranslation(parentOrigin[0], parentOrigin[1], parentOrigin[2]);
			pointMatrix.multiply(localDelta);
			pointMatrix.multiply(new THREE_NS.Matrix4().makeTranslation(-parentOrigin[0], -parentOrigin[1], -parentOrigin[2]));
			const factor = getSimilarityScale(localDelta, THREE_NS);
			return {
				pointMatrix,
				factor,
				rotation4: factor ? new THREE_NS.Matrix4().extractRotation(localDelta) : null
			};
		}

		copies.forEach(copy => {
			let parentNode = null;
			if (copy.parentUuid && typeof OutlinerNode !== 'undefined') {
				parentNode = OutlinerNode.uuids[copy.parentUuid];
			}
			const delta = resolveCopyDelta(copy, parentNode);
			mapBox(copy, delta.pointMatrix, delta.factor, delta.rotation4);
		});

		locatorCopies.forEach(locator => {
			let parentNode = null;
			if (locator.parentUuid && typeof OutlinerNode !== 'undefined') {
				parentNode = OutlinerNode.uuids[locator.parentUuid];
			}
			const delta = resolveCopyDelta(locator, parentNode);
			mapped.set(locator.position[0], locator.position[1], locator.position[2]).applyMatrix4(delta.pointMatrix);
			locator.position = [roundFloat(mapped.x), roundFloat(mapped.y), roundFloat(mapped.z)];
			if (delta.factor && delta.rotation4) {
				applyCubeRotation(locator, delta.rotation4);
			}
		});

		collectScaledGroupChanges(transformedGroups, worldDelta, THREE_NS)
			.forEach(change => groupChanges.push(change));
		return { snapshots: copies, locators: locatorCopies, groupChanges };
	}

	function getRestoredStateForObject(mergedObject) {
		const data = mergedObject[CUBE_DATA];
		if (!data || !Array.isArray(data.cubes)) return { snapshots: [], locators: [], groupChanges: [] };
		if (mergedObject instanceof Cube) {
			return {
				snapshots: data.cubes.map(snapshot => mapSnapshotForCurrentCube(snapshot, data, mergedObject)),
				locators: Array.isArray(data.locators) ? data.locators.map(cloneData) : [],
				groupChanges: []
			};
		}
		if (typeof Mesh !== 'undefined' && mergedObject instanceof Mesh) {
			return mapSnapshotsForCurrentMesh(data.cubes, data, mergedObject);
		}
		return {
			snapshots: data.cubes.map(cloneData),
			locators: Array.isArray(data.locators) ? data.locators.map(cloneData) : [],
			groupChanges: []
		};
	}

	function splitMergedCubes() {
		const mergedCubes = getMergedCubesToSplit();
		if (!mergedCubes.length) return;

		const states = [];
		const groupChanges = new Map();
		mergedCubes.forEach(mergedObject => {
			if (!hasMergedData(mergedObject) || !mergedObject.parent) return;
			const state = getRestoredStateForObject(mergedObject);
			if (!state.snapshots.length) return;
			states.push({ mergedObject, state });
			state.groupChanges.forEach(change => {
				if (change && change.group && !groupChanges.has(change.group)) {
					groupChanges.set(change.group, change);
				}
			});
		});
		const changedGroups = Array.from(groupChanges.keys());

		Undo.initEdit({
			elements: mergedCubes.slice(),
			groups: changedGroups,
			outliner: true,
			selection: true
		});

		changedGroups.forEach(group => {
			const change = groupChanges.get(group);
			group.origin.V3_set(change.origin[0], change.origin[1], change.origin[2]);
			if (change.rotation && Array.isArray(group.rotation)) {
				group.rotation.V3_set(change.rotation[0], change.rotation[1], change.rotation[2]);
			}
		});
		if (changedGroups.length && Format.bone_rig && typeof Canvas !== 'undefined' && typeof Canvas.updateAllBones === 'function') {
			Canvas.updateAllBones();
		}

		const restored = [];
		const restoredLocators = [];
		states.forEach(({ mergedObject, state }) => {
			const snapshots = state.snapshots;
			const fallbackParent = mergedObject.parent;
			const created = [];
			snapshots.forEach(snapshot => {
				const targetParent = resolveSnapshotParent(snapshot, fallbackParent);
				created.push(createCubeFromSnapshot(snapshot, targetParent, snapshot.index));
			});
			const createdLocators = [];
			(state.locators || []).forEach(snapshot => {
				const targetParent = resolveSnapshotParent(snapshot, fallbackParent);
				const locator = createLocatorFromSnapshot(snapshot, targetParent, snapshot.index);
				if (locator) createdLocators.push(locator);
			});
			reorderRestoredElements(created.concat(createdLocators));
			mergedObject.remove();
			created.forEach(cube => restored.push(cube));
			createdLocators.forEach(locator => restoredLocators.push(locator));
		});

		if (restored.length) {
			unselectAllElements();
			restored.forEach(cube => {
				if (typeof cube.markAsSelected === 'function') cube.markAsSelected();
			});
		}

		const restoredElements = restored.concat(restoredLocators);
		Undo.finishEdit(tr('cube_merge.undo.split'), {
			elements: restoredElements,
			groups: changedGroups,
			outliner: true,
			selection: true
		});

		if (typeof Canvas !== 'undefined' && typeof Canvas.updateView === 'function') {
			Canvas.updateView({
				elements: restoredElements,
				groups: changedGroups,
				group_aspects: { transform: true },
				element_aspects: { geometry: true, uv: true, transform: true },
				selection: true
			});
		}
		updateSelection();
	}

	function flattenForExport() {
		if (flattening) return null;
		flattening = true;
		const cubeRecords = [];
		const groupRecords = [];

		const mergedObjects = []
			.concat(Cube.all || [])
			.concat(typeof Mesh !== 'undefined' && Mesh.all ? Mesh.all : []);

		const entries = [];
		mergedObjects.filter(object => hasMergedData(object) && object.parent).forEach(mergedCube => {
			const state = getRestoredStateForObject(mergedCube);
			if (!state.snapshots.length && !(state.locators && state.locators.length)) return;
			entries.push({ mergedCube, state });
		});

		entries.forEach(({ state }) => {
			state.groupChanges.forEach(change => {
				const group = change.group;
				if (!group) return;
				if (!groupRecords.some(record => record.group === group)) {
					groupRecords.push({
						group,
						origin: [group.origin[0], group.origin[1], group.origin[2]],
						rotation: Array.isArray(group.rotation)
							? [group.rotation[0], group.rotation[1], group.rotation[2]]
							: null
					});
					group.origin.V3_set(change.origin[0], change.origin[1], change.origin[2]);
					if (change.rotation && Array.isArray(group.rotation)) {
						group.rotation.V3_set(change.rotation[0], change.rotation[1], change.rotation[2]);
					}
				}
			});
		});
		if (groupRecords.length && Format.bone_rig && typeof Canvas !== 'undefined' && typeof Canvas.updateAllBones === 'function') {
			Canvas.updateAllBones();
		}

		entries.forEach(({ mergedCube, state }) => {
			const parent = mergedCube.parent;
			const parentArray = parent === 'root' ? Outliner.root : parent.children;
			const index = parentArray.indexOf(mergedCube);
			if (index < 0) return;

			const snapshots = state.snapshots;
			const elementIndex = Project.elements.indexOf(mergedCube);
			const selectedIndex = Project.selected_elements.indexOf(mergedCube);
			const wasSelected = mergedCube.selected;

			const created = [];
			snapshots.forEach(snapshot => {
				const targetParent = resolveSnapshotParent(snapshot, parent);
				created.push(createCubeFromSnapshot(snapshot, targetParent, snapshot.index));
			});
			const createdLocators = [];
			(state.locators || []).forEach(snapshot => {
				const targetParent = resolveSnapshotParent(snapshot, parent);
				const locator = createLocatorFromSnapshot(snapshot, targetParent, snapshot.index);
				if (locator) createdLocators.push(locator);
			});
			reorderRestoredElements(created.concat(createdLocators));

			mergedCube.removeFromParent();
			const cubeElementIndex = Project.elements.indexOf(mergedCube);
			if (cubeElementIndex !== -1) Project.elements.splice(cubeElementIndex, 1);
			const cubeSelectedIndex = Project.selected_elements.indexOf(mergedCube);
			if (cubeSelectedIndex !== -1) Project.selected_elements.splice(cubeSelectedIndex, 1);
			mergedCube.selected = false;

			cubeRecords.push({
				cube: mergedCube,
				parent,
				index,
				elementIndex,
				selectedIndex,
				wasSelected,
				created,
				createdLocators
			});
		});

		if (!cubeRecords.length) {
			groupRecords.forEach(record => {
				record.group.origin.V3_set(record.origin[0], record.origin[1], record.origin[2]);
				if (record.rotation && Array.isArray(record.group.rotation)) {
					record.group.rotation.V3_set(record.rotation[0], record.rotation[1], record.rotation[2]);
				}
			});
			if (groupRecords.length && Format.bone_rig && typeof Canvas !== 'undefined' && typeof Canvas.updateAllBones === 'function') {
				Canvas.updateAllBones();
			}
			flattening = false;
			return null;
		}

		if (Format.bone_rig && typeof Canvas !== 'undefined' && typeof Canvas.updateAllBones === 'function') {
			Canvas.updateAllBones();
		}

		return function restoreFlattened() {
			cubeRecords.slice().reverse().forEach(record => {
				record.created.forEach(cube => cube.remove());
				(record.createdLocators || []).forEach(locator => locator.remove());
				record.cube.addTo(record.parent, record.index);
				if (record.cube.preview_controller && typeof record.cube.preview_controller.updateTransform === 'function') {
					record.cube.preview_controller.updateTransform(record.cube);
				}
				const elementInsert = record.elementIndex < 0
					? Project.elements.length
					: Math.min(record.elementIndex, Project.elements.length);
				Project.elements.splice(elementInsert, 0, record.cube);
				record.cube.selected = !!record.wasSelected;
				if (record.wasSelected && !Project.selected_elements.includes(record.cube)) {
					const selectedInsert = record.selectedIndex < 0
						? Project.selected_elements.length
						: Math.min(record.selectedIndex, Project.selected_elements.length);
					Project.selected_elements.splice(selectedInsert, 0, record.cube);
				}
			});
			groupRecords.forEach(record => {
				record.group.origin.V3_set(record.origin[0], record.origin[1], record.origin[2]);
				if (record.rotation && Array.isArray(record.group.rotation)) {
					record.group.rotation.V3_set(record.rotation[0], record.rotation[1], record.rotation[2]);
				}
			});

			if (Format.bone_rig && typeof Canvas !== 'undefined' && typeof Canvas.updateAllBones === 'function') {
				Canvas.updateAllBones();
			}
			flattening = false;
		};
	}

	function wrapCodecs() {
		if (typeof Formats === 'undefined') return;
		for (const id in Formats) {
			const format = Formats[id];
			const codec = format && format.codec;
			if (!codec || typeof codec.compile !== 'function') continue;
			if (format.id === 'free' || codec.id === 'project') continue;
			if (codec[CODEC_HOOK]) continue;

			const originalCompile = codec.compile;
			const wrappedCompile = function(...args) {
				const restore = flattenForExport();
				try {
					return originalCompile.apply(this, args);
				} finally {
					if (restore) restore();
				}
			};

			Object.defineProperty(codec, CODEC_HOOK, {
				value: true,
				configurable: true,
				enumerable: false,
				writable: true
			});
			codec.compile = wrappedCompile;
			wrappedCodecs.push({ codec, original: originalCompile, wrapped: wrappedCompile });
		}
	}

	function unwrapCodecs() {
		wrappedCodecs.forEach(({ codec, original, wrapped }) => {
			if (codec.compile === wrapped) codec.compile = original;
			try {
				delete codec[CODEC_HOOK];
			} catch (error) {}
		});
		wrappedCodecs = [];
	}

	function setupProperties() {
		if (!cubeDataProperty) {
			cubeDataProperty = new Property(Cube, 'object', CUBE_DATA, {
				default: null,
				exposed: false
			});
			cubeDataProperty.merge = function(instance, data) {
				if (data && data[CUBE_DATA] && typeof data[CUBE_DATA] === 'object') {
					try {
						instance[CUBE_DATA] = cloneData(data[CUBE_DATA]);
					} catch (error) {}
				}
			};
			cubeDataProperty.copy = function(instance, target) {
				if (instance && instance[CUBE_DATA] && Array.isArray(instance[CUBE_DATA].cubes)) {
					target[CUBE_DATA] = cloneData(instance[CUBE_DATA]);
				}
			};
		}
		if (!meshDataProperty && typeof Mesh !== 'undefined') {
			meshDataProperty = new Property(Mesh, 'object', CUBE_DATA, {
				default: null,
				exposed: false
			});
			meshDataProperty.merge = function(instance, data) {
				if (data && data[CUBE_DATA] && typeof data[CUBE_DATA] === 'object') {
					try {
						instance[CUBE_DATA] = cloneData(data[CUBE_DATA]);
					} catch (error) {}
				}
			};
			meshDataProperty.copy = function(instance, target) {
				if (instance && instance[CUBE_DATA] && Array.isArray(instance[CUBE_DATA].cubes)) {
					target[CUBE_DATA] = cloneData(instance[CUBE_DATA]);
				}
			};
		}
	}

	Plugin.register(PLUGIN_ID, {
		title: 'Cube Merge',
		author: 'MarkPlay',
		description: 'Merge selected cubes or folders into one object while keeping appearance, geometry, UV and animations; split back into cubes or export without meshes.',
		version: '1.0.0',
		variant: 'both',
		icon: 'icon.png',
		tags: ['Minecraft: Java Edition', 'Cubes', 'Utility'],
		min_version: '5.2.4',
		repository: 'https://github.com/murik1889/blockbench-cube-merge-',

		onload() {
			if (typeof Group === 'undefined' || typeof Cube === 'undefined' || typeof Action === 'undefined') {
				if (typeof Blockbench !== 'undefined' && typeof Blockbench.showQuickMessage === 'function') {
					Blockbench.showQuickMessage(tr('cube_merge.message.old_version'), 4000);
				}
				return;
			}

			setupProperties();

			mergeCubeAction = new Action('cube_merge_into_cube', {
				name: tr('cube_merge.action.merge'),
				description: tr('cube_merge.action.merge.desc'),
				icon: 'fa-cubes',
				category: 'edit',
				condition: () => !!getMergeableCubeSelection(),
				click() {
					mergeCubesIntoCube();
				}
			});

			splitAction = new Action('cube_merge_split_back', {
				name: tr('cube_merge.action.split'),
				description: tr('cube_merge.action.split.desc'),
				icon: 'call_split',
				category: 'edit',
				condition: () => getMergedCubesToSplit().length > 0,
				click() {
					splitMergedCubes();
				}
			});

			if (Cube.prototype.menu && typeof Cube.prototype.menu.addAction === 'function') {
				Cube.prototype.menu.addAction(mergeCubeAction, '#outliner_control');
				Cube.prototype.menu.addAction(splitAction, '#outliner_control');
			}
			if (Group.prototype.menu && typeof Group.prototype.menu.addAction === 'function') {
				Group.prototype.menu.addAction(mergeCubeAction, '#outliner_control');
				Group.prototype.menu.addAction(splitAction, '#outliner_control');
			}
			if (typeof Mesh !== 'undefined' && Mesh.prototype.menu && typeof Mesh.prototype.menu.addAction === 'function') {
				Mesh.prototype.menu.addAction(splitAction, '#outliner_control');
			}

			if (typeof Toolbars !== 'undefined' && Toolbars.outliner && typeof Toolbars.outliner.add === 'function') {
				const alreadyAdded = Toolbars.outliner.children.some(item => (
					item === mergeCubeAction || item === mergeCubeAction.id || (item && item.id === mergeCubeAction.id)
				));
				if (!alreadyAdded) {
					let position = -1;
					try {
						position = Toolbars.outliner.children.findIndex(item => (
							item === 'add_group' || (item && item.id === 'add_group')
						));
					} catch (error) {}
					Toolbars.outliner.add(mergeCubeAction, position >= 0 ? position + 1 : undefined);
				}
			}

			wrapCodecs();
			Blockbench.on('select_project', wrapCodecs);
			Blockbench.on('new_project', wrapCodecs);
			Blockbench.on('select_format', wrapCodecs);
			Blockbench.on('load_project', wrapCodecs);
		},

		onunload() {
			Blockbench.removeListener('select_project', wrapCodecs);
			Blockbench.removeListener('new_project', wrapCodecs);
			Blockbench.removeListener('select_format', wrapCodecs);
			Blockbench.removeListener('load_project', wrapCodecs);
			unwrapCodecs();

			if (mergeCubeAction) {
				if (typeof Toolbars !== 'undefined' && Toolbars.outliner && typeof Toolbars.outliner.remove === 'function') {
					Toolbars.outliner.remove(mergeCubeAction);
				}
				if (Cube.prototype.menu && typeof Cube.prototype.menu.removeAction === 'function') {
					Cube.prototype.menu.removeAction(mergeCubeAction);
					if (splitAction) Cube.prototype.menu.removeAction(splitAction);
				}
				if (Group.prototype.menu && typeof Group.prototype.menu.removeAction === 'function') {
					Group.prototype.menu.removeAction(mergeCubeAction);
					if (splitAction) Group.prototype.menu.removeAction(splitAction);
				}
				if (typeof Mesh !== 'undefined' && Mesh.prototype.menu && typeof Mesh.prototype.menu.removeAction === 'function' && splitAction) {
					Mesh.prototype.menu.removeAction(splitAction);
				}
				mergeCubeAction.delete();
				mergeCubeAction = null;
			}
			if (splitAction) {
				splitAction.delete();
				splitAction = null;
			}
			if (cubeDataProperty) {
				cubeDataProperty.delete();
				cubeDataProperty = null;
			}
			if (meshDataProperty) {
				meshDataProperty.delete();
				meshDataProperty = null;
			}
		}
	});
})();
