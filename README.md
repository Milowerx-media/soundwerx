# Soundwerx

**Current version: 1.19** (November 29, 2026). The version number shows at the top right of the app; click it to see what's new.

A recording studio that runs in your web browser. It mixes the multitrack layout of Logic Pro with the waveform editing of Adobe Audition, and needs no installation.

## Features

- **Multitrack recording** from your microphone, in stereo when your mic supports it, with record arm, mute, solo, volume and pan on every track
- **Loop recording with takes**: record over a cycle area and pick the best take for each part
- **Waveform editor**: cut, copy, paste, trim, fade, normalize, reverse, split, plus a spectral view
- **Clean-up tools**: noise reduction and hum removal
- **Voice effects**: speed up or slow down (with or without changing pitch), pitch shift, auto-tune, and live voice characters such as robot, telephone and chipmunk
- **Plugins on every track**: EQ, opto compressor (LA-2A style), limiter, digital delay, reverb, distortion, chorus and more, plus your own plugins written in JavaScript
- **Playable keyboard** with 54 sounds (pianos, organs, synths, pads, choirs, winds, strings, brass, mallets, bells and a drum kit), plus **Save as** to keep your own custom sounds; play it with touch, mouse, your computer keyboard or a USB MIDI keyboard
- **My sounds**: record your voice (or use any clip) and play it on the keyboard as an instrument, looping while you hold a key
- **Piano roll** to fix, move, add and delete recorded notes
- **Guide me**: type what you want to do and get step-by-step help that points at the right buttons
- **Video window** for recording voiceover against a video
- **Markers** that export each section as its own WAV file
- **Projects** that save to a single .zip file, plus automatic saving in your browser

## Publish it with GitHub Pages

1. Sign in to GitHub and create a new repository named `soundwerx`. Choose **Public** (GitHub Pages on a free account needs a public repository).
2. On the new repository's page, click **uploading an existing file**, then drag in every file from this folder: `index.html`, `worklets.js`, `manifest.webmanifest`, `icon.svg`, `icon-192.png`, `icon-512.png`, `apple-touch-icon.png`, `.nojekyll` and `README.md`. Click **Commit changes**.
   - `.nojekyll` starts with a dot, so your computer may hide it. The site still works without it.
3. Go to **Settings** > **Pages**. Under **Build and deployment**, set **Source** to **Deploy from a branch**, choose the **main** branch and the **/ (root)** folder, then click **Save**.
4. After a minute or two, the page shows your site's address: `https://YOUR-USERNAME.github.io/soundwerx/`

To update the site later, upload a new `index.html` to the repository. GitHub Pages republishes automatically.

## Using it on an iPad

1. Open your site's address in **Safari**.
2. Press Record. When Safari asks to use the microphone, tap **Allow**.
3. Optional: tap the **Share** button, then **Add to Home Screen**, to open Soundwerx like an app.

## Using it on a computer

Open your site's address in Chrome, Edge or Safari and allow the microphone when asked. A USB MIDI keyboard works in Chrome and Edge.

## Privacy

Soundwerx runs entirely in your browser. Recordings and projects stay on your device: they are kept in the browser's storage and in the project files you save. Nothing is uploaded anywhere. The repository and site are public, but they contain only the app, not your recordings.

## Limits

- Browsers cannot load VST or AU plugins, so commercial plugins from other recording apps will not work.
- The instrument sounds are synthesized, not recorded samples.
- Auto-tune handles one voice at a time.
- Clearing your browser's website data also clears the autosaved session, so use **File > Save project** for anything you want to keep.
