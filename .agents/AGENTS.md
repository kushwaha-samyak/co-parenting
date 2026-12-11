# Maintaining repository skills

Root instructions apply. Keep skills portable: no absolute home-directory paths,
symlinks outside this repository, secret dependencies or mandatory personal tools.
Each skill needs YAML frontmatter with a matching folder/name and a description
that identifies when to load it. Load only relevant skills, not the whole catalog.

Keep business rules, architecture and acceptance evidence in their canonical docs;
skills should route to those sources, not duplicate a second product specification.
Check local Markdown links, referenced commands and realistic workflows after
edits. Validate frontmatter with the available skill-creator validator or an
equivalent parser. Do not add application tests solely to test instruction prose.

Copied foundation skills are maintained snapshots. Preserve repo-specific overrides
when importing upstream changes, especially the pinned Go/Expo stack, sensitive
cache policy, local development permission and Git/publication boundaries.
