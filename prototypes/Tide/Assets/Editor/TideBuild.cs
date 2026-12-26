using UnityEditor;
using UnityEditor.Build.Reporting;
using UnityEditor.SceneManagement;

public static class TideBuild
{
    [MenuItem("Tide/Build Web")]
    public static void Web()
    {
        if (!EditorSceneManager.SaveCurrentModifiedScenesIfUserWantsTo()) return;
        const string path = "Assets/Tide.unity";
        var report = BuildPipeline.BuildPlayer(new[]{path}, "Build/Web", BuildTarget.WebGL, BuildOptions.None);
        if (report.summary.result != BuildResult.Succeeded) throw new System.Exception("Tide Web build failed");
    }
}
