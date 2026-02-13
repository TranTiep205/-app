const mongoose = require('mongoose');

const taskSchema = new mongoose.Schema({
  title: { type: String, required: true },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  assignedUsers: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  doneBy: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  done: { type: Boolean, default: false },
  doneAt: { type: Date }
}, { timestamps: true });

module.exports = mongoose.model('Task', taskSchema);
