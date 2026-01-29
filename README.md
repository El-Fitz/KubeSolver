# KubeSolver

A static Rubik's Cube solver - just one HTML file, zero backend.

**[Live Demo →](https://kubesolver.pages.dev)** *(deploy to your own Cloudflare Pages)*

## Features

- Paint your cube's colors with a simple click interface
- Get step-by-step solution using beginner's layer-by-layer method
- Animated playback with play/pause and speed control
- Practice mode with random scrambles
- Works offline - everything runs in browser

## Deploy

### Cloudflare Pages

1. Fork this repo
2. Go to [Cloudflare Pages](https://pages.cloudflare.com)
3. Create new project → Connect to Git
4. Set build output directory: `public`
5. Deploy

### Any Static Host

Just upload the `public/` folder to any static hosting:
- Cloudflare Pages
- Netlify
- Vercel
- GitHub Pages
- Any web server

## Local Development

```bash
npx serve public
```

Then open http://localhost:3000

## How It Works

1. Select a color from the palette
2. Click stickers to paint your cube's state
3. Click "Solve" when all colors are filled
4. Step through the solution with playback controls

## Cube Orientation

Hold your cube with:
- **White** center on top
- **Green** center facing you

## Files

```
public/
└── index.html    # Everything in one file (~30KB)
```

That's it. One HTML file with embedded CSS and JavaScript.

## License

MIT
