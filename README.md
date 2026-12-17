# Cloudnest — Couples Date Board, Polaroid Studio, Journal & 3D Companions

**Cloudnest** is an editorial burgundy & warm cream couples memory app featuring **Cloud** (app icon, crest logo & roaming 3D Shih Tzu) and **Penggay** (free-standing draggable 3D dapple dachshund AI companion with voice, live date scouting, navigator wayfinding, and heart-to-heart support).

## Features
- **Blank Fresh Start + Cross-Device Couple Pairing**: Launches completely clean with zero premade notes or names. Pair two phones via a shareable `NEST-XXXX-XXXX` code or `cloudnest://pair/...` link in **Settings → Couple Pairing** so both devices share the same dates, photos, journals, and couple profile in real time.
- **Auto-Scaling Date & Food Pinboard (`Nest`)**: Tactile corkboard cards that scale down automatically as more memories are pinned, with customizable stationery paper, pushpins/wax seals/washi tape, dish lists, and 1 centered pinned pic per note.
- **Built-in Camera & Polaroid Studio (`Camera`)**:
  - **Regular Mode**: Natural true-to-life photos with manual adjustments (Brightness, Contrast, Exposure, Warmth, Saturation), Crop/Rotate/Flip, Freehand Pen, Caption, and Coquette Stickers — **zero forced filters**.
  - **Polaroid Mode**: Authentic instant-film frames across 8 custom templates, optional retro film looks, editable captions, `Off / 3s / 5s / 8s` timer, and draggable stickers.
  - **Auto-Save to Google Drive**: Automatically names photos `<Place>_<YYYY-MM-DD>.jpg` and uploads silently to your configured Drive folder.
- **Coquette & Heart-to-Heart Journal (`Journal`)**: 5 guided templates, 5 paper styles, and one-tap **Talk to Penggay about this** bridge.
- **1st-of-Month Wrapped & Ephemeral Random Moments**: Monthly Wrapped unlocks on the 1st day of each month with optional notifications requested on launch.
- **Animated Android Home Screen Widgets (`4×2` & `4×4`)**:
  - Native Android `CloudnestMiniHouseWidget4x2` & `CloudnestBoardWidget4x4` with 6-frame `<ViewFlipper>` animations across 6 activities (*Playing w/ Ball*, *Snack Time*, *Cozy Nap*, *Stargazing*, *Garden Picnic*, *Cuddle Couch*) plus daily random date moments.

## Commands
```bash
npm run dev      # Local web dev server
npm run lint     # Run oxlint
npm run build    # Type-check & Vite production build
node scripts/verify.mjs
npx cap sync android
cd android && ./gradlew assembleDebug
```
