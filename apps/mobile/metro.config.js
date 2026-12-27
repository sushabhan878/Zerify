const { getDefaultConfig } = require('expo/metro-config');

/** The app installs its own dependencies, so Metro never looks at the root workspace. See docs/adr/0003. */
const config = getDefaultConfig(__dirname);
config.watchFolders = [];
config.resolver.nodeModulesPaths = [`${__dirname}/node_modules`];

module.exports = config;
