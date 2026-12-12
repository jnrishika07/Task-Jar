const { Schema, model } = require('mongoose');

const CATEGORIES = ['Academic', 'Personal', 'Project', 'Exam', 'Other'];
const PRIORITIES = ['Low', 'Medium', 'High'];
const STATUSES = ['Pending', 'In Progress', 'Completed'];

const User = model('User', new Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  passwordHash: { type: String, required: true }
}, { timestamps: true }));

const Task = model('Task', new Schema({
  owner: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  title: { type: String, required: true, maxlength: 100 },
  description: { type: String, maxlength: 1000 },
  category: { type: String, enum: CATEGORIES, default: 'Academic' },
  priority: { type: String, enum: PRIORITIES, default: 'Medium' },
  status: { type: String, enum: STATUSES, default: 'Pending' },
  progress: { type: Number, min: 0, max: 100, default: 0 },
  dueDate: { type: Date, required: true }
}, { timestamps: true }));

module.exports = { User, Task, CATEGORIES, PRIORITIES, STATUSES };
