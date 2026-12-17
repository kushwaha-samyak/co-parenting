# Android Firebase client configuration

`android-client.json` is ignored by Git. Android build and explicit Play upload
workflows materialize it from the repository Actions secret
`ANDROID_GOOGLE_SERVICES_JSON` using `scripts/materialize-firebase-client.py`.
The writer checks project/package identity, refuses server credentials, writes
with owner-only permissions and never logs the configuration. Fork checks and
iOS builds do not receive the secret. The repository-root `.easignore` includes the materialized file
in the private Android build upload; do not commit it.

For local Android builds, download the Android app's google-services.json from
[Firebase project settings](https://console.firebase.google.com/project/co-parenting-517401/settings/general/),
then save it as `apps/mobile/firebase/android-client.json`. Do not paste it into
chat, logs or a commit. It must identify package `app.tesserix.coparenting` and
project `co-parenting-517401` / `185081039449`.

To replace the client API key, use
[Google Cloud Credentials](https://console.cloud.google.com/apis/credentials?project=co-parenting-517401).
Preserve Android application restrictions for the package and approved signing
certificate SHA-1 fingerprints; allow only Firebase Installations and FCM
Registrations APIs. Update the downloaded JSON locally, then upload it without
printing the payload:

```sh
gh secret set ANDROID_GOOGLE_SERVICES_JSON --repo kushwaha-samyak/co-parenting < apps/mobile/firebase/android-client.json
```

The setting is under repository Settings → Secrets and variables → Actions.
Rebuild and verify Android registration before revoking the old key. Existing
installed binaries retain the old key until updated. This Firebase client key
is necessarily embedded in Android binaries; secret storage keeps it out of
source/history but cannot make a distributed client key confidential. Firebase
restrictions and server-side authorization remain essential. EAS holds the
separate FCM V1 sender credential; never put that server credential in this file.
