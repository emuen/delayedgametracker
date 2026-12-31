/* Only for production's reminder job until the next go-live: it still runs this file from beta. Then delete it (M-055). */
process.argv.splice(2, 0, 'upkeep');
require('../harness/run.js');
