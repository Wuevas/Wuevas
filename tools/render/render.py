# Makes the finished pictures of the fryer demo in Blender: python render.py <view> <width> <height> <samples> <out.png> <exposure>
import bpy,sys,json,base64,math,random,time,io
import numpy as np
from mathutils import Matrix,Vector
a=sys.argv; key=a[1]; W,H=int(a[2]),int(a[3]); spp=int(a[4]); out=a[5]; wide=W>H*.95
import gzip,os
H0=os.path.dirname(os.path.abspath(__file__)); _A=json.load(gzip.open(H0+'/scene.json.gz')); D=_A['V'][key]; D['G']={int(k):v for k,v in _A['G'].items()}
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene; col=sc.collection
Y2Z=Matrix(((1,0,0,0),(0,0,-1,0),(0,1,0,0),(0,0,0,1)))
def lin(h):
    c=[int(h[i:i+2],16)/255 for i in(0,2,4)]; return [x/12.92 if x<=.04045 else((x+.055)/1.055)**2.4 for x in c]+[1]
def mat(name):
    m=bpy.data.materials.new(name); m.use_nodes=True; n=m.node_tree.nodes; return m,n,m.node_tree.links,n['Principled BSDF']
def N(n,t,**k):
    x=n.new(t)
    for a,b in k.items(): setattr(x,a,b)
    return x
def steel(c,rough=.27):
    m,n,l,b=mat('steel'); b.inputs['Metallic'].default_value=1
    g=N(n,'ShaderNodeNewGeometry'); oi=N(n,'ShaderNodeObjectInfo'); tc=N(n,'ShaderNodeTexCoord')
    # brushed grain: noise pulled long along x/y (horizontal), object space in world units
    mp=N(n,'ShaderNodeMapping'); mp.inputs['Scale'].default_value=(3.0,3.0,260); l.new(g.outputs['Position'],mp.inputs['Vector'])
    gr=N(n,'ShaderNodeTexNoise'); gr.inputs['Scale'].default_value=1; gr.inputs['Detail'].default_value=5; gr.inputs['Roughness'].default_value=.65; l.new(mp.outputs[0],gr.inputs['Vector'])
    sm=N(n,'ShaderNodeTexNoise'); sm.inputs['Scale'].default_value=1.7; sm.inputs['Detail'].default_value=7; sm.inputs['Roughness'].default_value=.62; sm.inputs['Distortion'].default_value=.6; l.new(g.outputs['Position'],sm.inputs['Vector'])
    r1=N(n,'ShaderNodeMapRange'); r1.inputs['From Min'].default_value=.3; r1.inputs['From Max'].default_value=.7; r1.inputs['To Min'].default_value=rough-.07; r1.inputs['To Max'].default_value=rough+.09; l.new(gr.outputs['Fac'],r1.inputs['Value'])
    r2=N(n,'ShaderNodeMapRange'); r2.inputs['From Min'].default_value=.48; r2.inputs['From Max'].default_value=.75; r2.inputs['To Min'].default_value=0; r2.inputs['To Max'].default_value=.13; l.new(sm.outputs['Fac'],r2.inputs['Value'])
    ad=N(n,'ShaderNodeMath',operation='ADD'); l.new(r1.outputs[0],ad.inputs[0]); l.new(r2.outputs[0],ad.inputs[1]); l.new(ad.outputs[0],b.inputs['Roughness'])
    bp=N(n,'ShaderNodeBump'); bp.inputs['Strength'].default_value=.045; bp.inputs['Distance'].default_value=.01; l.new(gr.outputs['Fac'],bp.inputs['Height'])
    # large soft waves: thin sheet metal is never perfectly flat
    wv=N(n,'ShaderNodeTexNoise'); wv.inputs['Scale'].default_value=.75; wv.inputs['Detail'].default_value=0; l.new(g.outputs['Position'],wv.inputs['Vector'])
    b2=N(n,'ShaderNodeBump'); b2.inputs['Strength'].default_value=.16; b2.inputs['Distance'].default_value=.05; l.new(wv.outputs['Fac'],b2.inputs['Height']); l.new(b2.outputs[0],bp.inputs['Normal']); l.new(bp.outputs[0],b.inputs['Normal'])
    b.inputs['Anisotropic'].default_value=.55; b.inputs['Anisotropic Rotation'].default_value=.0
    cr=N(n,'ShaderNodeVectorMath',operation='CROSS_PRODUCT'); cr.inputs[0].default_value=(.02,.03,1); l.new(g.outputs['True Normal'],cr.inputs[1]); nz=N(n,'ShaderNodeVectorMath',operation='NORMALIZE'); l.new(cr.outputs[0],nz.inputs[0]); l.new(nz.outputs[0],b.inputs['Tangent'])
    k=sum(c[:3])/3; b.inputs['Base Color'].default_value=(.60*min(1,k/.66),.60*min(1,k/.66),.595*min(1,k/.66),1)
    return m
def simple(c,metal,rough,coat=0):
    m,n,l,b=mat('m'); b.inputs['Base Color'].default_value=c; b.inputs['Metallic'].default_value=metal; b.inputs['Roughness'].default_value=rough; b.inputs['Coat Weight'].default_value=coat; b.inputs['Coat Roughness'].default_value=.08
    g=N(n,'ShaderNodeNewGeometry'); t=N(n,'ShaderNodeTexNoise'); t.inputs['Scale'].default_value=5; t.inputs['Detail'].default_value=6; l.new(g.outputs['Position'],t.inputs['Vector'])
    r=N(n,'ShaderNodeMapRange'); r.inputs['To Min'].default_value=max(.03,rough-.1); r.inputs['To Max'].default_value=min(1,rough+.12); l.new(t.outputs['Fac'],r.inputs['Value']); l.new(r.outputs[0],b.inputs['Roughness']); return m
def oilm():
    m,n,l,b=mat('oil'); b.inputs['Base Color'].default_value=(1,.80,.42,1); b.inputs['Roughness'].default_value=.0; b.inputs['Transmission Weight'].default_value=1; b.inputs['IOR'].default_value=1.46
    va=N(n,'ShaderNodeVolumeAbsorption'); va.inputs['Color'].default_value=(1,.66,.16,1); va.inputs['Density'].default_value=.55; em=N(n,'ShaderNodeEmission'); em.inputs[0].default_value=(1,.42,.05,1); em.inputs[1].default_value=.17; av=N(n,'ShaderNodeAddShader'); l.new(va.outputs[0],av.inputs[0]); l.new(em.outputs[0],av.inputs[1]); l.new(av.outputs[0],n['Material Output'].inputs['Volume'])
    g=N(n,'ShaderNodeNewGeometry'); t=N(n,'ShaderNodeTexNoise'); t.inputs['Scale'].default_value=3.2; l.new(g.outputs['Position'],t.inputs['Vector']); bp=N(n,'ShaderNodeBump'); bp.inputs['Strength'].default_value=.12; bp.inputs['Distance'].default_value=.02; l.new(t.outputs['Fac'],bp.inputs['Height']); l.new(bp.outputs[0],b.inputs['Normal']); return m
def image(url,alpha,emit):
    raw=base64.b64decode(url.split(',')[1]); p=f'/tmp/t{abs(hash(url))%10**8}.png'; open(p,'wb').write(raw); im=bpy.data.images.load(p); m,n,l,b=mat('img'); t=N(n,'ShaderNodeTexImage'); t.image=im; l.new(t.outputs['Color'],b.inputs['Base Color']); b.inputs['Roughness'].default_value=.45
    if alpha: l.new(t.outputs['Alpha'],b.inputs['Alpha'])
    return m
def emit(c,s):
    m=bpy.data.materials.new('e'); m.use_nodes=True; n=m.node_tree.nodes; n.clear(); e=n.new('ShaderNodeEmission'); e.inputs[0].default_value=c; e.inputs[1].default_value=s; o=n.new('ShaderNodeOutputMaterial'); m.node_tree.links.new(e.outputs[0],o.inputs[0]); return m
cache={}; OIL=oilm()
def conv(u,M):
    c=lin(M['c']); k=json.dumps([M[x] for x in('c','m','r','o','tr','steel','basic','fl','lamp')]+[bool(M['img'])and hash(M['img'])])
    if k in cache: return cache[k]
    h=M['c']
    if M['fl']: r=emit((.05,.22,1,1),3.2) 
    elif M['lamp']: r=emit((1,.16,.03,1),5) if D['on'] else simple((.05,.006,.004,1),0,.25,.4)
    elif M['img'] and not M['steel']: r=image(M['img'],M['basic'],0)
    elif h in('d58a12',): r=OIL
    elif M['steel'] or h=='b9c0bf': r=steel(lin('d6dada') if h=='b9c0bf' else c)
    elif h=='c22a1c': r=simple((.50,.018,.012,1),0,.3,.6)
    elif h in('2a2f2e','1f2423'): r=simple((.012,.013,.013,1),0,.42,.1)
    elif h=='8f9696': r=simple((.55,.55,.55,1),1,.22)
    elif h=='c9cfce': r=simple((.66,.66,.65,1),1,.16)
    elif h=='e9b949': r=simple((.80,.46,.10,1),0,.5)
    elif M['m']>.7: r=simple(c,1,max(.2,M['r']-.08))
    else: r=simple(c,M['m'],M['r'],.2)
    cache[k]=r; return r
meshes={}
def mesh(u,mm):
    k=(u,mm.name)
    if k in meshes: return meshes[k]
    g=D['G'][u]; P=np.frombuffer(base64.b64decode(g['p']),'f4').reshape(-1,3); I=np.frombuffer(base64.b64decode(g['i']),'u4').reshape(-1,3)
    me=bpy.data.meshes.new('g'); me.from_pydata(P.tolist(),[],I.tolist()); 
    if g['u']:
        U=np.frombuffer(base64.b64decode(g['u']),'f4').reshape(-1,2); uv=me.uv_layers.new(); uv.data.foreach_set('uv',U[I.reshape(-1)].reshape(-1))
    import bmesh
    b=bmesh.new(); b.from_mesh(me); bmesh.ops.remove_doubles(b,verts=b.verts,dist=1e-5); bmesh.ops.recalc_face_normals(b,faces=b.faces); b.to_mesh(me); b.free()
    for p in me.polygons: p.use_smooth=True
    me.set_sharp_from_angle(angle=math.radians(32)); me.materials.append(mm); meshes[k]=me; return me
for u,mu,e in D['O']:
    M=D['M'][mu]
    if M['o']<.1: continue
    if M['c']=='ffffff' and D['G'][u]['t']=='PlaneGeometry' and M['tr'] and not M['basic']: continue   # old floor
    mw=Matrix([[e[c*4+r] for c in range(4)] for r in range(4)])
    o=bpy.data.objects.new('o',mesh(u,conv(mu,M))); o.matrix_world=Y2Z@mw; col.objects.link(o)
    if D['G'][u]['t']=='BoxGeometry' and not M['img'] and M['c']!='d58a12':
        s=mw.to_scale(); bv=o.modifiers.new('b','BEVEL'); bv.width=.004; bv.segments=2; bv.limit_method='ANGLE'
# ---- the kitchen
import bmesh
def box(x0,x1,y0,y1,z0,z1,m,bev=.0):
    me=bpy.data.meshes.new('b'); b=bmesh.new(); bmesh.ops.create_cube(b,size=1); bmesh.ops.scale(b,vec=(x1-x0,y1-y0,z1-z0),verts=b.verts); b.to_mesh(me); b.free(); me.materials.append(m); o=bpy.data.objects.new('b',me); o.location=((x0+x1)/2,(y0+y1)/2,(z0+z1)/2); col.objects.link(o)
    if bev: v=o.modifiers.new('b','BEVEL'); v.width=bev; v.segments=2
    return o
def tilem(base,var,rough,bump):
    m,n,l,b=mat('tile'); oi=N(n,'ShaderNodeObjectInfo'); g=N(n,'ShaderNodeNewGeometry'); t=N(n,'ShaderNodeTexNoise'); t.inputs['Scale'].default_value=2.2; t.inputs['Detail'].default_value=8; l.new(g.outputs['Position'],t.inputs['Vector'])
    hs=N(n,'ShaderNodeHueSaturation'); hs.inputs['Color'].default_value=base; mr=N(n,'ShaderNodeMapRange'); mr.inputs['To Min'].default_value=1-var; mr.inputs['To Max'].default_value=1+var; l.new(oi.outputs['Random'],mr.inputs['Value'])
    mu=N(n,'ShaderNodeMath',operation='MULTIPLY'); m2=N(n,'ShaderNodeMapRange'); m2.inputs['From Min'].default_value=.3; m2.inputs['From Max'].default_value=.7; m2.inputs['To Min'].default_value=.82; m2.inputs['To Max'].default_value=1.12; l.new(t.outputs['Fac'],m2.inputs['Value']); l.new(mr.outputs[0],mu.inputs[0]); l.new(m2.outputs[0],mu.inputs[1]); l.new(mu.outputs[0],hs.inputs['Value']); l.new(hs.outputs[0],b.inputs['Base Color'])
    r=N(n,'ShaderNodeMapRange'); r.inputs['From Min'].default_value=.3; r.inputs['From Max'].default_value=.7; r.inputs['To Min'].default_value=rough-.1; r.inputs['To Max'].default_value=rough+.16; l.new(t.outputs['Fac'],r.inputs['Value']); l.new(r.outputs[0],b.inputs['Roughness'])
    f=N(n,'ShaderNodeTexNoise'); f.inputs['Scale'].default_value=60; l.new(g.outputs['Position'],f.inputs['Vector']); bp=N(n,'ShaderNodeBump'); bp.inputs['Strength'].default_value=bump; bp.inputs['Distance'].default_value=.01; l.new(f.outputs['Fac'],bp.inputs['Height']); l.new(bp.outputs[0],b.inputs['Normal']); return m
random.seed(4)
back=key=='gas'; fry=key=='fry'
fm=tilem((.235,.062,.035,1),.22,.34,.12); grout=simple((.045,.035,.03,1),0,.85); box(-40,26,-24,14,-.3,-.022,grout)
me=bpy.data.meshes.new('tile'); b=bmesh.new(); bmesh.ops.create_cube(b,size=1); bmesh.ops.scale(b,vec=(.572,.572,.06),verts=b.verts); bmesh.ops.bevel(b,geom=b.edges[:],offset=.012,segments=2,affect='EDGES'); b.to_mesh(me); b.free(); me.materials.append(fm)
for i in range((-60 if back else -30),36):
    for j in range(-30,(16 if back else 5)):
        o=bpy.data.objects.new('t',me); o.location=(i*.6+.3,j*.6+.3,-.03+random.uniform(-.0025,.0025)); o.rotation_euler=(random.uniform(-.003,.003),random.uniform(-.003,.003),0); col.objects.link(o)
if not back:
    wy=2.9   # behind the machine (three z=-2.9)
    wm=tilem((.50,.53,.50,1),.05,.13,.015); g2=simple((.42,.41,.39,1),0,.9); box(-16,16,wy+.03,wy+.4,-.1,12,g2)
    mw=bpy.data.meshes.new('wt'); b=bmesh.new(); bmesh.ops.create_cube(b,size=1); bmesh.ops.scale(b,vec=(.585,.06,.285),verts=b.verts); bmesh.ops.bevel(b,geom=b.edges[:],offset=.014,segments=3,affect='EDGES'); b.to_mesh(mw); b.free(); mw.materials.append(wm)
    for r in range(2,40):
        for i in range(-22,23):
            o=bpy.data.objects.new('w',mw); o.location=(i*.6+(.3 if r%2 else 0),wy,r*.3+.15); o.rotation_euler=(random.uniform(-.006,.006),0,random.uniform(-.006,.006)); col.objects.link(o)
    box(-16,16,wy-.06,wy+.05,0,.6,fm,.03)
    st=steel(lin('d6dada'),.3)
    # hood lip and a work table to the left
    box(-5.5,7.5,-1.3,wy,7.6,8.6,st,.03); 
    box(-6.2,-2.15,-1.1,wy-.1,3.42,3.56,st,.03); box(-6.2,-2.15,wy-.16,wy-.1,3.5,4.1,st,.02); box(-6.1,-2.25,-.95,wy-.2,1.0,1.06,st,.015)
    for x in(-2.35,-6.0):
        for y in(-.95,wy-.35):
            bpy.ops.mesh.primitive_cylinder_add(radius=.075,depth=3.4,location=(x,y,1.72)); bpy.context.object.data.materials.append(st); bpy.ops.object.shade_smooth()
    bk=simple((.62,.60,.55,1),0,.35,.3); wh=simple((.75,.74,.70,1),0,.25,.5)
    for k in range(4): # stacked plates
        for j in range(3+k*2%5):
            bpy.ops.mesh.primitive_cylinder_add(radius=.42,depth=.035,location=(-5.4+k*.95,1.7,3.6+j*.055),vertices=64); ob=bpy.context.object; ob.data.materials.append(wh); v=ob.modifiers.new('b','BEVEL'); v.width=.012; v.segments=3; bpy.ops.object.shade_smooth()
if back:
    wm=tilem((.50,.53,.50,1),.05,.13,.015); g2=simple((.42,.41,.39,1),0,.9); wy=-9; box(-40,24,wy-.4,wy-.03,-.1,14,g2)
    mw=bpy.data.meshes.new('wt'); b=bmesh.new(); bmesh.ops.create_cube(b,size=1); bmesh.ops.scale(b,vec=(.585,.06,.285),verts=b.verts); bmesh.ops.bevel(b,geom=b.edges[:],offset=.014,segments=3,affect='EDGES'); b.to_mesh(mw); b.free(); mw.materials.append(wm)
    for r in range(2,44):
        for i in range(-62,34):
            o=bpy.data.objects.new('w',mw); o.location=(i*.6+(.3 if r%2 else 0),wy,r*.3+.15); col.objects.link(o)
    box(-40,24,wy-.05,wy+.06,0,.6,fm,.03)
if fry:
    bm_,n,l,b=mat('bub'); b.inputs['Base Color'].default_value=(1,.86,.5,1); b.inputs['Transmission Weight'].default_value=.75; b.inputs['Roughness'].default_value=.05; b.inputs['IOR'].default_value=1.2; b.inputs['Emission Color'].default_value=(1,.62,.2,1); b.inputs['Emission Strength'].default_value=.12
    bpy.ops.mesh.primitive_uv_sphere_add(segments=16,ring_count=10,radius=1,location=(0,0,-50)); bs=bpy.context.object.data; bs.materials.append(bm_); bpy.ops.object.shade_smooth()
    for i in range(900):
        top=i<620; rr=random.uniform(.010,.034)*(1 if top else .6); o=bpy.data.objects.new('b',bs); o.scale=(rr,rr,rr); o.location=(random.uniform(-.56,.56),-random.uniform(-.74,.94),3.30+random.uniform(-.006,.012) if top else random.uniform(2.95,3.28)); col.objects.link(o)
# lights
def area(loc,tgt,sx,sy,p,c=(1,1,1),cam=False):
    l=bpy.data.lights.new('a','AREA'); l.shape='RECTANGLE'; l.size=sx; l.size_y=sy; l.energy=p; l.color=c; o=bpy.data.objects.new('a',l); o.location=loc; o.rotation_euler=(Vector(tgt)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); o.visible_camera=cam; col.objects.link(o); return o
area((-4.5,-7.5,9.5),(0,0,2.2),5,3.2,1000,(1,.93,.84))      # key, upper left front
area((8.5,-4.5,5.5),(0,0,2),1.6,7,520,(.84,.92,1))         # cool strip on the right: bright edge on the steel
area((-8,-1,4),(0,0,2),1.1,7,160,(1,.97,.93))
area((1,.6,7.5),(1,.6,0),6,1.2,300,(1,.93,.82),True)       # hood lamp
area((1.5,-15 if not back else -8.5,4.5),(0,0,2),13,7,620,(1,.985,.96))
if key in('oil','fill','work','fry','line','lift','apart'): area((0,-.1,5.9 if key!='apart' else 7.2),(0,0,3),1.6,1.6,45,(1,.95,.86))
if key in('oil','fill','work','fry','pan','drain'): area((1.9,-.4,1.9),(0,0,2.2),.8,1.6,26,(1,.96,.9))
if True:
    ym=simple((.75,.50,.03,1),0,.38,.2); cu=bpy.data.curves.new('h','CURVE'); cu.dimensions='3D'; cu.bevel_depth=.056; cu.bevel_resolution=6; sp=cu.splines.new('NURBS'); pts=[(1.08,2.33,.22),(1.15,2.2,.09),(1.32,2.05,.06),(1.6,2.15,.08),(1.75,2.4,.35),(1.75,2.6,.85),(1.75,2.72,1.2)]; sp.points.add(len(pts)-1)
    for q,pn in zip(sp.points,pts): q.co=(*pn,1)
    sp.use_endpoint_u=True; sp.order_u=4; cu.materials.append(ym); col.objects.link(bpy.data.objects.new('h',cu))
    br=simple((.62,.40,.13,1),1,.25)
    if back: bpy.data.objects.remove(bpy.data.objects['h'],do_unlink=True); cu.splines.clear(); sp=cu.splines.new('NURBS'); pts=[(1.08,2.33,.22),(1.15,2.2,.09),(1.5,2.0,.06),(2.4,1.7,.06),(4.5,1.9,.06),(7,1.2,.06)]; sp.points.add(5); [setattr(q,'co',(*pn,1)) for q,pn in zip(sp.points,pts)]; sp.use_endpoint_u=True; sp.order_u=4; col.objects.link(bpy.data.objects.new('h2',cu))
    for z0,rr,hh in() if back else ((1.3,.085,.2),(1.5,.06,.25)):
        bpy.ops.mesh.primitive_cylinder_add(radius=rr,depth=hh,location=(1.75,2.72,z0)); bpy.context.object.data.materials.append(br); bpy.ops.object.shade_smooth()
    if not back: bpy.ops.mesh.primitive_cylinder_add(radius=.05,depth=7,location=(1.75,2.72,5.1)); bpy.context.object.data.materials.append(simple((.03,.03,.03,1),.3,.4)); bpy.ops.object.shade_smooth()
    if not back: box(1.71,1.79,2.5,2.62,1.36,1.6,simple((.50,.018,.012,1),0,.3,.6),.01)
if back: area((-3.5,9,8),(0,0,2),5,4,1100,(1,.94,.86)); area((7,6,4),(0,0,2),1.5,6,350,(.86,.93,1))
w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; nt=w.node_tree; bg=nt.nodes['Background']; bg.inputs[1].default_value=.2; bg.inputs[0].default_value=(.75,.8,.85,1)
# camera as on the page
t,c=[Vector(v) for v in D['view']]; asp=W/H; f=1.08 if wide else max(1,1.02/asp)*(1.05 if key in('near','apart') else .94)
t=Y2Z@t; c=Y2Z@c; c=t+(c-t)*f
cd=bpy.data.cameras.new('c'); cd.sensor_fit='VERTICAL'; cd.sensor_height=24; cd.angle_y=math.radians(28); 
cd.shift_x=(W/H)*(.5-.368) if wide else 0; cd.shift_y=.03
co=bpy.data.objects.new('c',cd); co.location=c; co.rotation_euler=(t-c).to_track_quat('-Z','Y').to_euler(); col.objects.link(co); sc.camera=co
cd.dof.use_dof=True; cd.dof.focus_distance=(t-c).length-1.1; cd.dof.aperture_fstop=.55
sc.render.engine='CYCLES'; cy=sc.cycles; cy.samples=spp; cy.use_adaptive_sampling=True; cy.adaptive_threshold=.02; cy.use_denoising=True; cy.denoiser='OPENIMAGEDENOISE'; cy.max_bounces=10; cy.transparent_max_bounces=8; cy.caustics_reflective=False; cy.caustics_refractive=False; cy.sample_clamp_indirect=6
sc.render.resolution_x=W; sc.render.resolution_y=H; sc.view_settings.view_transform='AgX'; sc.view_settings.look='AgX - Medium High Contrast'; sc.view_settings.exposure=float(a[6]) if len(a)>6 else 0
sc.render.image_settings.file_format='PNG'; sc.render.filepath=out
T=time.time(); bpy.ops.render.render(write_still=True); print('DONE',key,round(time.time()-T),'s')
