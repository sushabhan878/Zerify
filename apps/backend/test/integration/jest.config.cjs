const { jest } = require('../../package.json');
module.exports = {
  ...jest,
  rootDir: '../..',
  roots: ['<rootDir>/test/integration'],
  testRegex: '\\.integration\\.ts$',
};
