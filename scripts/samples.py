"""Görünüm ve test için özgün dişli maketleri. Standart güç aktarım parçası değildir."""
from pathlib import Path
from math import tau,cos,sin
from struct import pack
from zipfile import ZipFile,ZIP_DEFLATED
from xml.etree import ElementTree as ET
dest=Path(__file__).resolve().parents[1]/'assets/model'
dest.mkdir(exist_ok=True,parents=True)
def gear(teeth,R):
    vertices=[];faces=[]
    # Profili dış dişlerden göbek deliğine kadar kapalı halkalar hâlinde ör.
    section=[(.84,.06,0),(.86,.06,.04),(.86,.06,.36),(.84,.06,.40),
             (.76,0,.40),(.72,0,.36),(.72,0,.31),(.67,0,.26),
             (.45,0,.26),(.40,0,.31),(.40,0,.50),(.36,0,.54),
             (.23,0,.54),(.20,0,.51),(.20,0,.03),(.23,0,0)]
    step=[(0,0),(.17,0),(.29,1.95),(.32,2.3),(.68,2.3),(.71,1.95),(.83,0)]
    count=teeth*len(step)
    for i,(radius,adjust,z) in enumerate(section):
        for tooth in range(teeth):
            for f,k in step:
                a=tau*(tooth+f+.52*z)/teeth
                r=R*(radius+adjust*k)
                vertices.append((r*cos(a),r*sin(a),R*z))
        k=(i+1)%len(section)
        for j in range(count):
            n=(j+1)%count
            a,b,c,d=i*count+j,i*count+n,k*count+n,k*count+j
            faces.extend([(a,b,c),(a,c,d)])
    return vertices,faces
meshes=[gear(16,28),gear(10,17.5)]
points,faces=meshes[0]
with (dest/'disli.stl').open('wb') as f:
    f.write(b'Tai_Soft / STL'.ljust(80,b'\0')+pack('<I',len(faces)))
    for tri in faces:
        a,b,c=[points[i] for i in tri]
        x,y,z=(i-j for i,j in zip(b,a))
        u,v,w=(i-j for i,j in zip(c,a))
        n=(y*w-z*v,z*u-x*w,x*v-y*u)
        norm=sum(i*i for i in n)**.5
        f.write(pack('<12fH',*(i/norm for i in n),*a,*b,*c,0))
root=ET.Element('model',{'xmlns':'http://schemas.microsoft.com/3dmanufacturing/core/2015/02','unit':'millimeter','xml:lang':'tr-TR'})
resources=ET.SubElement(root,'resources')
build=ET.SubElement(root,'build')
for num,(points,faces) in enumerate(meshes,1):
    obj=ET.SubElement(resources,'object',id=str(num),type='model',name=('Büyük dişli','Küçük dişli')[num-1])
    mesh=ET.SubElement(obj,'mesh')
    vs=ET.SubElement(mesh,'vertices')
    for p in points:ET.SubElement(vs,'vertex',**{k:str(round(v,6)) for k,v in zip('xyz',p)})
    ts=ET.SubElement(mesh,'triangles')
    for tri in faces:ET.SubElement(ts,'triangle',v1=str(tri[0]),v2=str(tri[1]),v3=str(tri[2]))
    dx,dy=((28,28),(73,44))[num-1]
    ET.SubElement(build,'item',objectid=str(num),transform=f'1 0 0 0 1 0 0 0 1 {dx} {dy} 0')
with ZipFile(dest/'disli-seti.3mf','w',ZIP_DEFLATED) as z:
    z.writestr('[Content_Types].xml','<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>')
    z.writestr('_rels/.rels','<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="r1" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>')
    z.writestr('3D/3dmodel.model',ET.tostring(root,encoding='utf-8',xml_declaration=True))

