# صانع الفيديوهات القصيرة (AI short video maker)

Static, phone-first site. Makes a vertical Arabic short video (script, scene images, voice, burned-in subtitles, MP4/WebM, thumbnail, title/description/hashtags). You post manually.

- Open the page, upload your key file (xlsx/csv with `key | label | service`), enter a topic, tap start.
- Keys stay in your browser only. See `SECURITY.md`.
- Images: Gemini (if your keys have image quota), Pexels (free key, real stock photos), AI Horde, Pollinations. You can also upload your own image per scene.
- No build step. Files: `index.html`, `app.js`, `keys.js`, `api.js`, `render.js`, `style.css`, `sw.js`.
