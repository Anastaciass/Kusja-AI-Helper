# kusja

Your little companion for life beyond the scroll.

kusja is a personal iOS app. You open it, tap the character (or shake the phone, if you turned that on), get one activity, leave, and do it. You can come back and press Done. There is no account, no backend, and no cloud database.

The character on screen is still a **stand-in**, and the label on it says so, until `assets/character/kusja.glb` is in the repo. The GLB renderer is wired. It does not invent a mesh.

## Stack

| Piece | Choice |
| --- | --- |
| App | Expo SDK **58.1.3**, React Native **0.88.2**, TypeScript |
| Why this SDK | npm `latest` is SDK 58. SDK 59 exists only as the `next` tag (React Native 0.89). The plan asked for SDK 58 / RN 0.88 when it was available. |
| iOS | Deployment target **16.4**. Expo SDK 58 refuses anything lower. An iPhone 13 on iOS 18.7.8 can still install it, because 16.4 is below 18.7. |
| Data | `expo-sqlite` on the phone, with `PRAGMA user_version` migrations |
| API keys | `expo-secure-store`, iOS Keychain, **no access group** |
| AI | Gemini `gemini-3.5-flash-lite` when you save a key. Mistral only if you opt in. |
| Tests | Jest. `npm test` |

SDK 58’s minimum iOS version is 16.4, not 15.1. That is an Expo constraint, not a choice to drop the iPhone 13.

### Mistral is not a silent fallback

Mistral needs a paid plan. Its own docs (December 2026) say the free plan can create a key but API calls fail with HTTP 402 until you pay. Automatically calling Mistral when Gemini fails would bill you without asking. kusja only calls Mistral when **both** are true:

1. A Mistral key is saved in Settings.
2. “Mistral fallback” is on.

Otherwise a failed or missing Gemini request uses the offline ideas. The card shows a small “offline idea” chip. There is no error popup.

Gemini’s free tier (model `gemini-3.5-flash-lite`, checked against Google’s pricing page in December 2026) is free of charge and rate-limited. Google may use free-tier prompts to improve its products. kusja will not swap that model id for a paid-only model on its own. If Google renames it, change `GEMINI_MODEL` in `src/ai/providers.ts` and use Test key.

## Architecture

```text
screens  ->  domain (selection, calendar, backup)
         ->  ideas/createIdea
                ->  ai providers (Gemini, Mistral)
                ->  iTunes Search (podcasts only)
                ->  offline catalogs
         ->  sqlite repositories
         ->  Keychain (keys only, never in sqlite or backups)
character state machine  ->  activeRenderer (GLB, or the labelled stand-in when the file is missing)
```

One activity is chosen with equal probability among the ones that are switched on. It is not weighted by how many ideas it contains. The previous activity is skipped when more than one is enabled. Then:

- **static** shows the fixed line
- **localRandom** picks one line from the list
- **ai** asks the provider, checks the JSON with zod, and rejects a near-duplicate of a recent title

Podcasts are different. The model may only suggest a search. The card is filled from Apple’s iTunes Search API. If Apple does not return a match, kusja uses the small catalog in `src/data/podcasts.verified.json`. Those shows were looked up on 13 December 2026. The app never displays an episode name the model invented. Re-check them with `npm run verify-podcasts`.

Completed rows keep the text they had at the time, in the language they were in.

### Folder structure

```text
App.tsx                      navigation
src/screens                  home, calendar, activities, editor, settings
src/character                state machine, GLB renderer, stand-in fallback, clip map
assets/character             kusja.glb when it exists; test/pipeline-blob.glb is not the character
assets/sounds                CC0 UI cues (Kenney), see ATTRIBUTION.md
docs/character               asset contract and the Blender guide
tools/blender                Blender 4.x scripts that build a file the contract accepts
scripts/validate-glb.cjs     checks a GLB against the contract
src/domain                   selection, defaults, duplicates, backup schema
src/db                       SQL, migrations, repositories, expo-sqlite adapter
src/ai                       prompts, zod, Gemini, Mistral, iTunes
src/ideas/offline            bundled ideas, one file per category
src/secure/keys.ts           Keychain read/write
src/i18n/dictionary.ts       English and Russian
assets/fonts                 Playfair Display and Manrope (OFL), with Cyrillic
scripts/build-unsigned-ipa.sh
scripts/verify-podcasts.mjs
.github/workflows/ios-unsigned.yml
```

There is no timer and no duration on a card. The monthly line on the calendar is a count of saved moments, not a streak, score, or leaderboard.

## Windows development

You do not need a Mac to work on the JavaScript. You do need a Mac, or the GitHub Action below, to compile the native app.

1. Install Node.js 22.13 or newer.
2. Clone the repo and run `npm ci`.
3. Keys are **not** read from the environment. See `.env.example`. Paste them in the app later.

`npm test` and `npx tsc --noEmit` run on Windows.

### A dev build and Metro

The Release `.ipa` from CI already contains the JavaScript. It does not talk to Metro.

To work with a live reload:

1. Run the GitHub Action with variant **development**. Download that `.ipa` and install it with SideStore or Sideloadly (steps below).
2. On Windows, in this folder:

   ```bat
   npx expo start --dev-client --host lan
   ```

3. The phone and the PC have to be on the same Wi-Fi. Windows Firewall must allow Node on port 8081.
4. Open kusja. The dev client asks for the bundler. Enter `http://YOUR_PC_IP:8081`. The terminal prints the IP.
5. If the router isolates clients, `npx expo start --dev-client --tunnel` is the fallback. Tunnel needs a network path to Expo’s tunnel service.

`npx expo run:ios` needs Xcode. Skip it on Windows.

## CI: unsigned .ipa

Workflow: `.github/workflows/ios-unsigned.yml`, runner `macos-26` (Xcode 26, which React Native 0.88 needs).

It runs on:

- pull requests (release variant)
- version tags `v*` (release variant)
- **Actions → iOS unsigned IPA → Run workflow** (choose `release` or `development`)

`npm test` and `tsc` run first on Ubuntu. The Mac job then runs `scripts/build-unsigned-ipa.sh`: prebuild, a check that forbids keychain access groups, push, iCloud, and app groups, CocoaPods, `xcodebuild` with code signing off, then a zip named `kusja-unsigned-release.ipa`.

Download it from the run’s **Artifacts**. It will not install until you re-sign it. Public GitHub repos get Actions minutes, including macOS, without a paid plan.

This environment has no Xcode, so the unsigned build is verified by that workflow, not by a local compile.

## Install with SideStore

Summarised from the SideStore docs. If a screen has moved, follow [docs.sidestore.io](https://docs.sidestore.io/docs/installation/prerequisites).

1. On the iPhone, install **LocalDevVPN** from the App Store. Allow the VPN configuration. You will connect it whenever you install or refresh an app. Wi-Fi is required; cellular alone is not enough.
2. On Windows, install iTunes from Apple (or the Apple Devices app if iTunes will not see the phone).
3. Download **iloader** from [iloader.app](https://iloader.app/) or its GitHub releases. Do not take it from anywhere else. The MSI is the usual Windows installer. 32-bit Windows and Windows 10 on ARM are not supported.
4. Plug in the iPhone, unlock it, and tap Trust.
5. Open iloader, sign in with an Apple ID (it does not have to be the one on the phone; the password is case-sensitive), select the phone, and choose **Install SideStore (Stable)**. iloader places the pairing file as part of this.
6. On the phone: Settings → General → VPN & Device Management → trust the developer profile.
7. Settings → Privacy & Security → **Developer Mode** → on. The phone restarts. Confirm after restart.
8. Connect LocalDevVPN. Open SideStore. Sign in with the same Apple ID you used in iloader.
9. My Apps → tap the **7 DAYS** counter next to SideStore to finish the first refresh.
10. In SideStore, install `kusja-unsigned-release.ipa` (or the development one). Refresh kusja the same way before the 7 days run out: LocalDevVPN on, SideStore, tap the counter.

If SideStore later says the pairing file is bad (an iOS update often does this): in iloader, Delete Stored Pairing, trust the phone again, Manage Pairing File → Place next to SideStore.

Refreshing in place keeps the app’s data. Deleting the app deletes the database and the Keychain items.

## Sideloadly, if you want a second path

1. Install [Sideloadly](https://sideloadly.io/) on Windows, plus iTunes or Apple Devices.
2. Plug in the phone, trust the computer, turn on Developer Mode as above.
3. Drag the unsigned `.ipa` into Sideloadly, sign in with the Apple ID, and start the install.
4. Trust the developer profile under VPN & Device Management if iOS asks.
5. Before 7 days pass, connect the phone and install again with Sideloadly. An overwrite with the same bundle id keeps the data. Deleting the icon first does not.

## Free Apple ID limits

These are the limits this project is built around. Apple can change them.

- About **3** sideloaded apps installed at once.
- About **10** new App IDs per week.
- A signature lasts **7 days**, then the app will not open until you refresh it.
- Data stays if you refresh or reinstall over the same bundle id (`app.kusja`). A delete wipes it.
- No keychain access groups, push, app groups, or iCloud. The config plugin `plugins/withFreeAccountEntitlements.js` strips those if a library adds them. `expo-secure-store` is called **without** `accessGroup`.

`NSMotionUsageDescription` is a permission sentence, not an entitlement. iOS may show it only if shake-to-generate is used. Face ID is not used; a library still adds an unused sentence so the project builds.

## Keys and `.env`

`.env.example` is empty on purpose. The app does not read `EXPO_PUBLIC_` keys. Paste a Gemini key, and optionally a Mistral key, in Settings. Test key sends a read-only request and does not print the key.

To point Gemini or Mistral at a different **free** model, change the constant at the top of `src/ai/providers.ts`. To add another provider, implement `IdeaProvider` in that file and teach `providerPlan` when it may run. Do not call a provider that is not free unless the Settings screen says it may cost money and the user turned it on.

## The 3D character

`src/character/activeRenderer.ts` exports the renderer the home screen uses. That is the GLB renderer. `isStandIn` is false. While `assets/character/kusja.glb` is absent, or if the file fails to load, the renderer mounts `StandInRenderer` and the dashed label stays. The test blob in `assets/character/test/` is never that file.

`react-native-filament` 1.11.0 (the current release, May 2026) does not ship on this app. React Native 0.88 removed `RCTCxxBridge`, and the pod still casts the bridge to it, so the iOS compile fails. That is [margelo/react-native-filament#362](https://github.com/margelo/react-native-filament/issues/362), opened 7 December 2026 and still open, with no release after 1.11.0. The library also peers `react-native-worklets-core`, and this app already depends on Reanimated 4's `react-native-worklets`. Those two packages are not a supported pair. The view is `@react-three/fiber` 9.8.2 (the native entry) on `expo-gl`, which SDK 58 ships. It is OpenGL ES, not Filament's Metal path. Draco, meshopt, and KTX2 are off because their decoders are not reliable here.

The state machine in `src/character/machine.ts` does not know how the character is drawn. States: `idle`, `tap`, `shake`, `thinking`, `ideaFound`, `completed`, `drowsy`, `sleeping`, `wake`. Each one maps to a clip in `src/character/contract.json`. Sleep starts after 60 seconds of inactivity while the app is open and idle. A tap wakes. The GL view and the accelerometer stop when the app is in the background or the home screen is not focused. Reduce Motion (the switch, or iOS Reduce Motion) holds a pose instead of playing the loops. Shake is off until Settings says otherwise.

The model itself is not in the repo. The owner builds it in Blender with `tools/blender/` and `docs/character/blender-guide.md`. The contract (names, lengths, budgets) is `docs/character/asset-contract.md`.

Sounds: four short CC0 cues from Kenney's Interface Sounds, converted to m4a. See `assets/sounds/ATTRIBUTION.md`. The Settings switch is still off until you turn it on, and it is checked before `playCue`. The silent switch mutes them. They do not play in the background.

## Backup and restore

Settings → Export a backup uses the share sheet. The JSON includes activities, settings, completions, and generation history. It does not include API keys.

Settings → Import a backup replaces on-device data with the file after a confirmation. Keys already in the Keychain stay. A file from a newer `version` is rejected. Deleting an activity does not delete its history.

## What a Keychain key does not protect you from

- The key is on this phone, in the app’s default keychain (`AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY`). There is no custom access group.
- It is not in git, not in the JSON backup, and the app does not write it to logs. A mistake that logs a request URL or header could still leak it; the Gemini call puts the key in a header, not the query string, so a normal URL log is not enough to reveal it.
- Anyone who can unlock the phone and read the keychain, or a full device backup taken while the items are included, can extract it. `THIS_DEVICE_ONLY` is meant to keep it out of a restore onto a different device. A re-sign that changes the team id, or deleting the app, drops the key. You will paste it again.
- The key is sent only to Google or, if you opted in, to Mistral, over HTTPS. kusja cannot stop those companies from storing the prompt under their own terms.
- This is not a substitute for a server that holds the key. A personal app on a personal phone does not have one.

## Fonts and icons

Playfair Display and Manrope are under the SIL Open Font License. The license texts are in `assets/fonts/`. Both files include Cyrillic. Icons are [Phosphor](https://phosphoricons.com/) (MIT) via `phosphor-react-native`.

## What was not run on a phone

Unit tests and `tsc` were run here. The pipeline GLB was loaded with three.js in Node. It was not drawn. There is no Xcode and no iPhone in this environment, so the GL view, the raycast, the silent switch, and the unsigned install are verified by the GitHub macOS build and then by you. `npx expo prebuild --platform ios` was run here before this phase and the entitlements file was an empty plist, deployment target 16.4, bundle id `app.kusja`. Do not treat this README as a claim that the character has been seen on a phone.
