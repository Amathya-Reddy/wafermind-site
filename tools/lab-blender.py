"""Rebuild the Layer Lab meshes with Blender 4.3.
From the repository root run blender -b -t 2 --python-exit-code 1 -P tools/lab-blender.py
Append -- /path/to/file.blend to save an editable copy of the parts as well.
The silicon patterns are generated separately in the browser from the GDSII.
"""
import base64
import json
import struct
import sys
from math import cos, sin, pi
from pathlib import Path

import bpy
import bmesh

bpy.ops.wm.read_factory_settings(use_empty=True)
# RGB and reflectivity in the lab renderer. A negative value indicates an
# unlit indicator. All mechanical dimensions here are illustrative model units.
palette = {
    'graphite': (0x233549, .48), 'carbon': (0x0d1827, .28),
    'titanium': (0x667f96, .74), 'silver': (0xb1c6d4, .76),
    'copper': (0xd88447, .62), 'brass': (0xf7c783, .69),
    'ceramic': (0xc2d2dc, .22), 'gasket': (0x101e2b, .09),
    'lit': (0x57e4d9, -1), 'blue': (0x3278ac, .42),
    'powder': (0xeff2ef, .18), 'lcd': (0x132a47, .43),
    'ochre': (0xa25011, .54), 'stop': (0xe73723,.19),
    'fluorescent': (0xf4ffff,-1),
    'amber': (0xffad3b, -1), 'glass': (0x76beff, -2),
}
materials = {}
for name, (rgb, gloss) in palette.items():
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = [((rgb >> n & 255) / 255) ** 2.2 for n in (16, 8, 0)] + [1]
    mat.metallic = max(0, gloss)
    mat.roughness = 1 - max(0, gloss)
    materials[name] = mat

# Build each assembly at its attachment origin in an independent collection.
groups = {}
def group(name):
    global collection
    collection = bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(collection)
    groups[name] = collection

def part(name, bm, mat, bevel=0, segments=1):
    if bevel:
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bevel,
                        segments=segments, affect='EDGES', clamp_overlap=True)
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    mesh.materials.append(materials[mat])
    obj = bpy.data.objects.new(name, mesh)
    collection.objects.link(obj)
    return obj

# Web coordinates are right handed, Y up, positive Z towards the operator.
def block(name, mat, x, y, z, w, h, d, bevel=0, cut=0, segments=1):
    a, b = w / 2, d / 2
    c = cut
    path = [(-a+c,-b), (a-c,-b), (a,-b+c), (a,b-c),
            (a-c,b), (-a+c,b), (-a,b-c), (-a,-b+c)]
    if not c:
        path = path[::2]
    bm = bmesh.new()
    face = bm.faces.new([bm.verts.new((u, v, -h/2)) for u, v in path])
    out = bmesh.ops.extrude_face_region(bm, geom=[face])
    bmesh.ops.translate(bm, verts=[v for v in out['geom'] if isinstance(v, bmesh.types.BMVert)],
                        vec=(0, 0, h))
    obj = part(name, bm, mat, bevel, segments)
    obj.location = x, -z, y
    return obj

def turn(name, mat, profile, n=24, half=False):
    """Revolve a closed radial profile. Section the vessel at the front."""
    bm = bmesh.new()
    rings = []
    for j in range(n + int(half)):
        a = (pi if half else 2*pi)*j/n
        rings.append([bm.verts.new((r*cos(a), r*sin(a), h)) for r, h in profile])
    for j in range(n):
        l, r = rings[j], rings[(j+1) % len(rings)]
        for k in range(len(l)):
            bm.faces.new([l[k-1], r[k-1], r[k], l[k]])
    if half:
        for j in (0, -1):
            face = bm.faces.new(rings[j])
            face.normal_update()
            bmesh.ops.triangulate(bm, faces=[face], ngon_method="EAR_CLIP")
    return part(name, bm, mat)

def band(name, mat, outer, inner, top, bottom, n=24, half=False):
    return turn(name, mat, [(inner,bottom), (outer,bottom), (outer,top), (inner,top)], n, half)

group('stage')
block('Machined underside', 'carbon', 0,-.57,0, 10.92,.28,7.38,.055,.46)
block('Lower shoe', 'titanium', 0,-.435,0, 11.28,.17,7.67,.038,.49)
block('Optical isolation', 'gasket', 0,-.302,0, 11.17,.13,7.58,.014,.47)
block('Light guide', 'lit', 0,-.259,0, 11.19,.045,7.6,0,.47)
block('Upper shoe', 'graphite', 0,-.098,0, 11.42,.268,7.83,.042,.52,2)
block('Kinematic mount', 'silver', 0,.04,0, 11.26,.096,7.68,.021,.48)
block('Vacuum plate', 'carbon', 0,.109,0, 10.27,.082,6.67,.013,.106)
for s in (-1,1):
    block('Datum strip','graphite',0,.097,3.56*s,9.42,.038,.397,0,.075)
    block('Longitudinal slide','graphite',s*5.36,.13,0,.495,.132,5.22,.022,.065)
    block('Travel groove','carbon',s*5.36,.201,0,.246,.018,4.8)
    block('Rail','copper',s*5.36,.215,0,.082,.04,4.74)
    block('Centre detent','silver',s*5.36,.236,0,.515,.12,.65,.034,.05)
    block('Index','lit',s*5.36,.3,0,.32,.012,.07)
    block('Interface','carbon',0,-.115,s*3.915,2.5,.175,.025,0,.01)
    for k in range(5):
        block('Contact pad','brass',.425*(k-2),-.106,s*3.934,.24,.074,.02)

group('clamp')
block('Lock base','carbon',0,.16,0,.66,.14,.89,.032,.115)
block('Spring clip','copper',0,.292,0,.58,.171,.786,.038,.1,2)
block('Shoulder','brass',0,.217,-.46,.32,.15,.296,.021,.03)
band('Shoulder washer','graphite',.21,.102,.412,.368,12)
band('Socket head','silver',.156,.077,.461,.403,6)
band('Socket recess','carbon',.082,.005,.418,.396,6)

group('reticle')
for s in (-1,1):
    block('Mask holder','titanium',0,0,s*3.355,10.54,.178,.25,.032,.074)
    block('Gasket','carbon',0,.096,s*3.355,9.1,.025,.15)
    block('Edge light','lit',0,.11,s*3.355,6.85,.015,.024)
    block('Mask holder','titanium',s*5.148,0,0,.239,.18,6.59,.028,.046)
    block('Gasket','carbon',s*5.15,.103,0,.152,.032,5.19)
    for d in (-1,1):
        block('Registration corner','brass',d*5.13,.045,s*3.319,.392,.243,.436,.036,.067)
        block('Registration dot','carbon',d*5.13,.171,s*3.319,.207,.016,.207,0,.069)

group('table')
block('Optical bench','graphite',0,-.325,0,10.95,.41,10.95,.07,.68)
block('Insulator','lit',0,-.111,0,10.71,.061,10.71,0,.58)
block('Die socket','titanium',0,-.023,0,10.81,.136,10.81,.03,.608)
block('Vacuum chuck','carbon',0,.077,0,10.22,.1,10.22,.02,.108)
for s in (-1,1):
    block('Brass rule','copper',s*5.214,.06,0,.15,.05,8.35)
    block('Brass rule','copper',0,.06,s*5.214,8.35,.05,.15)

# The cutaway is open towards +Z, preserving the process and wafer sightline.
group('chamber')
turn('Vacuum wall','titanium',[(1.982,1.064),(2.24,1.064),(2.24,1.28),(2.173,1.35),
    (2.173,3.51),(2.24,3.58),(2.24,3.86),(1.982,3.86)],20,True)
band('Liner','graphite',1.991,1.944,3.641,1.271,20,True)
for y in (1.33,3.48):
    band('Copper circuit','copper',2.263,2.137,y+.096,y,20,True)
    band('Seal','carbon',2.212,2.12,y+.156,y+.1,20,True)
band('Cooling jacket','silver',2.204,2.164,2.94,1.975,20,True)
band('Inlet manifold','blue',2.262,2.15,2.52,2.34,20,True)

group('bowl')
turn('Splash guard','silver',[(2.012,.93),(2.26,.93),(2.26,1.31),(2.32,1.36),
    (2.32,1.62),(2.115,2.016),(1.955,2.016),(2.132,1.542),(2.132,1.321),(2.012,1.163)],20,True)
band('Drain','blue',2.302,2.191,1.227,1.08,20,True)

group('lens')
turn('Objective barrel','silver',[(.203,1.941),(.24,1.941),(.365,2.184),(.386,2.24),
     (.386,2.76),(.455,2.81),(.455,2.984),(.203,2.984)],24)
band('Focus collar','graphite',.418,.341,2.648,2.331)
band('Objective band','brass',.399,.358,2.319,2.2)
band('Aperture','carbon',.254,.121,2.011,1.898)
band('Coating','glass',.188,.006,1.95,1.927,16)

group('optic')
turn('Lens cell','titanium',[(.658,-.072),(.914,-.072),(.978,-.021),(.978,.054),(.933,.095),(.658,.095)],24)
band('Spacer','carbon',.894,.741,-.07,-.14)
band('Index band','brass',.983,.952,.034,.002)
turn('Convex lens','glass',[(.006,-.25),(.43,-.228),(.753,-.13),(.753,-.052),(.006,.038)],20)

group('fork')
for s in (-1,1):
    block('Ceramic blade','ceramic',s*.511,0,.582,.196,.082,2.93,.013,.063)
    block('Vacuum groove','titanium',s*.511,.042,.601,.071,.008,2.47,0,.021)
    for z in (-.603,.953):
        block('Vacuum land','carbon',s*.511,.05,z,.174,.025,.174,0,.047)
block('Wrist crossbar','titanium',0,-.037,2.04,1.39,.171,.393,.032,.108)
block('Fork centre','graphite',0,-.05,1.924,.679,.107,.501,.02,.087)
block('Sensor','lit',0,.01,1.763,.303,.021,.07)

group('cassette')
block('Pod base','graphite',0,-1.602,0,3.65,.205,3.78,.045,.308)
block('Pod roof','copper',0,1.607,0,3.65,.204,3.78,.048,.312,2)
block('Reinforcement','brass',0,1.721,0,3.24,.076,3.42,.021,.5)
block('Lift pad','carbon',0,1.812,0,1.07,.189,.98,.036,.102)
block('Handling flange','silver',0,1.951,0,1.451,.138,1.29,.032,.123)
for s in (-1,1):
    block('Side grip','graphite',s*1.73,-.675,0,.23,.78,1.83,.028,.057)
    block('Grab rail','brass',s*1.87,-.543,0,.067,.141,1.61,.012)
    for z in (-1,1):
        block('Corner protector','copper',s*1.672,0,z*1.677,.207,3.17,.21,.022,.035)

group('spindle')
turn('Drive hub','silver',[(.105,.935),(.413,.935),(.577,1.069),(.577,1.24),(.425,1.318),
    (.425,1.393),(.86,1.425),(.86,1.494),(.105,1.494)],20)
band('Motor seal','graphite',.592,.514,1.198,1.121,20)

group('flange')
turn('Coupling','silver',[(.767,-.157),(.905,-.157),(1,-.083),(1,.083),(.905,.157),(.767,.157)],16)
band('Insulating ring','carbon',1.02,.976,.045,-.045,16)

# Movie hardware. Moving parts have separate origins for their actuators.
group('servo')
turn('Anodized servo case','titanium',[(.097,-.232),(.29,-.232),(.354,-.17),
    (.354,.045),(.319,.083),(.097,.083)],16)
band('Rotary seal','carbon',.359,.342,-.024,-.084,16)
band('Encoder','brass',.252,.113,.128,.083,16)
band('Spindle','graphite',.113,.003,.134,.077,12)
for j in range(6):
    a = j*pi/3
    block('Cap screw','silver',.288*cos(a),.091,.288*sin(a),.042,.034,.042,0,.01)

group('trolley')
block('Transmission','graphite',0,-.24,0,3.28,.65,2.16,.064,.21)
block('OHT housing','ceramic',0,.068,0,3.65,.893,2.35,.107,.24,2)
block('Bogie plate','titanium',0,.559,0,2.93,.127,1.36,.03,.11)
for s in (-1,1):
    block('Undertray','titanium',s*1.32,-.596,0,.481,.171,1.87,.026,.075)
    block('Collision sensor','carbon',s*1.816,.054,0,.077,.23,.622,.021)
    block('Rangefinder','lit',s*1.86,.054,0,.02,.103,.42)
    block('Status bezel','graphite',0,.056,s*1.17,1.494,.351,.053,.02)
    for j in range(6):
        block('Intake vent','graphite',s*(.918+j*.1),.056,1.178,.044,.347,.019)
    block('Corner strip','amber',s*1.614,-.237,0,.428,.089,2.288,.012,.17)

group('gate')
block('Slit valve','titanium',0,0,0,3.68,1.024,.14,.008,.032)
block('Valve seal','gasket',0,0,-.078,3.46,.868,.035,.012)
block('Valve face','silver',0,0,.082,3.43,.784,.07,.019)
block('Motion warning','amber',0,.276,.122,2.57,.057,.012)
for s in (-1,1):
    block('Actuator bridge','graphite',s*1.21,-.52,.121,.581,.34,.241,.042,.069)
    block('Valve plunger','silver',s*1.21,-1.143,.121,.164,1.125,.162,.01,.033)

group('loadLock')
# The camera looks through the top and the +X wall of the pressure vessel.
block('Floor flange','titanium',0,-.658,0,4.17,.313,4.19,.063,.157)
block('Seal bed','graphite',0,-.482,0,3.68,.094,3.68,.023,.146)
block('Return wall','silver',-1.856,.153,0,.263,1.68,4.06,.03,.101)
for s in (-1,1):
    block('Roof rail','titanium',s*1.86,.983,0,.27,.16,4.073,.027)
    block('Inspection window','glass',s*1.86,.228,0,.016,1.371,3.361)
    block('Upper sill','silver',0,.776,s*1.896,4.081,.448,.325,.053,.095)
    block('Lower sill','titanium',0,-.527,s*1.896,4.081,.227,.325,.036,.063)
    for j in (-1,1):
        block('Gate guide','graphite',s*1.864,-.092,j*1.972,.217,1.984,.36,.024)
        block('Edge rest','ceramic',s*1.041,-.33,j*.595,.173,.478,.252,.017,.041)
        block('Datum','brass',s*1.041,-.113,j*.595,.137,.047,.15,0,.029)

group('pump')
turn('Pump housing','titanium',[(.141,-.74),(.419,-.74),(.527,-.636),(.527,.349),
    (.46,.473),(.46,.58),(.141,.58)],16)
for j in range(4):
    band('Cooling fin','silver',.566,.48,.21-j*.154,.147-j*.154,16)
band('Inlet gasket','carbon',.47,.23,.662,.58,16)
band('Inlet fitting','brass',.551,.186,.75,.662,16)

group('hotplate')
turn('Bake plate body','titanium',[(.072,-.93),(1.426,-.93),(1.625,-.748),
    (1.625,-.203),(1.56,-.118),(.072,-.118)],28)
band('Thermal barrier','graphite',1.647,1.59,-.549,-.667,28)
band('Edge seal','carbon',1.601,1.454,-.098,-.212,28)
band('Ceramic face','ceramic',1.49,.003,-.09,-.135,28)
for j in range(3):
    band('Heater trace','copper',1.65,1.6,-.255-j*.096,-.299-j*.096,28)

group('dispense')
turn('PFA nozzle','ceramic',[(.033,-.39),(.067,-.39),(.096,-.208),(.156,-.134),
    (.156,.076),(.033,.076)],16)
band('Ferrule','titanium',.194,.117,.159,-.022,12)
band('Compression fitting','brass',.207,.11,.089,.014,6)
band('Supply hose','graphite',.099,.031,.324,.141,12)
band('Orifice','silver',.067,.032,-.362,-.411,12)

group('diffuser')
turn('Showerhead rim','titanium',[(1.572,-.11),(1.826,-.11),(1.918,-.021),
    (1.918,.138),(1.572,.138)],24)
band('Feed plate','graphite',1.61,.004,.079,-.059,28)
band('RF isolator','ceramic',1.913,1.831,.184,.121,24)
band('Edge manifold','brass',1.822,1.701,-.107,-.137,24)
for j in range(12):
    a = j*pi/6
    block('Fastener','silver',1.644*cos(a),-.113,1.644*sin(a),.076,.062,.076,0,.022)

group('rail')
block('Linear guide','graphite',0,.225,0,1.084,.402,6.48,.062,.147)
block('Slide bed','titanium',0,.449,0,.922,.11,6.14,.021,.047)
block('Drive belt','carbon',0,.499,0,.297,.032,6.128)
for s in (-1,1):
    block('Guide rod','silver',s*.302,.52,0,.093,.086,6.021,.016)
    block('End stop','ceramic',0,.489,s*3.089,.976,.324,.231,.014,.048)
    block('Travel limit','amber',0,.654,s*3.086,.49,.027,.08)

# Cabinet and AMHS components. All fascias face the operator (+Z).
group('operator')
block('Aluminium display shell','powder',0,0,0,2.43,1.86,.37,.054,.08)
block('Recess','gasket',0,0,.197,2.25,1.68,.05,.013)
block('Touch panel','lcd',0,0,.234,2.14,1.57,.044)
block('Recipe bar','blue',0,.64,.263,2.1,.19,.023)
for j in range(5):
    block('Menu','ceramic',-.82+j*.397,-.631,.26,.337,.15,.024)
    block('Channel','silver',-.749,.34-j*.179,.26,.481,.055,.024)
    block('Trace','lit',-.133+j*.197,-.196+j*.108,.263,.197,.036,.03)
    block('Trace','lit',-.034+j*.197,-.147+j*.108,.263,.023,.119,.03)
block('Pullout keyboard tray','silver',0,-1.212,.47,2.66,.13,1.16,.041,.14)
block('Keybed','graphite',-.18,-1.11,.49,1.943,.089,.78,.026)
for j in range(4):
    block('Key row','titanium',-.19,-1.057,.23+j*.172,1.818,.045,.127)
block('Trackball','carbon',1,-1.057,.465,.326,.15,.505,.026,.08)
block('EMO plate','amber',.85,1.362,0,.619,.619,.15,.033)
for mat,r,z in [('carbon',.224,.132),('stop',.203,.254)]:
    ob=band('Emergency off',mat,r,.002,.066,-.066,12)
    ob.rotation_euler.x=pi/2
    ob.location=.85,-z,1.362

group('trackRack')
block('Process unit','powder',0,0,-.65,5.55,7.5,2.57,.092,.16)
block('Access surround','carbon',0,0,.653,5.17,6.985,.079)
for j in range(4):
    y=2.546-1.687*j
    block('Process drawer','titanium',.091,y,.737,4.44,1.382,.12,.04)
    block('Window rim','graphite',.094,y,.805,3.83,1.03,.069)
    block('Amber inspection window','ochre',.094,y,.846,3.62,.889,.045)
    block('Sash pull','silver',.09,y-.522,.947,1.75,.077,.105)
    for k,mat in enumerate(['lit','amber','ceramic']):
        block('Service button',mat,-2.32,y+.301-k*.26,.709,.127,.109,.05)
    block('Latch','silver',2.413,y,.717,.065,.55,.08)
    block('Light reflection','brass',.11,y+.28,.881,3.45,.043,.017)

group('chamberLid')
block('Octagonal chamber','graphite',0,0,0,3.79,2.86,3.79,.051,.921)
for y in [-1.27,1.426]:
    block('Clamp flange','silver',0,y,0,3.94,.146,3.94,.02,1.019)
block('Removable lid','carbon',0,1.551,0,3.825,.147,3.825,.025,1)
band('Dome','titanium',1.48,.018,1.74,1.621,16)
band('Lid seal','gasket',1.313,1.22,1.767,1.734,16)
band('Matching network port','silver',.474,.236,1.841,1.721,12)
block('Warning label','amber',0,1.762,.87,1.036,.033,.421)
for j in range(8):
    a=j*pi/4+.3927
    block('Captive bolt','silver',1.92*cos(a),1.68,1.92*sin(a),.126,.102,.126)
for d in (-1,1):
    block('Lid stop','titanium',1.78*d,.94,.66,.506,.967,.465,.042,.091)
    block('Feedthrough','brass',1.926*d,.946,.695,.369,.31,.534,0,.119)

group('utility')
block('Service chase','powder',0,0,0,2.918,6.83,1.67,.053)
for y,h in [(-1.705,3.18),(1.692,3.24)]:
    block('Reveal','titanium',0,y,.841,2.72,h,.04)
    block('Door','ceramic',0,y,.88,2.664,h-.065,.067)
    for j in range(8):
        block('Louver','graphite',-.04,y-1.174+j*.101,.918,1.908,.037,.023)
    block('Latch','gasket',1.103,y+.4,.935,.12,.619,.062)
    block('Paddle','silver',1.103,y+.4,.984,.07,.37,.041)
    block('Equipment tag','powder',-.753,y+1.165,.929,.826,.309,.023)
    block('Tag line','graphite',-.762,y+1.171,.945,.622,.064,.021)

group('filter')
block('FFU housing','silver',0,.08,0,7.48,.268,5.93,.055)
block('Gasket','titanium',0,-.082,0,6.96,.1,5.521)
block('Filter media','ceramic',0,-.148,0,6.784,.054,5.362)
for j in range(10):
    block('Pleat','silver',0,-.185,-2.364+j*.524,6.587,.024,.057)
for d in (-1,1):
    block('Lens','fluorescent',d*3.514,-.213,0,.228,.176,5.79,.021)

group('loadPort')
block('Kinematic support','titanium',0,.14,0,3.79,.234,3.884,.04,.24)
block('AMHS compatible shell','ochre',0,1.782,0,3.55,3.1,3.54,.187,.47,2)
block('Lid','copper',0,3.335,0,3.69,.164,3.69,.04,.42)
block('Pickup flange','carbon',0,3.522,0,1.385,.211,1.41,.035,.177)
for d in (-1,1):
    block('Grip','brass',1.834*d,1.652,0,.191,.46,1.81,.014,.064)
    block('Grip recess','carbon',1.795*d,1.904,0,.087,.459,1.74)
    block('Tie bar','copper',1.28*d,1.787,1.78,.175,2.805,.067)
for j in range(9):
    block('Support','copper',0,.679+j*.243,1.792,2.34,.043,.079)
block('Lot ID','powder',-.507,2.442,1.841,1.322,.545,.076)
for j in range(8):
    block('Barcode','carbon',-1+j*.134,2.457,1.892,.042+.028*(j%3),.376,.027)

group('ohtFairing')
for d in (-1,1):
    block('End fairing','powder',d*2.214,-1.288,0,.709,3.314,3.648,.115,.19,2)
    block('Fender','titanium',d*2.217,-2.97,0,.693,.234,3.568,.064,.181)
    block('Sensor bezel','carbon',d*2.575,-2.325,0,.085,.651,2.977)
    block('Range sensor','lit',d*2.638,-2.325,0,.055,.245,1.355)
    block('E-stop strip','amber',d*2.236,-2.49,1.835,.444,.132,.045)
    block('Guide','graphite',d*2.232,-1.165,1.842,.192,1.546,.071)
    block('Side lamp','lit',d*2.236,-.821,1.882,.104,.445,.042)
    block('Bridge','powder',0,.333,d*1.412,4.304,.386,.706,.05)
    for j in range(6):
        block('Intake','titanium',d*2.579,-.41-j*.156,-.145,.022,.064,1.511)

# Indexed convex polygons consume less CPU than triangulating every flat face.
# Each part has a vertex count, signed xyz triples, then (length, material,
# indices) records. Quantization affects the holder only, never the GDS data.
bpy.context.view_layer.update()
def export(objects):
    verts, faces = [], bytearray()
    for obj in objects:
        base = len(verts)
        mesh = obj.data
        for v in mesh.vertices:
            x,y,z = obj.matrix_world @ v.co
            verts.append([round(q*4096) for q in (x,z,-y)])
        for p in mesh.polygons:
            indices = [base + i for i in p.vertices]
            assert len(indices) <= 4 or all((obj.data.vertices[k].co.z ==
                obj.data.vertices[p.vertices[0]].co.z) for k in p.vertices)
            # Check the actual quantized points used to compute browser normals.
            a, b, c = [verts[i] for i in indices[:3]]
            u, v = ([t-s for s,t in zip(a, point)] for point in (b, c))
            assert any(u[i]*v[i-1] != u[i-1]*v[i] for i in range(3)), (obj.name, a, b, c)
            faces.extend(struct.pack('<BB'+'H'*len(indices),len(indices),
                           list(palette).index(mesh.materials[p.material_index].name),*indices))
    raw = struct.pack('<H',len(verts)) + b''.join(struct.pack('<hhh', *p) for p in verts) + faces
    print(objects[0].users_collection[0].name, len(verts), 'vertices', len(raw), 'bytes')
    return base64.b64encode(raw).decode('ascii')

assets = {name:export(list(c.objects)) for name,c in groups.items()}
out = Path(__file__).resolve().parents[1] / 'src/features/lab/ihp/meshes.js'
out.write_text('// Generated by tools/lab-blender.py. Edit the Blender source to rebuild.\n'
               'export const palette = '+json.dumps(list(palette.values()))+'\n'
               'export const meshes = '+json.dumps(assets,indent=2)+'\n')
if '--' in sys.argv:
    # Arrange the editable parts for inspection without changing local pivots.
    for i,c in enumerate(groups.values()):
        for obj in c.objects:
            obj.location.x += (i%4)*13
            obj.location.y += (i//4)*13
    bpy.ops.wm.save_as_mainfile(filepath=sys.argv[sys.argv.index('--')+1])
