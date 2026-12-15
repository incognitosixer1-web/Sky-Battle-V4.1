# Sky Blades 2.0

A fresh multiplayer floating-island sword arena prototype.

## Run locally
1. Install Node.js 18 or newer.
2. Open this folder in a terminal.
3. Run `npm install`
4. Run `npm start`
5. Visit `http://localhost:3000`

## Deploy to Render
- Create a new Web Service from this repository.
- Build command: `npm install`
- Start command: `npm start`
- Runtime: Node

## Controls
PC:
- WASD: move
- Mouse: look
- Left mouse button: slash
- Space: jump
- Q: ability
- 1,2,3,4,5,6,7,8,9,0: inventory slots 1-10
- Shift: sprint
- Ctrl: toggle shift lock
- Shift Lock button: toggle shift lock
- Menu option: Fill empty servers with bot (spawns a local practice bot when no other players are present)

Mobile:
- Left virtual pad: move
- Drag the right side of the screen: look
- Slash, Jump, Skill buttons: actions

## Notes
- Multiplayer rooms and chat use WebSockets.
- Leave the room code blank to create a new arena, or enter a code to join one.
- This is a playable prototype, not a production-hardened game. Player positions and hit checks have basic server validation; a production release should add stronger authoritative movement, persistence, moderation, and anti-cheat.
- Three.js and Google Fonts load from CDNs, so the browser needs internet access.
