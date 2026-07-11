## 2026-07-10T13:19:46-03:00

Investigate the following bugs in the DictaFlow codebase for Milestone M2:
1. Capsule hover/collapse: float capsule doesn't expand/collapse correctly. Conflict between JS timers (1500ms delay in handleMouseEnter, 400ms in handleMouseLeave) and CSS :hover. Propose unifying control (JS-only or CSS-only).
2. Duplicate global shortcut in main.js: Super+Control+Space and Control+Super+Space registered separately.
3. SYSTEM_PROMPTS duplicated between main.js and DictaApp.jsx (texts differ). Consolidate in main.js.
4. Dead files: FloatingBar.jsx and Settings.jsx aren't imported/rendered anywhere.
5. Audio resource leak: MediaStream tracks not released if user closes app during recording.
6. Temp file dictaflow_input_*.webm created unnecessarily in main.js for Gemini (which uses base64) and OpenAI/Groq (which can use memory buffers).
7. alert() in handleError and window.confirm() in clearHistory of DictaApp.jsx are blocking.
8. Dead preload APIs: openSettings and closeSettings exposed in preload.js but have no IPC handlers in main.js.

Analyze the root causes in the codebase, locate the exact lines of code, and write a detailed analysis.md in your working directory: d:\PROJETOS\FREELANCE\PROJETOS_PROPRIOS\saas\VozAI-DictaFlow\.agents\explorer_m2_3. Do not make any edits to the source code.
