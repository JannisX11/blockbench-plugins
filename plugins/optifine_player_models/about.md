<div id="about-content">
  <p>This plugin adds a new format that allows you to make your own custom OptiFine player models.</p>
  <h2>Setup</h2>
  <ol>
    <li>Open your launcher and go to the <strong>Installations</strong> tab.</li>
    <li>Find your installation, click the triple dot, and select <strong>Edit</strong>.</li>
    <li>Select <strong>More Options</strong>.</li>
    <li>Inside the <strong>JVM ARGUMENTS</strong> field, add: <code>-Dplayer.models.local=true -Dplayer.models.reload=true</code><br>Note: <strong>player.models.reload</strong> reloads the model every 5 seconds in game, and can be disabled after you finish making the model.</li>
    <li>Make a folder named <code>playermodels</code> inside your <strong>.minecraft</strong> folder.</li>
    <li>Inside that folder, make 2 more folders named <code>items</code> and <code>users</code>.</li>
  </ol>
  <h2>Usage</h2>
  <ul>
    <li>You need a config file for every player with a player model. This config file must be the player's username, and needs to go in the <strong>users</strong> folder.<br><strong>Example</strong>: <code>.minecraft/playermodels/users/ewanhowell5195.cfg</code></li>
    <li>You can create a user config by going to <strong>File > Export > Create OptiFine Player Model Config</strong>.</li>
    <li>Exported player models should go in a folder named what the player model is, inside the <strong>items</strong> folder, and be named <code>model.cfg</code>.<br><strong>Example</strong>: <code>.minecraft/playermodels/items/horns/model.cfg</code></li>
    <li>If not using <strong>Use Player Texture</strong>, textures must go inside a folder named <code>users</code> located next to the model file, and be named the player's username.<br><strong>Example</strong>: <code>.minecraft/playermodels/items/horns/users/ewanhowell5195.png</code></li>
  </ul>
  <h2>Limitations</h2>
  <ul>
    <li>They are client side only.</li>
    <li>They are not part of resource packs.</li>
    <li>They require OptiFine, and JVM args set in the launcher.</li>
    <li>Animations are not supported.</li>
    <li>You can only target specific players, not all players.</li>
  </ul>
  <h2>Important</h2>
  <p>Enabling the player model JVM arguments <strong>will disable any online player models</strong>, usually being seasonal cosmetics like the Santa and Witch hats.</p>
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