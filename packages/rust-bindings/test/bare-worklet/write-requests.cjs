const { writeFileSync } = require('node:fs');
const requests = require('./requests.cjs');

const frames = requests(Buffer, { transport: process.argv.includes('--transport') });
writeFileSync('initialize.frame', frames.initialize);
writeFileSync('run.frame', frames.run);
