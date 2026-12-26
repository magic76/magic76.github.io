using System;
using System.Collections;
using System.Collections.Generic;
using UnityEngine;

public sealed class CafeRoom : MonoBehaviour
{
    [Serializable] class Model { public Part[] parts; }
    [Serializable] class Part { public string group,kind,c; public float x,y,z,w,h,d,r; }
    readonly Dictionary<string,Transform> groups = new Dictionary<string,Transform>();
    readonly Dictionary<string,Material> materials = new Dictionary<string,Material>();
    readonly List<GameObject> foam = new List<GameObject>();
    readonly Vector3 entry = new Vector3(0,1.72f,-3.65f), bar = new Vector3(0,1.73f,-2.38f),
        seat = new Vector3(2.19f,1.46f,1.02f), home = new Vector3(.06f,1.105f,-.09f);
    readonly string[] lines = {"Hey, you're back! The usual?", "A latte? Or something stronger?",
        "Here you go. Careful, it's hot!", "I saved you a seat by the window.",
        "How's the view?", "Same time tomorrow?"};
    readonly string[] actions = {"Walk to Mia", "My usual latte, please.", "Pick up the cup",
        "Let's sit by the window.", "It's beautiful. Set down cup", "Return to the bar"};
    Camera view;
    Transform mia,head,eyes,cup;
    TideCafe story;
    int step;
    bool walking, dragging;
    Vector2 start,look,initial;
    float pitch;

    Transform Group(string key,Transform parent)
    {
        var tr = new GameObject(key).transform;
        tr.SetParent(parent,false);
        groups.Add(key,tr);
        return tr;
    }

    void Awake()
    {
        Application.targetFrameRate=60;
        Screen.orientation=ScreenOrientation.Portrait;
        view=Camera.main;
        if(!view) view=FindFirstObjectByType<Camera>();
        if(!view) view=new GameObject("View").AddComponent<Camera>();
        view.fieldOfView=56;
        view.nearClipPlane=.025f;
        view.clearFlags=CameraClearFlags.SolidColor;
        view.backgroundColor=new Color(1,.87f,.68f);
        Group("room",transform);
        mia=Group("mia",transform);
        head=Group("head",mia);
        eyes=Group("eyes",head);
        eyes.localPosition=Vector3.up*.012f;
        Group("mouth",head).localPosition=new Vector3(0,-.17f,-.452f);
        cup=Group("cup",transform);
        var shader=Resources.Load<Shader>("Tide");
        foreach(var p in JsonUtility.FromJson<Model>(Resources.Load<TextAsset>("Cafe").text).parts)
        {
            var obj=GameObject.CreatePrimitive(p.kind=="ball"?PrimitiveType.Sphere:
                p.kind=="tube"?PrimitiveType.Cylinder:PrimitiveType.Cube);
            var tr=obj.transform;
            tr.SetParent(groups[p.group],false);
            tr.localPosition=new Vector3(p.x,p.y,p.z);
            tr.localEulerAngles=Vector3.forward*p.r;
            tr.localScale=new Vector3(p.w,p.kind=="tube"?p.h*.5f:p.h,p.d);
            if(p.group=="cup" && p.kind=="ball" && p.c=="fff1cf") foam.Add(obj);
            if(!materials.TryGetValue(p.c,out var mat))
            {
                mat=new Material(shader);
                if(p.c=="bay" || p.c=="glow"){
                    mat.SetFloat("_Unlit",1);
                    if(p.c=="bay") mat.mainTexture=Resources.Load<Texture2D>("Sea");
                    else mat.color=new Color(1,.95f,.67f);
                } else if(ColorUtility.TryParseHtmlString("#"+p.c,out var tint)) mat.color=tint;
                materials.Add(p.c,mat);
            }
            obj.GetComponent<Renderer>().sharedMaterial=mat;
            if(p.group=="room") Destroy(obj.GetComponent<Collider>());
        }
        ResetRoom();
    }

    void ResetRoom()
    {
        StopAllCoroutines();
        walking=dragging=false;
        step=0;
        pitch=2.3f;
        look=Vector2.zero;
        view.transform.position=entry;
        cup.position=home;
        Drink(false);
    }

    void Drink(bool espresso)
    {
        foreach(var dot in foam) dot.SetActive(!espresso);
        cup.localScale=Vector3.one*(espresso ? .76f : 1);
        lines[2]=espresso?"One double espresso. It's hot!":"Your latte. Careful, it's hot!";
    }

    void Advance(bool espresso=false)
    {
        if(walking) return;
        dragging=false;
        look=Vector2.zero;
        if(step==5){
            step=1;
            StartCoroutine(Walk(new Vector3(1.63f,1.7f,.2f),new Vector3(1.63f,1.73f,-2),bar));
            return;
        }
        step++;
        if(step==1) StartCoroutine(Walk(bar));
        if(step==2) Drink(espresso);
        if(step==4) StartCoroutine(Walk(new Vector3(1.62f,1.73f,-1.65f),new Vector3(1.63f,1.68f,.2f),seat));
    }

    IEnumerator Walk(params Vector3[] route)
    {
        walking=true;
        foreach(var dest in route){
            var from=view.transform.position;
            float duration=Mathf.Max(.6f,Vector3.Distance(from,dest)/1.65f);
            float angle=pitch;
            for(float t=0;t<1;t+=Time.deltaTime/duration){
                float u=Mathf.SmoothStep(0,1,t);
                view.transform.position=Vector3.Lerp(from,dest,u)+Vector3.up*(.024f*Mathf.Sin(12*t)*Mathf.Sin(Mathf.PI*t));
                pitch=Mathf.Lerp(angle,dest==seat?14.3f:3.4f,u);
                yield return null;
            }
            view.transform.position=dest;
        }
        walking=false;
    }

    void Update()
    {
        var camera=view.transform;
        Vector2 pos=Input.mousePosition;
        if(!walking && Input.GetMouseButtonDown(0) && pos.y>Screen.height*.31f && pos.y<Screen.height*.89f){
            start=pos; initial=look; dragging=true;
        }
        if(dragging){
            var delta=(pos-start)*(180f/Screen.height);
            look=new Vector2(Mathf.Clamp(initial.x-delta.x,-78,78),Mathf.Clamp(initial.y+delta.y,-28,28));
            if(Input.GetMouseButtonUp(0)){
                dragging=false;
                if(delta.magnitude<3){
                    look=Vector2.zero;
                    if(Physics.Raycast(view.ScreenPointToRay(pos),out var hit,10) &&
                       ((step==0 && hit.transform.IsChildOf(mia)) ||
                       ((step==2 || step==4) && hit.transform.IsChildOf(cup)))) Advance();
                }
            }
        }
        camera.rotation=Quaternion.Euler(pitch+look.y,look.x,0);
        float t=Time.time;
        mia.position=new Vector3(0,.009f*Mathf.Sin(t*2),.73f);
        head.localPosition=Vector3.up*(2.02f+.009f*Mathf.Sin(t*2));
        Vector3 dir=camera.position-head.position;
        head.localRotation=Quaternion.Euler(0,Mathf.Clamp(Mathf.Atan2(-dir.x,-dir.z)*Mathf.Rad2Deg,-58,58),4*Mathf.Sin(t*1.5f));
        eyes.localScale=new Vector3(1,1-.94f*Mathf.Pow(Mathf.Max(0,Mathf.Cos(t*1.7f)),140),1);
        Vector3 target=step==3||step==4?camera.TransformPoint(.08f,-.23f,.89f):
            step==5?new Vector3(2.27f,.936f,1.91f):home;
        cup.position=Vector3.Lerp(cup.position,target,1-Mathf.Exp(-9*Time.deltaTime));
    }

    void OnGUI()
    {
        Rect safe=Screen.safeArea;
        float s=Mathf.Min(safe.width/390f,safe.height/620f);
        if(s<=0)return;
        var old=GUI.matrix;
        GUI.matrix=Matrix4x4.TRS(new Vector3(safe.center.x-195*s,Screen.height-safe.yMax,0),Quaternion.identity,Vector3.one*s);
        var button=new GUIStyle(GUI.skin.button){fontSize=16};
        if(GUI.Button(new Rect(16,14,138,40),"Window story",button) && !walking){
            if(!story){story=gameObject.AddComponent<TideCafe>();story.room=this;}
            story.enabled=true;
            enabled=false;
        }
        if(GUI.Button(new Rect(287,14,87,40),"Restart",button)) ResetRoom();
        float y=safe.height/s-186;
        GUI.DrawTexture(new Rect(10,y,370,178),Texture2D.whiteTexture,ScaleMode.StretchToFill,true,0,new Color(.1f,.05f,.03f,.84f),0,22);
        var label=new GUIStyle(GUI.skin.label){fontSize=18,wordWrap=true,alignment=TextAnchor.MiddleCenter};
        label.normal.textColor=Color.white;
        GUI.Label(new Rect(20,y+4,350,60),walking?"Walking...":"Mia   /   "+lines[step],label);
        if(!walking){
            if(GUI.Button(new Rect(24,y+66,342,46),actions[step],button)) Advance();
            else if(step==1 && GUI.Button(new Rect(24,y+118,342,46),"A double espresso, please.",button)) Advance(true);
            else if(step!=1)GUI.Label(new Rect(24,y+118,342,46),"Drag to look around",label);
        }
        GUI.matrix=old;
    }

    void OnDestroy(){foreach(var mat in materials.Values) Destroy(mat);}
}
