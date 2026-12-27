# kube

A web app that teaches you to solve your own 2×2×2, 3×3×3, 4×4×4, 5×5×5 or Pyraminx.
Paint your puzzle, scan it with the camera, or practise on a random one; then follow a
method stage by stage (daisy/beginner, CFOP, Ortega, reduction) or watch the shortest way.

    npm install
    npm run dev      # development server
    npm test         # solves hundreds of random puzzles with every method (needs bun)
    npm run build    # static site in dist/, works from any sub-path

The live camera needs https (or localhost). Everything runs in the browser; no pictures leave the device.

The app is in English and German. Every text is written as `L('English', 'Deutsch')` where it is used
(`src/core/i18n.ts`); `tests/german.test.ts` catches lessons with leftover English.

- `src/core`: puzzle geometry and turns, validation, colour recognition
- `src/solve`: teaching solvers, computer search, and `methods.ts`, the catalogue of methods and stages
- `src/ui`: screens and the 3D view
