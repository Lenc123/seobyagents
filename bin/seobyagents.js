#!/usr/bin/env node
import { main } from '../lib/cli.js';

// Piped into head or similar: a closed pipe is not an error.
process.stdout.on('error', (error) => {
    if (error.code === 'EPIPE') {
        process.exit(0);
    }
    throw error;
});

process.exitCode = await main(process.argv.slice(2));
