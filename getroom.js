// getroom.js -- Claude 2026-11-20: fetch one room's collision data into data\ (once).  node getroom.js <room id, e.g. 0x01> [PAL|NTSC]
'use strict';
require(require('path').join(__dirname, 'engine', 'room.js')).roomFile(parseInt(process.argv[2]), process.argv[3] || 'PAL').then(f => console.log('room file: ' + f)).catch(e => { console.log('failed: ' + e.message); process.exit(1); });
