# Krampusnacht: Snowflake Summit

A browser-playable, open-source 2D run-and-gun prototype with a hybrid 2.5D direction. It uses HTML5 Canvas and vanilla JavaScript; there is no build step, framework, account, or server requirement to play locally.

## Play

Open `index.html` in a modern desktop or mobile browser. Keep the `assets` folder beside it so the five supplied character portraits load.

### Controls
- Move: `A` / `D` or Left / Right
- Jump: `W`, Up, or Space
- Fire: `J` or `Z`
- Grenade: `K` or `X`
- Crouch: `S` or Down
- Touch controls appear on touchscreens.

## Characters
Cort, Fiona, Daniel, Kate, Rachael, Jennifer. Kate has antler-like pagan horns; Jennifer's supplied holiday portrait includes a Santa hat. Cort retains the original prototype's stylized character design.

## Hosting for everyone
The easiest no-server public hosting option is **GitHub Pages**:
1. Create a GitHub account (if you do not already have one).
2. Create a new public repository, e.g. `krampusnacht`.
3. Upload `index.html`, `README.md`, `LICENSE`, and the entire `assets` folder (keep the folder structure intact).
4. In the repository, open **Settings → Pages**.
5. Under **Build and deployment**, choose **Deploy from a branch**, select `main` and `/ (root)`, then Save.
6. GitHub will publish a shareable `https://YOUR-USERNAME.github.io/krampusnacht/` URL.

No coding is needed for those steps. The game itself is plain HTML/JavaScript and can be hosted by any static web host. GitHub Pages is hosting; HTML5 Canvas is the browser rendering technology, so they are complementary rather than competing choices.

## License
MIT. See `LICENSE`. The supplied portrait images are included as user-provided project assets; the MIT license applies to the code, not to third-party rights in those photographs.

## Prototype scope
This is a mechanics prototype, not a finished production game. The boss fight, character roster, portrait integration, projectiles, health, pickups, and touch controls are implemented in the current build. Further work should focus on tuning the boss encounter, adding distinct enemy classes and animation, and replacing placeholder environmental art with final 2.5D assets.
