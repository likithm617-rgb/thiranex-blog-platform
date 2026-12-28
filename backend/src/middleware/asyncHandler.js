// Express 4 does not catch rejected promises, which would crash the process.
module.exports = (fn) => (req, res, next) => fn(req, res, next).catch(next);
