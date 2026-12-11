# Store presentation — 11 December 2026

Google Play Console target: Co-Parenting, app `4975190706728269342`, TESSERIX developer `8954783266163102142`. The observed default English (Australia) listing had only an app name, with descriptions and visual assets empty. The live internal listing showed the package-based unreviewed name and generic Android icon.

Saved the app name Co-Parenting, a 56-character short description, and 544-character full description. Uploaded `apps/mobile/store/google-play/icon.png` and `feature-graphic.png`. Console showed **1 of 1 assets** for each, dimensions **512x512** and **1024x500**, then **Your changes have been saved** after Save as draft.

Validation actually run: SVG parsing with ElementTree; PNG signature, dimensions and maximum file sizes checked with Python struct/pathlib; short-description length checked; feature graphic visually inspected. Files were exported using `rsvg-convert`. This artwork/copy-only change did not require application unit tests or a native rebuild.

Acceptance remains partial: no branded live listing or Google review is claimed. At least two real app screenshots remain missing. Console's temporary-name tooltip explicitly requires completed app setup and review. Existing internal testing remains active; neither track targeting nor application authentication changed.
