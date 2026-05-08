# Ghost Hunt (EMF Reader)

Een web-gebaseerde "Ghost Hunt" game geïnspireerd door Phasmophobia.

## Project Overview
Dit project is een interactieve web-applicatie die verschillende ghost hunting tools simuleert (EMF, Laser, Spirit Box, etc.) en een "Ghost Hunt" fase bevat waarin de speler moet overleven.

### Kernfunctionaliteiten
- **Tools**: EMF Meter, Laser Projector, Spirit Box, Thermometer (Freezing), Ghost Writing Book.
- **Evidence**: Spelers moeten 3 van de 6 bewijstypes vinden om de geest te identificeren.
- **Sanity System**: De sanity van de speler daalt over tijd en beïnvloedt de kans op events.
- **Ghost Hunt**: Een interactieve modus waar de speler zich moet verstoppen voor de geest.

## Belangrijke Instructies & Mandaten
- **DO NOT TOUCH ZIP FILES**: Modificeer, verwijder of overschrijf NOOIT `.zip` bestanden in deze repository (bijv. `backup.zip`). Dit is een kritieke veiligheidsregel.
- **Technologie**: Gebruikt Vanilla JavaScript, HTML5 en CSS3. Geen frameworks of build-stappen nodig.
- **Architectuur**: 
  - `app.js`: Bevat alle game-logica, state management (`localStorage`) en audio-afhandeling.
  - `index.html`: Bevat de UI-structuur en alle views/overlays.
  - `styles.css`: Bevat alle styling en animaties.

## Ontwikkelconventies
- **Taal**: De UI is tweetalig (NL/EN ondersteuning via `langToggle`). Logica en variabelen in `app.js` zijn in het Engels.
- **State**: Game-state wordt opgeslagen in `localStorage` (bijv. `ghostMode`, `laserPermission`).
- **Logic**: Gebruikt `AudioContext` voor geluidseffecten.

## Projectstructuur
- `app.js`: Main game loop, tool logica, ghost hunt AI.
- `index.html`: Hoofdbestand voor de web-app.
- `styles.css`: Styling en thema's.
- `manifest.json` / `apple-touch-icon.svg`: PWA configuratie.
- `backup.zip`: **NIET AANRAKEN.**
