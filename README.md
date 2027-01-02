# Fractured Realms Companion

An item wiki and a planner inside [Fractured Realms](https://store.steampowered.com/app/3789070/Fractured_Realms/). You can look up where an item comes from and what it is used for. You can also choose an item that you want, and the planner works through the steps to make it.

> [!WARNING]
> The companion doesn't work with version 0.4.0 of the game yet, because the game now stores its saves in another way. `refresh` stops with an error and leaves the game as it is.

If you only want to look something up, open the [data sheet](https://docs.google.com/spreadsheets/d/1RAVsFOqD-AWepQ2OcxjFDorwoZhYaJjewJMx5S_pbjU/edit?usp=sharing). It lists the items, actions, enemies and drops of version 0.4.0.

[Download](https://github.com/glockyco/fractured-realms-companion/releases/latest) · [Data sheet](https://docs.google.com/spreadsheets/d/1RAVsFOqD-AWepQ2OcxjFDorwoZhYaJjewJMx5S_pbjU/edit?usp=sharing) · [Support on Ko-fi](https://ko-fi.com/wowmuch)

![The plan for a Mithril Dagger, with Copper Vein running and the steps after it](docs/screenshots/action-planner.webp)

## What you can do with it

Search for an item to see its sources, uses and value. On the Skills tab, you can compare the actions of a skill with their levels, times and drops.

![The page of the Adamant Bar with its source and the items it is used for](docs/screenshots/item-wiki.webp)

Add an item to the plan to see all steps that it needs. The plan counts what you already have. When you start it, the companion runs the actions one after the other. You have to do some steps yourself, such as buying an unlock in the shop. The plan shows these, and continues with other steps if it can. You can stop it at any time.

Starting an action ends a fight that is running. The times and the numbers for rare drops are estimates.

## Install

The companion works with the Steam version of the game on Windows and Linux, and with Steam in CrossOver on a Mac.

1. Download the file for your system from the [latest release](https://github.com/glockyco/fractured-realms-companion/releases/latest).
2. Rename it to `fractured-companion`, or to `fractured-companion.exe` on Windows. On Linux and Mac, make it executable with `chmod +x fractured-companion`.
3. Close the game and open a terminal in the folder with the file.
4. Run these commands. On Windows, write `.\fractured-companion` instead of `./fractured-companion`:

   ```sh
   ./fractured-companion refresh
   ./fractured-companion doctor
   ./fractured-companion launch
   ```

`refresh` reads the data of your game and adds the companion to it. `doctor` checks the result. Start the game only if no line says `FAIL`. `launch` starts the game and opens it with the companion in your browser. What you do there isn't written to the save of the normal game window.

If a Mac blocks the file, open System Settings, then Privacy & Security, and choose Open Anyway. The release also has the file `SHA256SUMS`, so you can check your download.

### After a game update

Close the game and run the same three commands again. If the game is still open with the companion, `./fractured-companion relaunch` closes it, runs `refresh` and starts it again.

### Remove the companion

Close the game and run this. It puts the original file of the game back:

```sh
./fractured-companion restore
```

If Steam has updated the game since your last `refresh`, `restore` stops with an error. Then use "Verify integrity of game files" in Steam instead.

## If something doesn't work

If the companion doesn't find your game, tell it where Steam is. On a Mac, name the CrossOver bottle if it isn't called `Steam`:

```sh
./fractured-companion doctor --steam-root "/path/to/Steam"
./fractured-companion doctor --bottle MyBottle
```

Use the same option with the other commands. CrossOver has to be in the Applications folder. On Linux, the companion starts the game with the command `steam` or with Steam from Flatpak.

`refresh` stops if it doesn't find the code of the game that it has to change. This can happen after a game update or when another tool has changed the game. Undo the other tool's changes first. If that isn't the cause, [open an issue](https://github.com/glockyco/fractured-realms-companion/issues) with the message you got.

## What it changes on your computer

`refresh` changes one file of the game, `resources/app.asar`, and keeps a copy of the original. The copy and the data of the companion are in `%LOCALAPPDATA%\fractured-realms-companion` on Windows and in `~/.local/state/fractured-realms-companion` on Linux and Mac. Only your own computer can open the companion in the browser.

## Work on the code

[CONTRIBUTING.md](CONTRIBUTING.md) explains how to build and test the companion and how to read the game's data with it.

## License

The code is under the [MIT License](LICENSE). This is a fan project and isn't affiliated with the makers of Fractured Realms.
