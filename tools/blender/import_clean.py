"""
Import an image-to-3D mesh and clean it.

Edit INPUT, or import the mesh yourself and then Run Script.
The original import is kept in the collection kusja_import.
The cleaned copy lands in kusja_clean. Nothing here is the finished Kusja.

CLI, from the repo folder:
  blender --background --python tools/blender/import_clean.py -- --input C:\\kusja\\trellis.glb
"""

import math
import os
import sys

import bmesh
import bpy


def _script_dir():
    if "__file__" in globals():
        return os.path.dirname(os.path.abspath(__file__))
    text = getattr(getattr(bpy.context, "space_data", None), "text", None)
    filepath = getattr(text, "filepath", "") if text else ""
    if filepath:
        return os.path.dirname(bpy.path.abspath(filepath))
    return os.getcwd()


_DIR = _script_dir()
if _DIR not in sys.path:
    sys.path.insert(0, _DIR)

try:
    import common
except ModuleNotFoundError:
    raise SystemExit("Open this file from tools/blender in the kusja repo, then Run Script.")


# --- edit these -----------------------------------------------------------
INPUT = r""
TARGET_HEIGHT = None  # None uses the contract target, about 1.15 m
DECIMATE_TRIS = 20000
MERGE_DISTANCE = 0.0008
ROTATE_X = 0.0
ROTATE_Y = 0.0
ROTATE_Z = 0.0
# --------------------------------------------------------------------------


def main():
    contract = common.load_contract()
    args = common.script_args()
    path = common.flag(args, "--input", INPUT)
    height = float(common.flag(args, "--height", TARGET_HEIGHT or contract["bounds"]["heightTarget"]))
    tris = int(common.flag(args, "--tris", DECIMATE_TRIS))
    if path:
        import_mesh(path)
    meshes = selected_meshes() or [obj for obj in bpy.context.scene.objects if obj.type == "MESH"]
    if not meshes:
        raise SystemExit("No mesh to clean. Set INPUT or import a file first.")
    cleaned = []
    for obj in meshes:
        cleaned.append(clean_object(obj, height, tris))
    print("Cleaned meshes are in the collection kusja_clean.")
    for obj in cleaned:
        corners = [obj.matrix_world @ mathutils_vector(corner) for corner in obj.bound_box]
        zs = [corner.z for corner in corners]
        print(f"  {obj.name}: height {max(zs) - min(zs):.3f} m, {tri_count(obj)} tris")
    print("Checkpoint: Numpad 1 (front) shows the face. Numpad 7 (top) shows the top of the head.")
    print("If it is lying down, set ROTATE_X to 90 or -90 and run this script again on the raw import.")


def import_mesh(path):
    ext = os.path.splitext(path)[1].lower()
    before = set(bpy.data.objects)
    if ext in {".glb", ".gltf"}:
        bpy.ops.import_scene.gltf(filepath=path)
    elif ext == ".fbx":
        bpy.ops.import_scene.fbx(filepath=path)
    elif ext == ".obj":
        if hasattr(bpy.ops.wm, "obj_import"):
            bpy.ops.wm.obj_import(filepath=path)
        else:
            bpy.ops.import_scene.obj(filepath=path)
    elif ext == ".stl":
        if hasattr(bpy.ops.wm, "stl_import"):
            bpy.ops.wm.stl_import(filepath=path)
        else:
            bpy.ops.import_scene.stl(filepath=path)
    else:
        raise SystemExit(f"Don't know how to import {ext}")
    imported = [obj for obj in bpy.data.objects if obj not in before]
    dest = common.collection("kusja_import")
    for obj in imported:
        for parent in list(obj.users_collection):
            parent.objects.unlink(obj)
        dest.objects.link(obj)
    print(f"Imported {len(imported)} object(s) into kusja_import.")


def selected_meshes():
    return [obj for obj in bpy.context.selected_objects if obj.type == "MESH"]


def clean_object(source, height, tris):
    common.activate(source)
    bpy.ops.object.duplicate()
    obj = bpy.context.view_layer.objects.active
    obj.name = f"{source.name}_clean"
    dest = common.collection("kusja_clean")
    for parent in list(obj.users_collection):
        parent.objects.unlink(obj)
    dest.objects.link(obj)
    common.activate(obj)
    obj.rotation_euler[0] += math.radians(ROTATE_X)
    obj.rotation_euler[1] += math.radians(ROTATE_Y)
    obj.rotation_euler[2] += math.radians(ROTATE_Z)
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    weld_and_normals(obj)
    current = tri_count(obj)
    if current > tris:
        ratio = max(0.01, min(1.0, tris / current))
        modifier = obj.modifiers.new("kusja_decimate", "DECIMATE")
        modifier.decimate_type = "COLLAPSE"
        modifier.ratio = ratio
        bpy.ops.object.modifier_apply(modifier=modifier.name)
        print(f"  decimated {source.name} from {current} toward {tris} tris")
    scale_to_height(obj, height)
    floor_origin(obj)
    return obj


def weld_and_normals(obj):
    mesh = obj.data
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=MERGE_DISTANCE)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    mesh.update()


def tri_count(obj):
    mesh = obj.data
    mesh.calc_loop_triangles()
    return len(mesh.loop_triangles)


def scale_to_height(obj, height):
    current = obj.dimensions.z
    if current <= 0:
        raise SystemExit(f"{obj.name} has no height. The rotate values are probably wrong.")
    factor = height / current
    obj.scale = (factor, factor, factor)
    common.activate(obj)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)


def floor_origin(obj):
    common.activate(obj)
    bpy.ops.object.origin_set(type="ORIGIN_GEOMETRY", center="BOUNDS")
    # Origin is the bounding-box center. Shift so X/Y are centered and the
    # lowest point sits on Z = 0. She will lift the paws a hair later.
    obj.location.x = 0
    obj.location.y = 0
    bpy.ops.object.transform_apply(location=True, rotation=False, scale=False)
    lowest = min((obj.matrix_world @ mathutils_vector(corner)).z for corner in obj.bound_box)
    obj.location.z -= lowest
    bpy.ops.object.transform_apply(location=True, rotation=False, scale=False)


def mathutils_vector(values):
    from mathutils import Vector

    return Vector(values)


if __name__ == "__main__":
    main()
