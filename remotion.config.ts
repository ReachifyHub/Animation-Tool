import { Config } from "@remotion/cli/config";

Config.setVideoImageFormat("png");
Config.setOverwriteOutput(true);
Config.setChromiumOpenGlRenderer("angle");
Config.overrideWebpackConfig((currentConfiguration) => {
  return {
    ...currentConfiguration,
    resolve: {
      ...currentConfiguration.resolve,
      alias: {
        ...(currentConfiguration.resolve?.alias ?? {}),
        "@": `${process.cwd()}/src`,
        "@engine": `${process.cwd()}/src/engine`,
        "@assets": `${process.cwd()}/src/assets`,
        "@templates": `${process.cwd()}/src/templates`,
        "@projects": `${process.cwd()}/src/projects`,
      },
    },
  };
});
