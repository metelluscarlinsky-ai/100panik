// Secret JWT: jamais de valeur par défaut connue
const crypto = require('crypto');
let SECRET = process.env.JWT_SECRET;
if (!SECRET) {
  SECRET = crypto.randomBytes(32).toString('hex');
  console.warn('⚠️  JWT_SECRET manke: sesyon yo ap efase chak fwa sèvè a redemare.');
}
module.exports = SECRET;
