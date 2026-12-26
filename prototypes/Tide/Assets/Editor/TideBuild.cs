using UnityEditor;
using UnityEditor.Build.Reporting;
using UnityEditor.SceneManagement;
using UnityEngine;

public static class TideBuild
{
    [MenuItem("Tide/Build Web")]
    public static void Web()
    {
        if (!EditorSceneManager.SaveCurrentModifiedScenesIfUserWantsTo()) return;
        const string path = "Assets/Tide.unity";
        if (!AssetDatabase.LoadAssetAtPath<SceneAsset>(path))
        {
            var scene = EditorSceneManager.NewScene(NewSceneSetup.EmptyScene, NewSceneMode.Additive);
            var camera = new GameObject("Camera").AddComponent<Camera>();
            camera.clearFlags = CameraClearFlags.SolidColor;
            camera.backgroundColor = Color.black;
            UnityEngine.SceneManagement.SceneManager.MoveGameObjectToScene(camera.gameObject, scene);
            if (!EditorSceneManager.SaveScene(scene, path)) throw new System.Exception("Cannot save Tide scene");
            EditorSceneManager.CloseScene(scene, true);
        }
        var report = BuildPipeline.BuildPlayer(new[]{path}, "Build/Web", BuildTarget.WebGL, BuildOptions.None);
        if (report.summary.result != BuildResult.Succeeded) throw new System.Exception("Tide Web build failed");
    }
}
