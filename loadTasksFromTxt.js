// loadTasksFromTxt.js
require('dotenv').config();   // .env MONGODB_URI

const mongoose = require('mongoose');
const fs = require('fs');
const path = require('path');
const Task = require('./models/task');
const User = require('./models/user');

// server.js
const MONGO_URL = process.env.MONGODB_URI;

async function main() {
  console.log("Connecting to:", MONGO_URL);

  await mongoose.connect(MONGO_URL, {
    useNewUrlParser: true,
    useUnifiedTopology: true,
  });

  console.log("MongoDB connected!");

  // delete existing tasks and clear pendingTasks in users
  await Task.deleteMany({});
  await User.updateMany({}, { $set: { pendingTasks: [] } });

  const filePath = path.join(__dirname, "database_scripts", "tasks.txt");
  const raw = fs.readFileSync(filePath, "utf8");
  const names = raw.split(/\r?\n/).map(x => x.trim()).filter(Boolean);

  console.log("Loaded", names.length, "task names.");

  const now = Date.now();
  const oneDay = 86400000;

  const docs = names.map((name, i) => ({
    name,
    description: "Sample task for MP3",
    deadline: new Date(now + i * oneDay),
    completed: false,
    assignedUser: "",
    assignedUserName: "unassigned",
  }));

  await Task.insertMany(docs);

  console.log("Inserted", docs.length, "tasks!");
  await mongoose.disconnect();
  console.log("Done. 👍");
}

main();
