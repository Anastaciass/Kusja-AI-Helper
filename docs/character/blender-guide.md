# Making Kusja in Blender

You are building the GLB. The app already plays it. Until `assets/character/kusja.glb` is in the repo and passes the validator, the phone keeps the labelled stand-in. Do not try to make the stand-in look finished. It is supposed to look like a placeholder.

You do not need a Mac for any of this. You need Windows, Blender, and this repo. The unsigned iPhone build stays on GitHub Actions.

The pictures:

![Owner reference. This one wins on shape.](reference/owner-reference.jpg)

The reference above is the shape: big head, huge ears, headphone-like modules, oval on the forehead, small body, paws, curled tail. Ignore the laptop, the book, and the dark background. The eyes stay that glossy blue.

![Recolor concept. Color only. The shape drifts.](reference/recolor-concept.jpg)

The second picture is only color: milky white body, raspberry `#CC4A66` on the accents, a soft raspberry glow, blue eyes, floating on the cream app background `#FAFBD1`. Where the two pictures disagree about a curve, follow the first one.

Plan on **30 to 60 hours** if you have not rigged a character before, spread over a couple of weeks of evenings. A messy scan is the long pole, not the scripts. You can put a rough but valid GLB on the phone earlier than that. The scripts create the bones, the empty shape keys, the materials, and nine starter clips. The phone will bob, hop, and blink (the blink does nothing visible until you sculpt it) before the sculpt is pretty.

## 0. Install

**About 1 hour.**

1. Install [Blender 4.2 LTS or 4.5 LTS](https://www.blender.org/download/lts/) from blender.org. Not a random repack. The Microsoft Store build is fine if you can find `blender.exe`. The scripts target 4.2 and 4.5. They try to tolerate the 4.4 action-slot change. If a script prints an action-slot error and the keys do not appear, use 4.2 LTS.
2. Install Node 22 if the rest of the repo does not already run. `npm test` is how you know the file is legal.
3. In Blender: Edit → Preferences → Interface → turn on **Developer Extras** only if you want the Python console. You do not need add-ons from the internet.
4. Save the blend next to the repo or inside it as `kusja-01.blend`. Keep numbered copies. The scripts do not delete your mesh, but a bad decimate is easier to undo from a saved file than from Ctrl-Z.

Open a script with **Scripting** workspace → **Text → Open** → the file in `tools/blender/` → **Run Script** (Alt-P). The text block has to be the file on disk, not a paste, so it can find `common.py` and the contract.

Or from a command prompt, in the repo:

```bat
"C:\Program Files\Blender Foundation\Blender 4.5\blender.exe" --background kusja-01.blend --python tools\blender\create_armature.py
```

Anything after `--` is for the script (`--input`, `--out`).

## 1. A base mesh, without the laptop

**1 to 3 hours, mostly waiting on a Space and throwing away bad results.**

The mesh has to come from a free image-to-3D tool. You will throw away the first few.

Before you upload anything, make a square crop of the **first** reference and paint out the laptop and the book. Paint or [Photopea](https://www.photopea.com/) is enough. Fill those areas with a flat color close to the body. If you upload the picture as-is, the mesh will contain a laptop.

Use a Hugging Face Space whose owner you can identify:

- **TRELLIS** (the original Microsoft model). Code and weights are MIT. Look for a Space run by Microsoft or by Jeffrey Xiang (a TRELLIS author), for example a Space titled TRELLIS under `JeffreyXiang`. Confirm the owner on the Space page before you upload. Your image is sent to that Space.
- **TRELLIS.2** (`microsoft/TRELLIS.2` on Hugging Face). The model card says the weights are MIT. The official pipeline also calls NVIDIA libraries (`nvdiffrast`, `nvdiffrec`) whose licence is non-commercial, and background removal may be a non-commercial model. Microsoft has said those NVIDIA libraries are for visualization and can be skipped if you only need the mesh. Download the mesh, delete its textures in Blender, and use the Kusja materials. Do not ship NVIDIA's libraries. If you might ever sell the app, read the TRELLIS.2 licence thread before you rely on that mesh. This personal app is not that decision, but the thread was still open in 2026.

Do not use:

- **Hunyuan3D.** Its licence excludes the EU. Skip it.
- **Tripo's free plan.** Those outputs are public and non-commercial (check the pricing page; the terms move). That is a bad fit for a private companion, even one you only sideload. A paid Tripo plan is a subscription, and this project does not use those.

Download a GLB. If the ears are fused to the head, or the tail is a ribbon, generate again with the same crop. Three tries is normal. You want a single closed-ish character, no floor, no laptop.

**Checkpoint.** Open the GLB in Blender (File → Import → glTF). The silhouette should read as the first reference within five seconds: two ears, a round head, a small body, a tail. If you cannot tell the front from the back, generate again. Do not start retopology on a mesh you cannot recognise.

## 2. Clean and stand it up

**1 to 2 hours.**

Open `tools/blender/import_clean.py`. Set `INPUT` to the GLB path, or leave it empty if you already imported.

```python
INPUT = r"C:\kusja\trellis.glb"
ROTATE_X = 0.0
DECIMATE_TRIS = 20000
```

Run the script. It keeps the raw import in the collection `kusja_import` and puts a cleaned copy in `kusja_clean`. The copy is welded, normals are pointed outward, it is decimated toward 20,000 triangles if it was heavier, scaled to about 1.15 m, and sat on Z = 0.

**Checkpoint.** Press Numpad 1. You should see the face: two eyes, the forehead oval, ears going up. Press Numpad 7. You should see the top of the head, not the belly. Press Numpad 3. You should see a side, with the tail behind the body. If the character is lying on its face, set `ROTATE_X = 90` or `-90`, delete the `_clean` object, and run the script again. Do not move on while the face is on the floor. The rest of the pipeline assumes Z is up and the face looks toward you in front view.

The Info editor (or the system console, Window → Toggle System Console) prints the height and the triangle count. Height should be about 1.15. Triangles should be at or under 20,000 before you separate parts. Separating does not add triangles.

## 3. Separate the parts

**3 to 8 hours.** This is the tedious part. The scripts cannot guess which triangles are an ear.

You want separate objects, because weighting a whole ear to `ear_L_01` is much easier than painting a fused scan:

| Object name | Material it will get |
| --- | --- |
| `body` | `body_milk` |
| `head` | `body_milk` (or leave the head on the body if the neck is one volume) |
| `ear_L`, `ear_R` | `body_milk` |
| `ear_inner_L`, `ear_inner_R` | `accent_raspberry` |
| `earModule_L`, `earModule_R` | `accent_raspberry` |
| `forehead` | `emissive_raspberry` |
| `eye_L`, `eye_R` | `eye_blue` |
| `tail` | `body_milk` |
| `tail_tip` | `accent_raspberry` |
| `paw_FL`, `paw_FR`, `paw_BL`, `paw_BR` | `body_milk` |
| `pad_FL` and the other pads, if you bother | `accent_raspberry` |

Name them in the outliner (double-click). The material script matches those substrings. `earModule` is checked before `ear`, so the headphones do not turn milky.

In Edit Mode on the clean mesh:

1. Press `L` while hovering a loose island. If the ear is a separate shell, it selects. `P` → Selection splits it into its own object.
2. If the tool fused the ear to the head, select with circle select (`C`) or by painting a selection in front view, then `P`.
3. Hide what you have already split (`H`) so you can see what is left.
4. The eyes should be their own objects even if you have to cut a rough disc out of the face and replace it with a UV sphere (`Shift-A` → Mesh → UV Sphere, scale it down, put it in the socket). A clean sphere with `eye_blue` looks more like the reference than a lumpy scan eye, and blink is then a shape key on that sphere.
5. The forehead oval can be a scaled sphere or a flattened cube. The scan's oval is usually mush. A simple object you place by eye will read better.
6. Delete the laptop, the book, the floor, and any interior blobs. In Edit Mode, select a junk island with `L` and `X` → Vertices.

Move the finished objects into the collection `kusja` (M → the collection, or drag in the outliner). Leave `kusja_import` alone as your backup.

**Checkpoint.** In front view, with overlays on, you can click each object in the outliner and see only that part highlight. Ears are not stuck to the head. Eyes are in front of the head, not inside it. There is no rectangle that used to be a laptop. Turn on X-ray and orbit once. If a part is inside another, move it out now.

## 4. If the surface is still garbage

**6 to 15 hours, and only if step 3 left you with a cratered scan.** Skip this if the separated parts are already smooth enough that you would put them on a shelf.

You do not need a paid remesher.

1. On a bad part, add a **Remesh** modifier, mode Voxel, voxel size around `0.008` (8 mm on a 1.15 m character). Apply it. Then Shade Smooth, and a Corrective Smooth or a light Smooth in Edit Mode.
2. If the voxel result melts the ears, skip remesh on the ears and build them from a scaled cube: extrude, loop-cut (`Ctrl-R`), smooth.
3. Shrinkwrap is the reliable beginner retopo. Add a new cube, subdivide a few times, add a **Shrinkwrap** modifier aimed at the scan, mode Project or Nearest Surface. Shape the cube in Edit Mode while the modifier is live. Apply when it sits on the scan. Then delete the scan part.
4. [Instant Meshes](https://github.com/wjakob/instant-meshes) is free (BSD) if you want quads from the scan. Export an OBJ, remesh there around 4,000 to 8,000 faces for the body, import back, and shrinkwrap if it drifted. You do not need it for the eyes, the oval, or the ear modules.

The contract is 40,000 triangles for the whole character. A toy like this looks right around 8,000 to 20,000. More triangles will not make it cuter. They will make the phone warmer.

UV unwrap only if you insist on a texture. The specified look is the Principled colors, no image. If you do unwrap: `U` → Smart UV Project, keep the image at 1024 or 2048, PNG, and still set the base color on the material so the phone has a color when it cannot read the image. No KTX2. The validator rejects KTX2, Draco, and meshopt.

**Checkpoint.** Each part is one object, smooth enough that the ear rim is a curve and not a staircase. Object → Shade Auto Smooth if a part looks faceted. The outliner names still match the table.

## 5. Materials

**1 to 2 hours.**

Run `tools/blender/create_materials.py`. It creates `body_milk`, `accent_raspberry`, `emissive_raspberry`, and `eye_blue` with the contract numbers, and assigns them from the object names. Run it again after you rename something. It will not overwrite your color tweaks unless you set `RESET_MATERIALS = True`.

Press `Z` and choose **Material Preview**. Not Solid, not Rendered.

**Checkpoint.** The body and the outer ears are warm white, not pure white and not grey. Inner ears, paw pads, the tail tip, and the ear modules are raspberry `#CC4A66`. The forehead oval glows the same raspberry, softly, not like a bulb. The eyes are glossy blue. The viewport background is Blender grey. That is fine. The phone background is cream. If a part is black, it has no material. If a part is pink-checker, the node tree broke. Run the script again with `RESET_MATERIALS = True` on that one pass.

You can add a tiny white sphere in each eye as a catchlight, material or not. An extra material is allowed. Do not rename the four required ones.

## 6. The armature

**4 to 10 hours**, most of it moving bones and checking weights.

Run `tools/blender/create_armature.py`. It adds `KusjaArmature` in the collection `kusja` with every bone in [the contract](asset-contract.md). Running it again prints that the armature already exists. Set `REPLACE_ARMATURE = True` only when you want to throw the bones away and start the pose over.

The rest pose is a guess for a 1.15 m character facing front view. Your mesh will not match it.

1. Select the armature, `Ctrl-Tab` or the mode menu → **Edit Mode**.
2. Click a bone. `G` moves it, `R` rotates it. Turn on **In Front** in the armature's Object Data properties (the green stick-figure icon) so you can see bones through the mesh.
3. Put `root` at the origin, between the feet, on the floor.
4. `body` through the torso. `head` from the neck to the top of the skull, stopping before the ears.
5. `ear_L_01` at the base of the character's left ear, `_02` in the middle, `_03` at the tip. Mirror on the right. Left is -X when the face looks down -Y.
6. `earModule_L` and `earModule_R` through the headphone discs, sticking out to the sides.
7. `eye_L` and `eye_R` from the head toward the eye, so rotating them later glances the gaze.
8. `forehead` through the oval.
9. `paw_FL`, `paw_FR`, `paw_BL`, `paw_BR` down the legs into the paws. If a back paw is tucked and barely visible, still place the bone. A missing name fails export.
10. `tail_01` at the base of the tail, then `_02` through `_06` along the curl.

Do not rename bones. Do not add `.001`. If Blender appended `.001`, you duplicated a bone. Delete the duplicate.

Parenting, the manual way, which you should do at least once so you know what happened:

1. Select a mesh, then Shift-select the armature (armature is the active object, outlined in yellow).
2. `Ctrl-P` → **Armature Deform** → **With Empty Groups**.
3. Select the mesh, `Ctrl-Tab` → **Weight Paint** is the wrong mode for "the whole ear is this bone". Instead: Edit Mode, select all vertices (`A`), Object Data properties → Vertex Groups → click the group with the **exact bone name** → Assign, weight 1.
4. An ear object gets weight 1 on `ear_L_01` only. The eye gets `eye_L`. The forehead oval gets `forehead`. The body gets `body`. The tail is the exception: it needs a falloff along the chain.

For the tail, `Ctrl-P` → **With Automatic Weights**, then Weight Paint. Red is 1, blue is 0. `tail_01` should be red at the base and blue at the tip. If a bone pulls the head when you pose the tail, those vertices are in the wrong group. Remove them (Weight Paint, subtract brush, or Edit Mode → Remove from the group).

There is a shortcut once the meshes are in the `kusja` collection. In `create_armature.py` set `PARENT_WITH_AUTOMATIC_WEIGHTS = True` and run it. Treat the result as a first pass. Ears and eyes almost always need the manual assign above.

**Checkpoint.** Pose Mode (`Ctrl-Tab` on the armature). Rotate `ear_L_01`. Only the left ear moves. Rotate `tail_03`. The tail bends in the middle and the head stays still. Rotate `eye_L`. The eye moves a little and the body does not. Move `root`. The whole character follows. If the mesh stays behind when the bone moves, that object is not weighted. If the whole body stretches when you move an ear, the body vertices are in the ear's group.

You can also File → Import the test blob `assets/character/test/pipeline-blob.glb` in a **new** scene to see bones with these exact names on a bunch of spheres. That file is not the character. Do not copy its mesh into your blend, and do not export it as `kusja.glb`. The validator will refuse it.

## 7. Shape keys

**3 to 8 hours.**

Run `tools/blender/create_shape_keys.py`. It adds empty keys:

- `blink_L` on an object whose name contains `eye_L`
- `blink_R` on `eye_R`
- `happy`, `surprised`, `sleepy`, `thinking`, `curious` on `head` or `body`
- If you never split the eyes, the blink keys go on the head or body too

Existing keys are not reset. Sculpting you already did is safe.

To sculpt one:

1. Select the eye or the head. Object Data properties → Shape Keys.
2. Click `blink_L`. The value slider is at 0. Set it to 1 while you edit, so you see the deformation. Set it back to 0 when you are done. The export should be at 0.
3. Edit Mode. Turn on **Shape Key Lock** if the menu offers it (the mesh edits only that key). Move the upper lid down, or scale the eye sphere on Z so it flattens. `O` turns on proportional edit, which is the kind way to move a lid.
4. `happy` is a small smile and a little cheek volume. `surprised` opens the eyes (scale the eye up a hair, or raise the brow on the head). `sleepy` drops the lids halfway and softens the mouth. `thinking` is asymmetric. `curious` is a small forward shift of the muzzle or brow.

You are not making film shapes. At value 1 the change should be obvious from arm's length and should not explode the silhouette.

**Checkpoint.** With all sliders at 0, the character is the rest pose. Drag `blink_L` to 1: only the left eye closes. Drag `happy` to 1: the face changes and the ears do not fly off. Drag it back to 0 before you save. The names in the list are exactly `blink_L`, `blink_R`, `happy`, `surprised`, `sleepy`, `thinking`, `curious`.

## 8. The nine clips

**8 to 16 hours** if you perform them. **Under an hour** if you keep the starter keys and only fix what looks wrong.

Run `tools/blender/create_actions.py`. It sets the scene to **24 fps**. Leave that alone. It creates one action per clip, with keys on the bones, and it will not replace an action you already edited unless `REPLACE_ACTIONS` is True.

Open the **Dope Sheet**, switch it to **Action Editor**, select the armature. The dropdown lists `idle_loop`, `tap_jump`, `shake_spin`, `thinking_loop`, `idea_found`, `celebrate`, `drowsy`, `sleep_loop`, `wake`. Press space to play. The frame range of each action has to stay what the contract says (see the table in [asset-contract.md](asset-contract.md)). You can change the curves between the first and last frame. Do not shorten the range. The last frame has to be keyed, or the duration shrinks and the validator fails.

What each clip is for:

| Action | Keep it feeling like |
| --- | --- |
| `idle_loop` | A slow hover. The starter moves `root` up 3 cm and back, and sways `tail_01`. Add a little ear drift if you want. |
| `tap_jump` | One hop, half a second. |
| `shake_spin` | A turn, not a violent spin. The starter yaws `root`. |
| `thinking_loop` | Head tilts, holds, returns. Three seconds. |
| `idea_found` | A small pop, ears perk. |
| `celebrate` | Two hops. Two and a half seconds. The phone leaves this state after 2.4 s, so the end can be a settle. |
| `drowsy` | Head droops and stays there. |
| `sleep_loop` | A very small breath. The eyes are closed by the app, not by this clip. |
| `wake` | Head comes back up. Three quarters of a second. |

The app also blinks, flicks the ears, looks around, and sets the face shapes. You do not have to key blinks. If you do, the phone replaces those curves at runtime.

**Checkpoint.** Play `idle_loop` and watch only the ears and the tail. Then `shake_spin`. Then `sleep_loop`. Nothing should stretch into a spike. If it does, the weights from step 6 are wrong. Fix the weights before you add more keys. A pretty animation on bad weights gets worse.

## 9. Export

**30 to 90 minutes the first time, then minutes.**

Put the armature and the skinned meshes in the collection `kusja`. Hide or delete cameras, lights, the raw import, and the test blob if you imported it into this file.

Open `tools/blender/validate_and_export.py`. Set:

```python
OUTPUT = r"C:\kusja\Kusja-AI-Helper\assets\character\kusja.glb"
```

Run it. It checks bone names, shape keys, materials, action lengths, and the triangle budget, then exports a GLB with Draco off, Y-up on, and all actions. If it prints errors, it does not write the file. Fix the listed name and run it again.

On the PC, in the repo:

```bat
node scripts/link-kusja-glb.cjs
node scripts/validate-glb.cjs assets/character/kusja.glb
npm test
npx tsc --noEmit
```

`link-kusja-glb` rewrites `src/character/kusjaModel.ts` so the app can `require` the file. Without that, Metro would fail the bundle when the GLB is missing, which is why the committed module returns null. Commit both the GLB and the rewritten module.

**Checkpoint, still on the PC.** The validator prints `ok (character)`. `npm test` is green. The GLB is a few megabytes at most, not hundreds. Open it once more in a new Blender file: front view shows the face, the actions are in the Action Editor, and you do not see a laptop.

## 10. The phone

The GitHub Action **iOS unsigned IPA** builds an unsigned `.ipa`. Download it, re-sign with SideStore or Sideloadly, the same way the README already describes. An IPA from before this phase has no `expo-gl` and no `expo-audio`. Install the new one. JavaScript from Metro is not enough for the 3D view.

On the phone, with the GLB linked:

- The dashed stand-in label is gone.
- The character sits on the cream background, not in a black box.
- Idle hovers. Tap hops and then the card appears. Shake turns. Thinking tilts. The idea face is the happy shape. Done plays the two hops. After a quiet minute the head droops, then the eyes close. A tap wakes.
- Taps on the empty cream beside the character do nothing. Taps on the body do.
- Settings → Reduce Motion, or the iOS setting, freezes the idle hover and the blink. Sleeping still has closed eyes.
- Settings → Sound is off until you turn it on. The cues are the Kenney CC0 taps described in `assets/sounds/ATTRIBUTION.md`. The silent switch still mutes them.
- Leave the app. The 3D view stops. Come back. It continues.

If the model fails to parse, the stand-in label comes back. That is the fallback, not a second character. Read the validator output before you blame the phone.

If a material is magenta, the shader did not compile. Re-export with coat weight 0 (set `coat` to 0 in the JSON for that material, or edit the Principled coat in Blender and export again). The base color still carries the look. This path was not watched on a device in the environment that added the renderer. The first time you see it is the first time anyone does.

## When you are stuck

| What you see | What it usually is |
| --- | --- |
| Script says it cannot find the contract | The text block is a paste, not Text → Open from `tools/blender`. Or set `KUSJA_CONTRACT` to the full path of `src/character/contract.json`. |
| Script says `KusjaArmature` already exists | It is protecting your edits. `REPLACE_ARMATURE = True` once, then set it back. |
| Validator: missing bone | A bone was renamed, or `.001` got appended. Fix the name in Edit Mode. |
| Validator: action is the wrong length | Scene fps is not 24, or the last key is not on the contract's last frame. |
| Validator: pipeline test blob | You exported `pipeline-blob.glb` or copied it onto `kusja.glb`. |
| Validator: too many triangles | Decimate the worst part. The eyes and the oval do not need density. |
| Phone still says stand-in | `kusja.glb` is not at `assets/character/kusja.glb`, or `link-kusja-glb` was not run and committed, or the GLB failed to load. |
| Ears do not move | The ear object is weighted to `body` or to nothing. Assign `ear_L_01`. |
| Whole body moves with the tail | Body vertices are in a tail group. Remove them. |
