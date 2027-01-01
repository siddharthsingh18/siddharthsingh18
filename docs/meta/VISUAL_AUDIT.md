# Visual Audit

This audit defines the quality bar for the major README and docs SVGs.

## Audit Scope

Major visuals are the SVGs used as navigation, headers, lab cards, project cards, profile maps, collaboration panels, and AI-domain diagrams under `docs/assets/svg/`.

## Current Standard

| Requirement | Standard |
| --- | --- |
| Text readability | Text must fit inside its visual container and remain readable at README widths. |
| Layout | Shapes, labels, routes, and subtitles must not overlap. |
| Spacing | Dense panels need clear gutters between title, content, and footer zones. |
| Motion | Border motion is slow, core pulses are subtle, and route signals are staggered. |
| Repetition | New SVGs should use a distinct composition unless they are part of a matched set. |
| Accessibility | Every major SVG usage needs useful alt text in the Markdown file that embeds it. |

## README-Level Visuals

| Asset | Role | Decision |
| --- | --- | --- |
| `docs/assets/svg/pages/system_access_title.svg` | Section title | Keep. It gives the portal area a clear entry point. |
| `docs/assets/svg/system/portal_main.svg` | Primary GitHub system portal | Keep prominent. Main entry into repositories and sections. |
| `docs/assets/svg/system/algorithm_lab.svg` | LeetCode Algorithm Lab card | Keep, paired with Competitive Arena and AI Systems Lab. |
| `docs/assets/svg/system/competitive_arena.svg` | CodeChef Arena card | Keep, paired with the other track cards. |
| `docs/assets/svg/system/ai_systems_lab.svg` | AI Systems Lab card | Keep, paired with the other track cards. |
| `docs/assets/svg/system/explore_labs_button.svg` | Dedicated labs CTA | Keep. Opens the Algorithm Lab & Credentials page. |
| `docs/assets/svg/pages/siddharth_core.svg` | Identity/capabilities panel | Keep. Carries Siddharth's build systems, DSA, and education summary. |
| `docs/assets/svg/system/vital_statistics.svg` | Vital Statistics telemetry panel | Keep. Displays `2,164` last-year contributions, `11`-day current streak, `30`-day longest streak, 137-day heatmap, DSA metrics, test counts, and core stack. |
| `docs/assets/svg/system/profile_architecture.svg` | System map | Referenced in docs architecture overview to map navigation across docs. |
| `docs/assets/svg/pages/tech_projects_panel.svg` | Projects route | Keep as navigation in the 3-column ecosystem table. |
| `docs/assets/svg/pages/ai_domains.svg` | AI domain route | Keep as navigation in the 3-column ecosystem table. |
| `docs/assets/svg/pages/collaboration_panel.svg` | Collaboration route | Keep near the contact section. |

## Docs-Level Visuals

| Asset group | Standard |
| --- | --- |
| Navigation SVGs | Consistent size and simple labels (`home`, `projects`, `ai_domain`, `labs`, `github`, `collaboration`). |
| Project cards | Slow border animation, crisp metrics/tags, no competing motion across panels. |
| Collaboration diagrams | Structured matrices highlighting internship readiness and engineering standards. |
| AI-domain diagrams | Radar and doctrine blueprint grounded in RAG, vision, backend, and DSA work. |
| Lab diagrams | Clean spacing for Algorithm Lab, Competitive Arena, and AI Systems Lab. |

## Restraint Rule

Do not add a new major visual if a text section would be clearer. Add visuals when they improve navigation, compress a complex comparison, or make the profile system easier to inspect.

## Verification

Run the local link, SVG, and alt-text checks after asset movement:

```bash
npm run check
```

For layout-sensitive SVG edits, inspect the rendered result in GitHub preview or a browser before committing.
