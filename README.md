# Minesweeper

A responsive, modern-dark Minesweeper game built with React + Vite.

## Features
- Beginner (9×9 / 10 mines), Intermediate (16×16 / 40), Expert (16×30 / 99)
- Custom board size and mine count
- First-click safety (the first opened cell and its neighbors are safe)
- Timer, remaining-mine counter, flag mode, right-click flagging
- Win/loss states, reveal of mines on loss, restart and new game
- Best times saved locally per difficulty
- Responsive layout for desktop and mobile

## Run locally
```bash
npm install
npm run dev
```

## Deploy to Vercel
1. Create a GitHub repository and upload the contents of this folder.
2. Sign in at https://vercel.com and choose **Add New → Project**.
3. Import your GitHub repository.
4. Vercel detects Vite automatically. Keep the defaults:
   - Framework Preset: Vite
   - Build Command: `npm run build`
   - Output Directory: `dist`
5. Click **Deploy**. Vercel will provide a public URL.

Alternatively, install the Vercel CLI and run:
```bash
npm install -g vercel
vercel
```
Then use `vercel --prod` for production deployment.

No database, API key, or environment variables are required. Best times are stored in each visitor's browser using localStorage.
