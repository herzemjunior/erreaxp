# ERREAXP · objeto "hk" — script-fonte gerado por IA (migrado de build.py, v1).
# Gera model.glb (Signature, com pedestal) e monograma.glb a partir de source-logo.webp.
# Dependências: numpy, opencv-python, trimesh, shapely>=2, pillow.  Uso: python source.py
from pathlib import Path
import numpy as np, cv2, trimesh, shapely
from PIL import Image
from shapely.geometry import Polygon
from trimesh.visual.material import PBRMaterial
from trimesh.visual import TextureVisuals
P=Path(__file__).parent
im=np.asarray(Image.open(P/'source-logo.webp').convert('RGBA'))
a=im[:,:,3]; mask=(a>128).astype('uint8'); mask[int(a.shape[0]*.89):]=0
cont,h=cv2.findContours(mask,cv2.RETR_CCOMP,cv2.CHAIN_APPROX_SIMPLE); h=h[0]
ys,xs=np.where(mask); cx=(xs.min()+xs.max())/2; cy=(ys.min()+ys.max())/2; s=.215/(xs.max()-xs.min())
def coords(c):
 q=cv2.approxPolyDP(c,.65,True).reshape(-1,2); return [(float((x-cx)*s),float((cy-y)*s)) for x,y in q]
polys=[]
for i,c in enumerate(cont):
 if h[i,3]!=-1 or cv2.contourArea(c)<10: continue
 holes=[coords(cont[j]) for j in range(len(cont)) if h[j,3]==i and cv2.contourArea(cont[j])>5]
 p=Polygon(coords(c),holes).buffer(0)
 polys.extend([p] if p.geom_type=='Polygon' else list(p.geoms))
rose=PBRMaterial(name='Rose gold',baseColorFactor=[.83,.48,.37,1.],metallicFactor=1.,roughnessFactor=.24)
gold=PBRMaterial(name='Champagne gold',baseColorFactor=[.83,.66,.42,1.],metallicFactor=1.,roughnessFactor=.26)
black=PBRMaterial(name='Polished onyx',baseColorFactor=[.025,.023,.025,1.],metallicFactor=.15,roughnessFactor=.23)
def mat(m,a): m.visual=TextureVisuals(material=a); return m
def extrude(p):
 # cap and bevel band triangulated independently, with matching boundary vertices
 z=.006; b=.00019; inner=p.buffer(-b,join_style=2)
 if inner.is_empty or inner.geom_type!='Polygon' or len(inner.interiors)!=len(p.interiors): inner=p; b=0
 v=[]; f=[]
 def tri(q):
  k=len(v); v.extend(q); f.append([k,k+1,k+2])
 def cap(region,fn):
  for t in shapely.constrained_delaunay_triangles(region).geoms:
   q=list(t.exterior.coords)[:3]; tri([(x,y,fn(x,y)) for x,y in q])
 for sign in [-1,1]:
  cap(inner,lambda x,y:sign*z)
  if b:
   cap(p.difference(inner),lambda x,y:sign*(z-b if p.boundary.distance(shapely.Point(x,y))<b*.05 else z))
 for ring in [p.exterior,*p.interiors]:
  q=list(ring.coords)
  for (x,y),(X,Y) in zip(q,q[1:]):
   d=z-b; tri([(x,y,-d),(X,Y,-d),(X,Y,d)]); tri([(x,y,-d),(X,Y,d),(x,y,d)])
 m=trimesh.Trimesh(v,f,process=True); trimesh.repair.fix_normals(m); return m
parts=[extrude(p) for p in polys if p.area>1e-9]; print('parts',[(len(m.faces),m.is_watertight) for m in parts]); logo=mat(trimesh.util.concatenate(parts),rose)
# GLTF is Y-up, front +Z; logo centered on y=.158
ind=logo.copy(); ind.apply_translation([0,-ind.bounds[0,1],0]); trimesh.Scene(ind).export(P/'monograma.glb')
scene=trimesh.Scene(); logo.apply_translation([0,.158,0]); scene.add_geometry(logo,node_name='HK original')
def add(m,name,material,translation=None):
 if translation is not None:m.apply_translation(translation)
 scene.add_geometry(mat(m,material),node_name=name)
def cyl(radius,height,y,name,material):
 m=trimesh.creation.cylinder(radius=radius,height=height,sections=128);m.apply_transform(trimesh.transformations.rotation_matrix(np.pi/2,[1,0,0]));add(m,name,material,[0,y,0])
cyl(.093,.019,.011,'Onyx pedestal',black);cyl(.094,.002,.002,'Gold base trim',gold);cyl(.016,.006,.024,'Gold mount',gold)
for i,(ax,angle) in enumerate([([0,1,0],0),([0,1,0],1.05),([1,0,0],1.18)]):
 m=trimesh.creation.torus(major_radius=.135,minor_radius=.00155,major_sections=160,minor_sections=16);m.apply_transform(trimesh.transformations.rotation_matrix(angle,ax));add(m,f'Orbit {i+1}',gold,[0,.162,0])
for i,point in enumerate([(0,.297,0),(0,.027,0),(.135,.162,0),(-.135,.162,0)]):add(trimesh.creation.icosphere(subdivisions=3,radius=.004),f'Joint {i+1}',gold,point)
scene.export(P/'model.glb')
for f in P.glob('*.glb'):
 r=trimesh.load(f,force='scene');print(f.name, f.stat().st_size, len(r.geometry),r.bounds, sum(len(m.faces) for m in r.geometry.values()))
