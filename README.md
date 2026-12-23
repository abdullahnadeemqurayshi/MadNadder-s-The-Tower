# The Tower

A 10-floor 16-bit dark fantasy roguelike dungeon crawler built with React, TypeScript, Vite, HTML5 Canvas, Web Audio API, and Web Gamepad API.

## Local Development

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

## Production Build

```bash
npm run lint
npm run build
npm run preview
```

## Deploying to GitHub Pages

This project is preconfigured for GitHub Pages (relative Vite `base: './'`, bundled assets, and `.github/workflows/deploy.yml`).

1. Push the repository to GitHub with `main` as your default branch.
2. In your GitHub repository, open **Settings → Pages**.
3. Under **Build and deployment → Source**, select **GitHub Actions**.
4. Every push to `main` automatically runs type-checking, builds `dist/`, and publishes to GitHub Pages.
