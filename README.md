# RAID Lab — Learn, Visualize & Simulate

An interactive study tool for Advanced Database Systems. Learn RAID contains nine short, animated activities, knowledge checks, a capacity comparison, and a ten-question review. RAID Simulator opens on a populated RAID 5 array and supports RAID 0, 1, 5, and 10, seven guided scenarios, branching step history, a live capacity calculator, and an XOR Parity Lab.

Every disk in the simulator and lesson capacity comparison is 2 TB. Change the disk count to see how usable space and protection vary across layouts.

Use **Load RAID sample** to start a walkthrough. **Go to highlighted control** brings the next disk or button into view and gives it keyboard focus.

## Run locally

Use Node.js 22.12+ or 24 LTS and npm.

```sh
npm install
npm run dev
```

Open the Local URL shown by Vite. In Windows PowerShell, use `npm.cmd` if execution policy blocks `npm.ps1`.

## Verify and deploy

```sh
npm test
npm run build
npm run preview
```

Upload the contents of `dist/` to a static HTTP host such as GitHub Pages or a university web server. The application uses relative asset paths and hash navigation, so it can run at a subpath without server rewrite rules. It runs entirely in the browser. Lesson progress is stored on the current browser.

## Assignment files

- [One-page guide](docs/Learning_Guide.pdf)
- [References and verification](docs/References_and_Verification.md)
- [Classroom demo script](docs/DEMO_SCRIPT.md)
- [Original project-generation prompt](raidlab_prompt.txt)

The engine lives in `src/engine.ts`, with React activities and simulator controls in `src/` and model tests in `tests/`. The learning section includes historical and dual-parity layouts for comparison, with symbolic recovery in the RAID 2 and RAID 6 activities. See the verification note for model assumptions.
