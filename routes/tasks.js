const Task = require('../models/task');

module.exports = function (router) {
  router.route('/tasks')
    .get(async (req, res) => {
      try {
        const projection = req.query.filter ? JSON.parse(req.query.filter) : {};
        const docs = await Task.find({}, projection).lean();
        res.json({ data: docs });
      } catch (e) {
        res.status(400).json({ data: [], error: String(e) });
      }
    })

    .post(async (req, res) => {
      try {
        const {
          name,
          description,
          deadline,
          completed,
          assignedUser,
          assignedUserName
        } = req.body;

        if (!deadline) {
          return res.status(400).json({
            data: null,
            error: "ValidationError: deadline is required."
          });
        }
        const deadlineDate = new Date(deadline);
        if (isNaN(deadlineDate.getTime())) {
          return res.status(400).json({
            data: null,
            error: "ValidationError: deadline must be a valid date."
          });
        }

        const payload = {
          name,
          description,                       
          deadline: deadlineDate,              
          completed: completed === true || completed === 'true', 
          assignedUser,                        
          assignedUserName                     
        };

        const doc = await Task.create(payload);
        res.status(201).json({ data: doc });
      } catch (e) {
        res.status(400).json({ data: null, error: String(e) });
      }
    });

  router.route('/tasks/:id')
    .get(async (req, res) => {
      try {
        const doc = await Task.findById(req.params.id).lean();
        res.json({ data: doc });
      } catch (e) {
        res.status(404).json({ data: null, error: String(e) });
      }
    })

    .put(async (req, res) => {
      try {
        const update = {};
        if (typeof req.body.name !== 'undefined') update.name = req.body.name;
        if (typeof req.body.description !== 'undefined') update.description = req.body.description;
        if (typeof req.body.assignedUser !== 'undefined') update.assignedUser = req.body.assignedUser;
        if (typeof req.body.assignedUserName !== 'undefined') update.assignedUserName = req.body.assignedUserName;
        if (typeof req.body.completed !== 'undefined') {
          update.completed = (req.body.completed === true || req.body.completed === 'true');
        }
        if (typeof req.body.deadline !== 'undefined') {
          const d = new Date(req.body.deadline);
          if (isNaN(d.getTime())) {
            return res.status(400).json({ data: null, error: "ValidationError: deadline must be a valid date." });
          }
          update.deadline = d;
        }

        const doc = await Task.findByIdAndUpdate(req.params.id, update, { new: true }).lean();
        res.json({ data: doc });
      } catch (e) {
        res.status(400).json({ data: null, error: String(e) });
      }
    })

    .delete(async (req, res) => {
      try {
        await Task.findByIdAndDelete(req.params.id);
        res.json({ data: null });
      } catch (e) {
        res.status(400).json({ data: null, error: String(e) });
      }
    });

  return router;
};
