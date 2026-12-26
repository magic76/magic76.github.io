"""Tide | Mia • portrait study B — blender -b -t 3 -P mia.py -- 672"""
import bpy as B, math, os, sys, random
from math import sin,cos,pi,exp,sqrt,atan2
from mathutils import Vector as V
random.seed(7)
B.ops.wm.read_factory_settings(use_empty=True)
S=B.context.scene
res=int(sys.argv[-1]) if sys.argv[-1].isdigit() else 320
def rgb(h):return tuple((i/255)**2.2 for i in bytes.fromhex(h))
def mix(a,b,t):return tuple(x*(1-t)+y*t for x,y in zip(a,b))
def mat(name,h,rough=.51,metal=0):
 m=B.data.materials.new(name);m.use_nodes=True;n=m.node_tree.nodes.get('Principled BSDF')
 n.inputs['Base Color'].default_value=(*rgb(h),1);n.inputs['Metallic'].default_value=metal;n.inputs['Roughness'].default_value=rough
 if h=='ffbf99':n.inputs['Subsurface Weight'].default_value=.05
 return m
skin=mat('Peach','ffbf99')
face=mat('Watercolour','ffbf99')
vcol=face.node_tree.nodes.new('ShaderNodeVertexColor');vcol.layer_name='Blush'
face.node_tree.links.new(vcol.outputs['Color'],face.node_tree.nodes.get('Principled BSDF').inputs['Base Color'])
hair=[mat('Chestnut'+str(i),v,.57) for i,v in enumerate(['371a1a','482120','572721','6b3324','81462d','9e5537'])]
lash=mat('Eyelashes','2a151a')
iris=mat('Iris','793817',.29);pupil=mat('Pupil','240f17',.24);light=mat('Amber','bb6a27')
white=mat('Sclera','fff4e9',.4);glint=mat('Sun','fffdf1',.19)
glint.node_tree.nodes['Principled BSDF'].inputs['Emission Color'].default_value=(1,.96,.85,1)
glint.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value=1
lip=mat('Lip','db5b54');lip2=mat('Lip light','ff8673',.38);line=mat('Lip shadow','72232a')
freck=mat('Freckle','c07854');pink=mat('Ear','eb7963')
gold=mat('Brass','ffc769',.26,.74);shirt=mat('Linen','fff1d4',.74);apron=mat('Tide','165353',.75);trim=mat('Stitch','d6aa65');strap=mat('Leather','4b342a')
head=B.data.objects.new('Mia.Head',None);S.collection.objects.link(head)
parent=head
def pos(x,d,z):return V((x,-d,z))
def put(o,m):
 o.data.materials.append(m)
 if parent:o.parent=parent
 return o
def ball(m,x,d,z,w,h,f=None,ang=0,name=None):
 B.ops.mesh.primitive_uv_sphere_add(segments=24 if w>.03 else 12,ring_count=16 if w>.03 else 8,location=pos(x,d,z));o=B.context.object;o.name=name or m.name
 o.scale=(w,f if f!=None else w,h);o.rotation_euler.y=-ang
 for q in o.data.polygons:q.use_smooth=True
 return put(o,m)
def grid(m,n,k,fn,rev=False):
 vs=[fn(i/n,j/k) for j in range(k+1) for i in range(n+1)]
 fs=[]
 for j in range(k):
  for i in range(n):
   a=i+j*(n+1);q=(a,a+1,a+n+2,a+n+1);fs.append(q[::-1] if rev else q)
 d=B.data.meshes.new(m.name);d.from_pydata(vs,[],fs);d.update()
 o=B.data.objects.new(m.name,d);S.collection.objects.link(o)
 for q in d.polygons:q.use_smooth=True
 return put(o,m)
def stroke(m,ps,r,tip=.06):
 c=B.data.curves.new(m.name,'CURVE');c.dimensions='3D';c.resolution_u=5;c.bevel_depth=r;c.bevel_resolution=2;c.use_fill_caps=True
 b=c.splines.new('BEZIER');b.bezier_points.add(len(ps)-1)
 for i,(p,co) in enumerate(zip(b.bezier_points,ps)):
  p.co=pos(*co[:3]);p.handle_left_type=p.handle_right_type='AUTO';p.radius=co[3] if len(co)==4 else tip+(1-tip)*sin(pi*i/(len(ps)-1))**.55
 o=B.data.objects.new(m.name,c);S.collection.objects.link(o)
 return put(o,m)
def g(x,r):return exp(-(x/r)**2)
def w(z):return .815*sqrt(max(.000001,1-(z/1.04)**2))*(1-.17*g(z+.91,.35))
def depth(x,z):
 return .783*sqrt(max(0,1-(z/1.04)**2))*sqrt(max(0,1-(x/w(z))**2)) +.105*g(z+.765,.25)*g(x,.37)+.051*g(abs(x)-.4,.23)*g(z+.31,.21)-.064*g(abs(x)-.329,.23)*g(z+.044,.148)+.107*g(x,.095)*g(z+.156,.26)+.105*g(x,.116)*g(z+.302,.095)+.06*g(abs(x)-.09,.067)*g(z+.335,.055)+.061*g(z+.534,.145)*g(x,.28)
colors=[]
def point(u,v):
 a=(u-.5)*2*pi;z=-1.04*cos(v*pi);x=sin(a)*w(z);d=depth(x,z) if cos(a)>0 else .84*cos(a)*sin(pi*v)
 t=g(abs(x)-.44,.236)*g(z+.304,.158)*.65+g(x,.19)*g(z+.32,.13)*.49
 c=mix(rgb('ffbe97'),rgb('ef6658'),t)
 c=mix(c,rgb('943328'),g(abs(x)-.327,.24)*g(z-.016,.155)*.48)
 colors.append((*c,1));return pos(x,d,z)
o=grid(face,160,104,point)
a=o.data.color_attributes.new(name='Blush',type='FLOAT_COLOR',domain='POINT')
for i,c in enumerate(colors):a.data[i].color=c
for s in [-1,1]:
 ball(skin,s*.79,.06,-.268,.12,.2,.076,s*-.18)
 ball(pink,s*.818,.127,-.253,.071,.129,.018)
 B.ops.mesh.primitive_torus_add(major_radius=.1,minor_radius=.016,major_segments=32,minor_segments=8,location=pos(s*.728,.637,-.493),rotation=(pi/2,0,s*.37));put(B.context.object,gold)
 ball(gold,s*.715,.616,-.399,.027,.03)
 for i in range(32):
  x=s*random.uniform(.067,.605);z=random.uniform(-.374,-.225);r=random.uniform(.003,.0105)
  ball(freck,x,depth(x,z),z,r,r,.004)
 ball(line,s*.074,depth(.074,-.36),-.36,.022,.007,.004,ang=s*.29)
 stroke(hair[1],[(s*x,depth(x,z)+.008,z,r) for x,z,r in [(.11,.194,.28),(.239,.228,.92),(.387,.245,1),(.512,.224,.72),(.618,.148,.08)]],.035)
def expression(smiling):
 start=set(B.data.objects)
 for s in [-1,1]:
  def eye(u,v):
   x=.112+.41*u;f=max(0,sin(pi*u))**.74
   z=-.126+.056*u+f*((-.084+v*.208) if not smiling else (.071+v*.009))
   return (x*s,depth(x,z)+.016+.06*f*(1-.7*(2*v-1)**2),z)
  if not smiling:
   grid(white,40,18,lambda u,v:pos(*eye(u,v)),s<0)
   x=s*.317;z=-.081;d=depth(x,z)+.092
   for m,r,dd,dz in [(lash,.111,0,0),(iris,.103,.007,0),(light,.073,.012,-.014),(pupil,.076,.021,.014)]:
    o=ball(m,x,d+dd,z+dz,r,r,.016);o.rotation_euler.z=s*.35
   ball(glint,x-.032,d+.047,z+.054,.023,.024,.008)
   ball(glint,x+.026,d+.047,z-.028,.008,.008)
   stroke(hair[3],[eye(i/8,0) for i in range(9)],.006)
  stroke(lash,[eye(i/8,1) for i in range(9)]+[(s*.573,.558,-.018 if not smiling else -.045)],.024)
  for i in range(3):
   x,d,z=eye(.80+i*.074,1)
   stroke(lash,[(x,d,z,1),(x+s*.027,d+.012,z+.014,.58),(x+s*.046,d+.025,z+.049,.02)],.012)
 def lips(u,v,k):
  x=.557*(u-.5);f=sin(pi*u);base=-.572+.081*(2*u-1)**2+.024*(u-.5)
  gape=.016+(.087 if smiling else 0)
  h=[-.059-gape,-gape,0,.054-.016*g(x,.045)]
  z=base+(h[k]*(1-v)+h[k+1]*v)*f
  return pos(x,depth(x,z)+.007+.021*f+.011*sin(pi*v)*f,z)
 for i,m in enumerate([lip2,line,lip]):grid(m,36,6,lambda u,v:lips(u,v,i))
 if smiling:grid(white,32,4,lambda u,v:lips(u,.62+.37*v,1)+V((0,-.012,0)))
 return set(B.data.objects)-start
neutral=expression(False)
# Hair
ball(hair[0],0,-.36,.031,.99,1.15,.748)
ball(hair[1],0,-.051,.68,.886,.585,.72)
def lock(path,r,i):
 stroke(hair[i],path,r,.02)
 for j in range(3):
  lines=[]
  for k,(x,d,z,*rad) in enumerate(path):
   f=rad[0] if rad else .02+.98*sin(pi*k/(len(path)-1))**.55
   lines.append((x+.24*r*(j-1)*f,d+(.98 if j!=1 else 1)*r*f,z+.1*r*(j-1)*f))
  stroke(hair[[i+1,i-1,i+2][j]],lines,r*(.031 if j!=1 else .009),.02)
for s in [-1,1]:
 for i in range(7):
  x=.79+i*.025
  lock([(s*.29,.05-i*.075,.84),(s*x,.31-i*.12,.55),(s*(x+.065*sin(i)),.26-i*.112,.013),(s*(x-.053),.21-i*.095,-.488),(s*(x+.06*sin(i*2)),.132-i*.08,-.762),(s*(.81+.24*cos(i)),.165-i*.08,-.84+.11*sin(i))],.186,i%3+1)
lock([(.205,.65,.736),(-.08,.704,1.025),(-.471,.642,.972),(-.805,.546,.497),(-.94,.377,-.185),(-.852,.339,-.616),(-.658,.427,-.721)],.201,2)
lock([(.244,.639,.75),(-.094,.735,.924),(-.386,.761,.679),(-.627,.662,.371),(-.885,.439,.27),(-1.132,.306,.267)],.157,3)
lock([(.211,.701,.733),(-.034,.803,.753),(-.341,.806,.454),(-.624,.64,.289),(-.848,.47,.11),(-.81,.405,-.036)],.103,2)
lock([(.195,.75,.748),(.064,.879,.56),(.049,.901,.31),(.068,.869,.174)],.03,3)
lock([(.208,.683,.718),(.449,.68,.924),(.754,.57,.711),(.936,.394,.346),(1.115,.316,.151)],.188,2)
lock([(.178,.714,.746),(.348,.774,.625),(.576,.734,.421),(.807,.58,.297),(.934,.39,.06),(.845,.353,-.205)],.138,3)
lock([(.212,.713,.718),(.238,.793,.541),(.377,.83,.445),(.456,.741,.39)],.042,2)
for s in [-1,1]:
 lock([(s*.86,.409,.43),(s*.811,.413,.205),(s*.734,.448,-.064),(s*.861,.408,-.219),(s*.919,.355,-.506),(s*.748,.304,-.689),(s*.587,.392,-.845)],.091,2)
 lock([(s*.889,.303,.463),(s*.996,.329,.096),(s*.955,.243,-.251),(s*1.039,.145,-.585),(s*1.164,.144,-.625)],.064,3)
 stroke(hair[3],[(s*.695,.63,.37),(s*.798,.593,.039),(s*.675,.47,-.196),(s*.727,.457,-.476)],.011)
for i in [0,1]:
 ball(gold,.693+i*.065,.872-i*.057,.447-i*.087,.17,.023,.023,.53)
for j in range(7):
 t=(j-3)*.012
 stroke(hair[2+j%3],[(.191,.893,.797),(-.036+t,.936,.948+t),(-.369,.941,.811+t),(-.686,.794,.426+t),(-.947,.534,.28+t),(-1.149,.398,.316+t)],.005)
 stroke(hair[2+j%3],[(.185,.923,.745),(.461,.822,.606+t),(.717,.741,.43+t),(.907,.617,.283+t),(1.118,.483,.116+t)],.005)
for s in [-1,1]:
 stroke(hair[3],[(s*.427,.07,1.05),(s*.912,.244,.692),(s*1.134,.138,.027),(s*1.048,.144,-.557),(s*.811,.092,-.868)],.008)
 stroke(hair[2],[(s*.327,.04,1.135),(s*.916,.158,.757),(s*1.106,.072,.154),(s*.993,.201,-.282),(s*1.175,.203,-.768)],.006)
head.rotation_euler=(.01,-.138,-.045)
head.location=pos(-.043,.063,0)
parent=None
# torso
ball(skin,.021,-.131,-1.207,.301,.664,.316)
ball(shirt,0,-.288,-2.18,1.072,.981,.552)
ball(skin,0,.027,-1.435,.32,.354,.284)
for s in [-1,1]:
 ball(shirt,s*.912,-.077,-1.898,.391,.791,.428,s*.13)
 ball(shirt,s*.977,.12,-2.177,.426,.259,.467,s*.19)
 ball(shirt,s*.978,.14,-2.266,.426,.159,.461,s*.19)
 def collar(u,v):
  x=.302+u*.252-.248*v*(1-u)
  d=.277+.118*v+.059*sin(u*pi)-.216*u
  z=-1.113-u*.136-v*(.572-.36*u)+.036*sin(2*pi*u)
  return pos(s*x,d,z)
 ob=grid(shirt,24,16,collar,s>0)
 mod=ob.modifiers.new('Fold','SOLIDIFY');mod.thickness=.034
 mod=ob.modifiers.new('Edge','BEVEL');mod.width=.014;mod.segments=3
 stroke(shirt,[(s*.337,.249,-1.12),(s*.298,.29,-1.303),(s*.19,.361,-1.52),(s*.041,.365,-1.703)],.041,.45)
 ball(gold,s*.548,.371,-1.594,.093,.015,.017)
 stroke(strap,[(s*.608,-.214,-1.303),(s*.566,.157,-1.469),(s*.538,.29,-1.738),(s*.505,.386,-1.949)],.069,1)
 ball(gold,s*.531,.383,-1.726,.045,.045,.016)
def bib(u,v):
 x=(u-.5)*(1.124+.646*v)
 return pos(x,.401+.106*sin(v*pi)-.214*x*x,-1.777+.267*x*x-1*v)
grid(apron,40,15,bib,True)
for i in [0.023,0.054]:
 stroke(trim,[(p.x,-p.y+.004,p.z) for p in [bib(j/16,i) for j in range(17)]],.003,1)
for i in range(6):
 a=pi*i/5
 stroke(trim,[(r*cos(a),.51,-2.076+r*sin(a)) for r in [.15,.17,.19]],.008,.9)
grid(trim,32,7,lambda u,v:pos(.126*cos(pi*u)*v,.506,-2.075+.126*sin(pi*u)*v),True)
def point_at(o,d):o.rotation_euler=(d-o.location).to_track_quat('-Z','Y').to_euler()
def area(name,x,d,z,power,size,color):
 l=B.data.lights.new(name,'AREA');l.energy=power;l.shape='DISK';l.size=size;l.color=color
 a=B.data.objects.new(name,l);S.collection.objects.link(a);a.location=pos(x,d,z);point_at(a,V((0,0,-.4)))
area('Morning',-3.8,4,3.2,360,4.2,(1,.805,.697))
area('Bounce',3.4,3,.8,130,4.2,(.78,.885,1))
area('Sunset',-2.65,-1.7,2.8,1210,2.3,(1,.489,.199))
area('Hair',2.9,-2,1.8,610,2.45,(1,.66,.392))
area('Counter',-.7,2,-3,37,2.1,(1,.712,.48))
world=B.data.worlds.new('Bay');S.world=world;world.color=(.22,.192,.186)
B.ops.object.camera_add(location=pos(0,8,-.42));cam=B.context.object;S.camera=cam;point_at(cam,V((0,0,-.58)))
cam.data.type='ORTHO';cam.data.ortho_scale=4.04
S.render.engine='CYCLES';S.cycles.samples=12 if res<=400 else 54
S.cycles.use_denoising=False;S.cycles.max_bounces=3;S.cycles.sample_clamp_indirect=2.2;S.cycles.adaptive_threshold=.024
S.render.film_transparent=True;S.render.resolution_x=res;S.render.resolution_y=res*5//4;S.render.resolution_percentage=100
S.render.image_settings.file_format='PNG';S.render.image_settings.color_mode='RGBA'
S.view_settings.view_transform='AgX';S.view_settings.look='AgX - Medium High Contrast'
def render(name):
 S.render.filepath=os.path.join(os.path.dirname(os.path.abspath(__file__)),name+'.png')
 B.ops.render.render(write_still=True)
if res:render('b')
for ob in neutral:ob.hide_render=True
parent=head
happy=expression(True)
parent=None
if res:render('b-smile')
for ob in happy:B.data.objects.remove(ob,do_unlink=True)
for ob in neutral:ob.hide_render=False
B.ops.object.select_all(action='DESELECT')
for ob in S.objects:ob.select_set(ob.type=='CURVE')
B.context.view_layer.objects.active=B.context.selected_objects[0]
B.ops.object.convert(target='MESH')
B.ops.export_scene.gltf(filepath=os.path.abspath(os.path.join(os.path.dirname(__file__),'b.glb')),export_format='GLB',export_cameras=False,export_lights=False,export_yup=True,export_materials='EXPORT')
# Combine static geometry by material. Separate head from torso for gaze motion.
from collections import defaultdict
groups=defaultdict(list)
for ob in list(S.objects):
 if ob.type!='MESH':continue
 B.context.view_layer.objects.active=ob
 for modifier in list(ob.modifiers):
  B.ops.object.modifier_apply(modifier=modifier.name)
 groups[(ob.parent,ob.active_material.name)].append(ob)
for (owner,label),parts in groups.items():
 B.ops.object.select_all(action='DESELECT')
 for ob in parts:ob.select_set(True)
 B.context.view_layer.objects.active=parts[0]
 if len(parts)>1:B.ops.object.join()
 parts[0].name=('Head.' if owner else 'Torso.')+label
B.ops.export_scene.gltf(filepath=os.path.abspath(os.path.join(os.path.dirname(__file__),'b-mobile.glb')),export_format='GLB',export_cameras=False,export_lights=False,export_yup=True,export_materials='EXPORT')
