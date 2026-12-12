# Smart Paternoster — Interactive Scrolling Website

A modern, responsive, scroll-animated commercial showcase website built for the **Smart Paternoster** IoT Continuous-Loop Elevator & Automated Vertical Storage System.

## Features
- **GSAP + ScrollTrigger** animations: character/word text reveals, scroll-linked image zoom, left/right slides, parallax hero, counters, progress bars, and sticky walkthrough synchronization.
- **Lenis** smooth scrolling with accessible `prefers-reduced-motion` support.
- **Interactive Smart Safety & Tray Simulator**: test `Safe Entry`, `Unsafe Window`, `Obstacle E-Stop`, `Accessibility Mode`, and `GOTO` tray retrieval (`T-01` to `T-06`).
- **Scroll-Driven Hardware Pipeline & Filterable Lightbox Gallery**: built from optimized project visuals (`assets/images/`).
- **Zero-Backend Static Architecture**: deploys directly to **GitHub Pages** and **Render Static Site**.

## Repository
- **GitHub:** https://github.com/usman83108-cyber/Smart-paternoster
- **GitHub Pages (once enabled):** https://usman83108-cyber.github.io/Smart-paternoster/

## Project Structure
```text
smart-paternoster/
├── index.html
├── css/
│   └── styles.css
├── js/
│   └── main.js
├── assets/
│   └── images/
├── render.yaml
├── .gitignore
└── README.md
```

## Deploy to GitHub Pages
1. Upload or push all files inside `smart-paternoster/` to `https://github.com/usman83108-cyber/Smart-paternoster` (via Git or **Add file → Upload files** on GitHub).
2. Open **Settings → Pages** in the repository.
3. Under **Build and deployment**, select **Deploy from a branch**, choose `main` and `/ (root)`, and click **Save**.
4. Your live site will publish at `https://usman83108-cyber.github.io/Smart-paternoster/`.

## Deploy to Render (Static Site)
1. Ensure the files are pushed to `https://github.com/usman83108-cyber/Smart-paternoster`.
2. In Render, click **New + → Static Site** (or use **New + → Blueprint** with `render.yaml`) and connect `usman83108-cyber/Smart-paternoster`.
3. Leave **Build Command** empty and set **Publish Directory** to `.`.

## Team
Nikhil Srinivas, Paran Mahesh, Kishor P, Kausthub, Prabhanjan S V, Lekhan
