# Pass 18 · Current Studio

White canvas and surfaces, botanical ink and accents, Inter Variable for UI, IBM Plex Mono for evidence. Shared spacing uses a 4px step, 12px gaps and 16px panel insets. Primary controls target 36px on desktop and at least 44px on narrow or coarse-pointer devices. Dark mode remains future work. See the [verification record](PASS_18_VALIDATION.md). Earlier visual audits follow.

# Intentline design-system gap review

## Pass 13 · Quiet Precision light theme

Studio now presents Intentline with the tagline “Built as intended.” The following choices implement the approved direction. Their exact values and the new line mark are provisional pending design review.

| Role | Implementation |
| --- | --- |
| Canvas and foreground | Warm ivory #F8F7F0, near-white #FFFEFA and botanical ink #152F26 |
| Interaction | #176346 actions, pale selection, visible focus on light and solid controls |
| Evidence | Amber warnings, blue information and green confirmation with text labels. Imported swatches retain their supplied colors. |
| Typography | Locally bundled Manrope Variable and IBM Plex Mono, SIL Open Font License 1.1. Both license texts ship in the production output. |
| Interaction timing | 150ms color changes. Reduced motion removes transitions. Native dialog provides guide dismissal. |
| Layout | Two panes above 850 CSS pixels, one column below with evidence navigation. Header and controls reflow at 540px. |

The drift configuration checks 18 root colors plus body background, body text and button color. The additional contrast tests check selected configured pairs at 4.5:1 for text and 3:1 for controls and focus. They cannot establish accessibility across arbitrary content or all rendered states. No baseline changes were made.

Outstanding work includes brand approval, dark Studio mode, broader component and spacing governance, physical-device review, screen readers and human validation. Dark theme comparisons in reports remain distinct from Studio appearance.

## Historical review before Pass 13

The approved direction is **Intentline — Built as intended.** Quiet Precision calls for a light-first experience with warm ivory, botanical ink and restrained green. This review used the built Explorer at 1280 and 320 CSS pixels and inspected the imported card report. The findings below are design judgments informed by the rendered UI and source. No visual rebrand shipped in this pass.

| Priority | Observed in Studio | Migration and acceptance evidence |
| --- | --- | --- |
| 1 | In style.css the body uses cool #f6f7fb, ink #202134 and violet #6041d9. The logo gradient, selected rows and proposal styling repeat violet. The header has no tagline. | Approve ivory, ink and green primitives. Map canvas, surface, foreground, action and focus roles. Place “Built as intended.” in onboarding or the empty report view. Verify both narrow and wide layouts. |
| 1 | A few variables coexist with raw colors across .badge, .warning, .changed and .confidence. The current policy checks only three body declarations. | Create semantic status pairs, preserve text labels, then consolidate badges and evidence panels. Migrate the policy alongside each token change. Measure 4.5:1 for normal text and 3:1 for meaningful controls and focus states. |
| 2 | Arial and default monospace provide limited hierarchy. At 320px background-color wraps inside its tag. | Select a licensed, locally served sans and code face. Define size, leading and numeric styles. Check long paths, 200% zoom and narrow reflow before locking metrics. |
| 2 | Duplicated row, panel, spacing and radius values make states hard to maintain. Keyboard evidence focus now moves on narrow screens. | Extract shared controls with focus, selected, disabled, error and empty examples. Give import success a concise announcement. Keep focus movement immediate and respect reduced motion for any transitions. |
| 3 | Theme previews compare token values. Studio itself has one light palette. | Introduce dark semantic overrides after light-mode approval. Verify contrast, status distinctions and native controls independently. Keep observed swatches faithful to report values in both modes. |

## Migration order

1. Capture current screenshots and confirm palette, typography licences and semantic role names with design. Do not copy sample token values into the product palette.
2. Introduce semantic variables behind existing components. Review header, filter controls, finding list and detail pane in small changes. Preserve keyboard operation and the CLI report contract.
3. Add visual regression cases for empty, invalid, partial, blocking and confidently resolved reports. Review with keyboard, screen reader and touch users before adding dark mode.

No approved hex values, font families or interaction timings were supplied. Those decisions remain open.
