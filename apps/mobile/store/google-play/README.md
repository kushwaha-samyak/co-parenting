# Google Play listing artwork

The 11 December 2026 listing uses the existing two-leaf brand mark, warm cream background and muted green palette. `listing.en-AU.txt` is the copy saved in the English (Australia) Console draft. The store icon is full bleed; Google applies its own display mask. SVG sources preserve editable artwork.

Exports:

```sh
rsvg-convert apps/mobile/store/google-play/icon.svg -o apps/mobile/store/google-play/icon.png
rsvg-convert apps/mobile/store/google-play/feature-graphic.svg -o apps/mobile/store/google-play/feature-graphic.png
```

`icon.png` is 512 × 512, 9,401 bytes. `feature-graphic.png` is 1024 × 500, 32,205 bytes. PNG headers/dimensions/file sizes and SVG parsing were checked, the feature artwork was visually inspected, and Play Console accepted both dimensions. These are store assets; the installed binary was not rebuilt.

Console confirmed **Your changes have been saved** after both assets and copy were added. This is a draft, not an approved or published branded listing. At least two authentic phone/tablet app screenshots remain required. Do not substitute generated interface mockups for screenshots of the application.

Google's internal-track explanation states: “Until your app set up is complete and your app has been reviewed, internal testers will see a temporary app name when downloading your app. This name is automatically generated.” The existing internal release remains available to its two invited testers. This listing change does not authorize moving the application to a public track or creating a production backend.
