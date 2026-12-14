# Blockbench Workshop

Send the open project to [Blockbench Workshop](https://blockbenchworkshop.com).
Your model opens on the website, where you add details and publish. The plugin
never publishes on its own.

1. Choose **File → Blockbench Workshop → Link account**.
2. Compare the code shown in Blockbench with the browser page, then approve it.
   Closing the link dialog cancels the request.
3. Choose **Send to Blockbench Workshop** to send the current project as a
   `.bbmodel`, including its project textures, to a private, temporary upload.
4. In web Blockbench, click **Open upload page**. On desktop the page opens
   automatically. Review the model and publish when you're ready.

Use **Linked account** to check the account and **Sign out** to remove its token.
The token is kept in namespaced local storage, shared with other Blockbench
plugins. It can only send models and read your public account summary; revoke it
in Workshop settings if needed. No files are sent until you choose Send.

The plugin supports desktop and web Blockbench. Models must fit the website's
25 MB upload limit. For local development, change **Blockbench Workshop server**
in Blockbench's Settings to `http://localhost:3000`. Each server has its own token.

## Build and test

From the root of the Blockbench plugin repository, run:

```sh
cd plugins/blockbench_workshop/src
npm install
npm run build
```

This rebuilds `../blockbench_workshop.js` from the included TypeScript source.
The bundle is unminified and has no runtime dependencies.

In **File → Plugins**, choose **Load Plugin from File** and select the rebuilt
`blockbench_workshop.js`. You can cancel linking to check that polling stops
without sharing a project. To try the full flow, link an account, send a
test model and check that its textures appear on the upload page. You can
close the page without publishing. After **Sign out**, **Linked account**
should offer to link again.
