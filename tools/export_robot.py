"""Put a Blender robot into DARKSIDE v4 as the guide.

    pip install bpy
    python tools/export_robot.py robot.blend prototypes/v4-beltline/index.html [output.html]

Splits the model into head, body, arms and wheels so the game can animate them,
then writes the result into the page's #robotData tag. Parts are sorted by object
name in grp(); objects in `skip` are left out. If you rename things in Blender,
those two lists and COLLECTION are what to update.
"""
import bpy,sys,os,re,json,base64
import numpy as np
BLEND,PAGE=sys.argv[1:3]; OUT=sys.argv[3] if len(sys.argv)>3 else PAGE
COLLECTION='Demo 02- Half -man -man -robot'
bpy.ops.wm.open_mainfile(filepath=os.path.abspath(BLEND),use_scripts=False)
dg=bpy.context.evaluated_depsgraph_get()
col=bpy.data.collections[COLLECTION]
skip={*['Cylinder.0%d'%i for i in (18,19,20,21,22,23,24,25,26,27,28)],'Cylinder.016','Cylinder.017','Cube.009','Cube.004','Cylinder.009','Head - Gear - X Rotation .002'}
CX=.53
groups={}
def grp(n,c):
    s='L' if c[0]<CX else 'R'
    if n in('Head - Gear - X Y Rotation.002','Head - Neck -Z Dimesion .003'): return 'wheel'+s
    if n.startswith(('Robot-Head','Head - Camera','Lens','Head -Radio','Sphere')) : return 'head'
    if n.startswith(('Cube.005','Cylinder.004','Cylinder.011','Cube.007')) or n in('Cylinder','Cylinder.001','Cylinder.002','Cylinder.003','Cylinder.010','Cylinder.012','Cylinder.013','Cylinder.015'): return 'arm'+s
    return 'body'
for o in col.objects:
    if o.type!='MESH' or o.name in skip: continue
    e=o.evaluated_get(dg);m=e.to_mesh()
    if not len(m.polygons): continue
    m.calc_loop_triangles();M=o.matrix_world;N=M.to_3x3().inverted_safe().transposed()
    co=np.array([M@v.co for v in m.vertices])
    if co[:,0].min()>2: print('skip far',o.name);continue
    mn,mx=co.min(0),co.max(0)
    print(f'{o.name:42} x[{mn[0]:.2f},{mx[0]:.2f}] y[{mn[1]:.2f},{mx[1]:.2f}] z[{mn[2]:.2f},{mx[2]:.2f}] tris {len(m.loop_triangles)}')
    def colr(mat):
        if not mat: return (.72,.72,.74,.4,.5)
        b=next((n for n in (mat.node_tree.nodes if mat.node_tree else []) if n.type=='BSDF_PRINCIPLED'),None)
        if not b: return (*mat.diffuse_color[:3],0,.5)
        return (*b.inputs['Base Color'].default_value[:3],b.inputs['Metallic'].default_value,b.inputs['Roughness'].default_value)
    mats=[colr(s.material) for s in o.material_slots] or [colr(None)]
    det=M.determinant()<0
    for t in m.loop_triangles:
        P=[co[i] for i in t.vertices]; c=sum(P)/3
        g=groups.setdefault(grp(o.name,c),[])
        nn=[(N@__import__('mathutils').Vector(t.split_normals[k])).normalized() for k in range(3)]
        if det: P=P[::-1];nn=nn[::-1]
        C=mats[min(t.material_index,len(mats)-1)]
        for p,n in zip(P,nn): g.append((p[0]-CX,p[2],-(p[1]+.17),n[0],n[2],-n[1],*C[:3]))
out={}
allz=min(v[1] for g in groups.values() for v in g)
for k,g in groups.items():
    a=np.array(g);a[:,1]-=allz
    mn,mx=a[:,:3].min(0),a[:,:3].max(0)
    piv={'head':[0,mn[1],0],'body':[0,0,0]}.get(k,[(mn[0]+mx[0])/2,(mn[1]+mx[1])/2,(mn[2]+mx[2])/2])
    if k[:3]=='arm': piv=[.33*(-1 if k[-1]=='L' else 1),1.31-allz,0]
    p=np.round((a[:,:3]-piv)*8000).clip(-32767,32767).astype('<i2')
    n=np.round(a[:,3:6]*127).astype('i1');c=np.round(a[:,6:9].clip(0,1)*255).astype('u1')
    b=lambda x:base64.b64encode(x.tobytes()).decode()
    out[k]={'pivot':[round(float(x),3) for x in piv],'p':b(p),'n':b(n),'c':b(c)}
    print(k,'tris',len(a)//3,'pivot',out[k]['pivot'],'min',mn.round(2),'max',mx.round(2))
tag='<script type="application/json" id="robotData">'
page=open(PAGE,encoding='utf-8').read(); a=page.index(tag)+len(tag); b=page.index('</script>',a)
open(OUT,'w',encoding='utf-8').write(page[:a]+json.dumps(out,separators=(',',':'))+page[b:])
print('wrote',OUT)
