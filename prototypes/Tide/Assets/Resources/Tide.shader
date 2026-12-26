Shader "Tide/Clay" {
 Properties { _Color ("Tint",Color) = (1,1,1,1)
 _MainTex ("Surface",2D) = "white" {}
 _Unlit ("Unlit",Float) = 0 }
 SubShader { Pass {
 CGPROGRAM
 #pragma vertex vert
 #pragma fragment frag
 #include "UnityCG.cginc"
 struct v2f { float4 pos:SV_POSITION; float2 uv:TEXCOORD0; float3 n:TEXCOORD1; };
 sampler2D _MainTex;
 float4 _Color;
 float _Unlit;
 v2f vert(appdata_base v) {
 v2f o; o.pos=UnityObjectToClipPos(v.vertex); o.uv=v.texcoord;
 o.n=UnityObjectToWorldNormal(v.normal); return o;
 }
 fixed4 frag(v2f i):SV_Target {
 float3 n=normalize(i.n);
 half3 light=half3(.74,.65,.64)+.38*saturate(dot(n,normalize(float3(-3,4,-4))))+.24*saturate(dot(n,normalize(float3(-3,3,4))))*half3(1,.8,.55);
 return tex2D(_MainTex,i.uv)*_Color*half4(lerp(light,half3(1,1,1),_Unlit),1);
 }
 ENDCG
 } }
}
