# Float Street

A cosy life sim for tablets and phones, set in a harbour where every house floats. Build a home from snap-in rooms, look after a small household, and solve your neighbours' problems with what you build, make and wear.

**Status:** early. See [docs/PLAN.md](docs/PLAN.md) for what works and what is next.

## Run it
```
npm install
npm run dev        # http://localhost:5173
npm test           # rules, sim and content checks
npm run build      # static site in dist/
npm run play       # scripts that play the real game and take pictures
npm run apk        # the Android app, see docs/RELEASING.md
```
`/lab.html?item=sofa-three` shows one piece on its own. `node tools/shot.mjs / out.png --size tablet` takes a picture.

## Read first
- [docs/PLAN.md](docs/PLAN.md): the whole game, stage by stage
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): how the code fits together
- [docs/AREAS.md](docs/AREAS.md): who owns which folder, so work can run in parallel
- [docs/DESIGN.md](docs/DESIGN.md): look, interface and writing rules
- [docs/DECISIONS.md](docs/DECISIONS.md): what was decided and why
- [docs/INSTALL.md](docs/INSTALL.md): putting it on a tablet
- [docs/RELEASING.md](docs/RELEASING.md): building, signing and releasing the app
- [docs/ASSETS.md](docs/ASSETS.md): every outside asset and its licence
