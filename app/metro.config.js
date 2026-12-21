const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// Limit Metro worker processes to prevent V8 address-space OOM on Windows
config.maxWorkers = 1;

module.exports = config;
