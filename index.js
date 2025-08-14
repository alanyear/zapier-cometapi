const authentication = require('./authentication');
const generateResponse = require('./creates/generate-response');
const apiRequest = require('./creates/api-request');

module.exports = {
  version: require('./package.json').version,
  platformVersion: require('zapier-platform-core').version,
  authentication: authentication,
  creates: {
    [generateResponse.key]: generateResponse,
    [apiRequest.key]: apiRequest
  }
};
