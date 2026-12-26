using System;
using System.Collections.Generic;
using UnityEngine;

public sealed class TideCafe : MonoBehaviour
{
    [Serializable] class Line { public string line, hint, a, b; public int x, y; }
    [Serializable] class Book { public Line[] lines; }
    Line[] lines;
    readonly List<string> history = new List<string>();
    Texture2D counter, bay, shade;
    int node;
    bool hint;
    public CafeRoom room;
    float changed;
    readonly Color cream = new Color(1,.96f,.85f);
    readonly Color ink = new Color(.14f,.09f,.07f);
    readonly Color gold = new Color(1,.79f,.45f);
    readonly Color glass = new Color(.12f,.06f,.04f,.74f);

    [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.AfterSceneLoad)]
    static void Launch() => new GameObject("Tide Cafe").AddComponent<CafeRoom>();

    void Awake()
    {
        Application.targetFrameRate = 60;
        Screen.orientation = ScreenOrientation.Portrait;
        lines = JsonUtility.FromJson<Book>(Resources.Load<TextAsset>("Story").text).lines;
        counter = Resources.Load<Texture2D>("Counter");
        bay = Resources.Load<Texture2D>("Bay");
        shade = new Texture2D(1,128);
        for(int i=0;i<128;i++)
            shade.SetPixel(0,i,new Color(.08f,.035f,.02f,.94f*(1-Mathf.SmoothStep(0,1,i/127f))));
        shade.wrapMode = TextureWrapMode.Clamp;
        shade.Apply();
    }

    void Go(int next,string answer)
    {
        if(next==0) history.Clear();
        else if(node!=8) history.Add(answer);
        node=next;
        hint=false;
        changed=Time.unscaledTime;
    }

    void Pill(Rect r,Color color,float border=0)
    {
        GUI.DrawTexture(r,Texture2D.whiteTexture,ScaleMode.StretchToFill,true,0,color,border,r.height/2);
    }

    void Label(Rect r,string value,int size,Color color,bool bold=false,bool left=false)
    {
        var style=new GUIStyle(GUI.skin.label) {
            alignment=left ? TextAnchor.MiddleLeft : TextAnchor.MiddleCenter,
            fontSize=size, fontStyle=bold ? FontStyle.Bold : FontStyle.Normal,
            wordWrap=true, padding=new RectOffset()
        };
        style.normal.textColor=color;
        GUI.Label(r,value,style);
    }

    bool Choice(int y,string caption,bool primary)
    {
        var r=new Rect(24,y,342,48);
        Pill(r,primary?cream:glass);
        if(!primary) Pill(r,new Color(1,1,1,.42f),1);
        Label(r,caption,16,primary?ink:cream,true);
        return GUI.Button(r,GUIContent.none,GUIStyle.none);
    }

    void OnGUI()
    {
        Rect safe=Screen.safeArea;
        float scale=Mathf.Min(safe.width/390f,safe.height/760f);
        if(scale<=0) return;
        var old=GUI.matrix;
        GUI.DrawTexture(new Rect(0,0,Screen.width,Screen.height),Texture2D.blackTexture);
        GUI.matrix=Matrix4x4.TRS(new Vector3(safe.center.x-195*scale,Screen.height-safe.center.y-380*scale,0),Quaternion.identity,Vector3.one*scale);
        bool sea=node>=7;
        GUI.DrawTexture(new Rect(0,0,390,694),sea?bay:counter);
        GUI.DrawTexture(new Rect(0,414,390,280),shade);
        GUI.DrawTexture(new Rect(0,694,390,66),Texture2D.whiteTexture,ScaleMode.StretchToFill,true,0,new Color(.08f,.035f,.02f),0,0);
        float t=Time.unscaledTime;
        for(int i=0;i<22;i++)
        {
            float phase=Mathf.Repeat(i*.618f+t*.048f,1);
            float x=Mathf.Repeat(i*73+12*Mathf.Sin(t*.68f+i),390);
            float size=1+i%4;
            Pill(new Rect(x,480*(1-phase),size,size),new Color(1,.88f,.55f,.55f*Mathf.Sin(phase*Mathf.PI)));
        }
        Pill(new Rect(19,19,137,34),glass);
        Label(new Rect(19,19,137,34),sea?"TIDE   /   17:42":"TIDE   /   17:26",14,cream,true);
        if(GUI.Button(new Rect(160,19,126,34),"3D Cafe")) { room.enabled=true; enabled=false; GUI.matrix=old; return; }
        if(node==10)
        {
            GUI.DrawTexture(new Rect(0,240,390,520),shade);
            Label(new Rect(20,325,350,36),"YOUR LINES",15,gold,true);
            for(int i=0;i<history.Count;i++)
                Label(new Rect(30,366+42*i,330,40),history[i],17,cream,true,true);
            if(Choice(683,"Play again",true)) Go(0,"");
        }
        else
        {
            Line l=lines[node];
            Rect help=new Rect(293,19,78,34);
            Pill(help,hint?cream:glass);
            Label(help,hint?"Close":"Hint",14,hint?ink:cream,true);
            if(GUI.Button(help,GUIContent.none,GUIStyle.none)) hint=!hint;
            if(hint) {
                Pill(new Rect(18,63,354,46),glass);
                Label(new Rect(28,63,334,46),l.hint,15,cream);
            }
            if(node==7 || node==9)
            {
                Rect spot=new Rect(53,242,76,70);
                if(hint || node==9) Pill(spot,new Color(1,.9f,.65f,.7f+.3f*Mathf.Sin(t*4)),2);
                if(GUI.Button(spot,GUIContent.none,GUIStyle.none)) Go(8,"I spotted the dolphin!");
            }
            Label(new Rect(26,515,335,25),"M I A",14,gold,true,true);
            Label(new Rect(24,540,342,74),l.line,23,cream,true,true);
            if(Choice(625,l.a,true)) Go(l.x,l.a);
            else if(Choice(683,l.b,false)) Go(l.y,l.b);
        }
        float fade=Mathf.Clamp01(1-(Time.unscaledTime-changed)*3);
        if(fade>0 && node==7) GUI.DrawTexture(new Rect(0,0,390,760),Texture2D.whiteTexture,ScaleMode.StretchToFill,true,0,new Color(1,.84f,.55f,fade),0,0);
        GUI.matrix=old;
    }
    void OnDestroy() { Destroy(shade); }
}
