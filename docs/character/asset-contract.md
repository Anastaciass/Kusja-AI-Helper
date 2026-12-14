# Kusja asset contract

The phone plays one GLB. This file is the agreement between Blender and the app. The machine-readable copy is `src/character/contract.json`. The validator, the Blender scripts, and the clip map all read that JSON. If a name changes, change the JSON and then the docs.

The app shows the labelled stand-in until `assets/character/kusja.glb` exists and loads. The file `assets/character/test/pipeline-blob.glb` is a rigged blob for tests. It is not Kusja, and the validator rejects it if you drop it in as the character.

## File

| | |
| --- | --- |
| Character | `assets/character/kusja.glb` |
| Test blob, never shipped as the character | `assets/character/test/pipeline-blob.glb` |
| Format | glTF 2.0 binary (`.glb`) |
| Unit | 1 unit = 1 meter |
| Up | +Y |
| Front | +Z, toward the camera |
| Bind-pose height | 0.90 m to 1.40 m, aim for 1.15 m |
| Center | the origin is between the ears, center X within 0.20 m |

Blender is Z-up and the face looks down -Y (Numpad 1, front view). The exporter converts that. Do not also rotate the armature 90 degrees in the exporter.

The renderer frames the bounding box, so a few centimetres of error still fits on screen. The validator does not. It measures the bind-pose vertex box after node transforms, not after skinning. Apply scale on the mesh and the armature before export.

## Bones

Names are exact, including the zeros and the `_L` / `_R` suffix. Left is the character's left. Extra bones are allowed. A missing name fails the validator.

```text
root
  body
    head
      ear_L_01
        ear_L_02
          ear_L_03
      ear_R_01
        ear_R_02
          ear_R_03
      earModule_L
      earModule_R
      eye_L
      eye_R
      forehead
    paw_FL
    paw_FR
    paw_BL
    paw_BR
    tail_01
      tail_02
        tail_03
          tail_04
            tail_05
              tail_06
```

`root` sits at the origin. `body` is the chest. `head` carries the ears, the headphone-like ear modules, the eyes, and the forehead oval. The tail is six bones so it can curl. Four paws: front left, front right, back left, back right.

`tools/blender/create_armature.py` builds this hierarchy in a plausible rest pose. Move the heads and tails onto the mesh. Do not rename.

## Shape keys

On whichever mesh should deform. Blink keys belong on the eye meshes when the eyes are separate objects. The expression keys belong on the head or body. The validator only cares that each name exists on some mesh.

| Name | What it should do when the slider is 1 |
| --- | --- |
| `blink_L` | Left eye closes |
| `blink_R` | Right eye closes |
| `happy` | The idea face: soft cheeks, a small smile |
| `surprised` | Eyes a little wider, ears slightly lifted if they are on this mesh |
| `sleepy` | Lids heavy, head visually softer |
| `thinking` | A small asymmetric squint or brow |
| `curious` | A slight lean of the muzzle or brow, used with happy when an idea lands |

Empty keys are valid. They export and the phone sets them; nothing moves until you sculpt.

The phone writes these weights itself after each animation frame. Shape-key curves inside a clip are for preview in Blender. On the phone they are replaced:

| State | Weights |
| --- | --- |
| idle | none, plus an occasional blink |
| tap | surprised 0.9 |
| shake | surprised 1 |
| thinking | thinking 1 |
| ideaFound | happy 1, curious 0.35 |
| completed | happy 1 |
| drowsy | sleepy 0.65 |
| sleeping | sleepy 1, blink_L 1, blink_R 1 |
| wake | surprised 0.45 |

Blink timing, the hover, and the ear flick are procedural and turn off when Reduce Motion is on (the in-app switch or iOS Reduce Motion). Sleeping still shows closed eyes, because that is a pose, not a loop.

## Animation clips

24 fps. In Blender, frame 1 through `frameEnd` inclusive. Duration is `(frameEnd - frameStart) / 24`. The validator allows one frame of slack. The state machine keeps its own timers (`src/character/timing.ts`). A clip can finish early and hold its last frame, or get cut off when the state changes.

| Clip | State | Seconds | Frames | Loops on the phone |
| --- | --- | --- | --- | --- |
| `idle_loop` | idle | 4.00 | 1–97 | yes |
| `tap_jump` | tap | 0.50 | 1–13 | no |
| `shake_spin` | shake | 0.75 | 1–19 | no |
| `thinking_loop` | thinking | 3.00 | 1–73 | yes |
| `idea_found` | ideaFound | 1.25 | 1–31 | no |
| `celebrate` | completed | 2.50 | 1–61 | no |
| `drowsy` | drowsy | 2.00 | 1–49 | no |
| `sleep_loop` | sleeping | 4.00 | 1–97 | yes |
| `wake` | wake | 0.75 | 1–19 | no |

Crossfades are 0.10 s to 0.45 s, listed in the JSON. One-shot clips clamp on the last frame.

Starter keys from `create_actions.py`: idle bobs on `root` and sways `tail_01`; tap and the idea hop on `root`; shake turns `root`; thinking and drowsy and wake rotate `head`; celebrate is two hops. Replace the curves. Keep the names and the frame range.

## Materials

Untextured Principled BSDF is the look that is specified. The glossy toy read comes from roughness and coat, not from a paint texture.

| Material | Hex | Roughness | Coat | Emission |
| --- | --- | --- | --- | --- |
| `body_milk` | `#F7F2E8` | 0.28 | 0.40 | none |
| `accent_raspberry` | `#CC4A66` | 0.32 | 0.25 | none |
| `emissive_raspberry` | `#CC4A66` | 0.45 | 0.10 | `#CC4A66` at strength 2 |
| `eye_blue` | `#2F9FE0` | 0.08 | 0.85 | none |

Metallic is 0 on the body, the glow, and the eyes, and 0.04 on the accent. IOR is about 1.46, 1.50 on the eyes. Full numbers are in the JSON. `create_materials.py` writes them.

`body_milk` is the body, the outer ears, the tail, and the paws. `accent_raspberry` is the inner ears, paw pads, tail tip, and the headphone cushions. `emissive_raspberry` is the forehead oval and a thin ring on the ear modules if you split one. `eye_blue` is the iris. Extra materials (a dark pupil, a white catchlight) are allowed.

The renderer turns materials double-sided so a flipped normal does not make a part vanish. Fix the normals anyway. It also pulses `emissive_raspberry` while an idea is showing and during the celebrate pose.

## Budgets

| | |
| --- | --- |
| Triangles | 40,000 or fewer |
| Textures | 0, 1, or 2 |
| Texture size | 2048 on the long side, PNG or JPEG, embedded in the GLB |
| KTX2 | not supported. The validator rejects it |
| Draco | not supported. `KHR_draco_mesh_compression` fails the validator |
| meshopt | not supported. `EXT_meshopt_compression` fails the validator |

The renderer is `@react-three/fiber` on `expo-gl` (WebGL, not Filament). Draco, meshopt, and KTX2 need WASM decoders that are not reliable in React Native, and Filament's own texture path is not the one shipping here. Leave compression off in the glTF exporter. A 40k untextured character is small next to the app.

If a PNG is embedded and the phone cannot decode it, three.js drops that image and keeps the base color. Do not hide the raspberry or the eye blue in a texture only. Set the base color on the material.

## What the phone does besides the clips

- Hover bob on idle and thinking, a couple of centimetres.
- A blink about every 4.6 seconds, unless the state already closes the eyes.
- A small ear flick on `ear_L_01` and `ear_R_01` during idle, thinking, and the idea pose.
- A slow look on `head`, `eye_L`, and `eye_R`, except while drowsy or asleep.
- Raycast hit testing: a tap counts when it hits the mesh, not the empty margin. VoiceOver still activates the whole control.
- The clear color is the app background `#FAFBD1`. The view is that color rather than a transparent GL surface, because a transparent `expo-gl` view on iOS often comes up black. There is no ground plane. A soft disc sits under the bounds as a contact shadow.
- Lighting is an ambient fill, a warm key, a cool fill, and a raspberry rim. No shadow maps.
- `paused` (app background, or the home screen not focused) sets the render loop to never. Shake sensing already stops in those cases.
- Reduce Motion holds frame 0 of the current clip and the expression pose. It does not bob, blink, flick, or look around.

## Checks

```bat
node scripts/validate-glb.cjs assets/character/test/pipeline-blob.glb
node scripts/validate-glb.cjs --if-present assets/character/kusja.glb
npm test
```

CI runs the same commands. The character file is optional. The test blob is not.
