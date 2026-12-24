const { withAndroidStyles, withDangerousMod } = require("expo/config-plugins");
const fs = require("fs");
const path = require("path");

// "from SUWISH" at the bottom of Android's own splash screen (Android 12 and later), next to the app's symbol,
// light and dark. Listed before expo-splash-screen in app.json, so it runs after that plugin has written the theme.
const THEME = "Theme.App.SplashScreen";
const DRAWABLE = "splashscreen_branding.png";

const withBrandingStyle = (config) =>
  withAndroidStyles(config, (config) => {
    const styles = config.modResults.resources;
    styles.style = styles.style ?? [];
    let theme = styles.style.find(({ $ }) => $.name === THEME);
    if (!theme) {
      theme = { $: { name: THEME, parent: "Theme.SplashScreen" }, item: [] };
      styles.style.push(theme);
    }
    theme.item = (theme.item ?? []).filter(({ $ }) => $.name !== "android:windowSplashScreenBrandingImage");
    theme.item.push({ $: { name: "android:windowSplashScreenBrandingImage" }, _: "@drawable/splashscreen_branding" });
    return config;
  });

const withBrandingImages = (config, { light, dark }) =>
  withDangerousMod(config, [
    "android",
    async (config) => {
      const res = path.join(config.modRequest.platformProjectRoot, "app", "src", "main", "res");
      const copy = (source, folder) => {
        const dir = path.join(res, folder);
        fs.mkdirSync(dir, { recursive: true });
        fs.copyFileSync(path.join(config.modRequest.projectRoot, source), path.join(dir, DRAWABLE));
      };
      // 600 x 240 px is 200 x 80 dp on a xxhdpi screen, the size Android recommends; other screens scale it.
      copy(light, "drawable-xxhdpi");
      copy(dark, "drawable-night-xxhdpi");
      return config;
    },
  ]);

module.exports = function withSplashBranding(config, props) {
  return withBrandingImages(withBrandingStyle(config), props);
};
