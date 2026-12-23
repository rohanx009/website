# Gambit • Interactive Chess Game

Open index.html directly in Chrome, keeping the assets folder beside it. The bundled game also works over HTTP. Use the header button to switch between 2D and 3D without resetting the position. On devices without WebGL, the 3D option uses pre-rendered images of the Blender models.

Play White against random or tactical computer moves, take turns locally, or use Share moves. In that mode send a new link after each turn. Remote play requires a publicly accessible copy of the site. Links contain the move history and can be replayed or changed. They are limited to 600 half-moves. Changing mode resets the board.

Distinct player names track results in browser storage for local and computer games. Threefold repetition and the 50-move rule trigger automatic draws. Tactical uses Stockfish.js 19 Lite single-threaded at skill 20 with strength limiting off and a 2200 ms move budget. Casual picks random legal moves. Hints still use the lightweight evaluator. assets/engine.js embeds the JS worker and WASM from stockfish@19.0.2 (bin/stockfish-19-lite-single), GPLv3. See assets/stockfish-license.txt and https://github.com/nmrugg/stockfish.js for engine source and build instructions.

For development run `npm ci`, then `npm run build` after JavaScript or model changes. After model changes also run `npm run atlas` for the fallback images. Run `npm test` with Chrome installed. The static rules.mjs is copied from chess.js 1.4.0 dist/esm/chess.js under the included license. The separate Python CLI is unchanged.
Board art by Cburnett (CC BY-SA 3.0, https://creativecommons.org/licenses/by-sa/3.0/), embedded via chessground assets/chessground.cburnett.css. Manrope and Lucide licenses are in assets. Motion uses GSAP (https://gsap.com/standard-license/).

## Blender studio
Gambit.blend contains the full editable set. Run studio.py from the project root with Python 3.11, bpy 4.3.0 and NumPy 1.26.4 to regenerate both the scene and assets/men.json. Regeneration replaces the scene, so keep manual edits in a separate file. The browser loads exported mesh data into Three.js, with HTML squares for input. Use the header button for the SVG board. WebGL 2 is required for real-time rendering.


For local 1v1, select a time control before the first move. Start runs White's clock immediately. Otherwise White's first move starts Black's clock. Timed games disable hints, award the listed increment after a move and count any timeout as a loss. Undo restores the clock values just before the move.

## Live matchmaking
Run npm start with Node.js and open http://127.0.0.1:8090/. Select Live 1v1 and Find opponent in two tabs to try it. Each tab is a separate anonymous player. The first two waiting players receive opposite colors at random. Live games are untimed, without hints or takebacks. Use Cancel search or Resign before leaving.

The server keeps matches in memory. Closing or refreshing the page loses the session. After 60 seconds without contact the disconnected side forfeits. Restarting the server clears the queue and matches. The static GitHub Pages deployment cannot run this service. For shared access, host the bundled assets and server.mjs together in one Node process with HOST and PORT configured by the host. The default binding is loopback only. This prototype has no accounts, rankings or abuse controls.


## Home and rewards
Play now starts Casual. The Gambit logo returns to the lobby. Resume keeps the current game while the tab stays open. Live players must finish, cancel or resign before leaving. Shared move links bypass the lobby.

XP and chosen colors are saved in localStorage for this browser and site. Local games use one shared profile. A completed game grants 20 XP plus 30 for a win or 10 for a draw. Winning against Tactical adds 50 more. A decisive local game counts as a shared win. Shared links and abandoned games do not earn XP. Levels advance every 100 XP. Amber unlocks at 50 and Ocean at 150. Open the XP button to choose a color and review achievements. Regenerate the lobby artwork with club.py in the Blender environment.

The pawn capture is the only startup animation. Enter club skips directly to the lobby. Knight Hunt is optional from the lobby. Shared move links bypass the loader.

Regenerate the single opening film with intro.py from the project root using the Blender environment. It writes the Cycles frame sequence to assets/capture.js. The browser adds the lightning and sparks. The gold line tracks intro playback and Enter club skips once the game is ready.
