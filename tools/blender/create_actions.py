"""
Create one action per contract clip, with starter keys.

The phone plays these names. It does not play shape-key curves: it sets
the face from the app state. These keys are bone motion you can refine.
An action that already exists is kept unless REPLACE_ACTIONS is True.

Scene fps is set to 24. Leave it there. Duration is (last frame - first) / 24.

CLI:
  blender kusja.blend --background --python tools/blender/create_actions.py
"""

import os
import sys

import bpy
from mathutils import Euler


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


REPLACE_ACTIONS = False


def main():
    contract = common.load_contract()
    common.set_fps(contract)
    arm = bpy.data.objects.get("KusjaArmature")
    if arm is None or arm.type != "ARMATURE":
        raise SystemExit("Create the armature first (create_armature.py).")
    common.activate(arm, "POSE")
    for clip in contract["clips"]:
        ensure_action(arm, clip)
    bpy.ops.object.mode_set(mode="OBJECT")
    print("Actions are in the Action Editor dropdown. Do not rename them.")
    print("Checkpoint: idle_loop bobs, tap_jump hops, shake_spin turns, the tail sways.")


def ensure_action(arm, clip):
    name = clip["name"]
    existing = bpy.data.actions.get(name)
    if existing and not REPLACE_ACTIONS:
        print(f"  kept {name}")
        return
    if existing:
        bpy.data.actions.remove(existing)
    action = bpy.data.actions.new(name)
    action.use_fake_user = True
    try:
        action.frame_start = clip["frameStart"]
        action.frame_end = clip["frameEnd"]
    except AttributeError:
        pass
    data = arm.animation_data_create()
    data.action = action
    assign_slot(arm, action)
    recipe(arm, clip)
    print(f"  created {name} frames {clip['frameStart']}-{clip['frameEnd']}")


def assign_slot(arm, action):
    data = arm.animation_data
    if bpy.app.version < (4, 4, 0) or not hasattr(data, "action_slot"):
        return
    if data.action_slot is not None:
        return
    try:
        slot = action.slots.new(arm.id_type, arm.name) if hasattr(action, "slots") else None
        if slot is not None:
            data.action_slot = slot
    except (AttributeError, TypeError, RuntimeError) as exc:
        print(f"    action slot was not assigned ({exc}). Keys may still record.")


def key_location(arm, bone_name, frame, location):
    bone = arm.pose.bones[bone_name]
    bone.location = location
    bone.keyframe_insert(data_path="location", frame=frame)


def key_euler(arm, bone_name, frame, xyz):
    bone = arm.pose.bones[bone_name]
    bone.rotation_mode = "QUATERNION"
    bone.rotation_quaternion = Euler(xyz, "XYZ").to_quaternion()
    bone.keyframe_insert(data_path="rotation_quaternion", frame=frame)


def recipe(arm, clip):
    start = clip["frameStart"]
    end = clip["frameEnd"]
    mid = (start + end) / 2
    name = clip["name"]
    if name == "idle_loop":
        key_location(arm, "root", start, (0, 0, 0))
        key_location(arm, "root", mid, (0, 0, 0.03))
        key_location(arm, "root", end, (0, 0, 0))
        key_euler(arm, "tail_01", start, (0, 0, 0))
        key_euler(arm, "tail_01", mid, (0, 0.25, 0))
        key_euler(arm, "tail_01", end, (0, 0, 0))
        return
    if name == "tap_jump":
        key_location(arm, "root", start, (0, 0, 0))
        key_location(arm, "root", start + (end - start) * 0.36, (0, 0, 0.12))
        key_location(arm, "root", end, (0, 0, 0))
        return
    if name == "shake_spin":
        span = end - start
        for index, degrees in enumerate((0, 90, 180, 270, 350)):
            frame = start + span * (index / 4)
            key_euler(arm, "root", frame, (0, 0, degrees * 3.14159265 / 180))
        return
    if name == "thinking_loop":
        key_euler(arm, "head", start, (0, 0, 0))
        key_euler(arm, "head", mid, (0.2, 0, 0.15))
        key_euler(arm, "head", end, (0, 0, 0))
        return
    if name == "idea_found":
        hop = start + (end - start) * 0.35
        key_location(arm, "root", start, (0, 0, 0))
        key_location(arm, "root", hop, (0, 0, 0.1))
        key_location(arm, "root", end, (0, 0, 0.02))
        key_euler(arm, "ear_L_01", start, (0, 0, 0))
        key_euler(arm, "ear_L_01", end, (0, 0, -0.2))
        key_euler(arm, "ear_R_01", start, (0, 0, 0))
        key_euler(arm, "ear_R_01", end, (0, 0, 0.2))
        return
    if name == "celebrate":
        for frame, height in ((start, 0), (10.6, 0.08), (20.2, 0), (34.6, 0.1), (44.2, 0), (end, 0)):
            key_location(arm, "root", frame, (0, 0, height))
        return
    if name == "drowsy":
        key_euler(arm, "head", start, (0, 0, 0))
        key_euler(arm, "head", mid, (0.45, 0, 0))
        key_euler(arm, "head", end, (0.45, 0, 0))
        return
    if name == "sleep_loop":
        key_location(arm, "root", start, (0, 0, 0))
        key_location(arm, "root", mid, (0, 0, 0.015))
        key_location(arm, "root", end, (0, 0, 0))
        return
    if name == "wake":
        key_euler(arm, "head", start, (0.45, 0, 0))
        key_euler(arm, "head", end, (0, 0, 0))
        return
    key_location(arm, "root", start, (0, 0, 0))
    key_location(arm, "root", end, (0, 0, 0))


if __name__ == "__main__":
    main()
