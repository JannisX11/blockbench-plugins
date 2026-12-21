(function () {
	'use strict';

	// Strip illegal characters from a file name
	function sanitizeFileName(name) {
		name = String(name || '').trim();
		name = name.replace(/[\\/:*?"<>|\x00-\x1f]/g, '_');
		return name || 'file';
	}

	// Guarantee a unique file name inside the archive
	function uniqueFileName(name, used) {
		if (!used.has(name)) {
			used.add(name);
			return name;
		}
		var match = name.match(/^(.*)(\.[^.]*)$/);
		var base = match ? match[1] : name;
		var ext = match && match[2] ? match[2] : '';
		var i = 2;
		var candidate;
		do {
			candidate = base + '_' + i + ext;
			i++;
		} while (used.has(candidate));
		used.add(candidate);
		return candidate;
	}

	// Flatten a texture reference down to a plain name:
	// "modid:textures/fragile_box2" -> "fragile_box2", "#xxx" -> "xxx"
	function flattenTextureRef(link) {
		var s = String(link || '');
		s = s.replace(/^#/, '');
		s = s.split(':').pop();
		s = s.split('/').pop();
		return s.replace(/\.\w{1,8}$/, '');
	}

	// Resolve the name a texture is referenced by inside the model JSON
	function getTextureLink(texture) {
		if (texture && typeof texture.javaTextureLink === 'function') {
			return texture.javaTextureLink();
		}
		return texture ? texture.name : '';
	}

	// ---------------- Export ----------------

	async function runExport(settings) {
		if (typeof Project === 'undefined' || !Project) {
			Blockbench.showToastNotification({ text: 'No project is open, nothing to export.' });
			return;
		}

		// 1. Compile the model JSON with the active format codec (same as a normal export)
		var codec = Format && Format.codec;
		if (!codec || typeof codec.compile !== 'function') {
			Blockbench.showToastNotification({
				text: 'The current format "' + (Format ? Format.name : '?') + '" cannot compile JSON, .dnt export unavailable.',
			});
			return;
		}
		var compileOptions = (typeof codec.getExportOptions === 'function')
			? codec.getExportOptions()
			: undefined;
		var content = codec.compile(compileOptions);
		if (content === undefined || content === null || content === '') {
			Blockbench.showToastNotification({ text: 'Model JSON compilation failed or returned an empty result.' });
			return;
		}
		var jsonText = (typeof content === 'string')
			? content
			: JSON.stringify(content, null, '\t');

		// 2. Collect texture references and flatten them ("textures/xxx" -> "xxx")
		var model = null;
		try {
			model = JSON.parse(jsonText);
		} catch (err) {
			model = null;
		}
		var flatten = settings.flatten !== false;
		var referencedTextures = [];
		var modified = false;
		if (model && model.textures && typeof model.textures === 'object' && !Array.isArray(model.textures)) {
			var textureByLink = {};
			(Texture.all || []).forEach(function (t) {
				textureByLink[getTextureLink(t)] = t;
			});
			Object.keys(model.textures).forEach(function (key) {
				var value = model.textures[key];
				// Support the {sprite: "xxx"} reference form as well
				if (value && typeof value === 'object' && typeof value.sprite === 'string') {
					value = value.sprite;
				}
				if (typeof value !== 'string') return;
				var flat = flattenTextureRef(value);
				if (flatten && value !== flat) {
					model.textures[key] = flat;
					modified = true;
				}
				var texture = textureByLink[value];
				if (texture && !referencedTextures.find(function (r) { return r.texture === texture; })) {
					referencedTextures.push({ ref: flat, texture: texture });
				}
			});
		}
		if (modified) {
			jsonText = JSON.stringify(model, null, '\t');
		}

		// 3. Assemble the file list: model JSON + textures, flat in the archive root
		var usedNames = new Set();
		var jsonName = sanitizeFileName(settings.json_name || Project.name || 'model');
		if (!/\.json$/i.test(jsonName)) jsonName += '.json';
		jsonName = uniqueFileName(jsonName, usedNames);

		var textureEntries = referencedTextures.slice();
		(Texture.all || []).forEach(function (t) {
			// Textures not referenced by the JSON are packed too, so the engine never misses one
			if (!textureEntries.find(function (e) { return e.texture === t; })) {
				textureEntries.push({ ref: flattenTextureRef(getTextureLink(t) || t.name), texture: t });
			}
		});

		if (!textureEntries.length) {
			Blockbench.showToastNotification({ text: 'The project has no textures. Packing the model JSON only.' });
		}

		// 4. Build the ZIP (Blockbench ships JSZip, no extra dependency needed)
		var zip = new JSZip();
		zip.file(jsonName, jsonText);
		var failedTextures = [];
		textureEntries.forEach(function (entry) {
			var name = sanitizeFileName(entry.ref || entry.texture.name);
			if (!/\.png$/i.test(name)) name += '.png';
			name = uniqueFileName(name, usedNames);
			try {
				// getBase64() returns raw base64 without the data URL prefix
				zip.file(name, entry.texture.getBase64(), { base64: true });
			} catch (err) {
				console.warn('[dnt] Failed to read texture: ' + name, err);
				failedTextures.push(name);
			}
		});

		var blob = await zip.generateAsync({
			type: 'blob',
			compression: 'DEFLATE',
			compressionOptions: { level: 6 }
		});

		// 5. Save as .dnt (desktop shows a save dialog, web triggers a download)
		Blockbench.export({
			type: 'DNT Model (.dnt)',
			extensions: ['dnt'],
			name: Project.name || 'model',
			content: blob,
			savetype: 'zip',
			resource_id: 'dnt'
		}, function () {
			var okCount = textureEntries.length - failedTextures.length;
			if (failedTextures.length) {
				Blockbench.showToastNotification({
					text: 'Exported .dnt, but ' + failedTextures.length + ' texture(s) could not be read: ' + failedTextures.join(', '),
				});
			} else {
				Blockbench.showToastNotification({
					text: 'Exported .dnt (model JSON + ' + okCount + ' texture(s))',
				});
			}
		});
	}

	// ---------------- Import ----------------

	// Detect which Blockbench codec matches the structure of the model JSON
	function detectCodec(model) {
		if (!model || typeof model !== 'object') return null;
		if (model['minecraft:geometry']) return Codecs.bedrock;
		if (model.meta && model.meta.format_version && model.meta.model_format) return Codecs.project;
		if (model.elements || model.textures || model.parent || model.display) return Codecs.java_block;
		return null;
	}

	async function runImport(file) {
		// 1. Read the archive
		var zip = await JSZip.loadAsync(file.content);

		var jsonEntry = null;
		var pngEntries = [];
		zip.forEach(function (path, entry) {
			if (entry.dir) return;
			if (/\.json$/i.test(path)) {
				if (!jsonEntry) jsonEntry = entry;
			} else if (/\.png$/i.test(path)) {
				pngEntries.push(entry);
			}
		});
		if (!jsonEntry) {
			Blockbench.showToastNotification({ text: 'This .dnt file contains no model JSON and cannot be imported.' });
			return;
		}
		var jsonName = jsonEntry.name;

		// 2. Parse the model JSON
		var jsonText = await jsonEntry.async('string');
		var model = null;
		try {
			model = JSON.parse(jsonText);
		} catch (err) {
			Blockbench.showToastNotification({ text: 'Failed to parse the model JSON: ' + jsonName });
			return;
		}

		// 3. Read every texture PNG (file name without .png is the key, e.g. "fragile_box2")
		var textureData = {};
		for (var i = 0; i < pngEntries.length; i++) {
			var entry = pngEntries[i];
			var base64 = await entry.async('base64');
			textureData[flattenTextureRef(entry.name)] = 'data:image/png;base64,' + base64;
		}

		// 4. Detect the format and load the model (opens a new tab, leaving the current project untouched)
		var codec = detectCodec(model);
		if (codec && typeof codec.load === 'function') {
			codec.load(model, { path: '', name: jsonName, no_file: true }, {});
		} else {
			// Unrecognized: fall back to an empty project and only import the textures
			setupProject(Formats.free);
			Blockbench.showToastNotification({ text: 'Could not detect a matching format for the model JSON. Only textures were imported.' });
		}
		if (typeof Project !== 'undefined' && Project) {
			Project.name = jsonName.replace(/\.json$/i, '') || Project.name;
		}

		// 5. Fill the project textures with the PNGs from the archive
		//    Codecs usually create textures named "xxx.png", matching the archived files one to one
		var matched = new Set();
		(Texture.all || []).forEach(function (t) {
			var key = flattenTextureRef(t.name || '');
			var dataUrl = textureData[key];
			if (dataUrl) {
				t.fromDataURL(dataUrl); // Replace the texture content, keeping face references intact
				matched.add(key);
			}
		});
		// Textures that exist in the archive but are not referenced by the JSON are added as well
		Object.keys(textureData).forEach(function (key) {
			if (!matched.has(key)) {
				new Texture({ name: key + '.png' }).fromDataURL(textureData[key]).add(false);
			}
		});

		Canvas.updateAll();
		Blockbench.showToastNotification({
			text: 'Imported .dnt: ' + jsonName + ' (' + Object.keys(textureData).length + ' texture(s))',
		});
	}

	function importDnt() {
		Blockbench.import({
			extensions: ['dnt'],
			type: 'DNT Model',
			readtype: 'binary'
		}, function (files) {
			runImport(files[0]).catch(function (err) {
				console.error('[dnt] Import failed', err);
				Blockbench.showToastNotification({ text: 'Import failed: ' + (err && err.message ? err.message : err) });
			});
		});
	}

	// ---------------- User Interface ----------------

	var export_dialog = new Dialog('dnt_export', {
		id: 'dnt_export',
		title: 'Export DNT Model (.dnt)',
		form: {
			json_name: {
				label: 'Model JSON File Name',
				type: 'text',
				value: 'model'
			},
			flatten: {
				label: 'Flatten Texture References (strip path / namespace prefixes)',
				type: 'checkbox',
				value: true
			}
		},
		onConfirm: function (result) {
			runExport(result).catch(function (err) {
				console.error('[dnt] Export failed', err);
				Blockbench.showToastNotification({ text: 'Export failed: ' + (err && err.message ? err.message : err) });
			});
		}
	});

	var export_action = new Action('export_dnt', {
		name: 'Export DNT Model (.dnt)',
		icon: 'archive',
		description: 'Pack the current model into a .dnt file (ZIP container: model JSON + texture PNGs, no folders)',
		category: 'file',
		condition: function () {
			return typeof Project !== 'undefined' && !!Project;
		},
		click: function () {
			// Prefill with the current project name on every opening.
			// The active form is only built from form_config on the first show(),
			// so before that only the form_config defaults can be changed.
			var name = (typeof Project !== 'undefined' && Project && Project.name) || 'model';
			export_dialog.form_config.json_name.value = name;
			if (export_dialog.form) {
				export_dialog.setFormValues({ json_name: name });
			}
			export_dialog.show();
		}
	});

	var import_action = new Action('import_dnt', {
		name: 'Import DNT Model (.dnt)',
		icon: 'unarchive',
		description: 'Read a .dnt file (ZIP: model JSON + textures), detect the format automatically and rebuild model and textures',
		category: 'file',
		click: importDnt
	});


	Plugin.register('dnt_exporter', {
		title: 'DNT Model Exporter',
		author: 'rainforest2333',
		description: 'Export and import .dnt files: a ZIP container holding the model JSON (textures field lists the texture names) and texture PNGs, flat with no folders.',
		icon: 'archive',
		version: '1.2.0',
		variant: 'both',
		min_version: '4.8.0',
		new_repository_format: true,
		tags: ['Exporter', 'Importer', 'Packaging'],
		repository: 'https://github.com/rainforest2333/blockbench-plugins',
		bug_tracker: 'https://github.com/rainforest2333/blockbench-plugins/issues',
		onload: function () {
			MenuBar.addAction(export_action, 'file.export');
			MenuBar.addAction(import_action, 'file.import');
		},
		onunload: function () {
			export_action.delete();
			import_action.delete();
			export_dialog.delete();
		}
	});

})();
