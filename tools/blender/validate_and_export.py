"""
Check the open file against the contract, then write a GLB.

Set OUTPUT to the repo path, or pass --out.
The exporter writes selected objects: KusjaArmature, meshes in the
kusja collection, and meshes already skinned to that armature.

Draco stays off. Textures, if you have any, stay PNG or JPEG.

CLI:
  blender kusja.blend --background --python tools/blender/validate_and_export.py -- --out C:\\kusja\\Kusja-AI-Helper\\assets\\character\\kusja.glb
"""

import os
import sys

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


OUTPUT = r""


def main():
    contract = common.load_contract()
    common.set_fps(contract)
    args = common.script_args()
    out = common.flag(args, "--out", OUTPUT)
    if not out:
        folder = os.path.dirname(bpy.data.filepath) or os.getcwd()
        out = os.path.join(folder, "kusja.glb")
    errors = []
    arm = bpy.data.objects.get("KusjaArmature")
    if arm is None or arm.type != "ARMATURE":
        errors.append("Missing object KusjaArmature.")
        bones = set()
    else:
        bones = {bone.name for bone in arm.data.bones}
    for name in contract["bones"]:
        if name not in bones:
            errors.append(f"Missing bone {name}.")
    morphs = set()
    for obj in bpy.data.objects:
        if obj.type != "MESH" or obj.data.shape_keys is None:
            continue
        morphs.update(block.name for block in obj.data.shape_keys.key_blocks)
    for name in contract["morphs"]:
        if name not in morphs:
            errors.append(f"Missing shape key {name}.")
    materials = {slot.name for slot in bpy.data.materials}
    for spec in contract["materials"]:
        if spec["name"] not in materials:
            errors.append(f"Missing material {spec['name']}.")
    used = used_material_names()
    for spec in contract["materials"]:
        if spec["name"] in materials and spec["name"] not in used:
            errors.append(f"Material {spec['name']} is not on any face.")
    fps = bpy.context.scene.render.fps / bpy.context.scene.render.fps_base
    if abs(fps - contract["fps"]) > 0.01:
        errors.append(f"Scene fps is {fps}, not {contract['fps']}.")
    for clip in contract["clips"]:
        action = bpy.data.actions.get(clip["name"])
        if action is None:
            errors.append(f"Missing action {clip['name']}.")
            continue
        start, end = action.frame_range
        seconds = (end - start) / fps if fps else 0
        if abs(seconds - clip["seconds"]) > 1.5 / contract["fps"]:
            errors.append(
                f"Action {clip['name']} is {seconds:.3f}s; the contract wants {clip['seconds']}s "
                f"(frames {clip['frameStart']}-{clip['frameEnd']})."
            )
    targets = export_objects(arm)
    triangles = count_triangles(targets)
    if triangles > contract["budgets"]["maxTriangles"]:
        errors.append(f"{triangles} triangles is over the {contract['budgets']['maxTriangles']} budget.")
    if triangles < 1:
        errors.append("Nothing to export. Put the finished meshes in the kusja collection.")
    if errors:
        print("Not exported.")
        for error in errors:
            print(f"  - {error}")
        raise SystemExit(1)
    select(targets, arm)
    export_glb(out)
    print(f"Exported {out}")
    print(f"  {triangles} triangles, {len(targets)} meshes")
    print("Next, on the PC, in the repo:")
    print("  node scripts/link-kusja-glb.cjs")
    print("  node scripts/validate-glb.cjs assets/character/kusja.glb")
    print("  npm test")


def used_material_names():
    names = set()
    for obj in bpy.data.objects:
        if obj.type != "MESH":
            continue
        for polygon in obj.data.polygons:
            if polygon.material_index < len(obj.material_slots):
                material = obj.material_slots[polygon.material_index].material
                if material:
                    names.add(material.name)
    return names


def export_objects(arm):
    found = []
    for obj in bpy.data.objects:
        if obj.type != "MESH":
            continue
        in_kusja = any(collection.name == "kusja" for collection in obj.users_collection)
        skinned = any(mod.type == "ARMATURE" and mod.object == arm for mod in obj.modifiers)
        parented = obj.parent == arm
        if in_kusja or skinned or parented:
            found.append(obj)
            if not skinned and not parented:
                print(f"  warning: {obj.name} is in kusja but is not skinned to KusjaArmature")
    return found


def count_triangles(objects):
    deps = bpy.context.evaluated_depsgraph_get()
    total = 0
    for obj in objects:
        evaluated = obj.evaluated_get(deps)
        mesh = evaluated.to_mesh()
        mesh.calc_loop_triangles()
        total += len(mesh.loop_triangles)
        evaluated.to_mesh_clear()
    return total


def select(objects, arm):
    bpy.ops.object.select_all(action="DESELECT")
    if arm:
        arm.select_set(True)
        bpy.context.view_layer.objects.active = arm
    for obj in objects:
        obj.select_set(True)


def export_glb(path):
    operator = bpy.ops.export_scene.gltf
    available = set(operator.get_rna_type().properties.keys())
    wanted = {
        "filepath": path,
        "export_format": "GLB",
        "use_selection": True,
        "export_yup": True,
        "export_apply": False,
        "export_animations": True,
        "export_frame_range": False,
        "export_animation_mode": "ACTIONS",
        "export_morph": True,
        "export_morph_normal": False,
        "export_skins": True,
        "export_materials": "EXPORT",
        "export_cameras": False,
        "export_lights": False,
        "export_draco_mesh_compression_enable": False,
        "export_image_format": "AUTO",
        "export_texcoords": True,
        "export_normals": True,
        "export_extras": True,
        "export_def_bones": False,
    }
    kwargs = {key: value for key, value in wanted.items() if key == "filepath" or key in available}
    skipped = sorted(key for key in wanted if key not in kwargs)
    if skipped:
        print("This Blender build has no exporter option for:", ", ".join(skipped))
    if "export_animation_mode" not in available:
        print("Warning: this Blender may export only the active action. Use 4.2 or 4.5.")
    operator(**kwargs)


if __name__ == "__main__":
    main()
