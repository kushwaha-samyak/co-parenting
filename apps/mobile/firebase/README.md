# Android Firebase client configuration

`android-client.json` is public Firebase Android client configuration for
`app.tesserix.coparenting`, project `co-parenting-517401` / `185081039449`.
It contains no private key, OAuth secret, refresh token or server credential.
The client API key identifies the app; it grants no family-data or send access.
Its API restrictions permit only Firebase Installations and FCM Registrations,
and its application restriction permits this package with existing release
certificate SHA-1 `3adaf9964e8cb06538131aece270d11942650e5e`.
The signed-APK workflow verifies that certificate before publishing an artifact.
Do not substitute debug or other-app credentials to bypass a failed registration.

The Expo config plugin disables Firebase messaging auto-initialization and
analytics collection. `registerPhoneReminders` requests an Expo/device token only
after OS notification permission; the Firebase token request remains explicit.
EAS retains the separate FCM V1 sender credential. It is never bundled here.
Rebuild the Android binary after changing this configuration. A successful APK
build and credential assignment are not physical notification-delivery evidence.
