# Tide Café

Standalone Unity 6 portrait 3D café. Open this directory in Unity Hub with 6000.0.40f1 or a compatible Unity 6 LTS editor. Open Assets/Tide.unity and press Play and set Game view to portrait. The runtime builds the café and Mia from Resources/Cafe.json. Drag to look around and tap Mia or use Walk to Mia. Choose a drink, pick it up, walk to the window, set the cup down and return. Movement follows waypoints. Window story opens the earlier illustrated story. Use 3D Cafe to return. No microphone, account data or persistence. The separate browser preview uses the same geometry and sea artwork, for the room only. Unity runs silently.

For Web, install the editor's Web Build Support, switch active platform to Web and use Tide → Build Web. Serve Build/Web via a Unity-compatible server with the compression headers required by the build.

Check both first replies, toggle Hint, find the dolphin by tapping it or choose the missed-it path, review your lines, then replay and check the previous choices are gone. Run node verify.cjs to validate dialogue reachability. Revert both prototypes/Tide and web-spa/public/tide to remove this experiment.

Regenerate the mesh layout with node model.cjs after editing the model. Run node verify.cjs. Check eye blink and head tracking, both drink sizes and the held cup during travel, and restart during motion. Use the built-in renderer and legacy input or Both. Sea is a generated background plate. Lighting uses a bundled clay shader.

## Koolo trial

The lazy React route /tide/ uses web-spa/src/scene and Three.js r160. Run node prototypes/Tide/model.cjs to export only room geometry to the browser. Keep Unity Sea.jpg intact. Regenerate the web plate with convert Assets/Resources/Sea.jpg -resize 960x -quality 78 -define webp:target-size=58000 ../../web-spa/public/tide/Sea.webp and check the 60 KB limit with node verify.cjs. Verify the fallback list with WebGL2 disabled.

## Unity Build Automation

Use the repository subfolder `prototypes/Tide`, auto-detect the editor version and select WebGL. Leave Build Profile and scene overrides empty. The default build list includes Assets/Tide.unity, which supplies the camera. TideCafe starts the room after scene load. The local menu command is optional. Test a manual build before enabling triggers.
