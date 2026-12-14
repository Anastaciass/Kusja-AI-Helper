"""
Create the four Kusja materials and assign them by object name.

First match wins, so earModule is accent and a plain ear stays milky.
Set RESET_MATERIALS = True only when you want the script to overwrite
colors you changed by hand.

CLI:
  blender kusja.blend --background --python tools/blender/create_materials.py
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


RESET_MATERIALS = False

# Lowercase substrings. Earlier rows win.
RULES = [
    ("eye_l", "eye_blue"),
    ("eye_r", "eye_blue"),
    ("eye", "eye_blue"),
    ("pupil", "eye_blue"),
    ("forehead", "emissive_raspberry"),
    ("gem", "emissive_raspberry"),
    ("glow", "emissive_raspberry"),
    ("earmodule", "accent_raspberry"),
    ("ear_module", "accent_raspberry"),
    ("module", "accent_raspberry"),
    ("pad", "accent_raspberry"),
    ("inner", "accent_raspberry"),
    ("tip", "accent_raspberry"),
    ("accent", "accent_raspberry"),
    ("body", "body_milk"),
    ("head", "body_milk"),
    ("ear", "body_milk"),
    ("tail", "body_milk"),
    ("paw", "body_milk"),
]


def main():
    contract = common.load_contract()
    made = {spec["name"]: ensure_material(spec) for spec in contract["materials"]}
    for obj in bpy.data.objects:
        if obj.type != "MESH":
            continue
        key = obj.name.lower().replace(" ", "")
        material_name = next((material for token, material in RULES if token in key), None)
        if material_name is None:
            print(f"  {obj.name}: no name rule. Assign a material yourself.")
            continue
        assign(obj, made[material_name])
    print("Checkpoint: switch the viewport to Material Preview (Z).")
    print("Body is milky, accents are raspberry, the forehead glows, the eyes are blue.")


def ensure_material(spec):
    material = bpy.data.materials.get(spec["name"])
    if material and not RESET_MATERIALS:
        print(f"  kept material {spec['name']}")
        return material
    if material is None:
        material = bpy.data.materials.new(spec["name"])
        print(f"  created material {spec['name']}")
    else:
        print(f"  reset material {spec['name']}")
    material.use_nodes = True
    tree = material.node_tree
    bsdf = next((node for node in tree.nodes if node.type == "BSDF_PRINCIPLED"), None)
    if bsdf is None:
        bsdf = tree.nodes.new("ShaderNodeBsdfPrincipled")
        output = next((node for node in tree.nodes if node.type == "OUTPUT_MATERIAL"), None)
        if output:
            tree.links.new(bsdf.outputs["BSDF"], output.inputs["Surface"])

    def put(names, value):
        for name in names:
            socket = bsdf.inputs.get(name)
            if socket is not None:
                socket.default_value = value
                return
        print(f"    {spec['name']}: none of {names} exist on this Blender build")

    put(["Base Color"], common.hex_rgba(spec["baseColor"]))
    put(["Metallic"], spec["metallic"])
    put(["Roughness"], spec["roughness"])
    put(["IOR"], spec["ior"])
    put(["Coat Weight", "Coat"], spec["coat"])
    put(["Coat Roughness"], spec["coatRoughness"])
    put(["Emission Color", "Emission"], common.hex_rgba(spec["emissive"]))
    put(["Emission Strength"], spec["emissiveStrength"])
    return material


def assign(obj, material):
    slots = obj.data.materials
    if len(slots) == 0:
        slots.append(material)
    else:
        slots[0] = material
    print(f"  {obj.name} -> {material.name}")


if __name__ == "__main__":
    main()
