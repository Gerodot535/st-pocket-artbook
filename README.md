# Pocket Artbook — v1.8.5-beta 🎨📖

**[Русская документация (README.ru.md)](./README.ru.md)**

An atmospheric, cloud-host-safe, mobile- and desktop-friendly visual scene, concept-art almanac, and comic studio extension for **SillyTavern 1.19.0+ / 1.20.0+**, built with universal live runtime integration for **[SillyImages](https://github.com/0xl0cal/sillyimages)** and all compatible `inline_image_gen` forks (`sillywardrobe3-0` / `Nya-Imagen`, `slayimages`, etc.), plus fallback support for SillyTavern's native **Image Generation / SD** module.

---

## ✨ Key Features

- **Clean Artistic Stylization & Style Priority (`v1.8.5-beta`):**
  - Strips hardcoded `Character reference descriptions` and `IDENTITY PHOTO FOR...` text blocks from outgoing image-generator prompts (while faithfully respecting your own `Reference Instruction` toggle inside `SillyImages`) and elevates your chosen `[STYLE: ...]` preset as the primary artistic medium so attached references adapt cleanly into the selected visual style.

- **Universal SillyImages & All Compatible Forks Support (`v1.8.4-beta`):**
  - Automatically detects any live mounted `inline_image_gen` fork in SillyTavern (`sillywardrobe3-0` / `Nya-Imagen`, `slayimages`, `0xl0cal/sillyimages`, etc.) even when an older `third-party/sillyimages` folder is disabled, supporting split `src/providers/caps.js` modules, `VoidProvider` (`rout.my`), and `Lorebooks` + `NPC` + `Avatar Library` + `Wardrobe v4` reference catalogs.

- **Live KB Download Counter & Dead-Pipe Proxy Watchdog (`v1.8.3-beta`):**
  - Displays real-time downloaded kilobytes (`0 KB` -> `1 420 KB` -> `Unpacking frame...`) while receiving image payloads from Gemini, OpenRouter, NovelAI, xAI, OpenAI, and SD, and automatically aborts & retries stalled proxy connections (`75s` idle watchdog ignoring whitespace keep-alive drips) without interrupting genuine heavy `2K / 4K` downloads.

- **Cloud-Host Friendly & Feather-Light `settings.json` (iOS, Android & Desktop):**
  - Stores the global **Album** outside `settings.json` in SillyTavern's native authenticated user storage (`/user/files/pocket_artbook_album_v1.json`) and saves artworks at **100% original pixel quality** as real server image files with VPN-resilient retries — keeping `settings.json` tiny (~15–20 KB) for instant cloud-host logins on iPhone Safari, Android, and PC, while automatically deflating any previously bloated configs on startup.

- **In-Chat Categorized "Art" Popover (1–12 Custom Photo Count + Off-Plot Mode):**
  - **Visible Mode & Cast Bar:** Switch between `With Characters (Auto)` / `No People` and `From Current Scene` / `Story Development` / `Off-Plot` (0 chat history, cast definitions only) directly in the launch card, with one-off overrides tucked neatly under `Extra Settings`.
  - **Story & Frames:** Pure cinematic **Scene**, multi-panel **Comic** (`Auto`, `Manhwa / Webtoon`, `Bara`, `Japanese Manga`, `Western Graphic Novel`, `4-Koma`), and freeform **Idea**.
  - **Concept Art & 5–10 Category Reference Blueprints:** Attach any concept-art reference in the Custom Button studio and Vision AI extracts **5–10 structured graphic-design & layout categories** strictly in **English** by default (zero copied identities, full-scale poster proportions, optional verbatim readable text/articles/infographics in double quotes).
- **Preset-Faithful `<DATABASE>` Routing & Honest `0–500` / `All` Chat Slice:**
  - Sends requests either **Through Active RP Preset** using lightweight `[[PA_...]]` tags (zero JSON overhead, preserving quotes in dialogues and automatically deconflicting competing inline `<ART_MECHANISM>` toggles) or via **JSON Schema**.
  - Character (`{{description}}`) and Player (`{{persona}}`) definitions, as well as active **Lorebooks / World Info**, flow naturally through your preset's `<DATABASE>` without being duplicated inside chat history — with clean checkboxes to hide Definitions or Lorebooks whenever you want to save tokens.
  - Pick or type **any custom message count (`1–500` or `All`)** both in Studio settings and right inside the in-chat "Art" menu before generating.
- **Supreme-Priority Refining Prompts (Text-AI Only):**
  - Create global or per-chat refining rules (camera framing, proportions, mood, or artistic staging) that are placed in the **Recency Zone** at the end of context with supreme override priority over default mode templates — and **never** leak raw XML tags or meta-words into the image generator.
- **Outfit Continuity (`1x · 2x · 3x · 5x · Always`) & Seamless SillyImages Synergy:**
  - Pin any rendered artwork to feed into upcoming generations so the artist remembers torn/changed clothes and lighting; Comics feature automatic frame-to-frame & chat-art continuity (including artworks generated directly by `SillyImages`), plus one-click import of `SillyImages` chat artworks into the **Album** and native `sendCharAvatar` / `sendUserAvatar` support.
- **Smart Chat Memory (`Auto` by Default) & Full Album Control:**
  - `From Scene` generates pure visual prompts with **zero redundant prose retellings** (saving ~50% output tokens) and renders as a **clean book illustration in chat** with a compact corner drawer (`Refine`, `Regenerate`, `Prompt`, `Outfit Continuity`, and a 1-click `Show Photo to Bot` Vision toggle). `Story Development` advances the plot with one unified story block shown beneath the artwork and passed to chat memory.
  - Inspect, copy, or hand-edit English visual prompts on any rendered frame, browse 15 curated dark & light paper themes, and manage Per-Chat or Named Settings Presets.

---

## 🚀 Installation in SillyTavern

1. Make sure you use **SillyTavern `1.19.0` or newer**.
2. *(Recommended)* Install and configure **[SillyImages (`0xl0cal/sillyimages`)](https://github.com/0xl0cal/sillyimages)** with your preferred image provider profile (Gemini, OpenRouter, OpenAI / GPT-Image, NovelAI, Naistera, xAI Grok, Electron Hub, Pollinations, or A1111) — or configure SillyTavern's built-in **Image Generation / SD** extension.
3. Open SillyTavern -> **Extensions** (top cube icon) -> **Install Extension**.
4. Paste the repository URL:
   ```text
   https://github.com/Gerodot535/st-pocket-artbook
   ```
5. Click **Install**. Open **Pocket Artbook** from the **Magic Wand** menu (left of the chat input bar) or click the **Арт (Art)** button beneath any bot reply!

> *Note:* The user interface of `Pocket Artbook` is currently in Russian, while generated visual prompts for image models are crafted in clean idiomatic English (with configurable on-art lettering language: Auto, Russian, English, Custom, or Textless).

---

## 🙏 Credits & Acknowledgements

- **Authors:** **Gerodot535** & **Cute Assistant (Gemini 4.0 Carbon)** — [Velvet Sanctuary Hub](https://gerodot535.github.io/)
- **Image Engine Integration:** Huge thanks to **local & astera** for **[SillyImages (`0xl0cal/sillyimages`)](https://github.com/0xl0cal/sillyimages)** — `Pocket Artbook` delegates directly to your live `SillyImages` providers, styles, negative prompts, and reference libraries without duplicating API keys.

## 📄 License

Released under the [MIT License](./LICENSE).
