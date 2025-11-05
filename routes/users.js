// routes/users.js
const User = require('../models/user');
const Task = require('../models/task');

module.exports = function (router) {

  // GET /api/users （where, sort, select, skip, limit, count）
  router.route('/users')
    .get(async (req, res) => {
      try {
        const where  = req.query.where  ? JSON.parse(req.query.where)  : {};
        const select = req.query.select ? JSON.parse(req.query.select) : {};
        const sort   = req.query.sort   ? JSON.parse(req.query.sort)   : {};
        const skip   = req.query.skip   ? parseInt(req.query.skip)     : 0;
        const limit  = req.query.limit  ? parseInt(req.query.limit)    : undefined;
        const count  = req.query.count === 'true';

        if (count) {
          const n = await User.countDocuments(where);
          return res.json({ message: "OK", data: n });
        }

        const users = await User.find(where)
          .select(select).sort(sort).skip(skip).limit(limit).lean();

        res.status(200).json({ message: "OK", data: users });
      } catch (e) {
        res.status(400).json({ message: String(e), data: [] });
      }
    })

    // POST /api/users
    .post(async (req, res) => {
      try {
        if (!req.body.name || !req.body.email) {
          return res.status(400).json({ message: "ValidationError: name and email required", data: null });
        }

        // email
        const existing = await User.findOne({ email: req.body.email });
        if (existing) {
          return res.status(409).json({ message: "Email already exists", data: null });
        }

        const doc = await User.create({
          name: req.body.name,
          email: req.body.email,
          pendingTasks: [],
          dateCreated: new Date()
        });

        res.status(201).json({ message: "User created", data: doc });
      } catch (e) {
        res.status(400).json({ message: String(e), data: null });
      }
    });


  // GET /api/users/:id
  router.route('/users/:id')
    .get(async (req, res) => {
      try {
        const select = req.query.select ? JSON.parse(req.query.select) : {};
        const doc = await User.findById(req.params.id).select(select).lean();
        if (!doc) return res.status(404).json({ message: "User not found", data: null });
        res.json({ message: "OK", data: doc });
      } catch (e) {
        res.status(400).json({ message: String(e), data: null });
      }
    })

    // PUT /api/users/:id
    .put(async (req, res) => {
      try {
        if (!req.body.name || !req.body.email) {
          return res.status(400).json({ message: "ValidationError: name and email required", data: null });
        }

        const doc = await User.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true }).lean();
        if (!doc) return res.status(404).json({ message: "User not found", data: null });
        res.json({ message: "User updated", data: doc });
      } catch (e) {
        res.status(400).json({ message: String(e), data: null });
      }
    })

    // DELETE /api/users/:id
    .delete(async (req, res) => {
      try {
        const user = await User.findById(req.params.id);
        if (!user) return res.status(404).json({ message: "User not found", data: null });

        await Task.updateMany(
          { assignedUser: req.params.id },
          { $set: { assignedUser: "", assignedUserName: "unassigned" } }
        );

        await User.findByIdAndDelete(req.params.id);

        res.json({ message: "User deleted and tasks unassigned", data: null });
      } catch (e) {
        res.status(400).json({ message: String(e), data: null });
      }
    });

  return router;
};
