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
        // users
        const limit  = req.query.limit  ? parseInt(req.query.limit)    : undefined;
        const count  = req.query.count === 'true';

        if (count) {
          const n = await User.countDocuments(where);
          return res.status(200).json({ message: 'OK', data: n });
        }

        let query = User.find(where)
          .select(select)
          .sort(sort)
          .skip(skip);

        if (limit) {
          query = query.limit(limit);
        }

        const users = await query.lean();
        return res.status(200).json({ message: 'OK', data: users });
      } catch (e) {
        return res.status(400).json({ message: String(e), data: [] });
      }
    })

    // POST /api/users
    .post(async (req, res) => {
      try {
        const { name, email } = req.body;

        if (!name || !email) {
          return res.status(400).json({
            message: 'ValidationError: name and email required',
            data: null
          });
        }

        const existing = await User.findOne({ email });
        if (existing) {
          return res
            .status(409)
            .json({ message: 'Email already exists', data: null });
        }

        const doc = await User.create({
          name,
          email,
          pendingTasks: []
        });

        return res.status(201).json({ message: 'User created', data: doc });
      } catch (e) {
        return res.status(400).json({ message: String(e), data: null });
      }
    });

  // /api/users/:id
  router.route('/users/:id')
    // GET /api/users/:id 
    .get(async (req, res) => {
      try {
        const select = req.query.select ? JSON.parse(req.query.select) : {};
        const doc = await User.findById(req.params.id)
          .select(select)
          .lean();

        if (!doc) {
          return res.status(404).json({ message: 'User not found', data: null });
        }

        return res.status(200).json({ message: 'OK', data: doc });
      } catch (e) {
        return res.status(400).json({ message: String(e), data: null });
      }
    })


    .put(async (req, res) => {
      try {
        const userId = req.params.id;
        const { name, email, pendingTasks } = req.body;

        if (!name || !email) {
          return res.status(400).json({
            message: 'ValidationError: name and email required',
            data: null
          });
        }

        const user = await User.findById(userId);
        if (!user) {
          return res.status(404).json({ message: 'User not found', data: null });
        }

        
        const existing = await User.findOne({
          email,
          _id: { $ne: userId }
        });
        if (existing) {
          return res
            .status(409)
            .json({ message: 'Email already exists', data: null });
        }

        const newPending = Array.isArray(pendingTasks) ? pendingTasks : [];

        
        if (newPending.length > 0) {
          const cnt = await Task.countDocuments({ _id: { $in: newPending } });
          if (cnt !== newPending.length) {
            return res.status(400).json({
              message: 'ValidationError: some pendingTasks IDs are invalid',
              data: null
            });
          }
        }

        
        await Task.updateMany(
          {
            assignedUser: userId,
            _id: { $nin: newPending }
          },
          {
            $set: { assignedUser: '', assignedUserName: 'unassigned' }
          }
        );

        
        if (newPending.length > 0) {
          await Task.updateMany(
            { _id: { $in: newPending } },
            {
              $set: {
                assignedUser: userId,
                assignedUserName: name
              }
            }
          );
        }

      
        user.name = name;
        user.email = email;
        user.pendingTasks = newPending;
        await user.save();

        return res
          .status(200)
          .json({ message: 'User updated', data: user.toObject() });
      } catch (e) {
        return res.status(400).json({ message: String(e), data: null });
      }
    })

    // DELETE /api/users/:id
    .delete(async (req, res) => {
      try {
        const userId = req.params.id;
        const user = await User.findById(userId);
        if (!user) {
          return res.status(404).json({ message: 'User not found', data: null });
        }

        // unassign
        await Task.updateMany(
          { assignedUser: userId },
          { $set: { assignedUser: '', assignedUserName: 'unassigned' } }
        );

        await User.deleteOne({ _id: userId });

        // 204 No Content
        return res.status(204).send();
      } catch (e) {
        return res.status(400).json({ message: String(e), data: null });
      }
    });

  return router;
};
