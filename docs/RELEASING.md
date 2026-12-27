# Releasing the Android app

`npm run apk` builds the game, wraps it, signs it, checks it and puts it in `builds/`. It stops if the app asks for a permission that isn't listed in `tools/apk.mjs`, or if it could be debugged.

## What you need
- Node 22 or newer. Capacitor's own tool wants Node 24, and the script borrows one through `npx` if yours is older.
- JDK 21.
- The Android command line tools, with `ANDROID_HOME` set. Then `sdkmanager "platforms;android-37.0" "build-tools;37.0.0" "platform-tools"`.

If Maven Central answers 429 (too many requests), wait a while and run it again.

## The signing key
Android only accepts an update signed with the same key as the app it replaces. **If the key is lost, players have to uninstall, and uninstalling deletes their saves.** So make it once and look after it.

```
npm run key        # makes ~/.floatstreet/float-street.keystore and keystore.properties
```
The password is random and only ever written to `keystore.properties`. Copy that folder to a password manager or another private place today. Never put it in this repo, which is public.

The build looks for a key in this order:
1. The variables `FLOATSTREET_KEYSTORE` (path), `FLOATSTREET_KEYSTORE_PASSWORD`, `FLOATSTREET_KEY_ALIAS`, `FLOATSTREET_KEY_PASSWORD`.
2. The file named by `FLOATSTREET_KEYSTORE_PROPERTIES`.
3. `~/.floatstreet/keystore.properties`.
4. `android/keystore.properties`, which git ignores.
5. None of these: Android's debug key. The file name then ends in `-debug-key`. Good for trying things, not for handing out: each machine has its own, so the next build may not install over it.

## Making a release
1. Raise `version` in `package.json`. Android's own version number comes from it (1.2.3 becomes 1002003), and it must go up each time.
2. If an old save would no longer make sense, raise `SAVE_VERSION` in `src/save/migrate.ts` and add a step with a test.
3. Merge to `main`, then `git tag v0.4.0 && git push origin v0.4.0`, or run the Release workflow on `main` with **Draft a release** ticked. Publishing the draft then makes the tag. That starts the workflow once more, and it stops by itself because the release is there.
4. The Release workflow builds the app and drafts a GitHub release. Install that file on a real tablet over the last version, check your save is still there, then publish the draft.

To sign on GitHub, add these repository secrets (Settings, Secrets and variables, Actions):

| Secret | Value |
|---|---|
| `ANDROID_KEYSTORE_BASE64` | `base64 -w0 ~/.floatstreet/float-street.keystore` |
| `ANDROID_KEYSTORE_PASSWORD` | `storePassword` from `keystore.properties` |
| `ANDROID_KEY_ALIAS` | `floatstreet` |
| `ANDROID_KEY_PASSWORD` | `keyPassword` from `keystore.properties` |

Without them GitHub still builds the app, but signs it with a throwaway key, and the draft's title says not to publish it. Finish it on the machine that has the key:

1. Download the `-debug-key` file from the draft.
2. `npm run sign -- float-street-0.4.0-debug-key.apk`. This signs it again with the real key, and stops if that isn't the key earlier releases used.
3. Put the new file on the draft, delete the `-debug-key` one, fix the title and publish.

## For the Play Store
Make a new upload key with `node tools/make-key.mjs ~/float-street-upload` and turn on Play App Signing, so Google keeps the real key and a lost upload key can be replaced. The store takes a bundle, not an APK: run `./gradlew bundleRelease` in `android/`. An app from the store can't update a sideloaded one unless both are signed with the same key, so choose that before giving the game to many people: Play App Signing lets you hand over an existing key.

## Things not to change
- The app id `com.gearboxgit.floatstreet`, and `hostname` and `androidScheme` in `capacitor.config.json`. Saves belong to `https://localhost` inside this app. Change any of them and every player's houses vanish from view.
- `minWebViewVersion` is 111 (March 2023). The build targets the same browser, in `vite.config.ts`. Keep the two together.

## What is in the app
No permissions, no analytics, no adverts, no accounts. Nothing is fetched while playing. When friends arrive the app will need `INTERNET`: add it to the manifest and to `ALLOWED` in `tools/apk.mjs`.
