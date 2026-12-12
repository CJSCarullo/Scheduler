# Cadence Workspace

Productivity, PHT clock, live timer, Google Calendar sync, and Firebase-backed task tracker with customizable themes and Visitor / Owner / Employee access modes.

## Local Development

```bash
npm install
npm run dev
```

## Production Build

```bash
npm run build
```

The production bundle is output to `dist/`.

## Hosting & Firebase Setup

When deploying to GitHub Pages, Vercel, Netlify, or Firebase Hosting:
1. Open Firebase Console -> Authentication -> Settings -> Authorized domains and add your new domain (e.g. `yourname.github.io` or `your-app.vercel.app`).
2. Under Authentication -> Sign-in method, ensure **Google** and **Email/Password** are enabled.
3. If using Google Calendar sync on your new domain, add the new domain to **Authorized JavaScript origins** in Google Cloud Console -> APIs & Services -> Credentials.
