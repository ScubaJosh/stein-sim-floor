/* Stein Sim Floor — your settings, typed once for every page.

   To use: copy this file in the same folder and name the copy  stein-settings.js
   (updates never include stein-settings.js, so unzipping a new version keeps yours).
   Then refresh the Stein sources in OBS (Tools > Scripts > Refresh all Stein sources).

   Anything here is a default: a source's own address still wins, so  ?host=…  on one source
   overrides it for that source only. Delete a line or leave it '' to use the built-in value. */
window.STEIN_SETTINGS = {
  // The sim PC, where the console runs. Same PC: '127.0.0.1'. OBS on another PC: the sim PC's
  // address, the same number the iPad uses, e.g. '192.168.1.50'.
  host: '127.0.0.1',
  // The console's port ("port" in its settings.json).
  consolePort: 8780,

  // '1' connects straight to PurePlay without the console, as its own app there.
  direct: '',

  // Your height, for the low point estimate: inches (70 = 5'10") or centimetres (178).
  height: '',

  // 'cm' for the low point in centimetres instead of inches.
  units: ''
};
