# W-A — The product player

## Idea

A working handheld product player lets visitors flip through Jose’s software with physical-looking keys and open a real product directly from the first screen.

## Visual direction

The page takes its visual language from handheld electronics, industrial drawings and pixel art. The oversized typography provides the scale of a personal portfolio. The small mechanical details give the interface a sense of touch.

The player is drawn entirely in CSS and inline SVG. Each product has its own pixel illustration, with a serving dome for Costo Claro, a document and pencil for ResumeYa, and an envelope with a checkmark for QuoteFlow.

## Color

| Use | Hex |
| --- | --- |
| Hero background | `#F5F6F8` |
| Product section | `#FFFFFF` |
| Primary ink | `#101114` |
| Secondary text | `#434750` |
| Electric blue | `#2148EC` |
| Player casing | `#244CF5` |
| Screen | `#DFEBFF` |
| Action key | `#EAFF54` |
| Footer | `#12141A` |

The bright yellow key is reserved for opening the selected product. Blue carries the identity through typography, illustration and the portrait placeholder.

## Typography

DM Sans 900 gives the headline its compact, heavy silhouette. DM Sans 400 and 700 handle paragraphs, navigation and actions. IBM Plex Mono 500 supplies the smaller technical details and player readout.

All four static Latin font files are self-hosted.

## Layout

The desktop hero puts Jose’s introduction beside the player on a dotted drafting surface. The two areas scale with the viewport. On phones, the introduction sits directly above the player, keeping its controls within easy reach.

The work section opens with a short explanation of the server checks. Three large editorial spreads alternate text and actual product screenshots. The client sites occupy a short list below the products.

The dark closing section pairs Jose’s biography with a pixel monogram. The monogram occupies the future portrait slot so the composition is complete without a photograph.

## Interaction and accessibility

The arrow keys change the selected product, its illustration, the position indicator and the destination of the main action. Keyboard users can also use the left and right arrow keys while focused inside the player.

The player starts on Costo Claro. Without JavaScript, the first demo remains directly accessible through a full-width key, and every product retains its independent link further down the page.

Reduced motion removes animated transitions. Interactive elements have visible focus styles and minimum 48-pixel targets.

## Brand distinction

Wuevas leads with something visitors can operate. Its subject is Jose’s software, and the primary action takes visitors into that software.

The electronic object, pixel drawings, tight sans-serif typography and electric palette establish a portfolio identity distinct from ResumeYa’s editorial identity and Tampa Biz Solutions’ local business offering.

## Verification

The layout and interactions were reviewed from the code. Browser screenshots, runtime checks and font loading remain unverified because this design was produced without tools.

## 2026-12-30: combined version (Jose's pick)
Hero with the product player (design A) + the product section with the side menu that follows the page (design B), in A's colors. Client work uses the same section. `src/build_es.py` writes the Spanish page.
