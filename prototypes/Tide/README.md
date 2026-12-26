# Tide Café

Standalone Unity 6 portrait visual novel. Open this directory in Unity Hub with 6000.0.40f1 or a compatible Unity 6 LTS editor. Press Play from an empty scene and set Game view to portrait. The runtime bootstrap loads the two original AI-generated backgrounds and Story from Resources. No main-site integration, credentials, microphone, networking or persistence. Artwork is pre-rendered, with live ambient particles. No 3D character rig.

For Web, install the editor's Web Build Support, switch active platform to Web and use Tide → Build Web. Serve Build/Web via a Unity-compatible server with the compression headers required by the build.

Check both first replies, toggle Hint, find the dolphin by tapping it or choose the missed-it path, review your lines, then replay and check the previous choices are gone. Run node verify.cjs to validate dialogue reachability. Revert the prototype directory to remove it.
