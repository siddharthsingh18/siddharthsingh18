# Documentation Index

This folder contains the deeper profile pages behind Siddharth Singh's main GitHub README.

<p align="center">
  <img src="./assets/svg/system/profile_architecture.svg" width="92%" alt="Profile architecture map from README to GitHub, Projects, Algorithm Lab, AI Domains, and Collaboration" />
</p>

## Main Pages

| Page | Purpose |
| --- | --- |
| [Projects](./pages/PROJECTS.md) | Selected engineering projects, open-source PRs, current direction, and first-look guidance. |
| [AI Domains](./pages/AI_DOMAIN.md) | Technical domains behind the profile: LLMs & RAG, computer vision, FastAPI backends, AI security, full-stack UI, and DSA. |
| [Algorithm Lab](./pages/LABS.md) | LeetCode (`motavirus`), CodeChef (`motavirus`), DSA roadmap, Coursera certifications, and achievements. |
| [Collaboration](./pages/COLLAB.md) | Internship availability, technical collaboration interests, fit matrix, operating style, and contact path. |

## Maintenance Pages

| Page | Purpose |
| --- | --- |
| [Roadmap](./meta/ROADMAP.md) | Near-term direction for AI systems, open-source contributions, DSA milestones, and profile docs. |
| [Style Guide](./meta/STYLE_GUIDE.md) | SVG layout, color, spacing, alt text, and visual restraint rules. |
| [Motion System](./meta/MOTION_SYSTEM.md) | Animation timing and intensity guidance for profile SVGs. |
| [Asset Index](./meta/ASSET_INDEX.md) | Inventory of major SVG assets and where they are used. |
| [Visual Audit](./meta/VISUAL_AUDIT.md) | Current SVG quality bar for layout, motion, spacing, and accessibility. |
| [Showcase Strategy](./meta/SHOWCASE_STRATEGY.md) | GitHub, LinkedIn, and internship showcase messaging for sharing the profile system. |

## Local Checks

Run this before opening a pull request or after moving docs/assets:

```bash
npm run check
```

The local checks validate internal Markdown, HTML, and SVG links; SVG structure; and image alt text while ignoring unpublished folders such as `.git`, `.idea`, `.local`, `node_modules`, and `output`.

Available commands:

| Command | Purpose |
| --- | --- |
| `npm run check:local` | Validate internal links and local asset references. |
| `npm run check:svg` | Check SVG assets for expected structure. |
| `npm run check:alt` | Confirm image alt text is present in Markdown/HTML. |
| `npm run check` | Run the full local quality gate. |

GitHub Actions remains the full remote link checker for badges and external URLs.

## Asset Folders

| Folder | Contents |
| --- | --- |
| [`assets/svg/system/`](./assets/svg/system/) | Main profile system cards, lab visuals, buttons, and architecture maps. |
| [`assets/svg/projects/`](./assets/svg/projects/) | Project showcase cards and project-page visual panels. |
| [`assets/svg/pages/`](./assets/svg/pages/) | Core identity panel, AI domain diagrams, collaboration matrices, and page headers. |
| [`assets/svg/navigation/`](./assets/svg/navigation/) | Navigation buttons used across docs pages. |
| [`easter-eggs/`](./easter-eggs/) | Hidden/easter-egg content. |

## Root And GitHub Files

The profile README stays at the repository root. GitHub-recognized community files live under `.github/` to keep the root cleaner while preserving GitHub conventions:

- [`../README.md`](../README.md)
- [`../.github/CONTRIBUTING.md`](../.github/CONTRIBUTING.md)
- [`../.github/CODE_OF_CONDUCT.md`](../.github/CODE_OF_CONDUCT.md)
- [`../.github/SECURITY.md`](../.github/SECURITY.md)
