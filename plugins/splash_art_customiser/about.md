<div id="about-content">
  <p>This plugin allows you to customise the start screen's splash art by adding your own! If you add multiple splash art images, you can set it to pick a random one every time you launch Blockbench.</p>
  <h2>How to use</h2>
  <p>On the top left corner of the splash art, you will find a gear icon. From here you can manage your custom splash arts.</p>
  <h2>Splash art types</h2>
  <ul>
    <li><strong>URL</strong>: a splash art can be loaded from a URL (faster loading)</li>
    <li><strong>File</strong>: a splash art can be loaded from a file (slower loading)</li>
    <li><strong>Gallery</strong>: pick an image from the <a href="https://www.blockbench.net/gallery">Blockbench Gallery</a></li>
  </ul>
  <h2>Supported file types</h2>
  <ul>
    <li>PNG</li>
    <li>JPG/JPEG</li>
    <li>GIF</li>
    <li>WebP</li>
    <li>SVG</li>
  </ul>
</div>
<style>
  .about {
    height: 100%;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
  }
  #about-content {
    overflow-y: auto;
    min-height: 128px;
  }
  #about-markdown-links {
    display: flex;
    justify-content: space-around;
    margin: 20px 20px 0;
  }
  #about-markdown-links > a {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 5px;
    padding: 5px;
    text-decoration: none;
    flex-grow: 1;
    flex-basis: 0;
    color: var(--color-subtle_text);
    text-align: center;
  }
  #about-markdown-links > a:hover {
    background-color: var(--color-accent);
    color: var(--color-light);
  }
  #about-markdown-links > a > i {
    font-size: 32px;
    width: 100%;
    max-width: initial;
    height: 32px;
    text-align: center;
  }
  #about-markdown-links > a:hover > i {
    color: var(--color-light) !important;
  }
  #about-markdown-links > a > p {
    flex: 1;
    display: flex;
    align-items: center;
    margin: 0;
  }
</style>
<div id="about-markdown-links">
  <a href="https://ewanhowell.com/">
    <i class="material-icons icon" style="color: #33E38E;">language</i>
    <p>By Ewan Howell</p>
  </a>
  <a href="https://discord.ewanhowell.com/">
    <i class="fa_big icon fab fa-discord" style="color: #727FFF;"></i>
    <p>Discord Server</p>
  </a>
</div>