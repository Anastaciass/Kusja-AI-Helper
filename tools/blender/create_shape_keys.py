"""
Add the contract shape keys. Existing keys are left alone, including
any sculpting you already did. Basis is created first.

Eyes named eye_L / eye_R get blink_L / blink_R.
A mesh named head or body gets the expression keys. If the eyes are
not separate objects, those blink keys go on the head or body too.

CLI:
  blender kusja.blend --background --python tools/blender/create_shape_keys.py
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


def main():
    contract = common.load_contract()
    morphs = list(contract["morphs"])
    expressions = [name for name in morphs if not name.startswith("blink_")]
    meshes = [obj for obj in bpy.data.objects if obj.type == "MESH"]
    if not meshes:
        raise SystemExit("No mesh yet. Import and separate the parts first.")
    eye_l = [obj for obj in meshes if "eye_l" in obj.name.lower()]
    eye_r = [obj for obj in meshes if "eye_r" in obj.name.lower()]
    faces = [obj for obj in meshes if any(token in obj.name.lower() for token in ("head", "body", "face"))]
    if not faces:
        faces = [max(meshes, key=lambda obj: len(obj.data.vertices))]
        print(f"No head or body object. Expression keys go on {faces[0].name}.")
    for obj in eye_l:
        add_keys(obj, ["blink_L"])
    for obj in eye_r:
        add_keys(obj, ["blink_R"])
    face_keys = list(expressions)
    if not eye_l:
        face_keys.append("blink_L")
    if not eye_r:
        face_keys.append("blink_R")
    for obj in faces:
        add_keys(obj, face_keys)
    print("Shape keys are empty copies of Basis. Sculpt each one. Do not rename them.")
    print("Checkpoint: the shape key dropdown lists blink_L, blink_R, happy, surprised, sleepy, thinking, curious.")


def add_keys(obj, names):
    common.activate(obj, "OBJECT")
    if obj.data.shape_keys is None:
        obj.shape_key_add(name="Basis", from_mix=False)
    existing = {block.name for block in obj.data.shape_keys.key_blocks}
    for name in names:
        if name in existing:
            print(f"  {obj.name}: kept {name}")
            continue
        obj.shape_key_add(name=name, from_mix=False)
        print(f"  {obj.name}: added {name}")


if __name__ == "__main__":
    main()
