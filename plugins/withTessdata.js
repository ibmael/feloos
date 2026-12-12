/**
 * Copies the Tesseract traineddata files into the Android assets so the OCR
 * module can read them offline on the device.
 */
const fs = require('fs');
const path = require('path');
const { withDangerousMod } = require('expo/config-plugins');

module.exports = function withTessdata(config) {
  return withDangerousMod(config, [
    'android',
    async (cfg) => {
      const from = path.join(cfg.modRequest.projectRoot, 'assets', 'tessdata');
      const to = path.join(cfg.modRequest.platformProjectRoot, 'app', 'src', 'main', 'assets', 'tessdata');
      if (!fs.existsSync(from)) return cfg;
      fs.mkdirSync(to, { recursive: true });
      for (const file of fs.readdirSync(from)) {
        if (!file.endsWith('.traineddata')) continue;
        fs.copyFileSync(path.join(from, file), path.join(to, file));
      }
      return cfg;
    },
  ]);
};
