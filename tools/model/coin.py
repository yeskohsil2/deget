import bpy
import math
from pathlib import Path

folder = Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True)

def material(name, color, metal, roughness):
    surface = bpy.data.materials.new(name)
    surface.use_nodes = True
    inputs = surface.node_tree.nodes.get("Principled BSDF").inputs
    inputs["Base Color"].default_value = (*color, 1)
    inputs["Metallic"].default_value = metal
    inputs["Roughness"].default_value = roughness
    return surface

silver = material("Silver", (0.64,0.77,0.95),0.86,0.24)
blue = material("Enamel",(0.014,0.17,0.65),0.48,0.24)
steel = material("Edge",(0.11,0.24,0.49),0.84,0.32)

def finish(name, surface, radius):
    obj = bpy.context.object
    obj.name = name
    obj.data.name = name
    obj.data.materials.append(surface)
    bevel = obj.modifiers.new("Edge","BEVEL")
    bevel.width = radius
    bevel.segments = 4
    bpy.ops.object.modifier_apply(modifier=bevel.name)
    normal = obj.modifiers.new("Normal","WEIGHTED_NORMAL")
    bpy.ops.object.modifier_apply(modifier=normal.name)

for name,r,z,h,metal in [("Core",1,0,.17,steel),("Lip",1.008,.09,.055,silver),("Back",1.008,-.09,.055,silver),("Face",.945,.115,.032,blue)]:
    bpy.ops.mesh.primitive_cylinder_add(vertices=128,radius=r,depth=h,location=(0,0,z))
    finish(name,metal,.014)

outline = [(-.48,.075),(-.48,.56),(.02,.56)]
outline += [(.02+.56*math.cos(a),.56*math.sin(a)) for a in [math.pi*(.5-i/64) for i in range(1,65)]]
outline += [(-.48,-.56),(-.48,-.075),(-.18,-.075),(-.18,-.26),(.02,-.26)]
outline += [(.02+.26*math.cos(a),.26*math.sin(a)) for a in [math.pi*(i/64-.5) for i in range(1,65)]]
outline += [(-.18,.26),(-.18,.075)]
curve = bpy.data.curves.new("Mark","CURVE")
curve.dimensions = "2D"
curve.fill_mode = "BOTH"
curve.extrude = .035
line = curve.splines.new("POLY")
line.points.add(len(outline)-1)
for point,(x,y) in zip(line.points,outline):
    point.co = (x,y,0,1)
line.use_cyclic_u = True
mark = bpy.data.objects.new("Mark",curve)
bpy.context.collection.objects.link(mark)
bpy.context.view_layer.objects.active = mark
mark.select_set(True)
bpy.ops.object.convert(target="MESH")
finish("Mark",silver,.012)
bpy.context.object.location.z = .155

bpy.ops.export_scene.gltf(filepath=str(folder/"deget.glb"),export_format="GLB",export_yup=False)
image = bpy.data.images.new("Softboxes",width=256,height=128,float_buffer=True)
pixels = []
for y in range(128):
    for x in range(256):
        light = .12
        for cx,cy,w,h,power in [(36,95,21,10,9),(176,75,9,35,5),(219,40,23,3,6),(110,67,4,39,4)]:
            light += power*math.exp(-((x-cx)/w)**6-((y-cy)/h)**6)
        pixels.extend((light*.9,light,light*1.15,1))
image.pixels = pixels
image.filepath_raw = str(folder.parent.parent/"public"/"studio.hdr")
image.file_format = "HDR"
image.save()
