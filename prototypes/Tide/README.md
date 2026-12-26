# Tide Café

Standalone Unity 6 portrait 3D café. Open this directory in Unity Hub with 6000.0.40f1 or a compatible Unity 6 LTS editor. Open Assets/Tide.unity and press Play and set Game view to portrait. The runtime builds the café and Mia from Resources/Cafe.json. Drag to look around and tap Mia or use Walk to Mia. Choose a drink, pick it up, walk to the window, set the cup down and return. Movement follows waypoints. Window story opens the earlier illustrated story. Use 3D Cafe to return. No microphone, account data or persistence. The separate browser preview uses the same geometry and sea artwork, with optional device speech synthesis. Unity runs silently.

For Web, install the editor's Web Build Support, switch active platform to Web and use Tide → Build Web. Serve Build/Web via a Unity-compatible server with the compression headers required by the build.

Check both first replies, toggle Hint, find the dolphin by tapping it or choose the missed-it path, review your lines, then replay and check the previous choices are gone. Run node verify.cjs to validate dialogue reachability. Revert both prototypes/Tide and web-spa/public/tide to remove this experiment.

Regenerate the mesh layout with node model.cjs after editing the model. Run node verify.cjs. Check eye blink and head tracking, both drink sizes and the held cup during travel, and restart during motion. Use the built-in renderer and legacy input or Both. Sea is a generated background plate. Lighting uses a bundled clay shader.

## Koolo trial

Vite publishes web-spa/public/tide as a standalone noindex page at /tide/. No SPA imports, service changes or preloading. It renders via Three.js r160 (MIT, see LICENSE.txt) or a CPU fallback. It is independent of a Unity WebGL build. The header returns to /learn/.

Change Unity character geometry in barista.cjs. Keep the mia root and head, eyes and mouth groups. Run node prototypes/Tide/model.cjs from this repository to refresh both renderers. Browser actor behavior lives in mia.js. Its target is the clickable object and update receives time, camera and speech activity. Movement, cup actions and dialogue stay in room.js. To change skeletons adapt the two rig bindings without changing the interaction sequence. Keep both copies of Cafe.json and Sea.jpg identical.

## Unity Build Automation

Use the repository subfolder `prototypes/Tide`, auto-detect the editor version and select WebGL. Leave Build Profile and scene overrides empty. The default build list includes Assets/Tide.unity, which supplies the camera. TideCafe starts the room after scene load. The local menu command is optional. Test a manual build before enabling triggers.

### Browser Mia

Both browser renderers use a dedicated browser character in web-spa/public/tide/mia.js. It builds the face, hair, clothing and lip morphs locally. The API remains target for taps and update(time, camera, talking) for animation. Speech activity drives an approximate jaw motion rather than phonemes. The software renderer uses fewer face and sphere segments with the same rig. Cafe.json provides browser furniture and props only.

Bump the start.js query in web-spa/public/tide/index.html whenever changing start.js, room.js, mia.js or cpu.js. The loader passes that revision to the other modules to avoid stale browser caches. Test a repeat visit with the previous modules cached and repeat without WebGL2. Both should show the bob, hoop earrings and crossed arms before the first interaction.
