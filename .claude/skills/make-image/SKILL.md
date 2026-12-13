---
name: make-image
description: Generate an image with OpenAI's image model and add it to this project (hero images, section backgrounds, product scenes, illustrations, icons, social/OG images). Use whenever Dani asks for an image, picture, graphic, illustration, background or visual to be created or added, or says something "should have an image". Not for logos, and not for photos of real people.
---

# Make an image and add it to the project

Dani wants images made and placed for her, without her generating them in ChatGPT and pasting them in. Generate with `scripts/make-image.mjs`, save the file into the project, wire it into the page, and show her before committing.

## Hard rules
- **Never generate or redesign a logo.** Use the project's existing logo files as they are. A logo can be passed as `--ref` only for color or style matching, and it must not appear redrawn in the output.
- **No images of real, identifiable people.** That covers Dani, her family, clients, Bri, counselors, and anyone else. Use real photos they supply, or scenes with no faces (hands, silhouettes, people from behind, objects, places). Never present a generated person as a real customer, team member or testimonial.
- **No trademarked characters, brands or logos** (Disney, sports teams, other companies' products).
- **No text baked into images.** Headlines, prices, dates and buttons stay in HTML so they're editable, accessible and spelled right. Exception: Dani explicitly asks for text in the image (e.g. a social graphic). Then check the spelling in the result.
- **The project's CLAUDE.md wins.** Read it first for brand colors, fonts, banned fonts (never Syne), motifs, faith/Scripture rules, and anything that's off-limits.
- **Never overwrite an existing image** unless Dani asked to replace that file (`--force`).
- Decorative candles or fire: flameless only. Image models add lit candles to party, cozy and romantic scenes on their own, so put "flameless LED candles only, no open flames" in any such prompt, and check the result.

## Steps
1. **Read the brief and the brand.** Pull colors (as names and hex), mood, audience and motifs from CLAUDE.md, the design tokens and the existing pages. Note where the image goes and its shape.
2. **Write the prompt** (in English, specific): subject, setting, composition (leave room where text overlays), lighting, color palette, style (e.g. editorial photography / flat illustration), and the limits ("no text, no logos, no faces"). Match the look of images already on the site.
3. **Draft when the direction is uncertain.** `--draft` uses the fast model at low quality, a few cents. Show Dani the draft, then make the final.
4. **Generate the final** from the repo root:
   ```bash
   node .claude/skills/make-image/scripts/make-image.mjs \
     --prompt "..." --out public/images/<page>-<what>.webp --size landscape
   ```
   - `--size`: `landscape` (1536×1024, heroes/banners), `portrait` (1024×1536), `square` (1024×1024), or `auto`.
   - `--ref <file>` (repeatable): a product photo, style example, or palette reference to follow. When starting from a real product photo, say in the prompt to keep the product exactly as it is and only change the scene, so listings don't misrepresent what ships.
   - `--transparent` with `.png`/`.webp`: cut-out graphics and stickers.
   - Default output is **WebP** (small, web-ready). Use `.png` only when transparency or a downstream tool needs it.
5. **Look at the image yourself** (Read the file) before showing anyone: check hands, text, brand colors and odd artifacts. Regenerate if it's off.
6. **Wire it in** with the project's conventions: `next/image` in Next.js, an `<img>` with `width`/`height` and `loading="lazy"` below the fold in static or Vite sites. Always write real, descriptive alt text (empty `alt=""` only for purely decorative images).
7. **Show Dani** with `SendUserFile` (the image, plus a screenshot of the page at 390px if the layout changed). Commit only after she's happy, unless she said to go ahead.

## Where files go
- Next.js / Vite / React: `public/images/` (or the folder the project already uses).
- Static sites: `images/`.
- Names: lowercase, dashes, describe the content: `hero-backyard-lights.webp`, not `image1.webp`.

## Cost
Each image is billed by OpenAI (high quality costs more than drafts, and `--ref` edits cost more than plain generation). Don't generate batches of variations unless asked: draft one, confirm the direction, then make the final.

## Keys
- **Cloud sessions:** the OpenAI key is a network secret on the environment for `api.openai.com`. No variable needed; the script sends a placeholder and the proxy swaps in the key.
- **Local sessions:** `OPENAI_API_KEY` must be set in the shell. Never write the key into the project.
- `OPENAI_IMAGE_MODEL` pins a model. Otherwise the script picks the newest `gpt-image` Sunburst model (Flare for `--draft`).
- On a 401, tell Dani the key isn't reaching OpenAI from this session. Don't hunt for keys in files.
