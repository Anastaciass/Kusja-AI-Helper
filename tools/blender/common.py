"""Shared helpers for the Kusja Blender scripts. Blender 4.2 or 4.5."""

import json
import os

import bpy


def contract_path():
    env = os.environ.get("KUSJA_CONTRACT")
    candidates = [env] if env else []
    here = os.path.dirname(os.path.abspath(__file__))
    candidates.append(os.path.normpath(os.path.join(here, "..", "..", "src", "character", "contract.json")))
    text = getattr(getattr(bpy.context, "space_data", None), "text", None)
    filepath = getattr(text, "filepath", "") if text else ""
    if filepath:
        folder = os.path.dirname(bpy.path.abspath(filepath))
        candidates.append(os.path.normpath(os.path.join(folder, "..", "..", "src", "character", "contract.json")))
    for path in candidates:
        if path and os.path.isfile(path):
            return path
    raise FileNotFoundError(
        "Could not find src/character/contract.json. Run the script from the repo, "
        "or set the KUSJA_CONTRACT environment variable to that file."
    )


def load_contract():
    path = contract_path()
    print(f"kusja contract: {path}")
    with open(path, "r", encoding="utf-8") as handle:
        return json.load(handle)


def script_args():
    import sys

    if "--" not in sys.argv:
        return []
    return sys.argv[sys.argv.index("--") + 1 :]


def flag(args, name, default=None):
    if name not in args:
        return default
    index = args.index(name)
    if index + 1 >= len(args):
        raise SystemExit(f"{name} needs a value")
    return args[index + 1]


def srgb_to_linear(channel):
    if channel <= 0.04045:
        return channel / 12.92
    return ((channel + 0.055) / 1.055) ** 2.4


def hex_rgba(value):
    number = int(value[1:], 16)
    red = ((number >> 16) & 255) / 255
    green = ((number >> 8) & 255) / 255
    blue = (number & 255) / 255
    return (srgb_to_linear(red), srgb_to_linear(green), srgb_to_linear(blue), 1.0)


def collection(name):
    found = bpy.data.collections.get(name)
    if found is None:
        found = bpy.data.collections.new(name)
        bpy.context.scene.collection.children.link(found)
    return found


def activate(obj, mode=None):
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    if mode and bpy.context.object.mode != mode:
        bpy.ops.object.mode_set(mode=mode)


def set_fps(contract):
    scene = bpy.context.scene
    scene.render.fps = int(contract["fps"])
    scene.render.fps_base = 1.0
    scene.frame_start = 1
    scene.frame_end = 250
