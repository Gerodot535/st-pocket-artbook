# Pocket Artbook — v1.9.4-beta

**[Русская документация (README.ru.md)](./README.ru.md)**

An in-chat illustration, character portrait, multi-panel comic, and concept-sheet extension for **SillyTavern (`1.19.0+` / `1.20.0+`)**.

**Pocket Artbook** acts as a scene director and prompt/reference assembler: it gathers roleplay context, character definitions, and your custom notes for your text LLM, resolves character/world reference images, and delegates actual image rendering directly to your installed **[SillyImages](https://github.com/0xl0cal/sillyimages)** extension (or any compatible fork such as `sillywardrobe3-0`, `Nya-Imagen`, `SlayImages`, etc.) or SillyTavern's built-in **Image Generation / SD** module.

---

## Key Features

- **Illustration Modes for Every Scene:**
  - **Story & Frames:** illustrate the current reply (`From Current Scene`), advance the action (`Story Progression`), or create standalone scenes with your cast without sending chat history (`Off-Plot`), in single frames or batches of `1–12` images.
  - **Portraits:** dedicated `Portrait`, `Close-Up`, `Full Body`, and `Custom Portrait` modes with automatic character cast binding.
  - **Comics:** multi-panel comic pages with natural panel layouts, character dialogue bubbles, and visual continuity across pages.
  - **Concept Sheets & World Art:** character concept sheets (with configurable block count and numbering), standalone locations, items, and maps (automatically excluding character portrait references), plus custom preset buttons with optional Vision-LLM layout analysis from an example sheet.
- **Flexible Text-LLM Prompt Assembly:**
  - Supports both **Active Preset** mode (preserving your RP preset, definitions, Persona, and Lorebooks) and **JSON Schema** mode, with an independent streaming toggle and selectable chat history depth (`0–500` messages or full chat).
  - Refinement notes take top priority when composing the visual prompt; the text LLM receives your active style inside a `<STYLE>` reference block so it can harmonize scene details and atmosphere with your aesthetic without repeating the style text itself (which the system attaches automatically), with an optional toggle for AI-generated negative prompts and configurable on-art lettering language (`Textless`, `Auto`, `Russian`, `English`, or custom).
- **Direct `SillyImages` & Fork Delegation:**
  - Two-way profile and model sync: switch connection profiles, fetch live model lists from your provider/proxy, or enter custom model IDs directly in Step 3 or the in-chat "Extra Settings" drawer without manually re-saving profiles inside `SillyImages`.
  - Automatically picks up aspect ratios, styles, negative prompts, and reference collections (Lorebooks, character libraries, NPCs, avatars, and Wardrobe) without duplicating API keys.
  - Never hijacks network requests or wraps providers in artificial stall timers: request formatting and HTTP delivery are handled directly by your installed `SillyImages` / fork (including live updates to its "Show Last Request" debug view).
- **Clean In-Chat Viewer & Server Album:**
  - Frameless book-style illustrations inside chat messages with a compact corner menu for AI edits, redraws, per-frame style switching from the existing prompt ("Another Style" — replacing in place or saving as a sibling art next to the original), English prompt inspection, outfit pinning, and one-click bot visibility toggling.
  - Fullscreen lightbox with smooth zoom and frame navigation, lossless saving to a dedicated server-side **Album**, 15 UI themes (plus Tavern theme inheritance), and a built-in request Inspector `>_`.

---

## Installation

1. Use **SillyTavern `1.19.0` or newer**.
2. Install and configure **[SillyImages (`0xl0cal/sillyimages`)](https://github.com/0xl0cal/sillyimages)** (or a compatible fork) with your preferred image provider — or configure SillyTavern's built-in **Image Generation / SD** module.
3. In SillyTavern, open **Extensions** (top bar) -> **Install Extension**.
4. Paste this repository URL and click **Install**:
   ```text
   https://github.com/Gerodot535/st-pocket-artbook
   ```

> *Note:* The extension UI is currently in Russian, while generated visual prompts for image models are written in English (with selectable on-art text language).

---

## Credits & License

- **Authors:** **Gerodot535** & **Cute Assistant (Gemini 4.0 Carbon)** — [Velvet Sanctuary Hub](https://gerodot535.github.io/)
- **Image Engine Integration:** Thanks to **local & astera** for **[SillyImages (`0xl0cal/sillyimages`)](https://github.com/0xl0cal/sillyimages)** — `Pocket Artbook` delegates directly to your installed `SillyImages` providers, styles, and reference libraries.
- **License:** Released under the [MIT License](./LICENSE).
