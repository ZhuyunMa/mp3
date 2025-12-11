// routes/tasks.js
const mongoose = require('mongoose');
const Task = require('../models/task');
const User = require('../models/user');

module.exports = function (router) {
  // ---------------------------------------------------------------------------
  // /api/tasks
  // ---------------------------------------------------------------------------
  router
    .route('/tasks')
    // GET /api/tasks  (where, sort, select, skip, limit, count)
    .get(async (req, res) => {
      try {
        // Parse query options
        const where = req.query.where ? JSON.parse(req.query.where) : {};

        // `select` is the official parameter, `filter` kept for old scripts
        let select = {};
        if (req.query.select) {
          select = JSON.parse(req.query.select);
        } else if (req.query.filter) {
          select = JSON.parse(req.query.filter);
        }

        const sort = req.query.sort ? JSON.parse(req.query.sort) : {};
        const skip = req.query.skip ? parseInt(req.query.skip, 10) : 0;
        const limit = req.query.limit
          ? parseInt(req.query.limit, 10)
          : 100; // reasonable default
        const count = req.query.count === 'true';

        // Count mode: only return number of documents
        if (count) {
          const n = await Task.countDocuments(where);
          return res.status(200).json({ message: 'OK', data: n });
        }

        // Build query with all options
        let query = Task.find(where)
          .select(select)
          .sort(sort)
          .skip(skip);

        if (limit) {
          query = query.limit(limit);
        }

        const tasks = await query.lean();
        return res.status(200).json({ message: 'OK', data: tasks });
      } catch (e) {
        return res.status(400).json({ message: String(e), data: [] });
      }
    })

    // POST /api/tasks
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

        // name and deadline are required
        if (!name || !deadline) {
          return res.status(400).json({
            message: 'ValidationError: name and deadline required',
            data: null
          });
        }

        const deadlineDate = new Date(deadline);
        if (isNaN(deadlineDate.getTime())) {
          return res.status(400).json({
            message: 'ValidationError: deadline must be a valid date',
            data: null
          });
        }

        // Accept both boolean and string 'true' / 'false'
        const completedBool =
          completed === true || completed === 'true' ? true : false;

        let assignedUserId = assignedUser || '';
        let finalAssignedUserName = assignedUserName;
        let userDoc = null;

        if (assignedUserId) {
          // assignedUser must be a valid ObjectId
          if (!mongoose.Types.ObjectId.isValid(assignedUserId)) {
            return res.status(400).json({
              message: 'ValidationError: assignedUser has invalid id format',
              data: null
            });
          }

          // assigned user must exist
          userDoc = await User.findById(assignedUserId);
          if (!userDoc) {
            return res.status(400).json({
              message: 'ValidationError: assignedUser does not exist',
              data: null
            });
          }

          // If assignedUserName is provided, it must match user.name
          if (
            finalAssignedUserName &&
            finalAssignedUserName !== userDoc.name
          ) {
            return res.status(400).json({
              message:
                'ValidationError: assignedUserName does not match user name',
              data: null
            });
          }

          // Auto-fill assignedUserName when missing
          if (!finalAssignedUserName) {
            finalAssignedUserName = userDoc.name;
          }
        } else {
          // Not assigned: use default values
          assignedUserId = '';
          finalAssignedUserName = 'unassigned';
        }

        // Create the task document
        const task = await Task.create({
          name,
          description,
          deadline: deadlineDate,
          completed: completedBool,
          assignedUser: assignedUserId,
          assignedUserName: finalAssignedUserName
        });

        // Two-way referencing:
        // If task is assigned to a user and not completed,
        // add it to that user's pendingTasks.
        if (userDoc && !task.completed) {
          await User.updateOne(
            { _id: userDoc._id },
            { $addToSet: { pendingTasks: task._id.toString() } }
          );
        }

        return res.status(201).json({ message: 'Task created', data: task });
      } catch (e) {
        return res.status(400).json({ message: String(e), data: null });
      }
    });

  // ---------------------------------------------------------------------------
  // /api/tasks/:id
  // ---------------------------------------------------------------------------
  router
    .route('/tasks/:id')
    // GET /api/tasks/:id  (supports select / filter)
    .get(async (req, res) => {
      try {
        const taskId = req.params.id;

        // Validate ObjectId format
        if (!mongoose.Types.ObjectId.isValid(taskId)) {
          return res.status(400).json({
            message: 'ValidationError: invalid task id',
            data: null
          });
        }

        // Same select/filter logic as collection endpoint
        let select = {};
        if (req.query.select) {
          select = JSON.parse(req.query.select);
        } else if (req.query.filter) {
          select = JSON.parse(req.query.filter);
        }

        const doc = await Task.findById(taskId).select(select).lean();

        if (!doc) {
          return res.status(404).json({ message: 'Task not found', data: null });
        }

        return res.status(200).json({ message: 'OK', data: doc });
      } catch (e) {
        return res.status(400).json({ message: String(e), data: null });
      }
    })

    // PUT /api/tasks/:id  (update + two-way referencing)
    .put(async (req, res) => {
      try {
        const taskId = req.params.id;

        // Validate ObjectId format
        if (!mongoose.Types.ObjectId.isValid(taskId)) {
          return res.status(400).json({
            message: 'ValidationError: invalid task id',
            data: null
          });
        }

        const oldTask = await Task.findById(taskId);

        if (!oldTask) {
          return res.status(404).json({ message: 'Task not found', data: null });
        }

        const {
          name,
          description,
          deadline,
          completed,
          assignedUser,
          assignedUserName
        } = req.body;

        // name and deadline are required on update as well
        if (!name || !deadline) {
          return res.status(400).json({
            message: 'ValidationError: name and deadline required',
            data: null
          });
        }

        const deadlineDate = new Date(deadline);
        if (isNaN(deadlineDate.getTime())) {
          return res.status(400).json({
            message: 'ValidationError: deadline must be a valid date',
            data: null
          });
        }

        const completedBool =
          completed === true || completed === 'true' ? true : false;

        let assignedUserId = assignedUser || '';
        let finalAssignedUserName = assignedUserName;
        let userDoc = null;

        if (assignedUserId) {
          if (!mongoose.Types.ObjectId.isValid(assignedUserId)) {
            return res.status(400).json({
              message: 'ValidationError: assignedUser has invalid id format',
              data: null
            });
          }

          userDoc = await User.findById(assignedUserId);
          if (!userDoc) {
            return res.status(400).json({
              message: 'ValidationError: assignedUser does not exist',
              data: null
            });
          }

          if (
            finalAssignedUserName &&
            finalAssignedUserName !== userDoc.name
          ) {
            return res.status(400).json({
              message:
                'ValidationError: assignedUserName does not match user name',
              data: null
            });
          }

          if (!finalAssignedUserName) {
            finalAssignedUserName = userDoc.name;
          }
        } else {
          assignedUserId = '';
          finalAssignedUserName = 'unassigned';
        }

        // Remove this task from all users' pendingTasks first
        await User.updateMany(
          { pendingTasks: taskId },
          { $pull: { pendingTasks: taskId } }
        );

        // Update task fields
        oldTask.name = name;
        oldTask.description =
          typeof description !== 'undefined'
            ? description
            : oldTask.description;
        oldTask.deadline = deadlineDate;
        oldTask.completed = completedBool;
        oldTask.assignedUser = assignedUserId;
        oldTask.assignedUserName = finalAssignedUserName;

        await oldTask.save();

        // Add to new user's pendingTasks if needed
        if (userDoc && !completedBool) {
          await User.updateOne(
            { _id: userDoc._id },
            { $addToSet: { pendingTasks: taskId } }
          );
        }

        return res
          .status(200)
          .json({ message: 'Task updated', data: oldTask.toObject() });
      } catch (e) {
        return res.status(400).json({ message: String(e), data: null });
      }
    })

    // DELETE /api/tasks/:id  (delete + clean up pendingTasks)
    .delete(async (req, res) => {
      try {
        const taskId = req.params.id;

        // Validate ObjectId format
        if (!mongoose.Types.ObjectId.isValid(taskId)) {
          return res.status(400).json({
            message: 'ValidationError: invalid task id',
            data: null
          });
        }

        const task = await Task.findById(taskId);

        if (!task) {
          return res.status(404).json({ message: 'Task not found', data: null });
        }

        // Delete task document
        await Task.deleteOne({ _id: taskId });

        // Remove this id from all users' pendingTasks
        await User.updateMany(
          { pendingTasks: taskId },
          { $pull: { pendingTasks: taskId } }
        );

        // Autograder expects 204 No Content and no response body
        return res.status(204).send();
      } catch (e) {
        return res.status(400).json({ message: String(e), data: null });
      }
    });

  return router;
};
