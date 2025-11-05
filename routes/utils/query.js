exports.parseQuery = (req) => {
  const where  = req.query.where  ? JSON.parse(req.query.where)  : {};
  const select = req.query.select ? JSON.parse(req.query.select) : {};
  const sort   = req.query.sort   ? JSON.parse(req.query.sort)   : {};
  const skip   = req.query.skip   ? parseInt(req.query.skip)     : 0;
  const limit  = req.query.limit  ? parseInt(req.query.limit)    : undefined;
  const count  = req.query.count === 'true';
  return { where, select, sort, skip, limit, count };
};
