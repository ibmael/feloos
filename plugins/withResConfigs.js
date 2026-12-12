/**
 * Keep only the two locales the app ships (English and Arabic) in the Android
 * resources, so AndroidX and Play Services do not drag in every translation.
 */
const { withAppBuildGradle } = require('expo/config-plugins');

module.exports = function withResConfigs(config) {
  return withAppBuildGradle(config, (cfg) => {
    if (cfg.modResults.language !== 'groovy') return cfg;
    if (cfg.modResults.contents.includes('resConfigs')) return cfg;
    cfg.modResults.contents = cfg.modResults.contents.replace(
      /defaultConfig \{/,
      'defaultConfig {\n        resConfigs "en", "ar"'
    );
    return cfg;
  });
};
