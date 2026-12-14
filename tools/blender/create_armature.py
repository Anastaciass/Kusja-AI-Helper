"""
Create the Kusja armature with the contract bone names.

The positions are a starting pose for a character about 1.15 m tall,
facing Blender's front view (-Y) with Z up. Move the bones onto your mesh.
Running this again does nothing until you set REPLACE_ARMATURE = True
(that deletes the old armature).

CLI:
  blender kusja.blend --background --python tools/blender/create_armature.py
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


REPLACE_ARMATURE = False
# After the parts live in the kusja collection, set this True for a first
# pass of automatic weights. You will still paint ears, tail, and eyes.
PARENT_WITH_AUTOMATIC_WEIGHTS = False

# Blender meters. head = bone start, tail = bone end. Parent first.
BONES = {
    "root": {"parent": None, "head": (0.0, 0.0, 0.0), "tail": (0.0, 0.0, 0.12)},
    "body": {"parent": "root", "head": (0.0, 0.0, 0.28), "tail": (0.0, 0.0, 0.55)},
    "head": {"parent": "body", "head": (0.0, -0.02, 0.62), "tail": (0.0, -0.02, 0.98)},
    "ear_L_01": {"parent": "head", "head": (-0.12, 0.0, 0.92), "tail": (-0.18, 0.0, 1.08)},
    "ear_L_02": {"parent": "ear_L_01", "head": (-0.18, 0.0, 1.08), "tail": (-0.22, 0.0, 1.2)},
    "ear_L_03": {"parent": "ear_L_02", "head": (-0.22, 0.0, 1.2), "tail": (-0.24, 0.0, 1.3)},
    "ear_R_01": {"parent": "head", "head": (0.12, 0.0, 0.92), "tail": (0.18, 0.0, 1.08)},
    "ear_R_02": {"parent": "ear_R_01", "head": (0.18, 0.0, 1.08), "tail": (0.22, 0.0, 1.2)},
    "ear_R_03": {"parent": "ear_R_02", "head": (0.22, 0.0, 1.2), "tail": (0.24, 0.0, 1.3)},
    "earModule_L": {"parent": "head", "head": (-0.16, -0.02, 0.72), "tail": (-0.28, -0.02, 0.72)},
    "earModule_R": {"parent": "head", "head": (0.16, -0.02, 0.72), "tail": (0.28, -0.02, 0.72)},
    "eye_L": {"parent": "head", "head": (-0.07, -0.1, 0.74), "tail": (-0.07, -0.2, 0.74)},
    "eye_R": {"parent": "head", "head": (0.07, -0.1, 0.74), "tail": (0.07, -0.2, 0.74)},
    "forehead": {"parent": "head", "head": (0.0, -0.06, 0.9), "tail": (0.0, -0.12, 1.0)},
    "paw_FL": {"parent": "body", "head": (-0.1, -0.06, 0.18), "tail": (-0.12, -0.14, 0.1)},
    "paw_FR": {"parent": "body", "head": (0.1, -0.06, 0.18), "tail": (0.12, -0.14, 0.1)},
    "paw_BL": {"parent": "body", "head": (-0.08, 0.08, 0.16), "tail": (-0.1, 0.16, 0.1)},
    "paw_BR": {"parent": "body", "head": (0.08, 0.08, 0.16), "tail": (0.1, 0.16, 0.1)},
    "tail_01": {"parent": "body", "head": (0.0, 0.12, 0.32), "tail": (0.06, 0.18, 0.38)},
    "tail_02": {"parent": "tail_01", "head": (0.06, 0.18, 0.38), "tail": (0.12, 0.2, 0.46)},
    "tail_03": {"parent": "tail_02", "head": (0.12, 0.2, 0.46), "tail": (0.16, 0.18, 0.54)},
    "tail_04": {"parent": "tail_03", "head": (0.16, 0.18, 0.54), "tail": (0.16, 0.12, 0.62)},
    "tail_05": {"parent": "tail_04", "head": (0.16, 0.12, 0.62), "tail": (0.12, 0.06, 0.66)},
    "tail_06": {"parent": "tail_05", "head": (0.12, 0.06, 0.66), "tail": (0.06, 0.02, 0.68)},
}


def main():
    contract = common.load_contract()
    missing = [name for name in contract["bones"] if name not in BONES]
    extra = [name for name in BONES if name not in contract["bones"]]
    if missing or extra:
        raise SystemExit(f"Bone table does not match the contract. missing={missing} extra={extra}")
    existing = bpy.data.objects.get("KusjaArmature")
    if existing and not REPLACE_ARMATURE:
        print("KusjaArmature already exists. Move its bones, or set REPLACE_ARMATURE = True to rebuild it.")
        arm = existing
    else:
        if existing:
            bpy.data.objects.remove(existing, do_unlink=True)
        arm = build()
        print("Created KusjaArmature in the kusja collection.")
        print("Checkpoint: pose the bones so each one sits inside its part. The names must not change.")
    if PARENT_WITH_AUTOMATIC_WEIGHTS:
        parent_meshes(arm)


def build():
    arm_data = bpy.data.armatures.new("KusjaArmature")
    arm_data.display_type = "OCTAHEDRAL"
    obj = bpy.data.objects.new("KusjaArmature", arm_data)
    common.collection("kusja").objects.link(obj)
    common.activate(obj, "EDIT")
    created = {}
    for name, spec in BONES.items():
        bone = arm_data.edit_bones.new(name)
        bone.head = spec["head"]
        bone.tail = spec["tail"]
        bone.use_connect = False
        bone.use_deform = True
        created[name] = bone
    for name, spec in BONES.items():
        parent = spec["parent"]
        if parent:
            created[name].parent = created[parent]
    bpy.ops.object.mode_set(mode="OBJECT")
    return obj


def parent_meshes(arm):
    meshes = [obj for obj in common.collection("kusja").objects if obj.type == "MESH"]
    if not meshes:
        print("No meshes in the kusja collection, so nothing was weighted.")
        return
    for mesh in meshes:
        try:
            bpy.ops.object.select_all(action="DESELECT")
            mesh.select_set(True)
            arm.select_set(True)
            bpy.context.view_layer.objects.active = arm
            bpy.ops.object.parent_set(type="ARMATURE_AUTO")
            print(f"  automatic weights: {mesh.name}")
        except RuntimeError as exc:
            print(f"  could not weight {mesh.name}: {exc}")


if __name__ == "__main__":
    main()
