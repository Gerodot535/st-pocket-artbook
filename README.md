# Pocket Artbook — v1.7.1-beta 🎨📖

**[Русская документация (README.ru.md)](./README.ru.md)**

An atmospheric, mobile- and desktop-friendly visual scene, concept-art almanac, and comic studio extension for **SillyTavern 1.19.0+**, built with live runtime integration for **[SillyImages](https://github.com/0xl0cal/sillyimages)** and fallback support for SillyTavern's native **Image Generation / SD** module.

---

## ✨ Key Features

- **In-Chat Categorized "Art" Popover (1 to 4 Frames at Once):**
  - **Story & Frames:** Pure cinematic **Scene** (no comic panels or turnaround clutter), multi-panel **Comic** (`Auto`, `Manhwa / Webtoon`, `Bara`, `Japanese Manga`, `Western Graphic Novel`, `4-Koma` — either with on-art speech bubbles or as clean textless frames + literary story prose beneath), and freeform **Idea**.
  - **Concept Art:** 100% anchor-free, non-formulaic multi-panel **Character** studies and strictly uninhabited **Location**, **Item**, and **Map** spreads — **textless and storyless by default**, with zero rigid templates, zero forced palettes, zero taste bans, and quick `Textless / With Text` switching right in chat.
  - **Custom Starred Buttons & Custom Categories:** Design your own reusable one-click art buttons (e.g., *News Chronicle*, *Tarot Spread*, *Wanted Poster*) manually or with AI, optionally attaching a **one-time visual example image** so Vision AI extracts its layout structure without hardcoding names or saving heavy files.
- **Preset-Faithful `<DATABASE>` Routing & Flexible Chat Slice (`1–500` or `All` Messages):**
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
