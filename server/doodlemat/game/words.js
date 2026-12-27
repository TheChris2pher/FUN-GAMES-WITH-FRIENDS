'use strict';
// The word list lives in public/words-data.js, so the page can also load it for one-screen mode.
require('../public/words-data.js');
const { Lexicon, LEVELS } = require('./lexicon');
const lexicon = new Lexicon(globalThis.DOODLEMAT_WORDS);
delete globalThis.DOODLEMAT_WORDS;
module.exports = { lexicon, LEVELS };
