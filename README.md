# C3 Mile High Club Mod Menu

 in-game mod menu for **Mile High Club**

Open it with **F2** or **Insert**, or click the **C3 MENU** tab at the bottom-left, while on the ground.

## Features
- **Cash:** +10K, +100K, +1M, +100M, or set to the maximum (2 billion)
- **Hearts:** +10, +100, +1000, or set to 999
- **Club members:** +10, +100, +1000, or set to 999
- **Crew:** max trust and tier for all girls in one click
- **Keep cash topped up:** optional checkbox that refills your cash while you're on the ground
- Red C3 theme, with an installer to match
- Easy to edit: every button is one line in the `MENU_ITEMS` list in `mhc-menu.js`

## Install (Windows)
1. Download the zip from the Releases page and unzip it.
2. Close Mile High Club.
3. Double-click `Install.bat` and accept the Windows prompt.
4. Start the game from Steam.

To remove it, run `Uninstall.bat`. Steam updates and "Verify integrity of game files" undo the mod, so run `Install.bat` again afterwards.

## How it works
The installer finds your game folder through Steam, makes a backup (`game.js.orig`), and adds the menu to the end of the game's `game.js`.

## Notes
- Back up your save folder before using any mod.
- Land before using the menu: changes made mid-flight are overwritten when the flight ends.
- Cash is capped at 2 billion because the game stores it in 32 bits in places.

## Disclaimer
Unofficial fan project, not affiliated with the game's developers. You need your own copy of the game. This repo contains no game files. Use at your own risk, and only offline or single-player. Modifying a game may breach its terms of service.

## License
MIT (this repository's code only; the game belongs to its owners)

Made by C3.

## Support
If you like this mod, you can support C3 on Ko-fi:
[ko-fi.com/c3ondeck](https://ko-fi.com/c3ondeck)
