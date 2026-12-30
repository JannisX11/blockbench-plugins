let fs, actions, watching, message, styles, unwatchAction, rewatchAction
let imports = []
let devTheme, originalTheme
let themeLocks = []

const id = "live_dev_reloader"
const name = "Live Dev Reloader"
const icon = "refresh"

Plugin.register(id, {
  title: name,
  icon: "icon.png",
  author: "Ewan Howell",
  description: "Edit plugins and themes live in any text editor and have them automatically update in Blockbench.",
  tags: ["Plugins", "Themes", "Blockbench"],
  version: "1.2.0",
  min_version: "5.0.0",
  variant: "desktop",
  website: "https://ewanhowell.com/plugins/live-dev-reloader/",
  repository: "https://github.com/ewanhowell5195/blockbenchPlugins/tree/main/live_dev_reloader",
  bug_tracker: "https://github.com/ewanhowell5195/blockbenchPlugins/issues?title=[Live Dev Reloader]",
  creation_date: "2024-01-20",
  has_changelog: true,
  onload() {
    let toggle
    actions = [
      new Action("live_dev_reloader_watch", {
        plugin: id,
        name: "Watch plugin or theme file",
        icon: "visibility",
        description: "Watch a plugin or theme file and reload it in Blockbench when changes are made",
        condition: () => !watching,
        click() {
          Blockbench.import({
            extensions: ["js", "bbtheme", "css"],
            type: "Plugin or Theme",
          }, files => watch(files[0].path))
        }
      }),
      new Action("live_dev_reloader_theme_options", {
        plugin: id,
        name: "Configure watched theme options",
        icon: "tune",
        description: "Set the options of the watched theme",
        condition: () => devTheme?.options && CustomTheme.selected === devTheme,
        click: configureThemeOptions
      }),
      toggle = new Toggle("live_dev_reloader_persist", {
        name: "Persist after restart",
        description: "The file should continue being watched after a Blockbench restart",
        icon,
        onChange(state) {
          localStorage.setItem("live_dev_reloader_persist", state)
        }
      })
    ]
    setTimeout(() => {
      const file = localStorage.getItem("live_dev_reloader_file")
      if (localStorage.getItem("live_dev_reloader_file") && localStorage.getItem("live_dev_reloader_persist") === "true") {
        toggle.set(true)
        if (localStorage.getItem("live_dev_reloader_stopped") === "true") rewatch()
        else watch(file, true)
      } else if (localStorage.getItem("live_dev_reloader_stopped") === "true") rewatch()
    }, 0)
    MenuBar.addAction({
      name,
      id,
      children: actions,
      icon,
    }, "help.developer.1")
  },
  onunload() {
    actions.forEach(e => e.delete())
    if (fs) {
      unwatch("reload")
    }
    MenuBar.removeAction(`help.developer.${id}`)
  }
})

function getFS() {
  fs = require("fs", {
    message: "This permission is required to load and detect changes in plugin and theme files on your computer.",
    optional: false
  })
  if (!fs) {
    throw new Error("fs access denied")
  }
}

function watch(file, first) {
  getFS()
  if (!fs.existsSync(file)) {
    localStorage.removeItem("live_dev_reloader_file")
    unwatch("force")
    return Blockbench.showQuickMessage(`Stopped watching. File not found: ${PathModule.basename(file)}`, 3000)
  }
  fs.watchFile(file, { interval: 100 }, (...args) => update(...args, true))
  fs.watchFile(PathModule.join(PathModule.dirname(file), "about.md"), { interval: 100 }, update)
  watching = file
  update({ mtime: 1 }, { mtime: 0 }, true, true)
  localStorage.setItem("live_dev_reloader_file", file)
  Blockbench.showQuickMessage(`Watching file: ${PathModule.basename(file)}`, 3000)
  if (unwatchAction) {
    unwatchAction.delete()
    actions.splice(actions.indexOf(unwatchAction), 1)
  }
  unwatchAction = new Action("live_dev_reloader_unwatch", {
    plugin: id,
    name: "Stop watching plugin or theme file",
    icon: "visibility_off",
    description: `Currently watching: ${file}`,
    condition: () => watching,
    click: () => unwatch("manual")
  })
  actions.unshift(unwatchAction)
  localStorage.setItem("live_dev_reloader_stopped", false)
}

function unwatch(type) {
  getFS()
  if (watching) {
    fs.unwatchFile(watching)
    fs.unwatchFile(PathModule.join(PathModule.dirname(watching), "about.md"))
  }
  watchImports([])
  styles?.delete()
  message?.close()
  unlockThemes()
  if (CustomTheme.selected === devTheme) {
    CustomTheme.selected = originalTheme
    CustomTheme.updateSettings()
    resizeWindow()
  }
  devTheme = null
  if (type === "force") localStorage.removeItem("live_dev_reloader_file")
  else if (type === "manual") {
    localStorage.setItem("live_dev_reloader_stopped", true)
    rewatch()
    Blockbench.showQuickMessage(`Stopped watching ${PathModule.basename(watching)}`, 3000)
  } else if (type === "reload") {
    if (watching && localStorage.getItem("live_dev_reloader_persist") === "true") localStorage.setItem("live_dev_reloader_stopped", false)
    else localStorage.setItem("live_dev_reloader_stopped", true)
  }
  watching = false
}

function rewatch() {
  getFS()
  if (rewatchAction) {
    rewatchAction.delete()
    actions.splice(actions.indexOf(rewatchAction), 1)
  }
  const file = localStorage.getItem("live_dev_reloader_file")
  if (fs.existsSync(file)) {
    rewatchAction = new Action("live_dev_reloader_rewatch", {
      plugin: id,
      name: `Rewatch ${PathModule.basename(file)}`,
      description: `Rewatch the file: ${file}`,
      icon,
      condition: () => !watching && localStorage.getItem("live_dev_reloader_stopped") === "true" && localStorage.getItem("live_dev_reloader_file"),
      click: () => watch(file)
    })
    actions.push(rewatchAction)
  }
}

async function update(curr, prev, main, first) {
  getFS()
  if (main && curr.mtimeMs === 0) {
    Blockbench.showQuickMessage(`Stopped watching. File not found: ${PathModule.basename(watching)}`, 3000)
    return unwatch("force")
  } else if (curr.mtime > prev.mtime) {
    message?.close()
    styles?.delete()
    if (watching.endsWith(".js")) {
      const id = PathModule.basename(watching, ".js")
      const plugin = Plugins.all.find(e => e.id === id && e.source === "file")
      if (!plugin) return message = Blockbench.showMessageBox({
        title: "Plugin not installed",
        message: `Please install the <code>${id}</code> plugin so that it can be watched for live changes.\n\nPlugin location: <code>${watching}</code>`,
        buttons: ["Install Plugin", "Stop Watching", "dialog.close"]
      }, button => {
        if (button === 0) Blockbench.read(watching, {}, f => new Plugin().loadFromFile(f[0], true))
        else if (button === 1) unwatch("force")
      })
      if (first) return
      plugin.reload()
      console.log(`Plugin reloaded: ${id}`)
    } else {
      if (CustomTheme.selected !== devTheme) originalTheme = CustomTheme.selected
      const source = fs.readFileSync(watching, "utf-8")
      let data
      if (watching.endsWith(".bbtheme")) {
        try {
          data = JSON.parse(source)
          data.option_values = devTheme?.option_values ?? {}
        } catch (err) {
          return message = Blockbench.showMessageBox({
            title: "Invalid JSON",
            message: `Invalid JSON in theme <code>${PathModule.basename(watching)}</code>:\n<code>${err.message}</code>\n\nTheme location: <code>${watching}</code>`,
            buttons: ["Stop Watching", "dialog.close"]
          }, button => {
            if (button === 0) unwatch("force")
          })
        }
      } else data = { css: source, option_values: devTheme?.option_values ?? {} }
      const files = []
      const remote = new Set()
      try {
        data.css = inlineImports(data.css ?? "", PathModule.dirname(watching), files, remote, [PathModule.resolve(watching)])
      } catch (err) {
        watchImports(files)
        return message = Blockbench.showMessageBox({
          title: "Invalid import",
          message: `${err.message}\n\nTheme location: <code>${watching}</code>`,
          buttons: ["Stop Watching", "dialog.close"]
        }, button => {
          if (button === 0) unwatch("force")
        })
      }
      watchImports(files)
      if (remote.size) styles = Blockbench.addCSS(Array.from(remote).join("\n"), "")
      devTheme = new CustomTheme(data)
      CustomTheme.selected = devTheme
      CustomTheme.updateSettings()
      lockThemes()
      resizeWindow()
      console.log(`Theme reloaded: ${devTheme.name || PathModule.basename(watching).split(".").slice(0, -1).join(".")}`)
    }
  }
}

function inlineImports(css, dir, files, remote, stack) {
  return css.replace(/\/\*[\s\S]*?\*\/|@import\s+(?:url\(\s*)?(["']?)([^"')\s;]+)\1\s*\)?([^;]*);/g, (match, quote, url, conditions) => {
    if (!url) return ""
    if (/^(?:[a-z][a-z\d+.-]+:|\/\/)/i.test(url)) {
      remote.add(match)
      return ""
    }
    const file = PathModule.resolve(dir, url)
    const from = `\n\nImported from: <code>${stack.at(-1)}</code>`
    if (stack.includes(file)) throw new Error(`Circular import of <code>${file}</code>${from}`)
    if (!files.includes(file)) files.push(file)
    if (!fs.existsSync(file)) throw new Error(`File not found: <code>${file}</code>${from}`)
    conditions = conditions.trim()
    if (/^(?:layer|supports)\b/.test(conditions)) throw new Error(`Unsupported import condition <code>${conditions}</code> on <code>${url}</code>${from}`)
    const content = inlineImports(fs.readFileSync(file, "utf-8"), PathModule.dirname(file), files, remote, stack.concat(file))
    return conditions ? `@media ${conditions} {${content}}` : content
  })
}

function watchImports(files) {
  for (const file of imports) if (!files.includes(file)) fs.unwatchFile(file)
  for (const file of files) if (!imports.includes(file)) fs.watchFile(file, { interval: 100 }, () => update({ mtime: 1 }, { mtime: 0 }))
  imports = files
}

function lockThemes() {
  if (themeLocks.length) return
  if (Dialog.open === CustomTheme.dialog) CustomTheme.dialog.close()
  for (const [target, key, text] of [
    [CustomTheme.dialog, "show", "The theme dialog can't be opened"],
    [CustomTheme, "import", "Themes can't be imported"],
    [CustomTheme.prototype, "load", "Themes can't be changed"],
    [CustomTheme.prototype, "openOptions", "Theme options can't be opened"]
  ]) {
    const original = target[key]
    target[key] = () => themesLocked(text)
    themeLocks.push(() => target[key] = original)
  }
}

function unlockThemes() {
  for (const unlock of themeLocks) unlock()
  themeLocks = []
}

function themesLocked(text) {
  Blockbench.showMessageBox({
    title: "Theme dev preview active",
    message: `${text} while a theme dev preview is active.\n\nPreviewing: <code>${watching}</code>`,
    buttons: ["Stop Watching", "dialog.close"]
  }, button => {
    if (button === 0) unwatch("manual")
  })
}

function configureThemeOptions() {
  const form = {}
  for (const [key, option] of Object.entries(devTheme.options)) {
    form[key] = {
      label: option.name,
      type: "select",
      options: option.options,
      value: devTheme.option_values[key]
    }
  }
  new Dialog("live_dev_reloader_theme_options", {
    title: "Watched Theme Options",
    form,
    singleButton: true,
    onFormChange(result) {
      devTheme.option_values = result
      CustomTheme.updateSettings()
    }
  }).show()
}