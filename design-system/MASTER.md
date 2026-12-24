# Security camera · Visual system

Use the same type, icon silhouettes, status language and spacing on the web and phone.
Footage gets the most space. Keep the camera name, connection and recording state
legible at a glance. Give the next action more contrast than secondary controls.

[Tokens](tokens.json) define the values. [Open the specimen](preview.html) offline
to compare themes and try the controls. Its form uses temporary sample values.

## Colour and hierarchy

Start in dark mode. Offer light with the same hierarchy. Switch the entire theme
by role, including status colours. Leave camera pixels unchanged.

| Role | Use |
| --- | --- |
| canvas / surface | Page / inset controls, tools or a group that needs separation |
| divider / outline | Decorative rule / necessary control boundary |
| text / muted | Primary reading / supporting information and timestamps |
| action / onAction | Highest priority fill / its content |
| hover / focus | Neutral pointer feedback / keyboard ring |

Keep lists flat, with aligned columns and one thin rule between rows. Use space
before adding containers. Avoid repeated cards, decorative metrics, shadows,
gradients, blur and ornamental graphics. Use 4-unit corners on controls and
6 on media. Reserve circles for symbols such as a recording dot.

| State | Visible cue | Meaning |
| --- | --- | --- |
| Online | Green Wifi + Online | Camera connected |
| Recording | Red filled Circle + Recording | Capture in progress |
| Offline | Muted WifiOff + Offline | Connection lost |
| Warning | Amber TriangleAlert + specific message | Attention needed, e.g. Storage low |

Show connection and capture independently. Viewing live video does not imply
recording. On disconnect replace stale live indicators with Offline and a
last-seen timestamp. Use opaque neutral backing for information over video.
Never communicate an event through colour or blinking alone. Announce meaningful
changes once to assistive technology and keep ticking timers quiet.

## Type and icons

Use the token family order and disable standard, contextual and discretionary
ligatures and contextual alternates. Keep timestamps and identifiers literal,
with tabular digits. Use sentence case. Limit upper case to short metadata.

| Style | Size / line | Weight | Example |
| --- | --- | --- | --- |
| title | 32 / 40 | 600 | Page name |
| heading | 20 / 28 | 600 | Camera or section name |
| body | 16 / 24 | 400 | Instructions and field values |
| control | 14 / 20 | 600 | Buttons and state labels |
| meta | 12 / 18 | 400 | Supporting timestamp or resolution |

Use Lucide with a 2-unit stroke on its 24-unit grid, 16 inline and 20 in controls.
Match adjacent text colour. Hide redundant icons from screen readers and give
standalone actions explicit accessible names.

## Layout and interaction

Token dimensions are logical units (CSS px, pt or dp). Convert type and line
heights to scalable equivalents such as rem or sp. Honour system text size,
safe areas and zoom. Icon stroke uses SVG coordinates. Colours are sRGB hex.
Durations are milliseconds.

- Use the 4-unit scale. Leave 8 between controls, 12 inside controls, 16 between
  related rows, 24–32 between groups and 48–64 between major sections.
- Start with one column and 16 side insets. At 768 units, allow 32 insets and
  adjacent groups when content fits. Centre the working area up to 1088 units.
  Wrap actions and move secondary metadata below the name before clipping.
  Preserve source aspect ratio and keep controls reachable in landscape.
- Use one solid primary action per group. Outline secondary actions. Use neutral
  hover fill for secondary actions and underline primary text on hover. Invert
  or underline on press. Keep disabled labels legible, suppress activation and
  explain why an action is unavailable. Keep busy controls stable with a verb
  such as “Saving…” and prevent repeated submission.
- Give fields persistent labels. Place specific errors beside the field and
  associate them programmatically. Retain the entered value. Pair switches or
  checkboxes with visible names and expose their checked state.
- Make targets at least 48 × 48. Support keyboard and touch equally. Provide
  buttons for gesture actions. Keep a 2-unit focus ring with a 3-unit gap visible.
  Limit feedback to 120 ms colour changes and remove transitions for reduced motion.

## Review

Check both themes at 320, 390, 768 and desktop widths, in landscape and at
200% text size. Verify readable wrapping, logical focus order and visible labels.
Require 4.5:1 for text and 3:1 for essential graphics, control edges and focus
against adjacent surfaces. Test long names, unavailable footage and storage
warnings. Keep the preview’s embedded theme map aligned with the JSON.
