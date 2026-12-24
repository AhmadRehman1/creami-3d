# Creami 3D

A 3D NC300 that makes any of the 46 pints in `creami-data.json`, or any recipe you paste in or build.

**Open it:** https://ahmadrehman1.github.io/creami-3d/

**Put it on an iPhone or iPad:** open that link in Safari, tap Share, then Add to Home Screen. It needs iOS 16.4 or later, and works with no signal after the first visit.

**Run it on a computer without the internet:** double-click `start.bat` (needs Python), then use http://localhost:8541. Close the black window to stop it.

- **Pints:** watch any pint being made, compare two, cook along, or put one in the freezer.
- **Build:** drag in ingredients or paste a recipe. Calories and protein are estimates.
- **My kitchen:** tick what you have to see what you can make.
- **Learn:** common mistakes, ice crystals, macros as blocks, and the machine in pieces.
- **Freezer:** what's ready and when, ratings, and protein over the last 7 days.
- **Week:** seven pints and a shopping list.

Click a stage name or drag the slider to jump around. Space plays and pauses. In cook-along, the arrow keys change step.

Your own pints, freezer, ratings and week are saved on the device you use, unless you turn on sync. Clearing the site's data removes them.

**Sync:** open Freezer, then Set up sync, on each device. It keeps the freezer, ratings and your own pints the same everywhere, through one file in your own private GitHub repository called `creami-sync`. The kitchen and week stay on each device.

| File | What it does |
| --- | --- |
| `src/timeline.js` | The order and timing of every step, and the mistakes |
| `src/stage.js` | Turns the timeline into the 3D scene |
| `src/machine.js` | The NC300, tub, blender, freezer and props |
| `src/shapes.js` | Helpers that build smooth, closed shapes |
| `src/contents.js` | The pint, fruit, chunks and swirls |
| `src/explore.js` | Shelves, ice crystals, macro blocks, machine in pieces |
| `src/ingredients.js` | Colours, shapes, volumes and nutrition (estimates) |
| `src/parse.js` | Reads pasted recipes |
| `src/store.js` | Saves your data on the device |
| `src/sync.js` | Merges it with your other devices |
| `src/place.js` | Keeps your place in the text when the phone or iPad is turned |
| `src/main.js` | Every screen and button |
| `sw.js` | Keeps a copy on the device for offline use |
| `stamp.py` | Tells phones there is a new version. Run `python stamp.py` after changing any file, before committing |

A fan project. Not made by or connected with Ninja or SharkNinja. Built with [three.js](https://threejs.org) and the Bricolage Grotesque font; their licences are in `vendor/`.
