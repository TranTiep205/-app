const express = require('express');
const mongoose = require('mongoose');
const User = require('./User');
const Task = require('./Task');
const path = require('path');

const app = express();
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// EJS cấu hình
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// Kết nối MongoDB
mongoose.connect('mongodb://localhost:27017/todoapp')
  .then(() => console.log('MongoDB connected'))
  .catch(err => console.error(err));

// Trang chính hiển thị todo list
app.get('/', async (req, res) => {
  const user = await User.findOne(); // lấy user đầu tiên
  if (!user) return res.send("Chưa có user nào, hãy tạo user trước bằng POST /users");

  const tasks = await Task.find()
    .populate('createdBy')
    .populate('assignedUsers')
    .populate('doneBy');

  const users = await User.find();
  res.render('index', { tasks, userId: user._id, users });
});

// API tạo user (Postman)
app.post('/users', async (req, res) => {
  try {
    const user = new User(req.body);
    await user.save();
    res.json({ message: 'User created', user });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Tạo task (chỉ lưu createdBy, chưa assign ai)
app.post('/tasks', async (req, res) => {
  try {
    const { title, userId } = req.body;
    const task = new Task({ title, createdBy: userId });
    await task.save();
    res.redirect('/');
  } catch (err) {
    res.status(400).send(err.message);
  }
});

// Lấy tất cả task
app.get('/tasks', async (req, res) => {
  const tasks = await Task.find()
    .populate('createdBy')
    .populate('assignedUsers')
    .populate('doneBy');
  res.json(tasks);
});

// Lấy task theo tên user
app.get('/tasks/byUser/:username', async (req, res) => {
  const user = await User.findOne({ username: req.params.username });
  if (!user) return res.status(404).json({ error: 'User not found' });
  const tasks = await Task.find({ assignedUsers: user._id })
    .populate('createdBy')
    .populate('assignedUsers')
    .populate('doneBy');
  res.json(tasks);
});

// Lấy task trong ngày hiện tại
app.get('/tasks/today', async (req, res) => {
  const start = new Date();
  start.setHours(0,0,0,0);
  const end = new Date();
  end.setHours(23,59,59,999);

  const tasks = await Task.find({ createdAt: { $gte: start, $lte: end } });
  res.json(tasks);
});

// Lấy task chưa hoàn thành
app.get('/tasks/pending', async (req, res) => {
  const tasks = await Task.find({ done: false });
  res.json(tasks);
});

// Lấy task của user có họ 'nguyễn'
app.get('/tasks/nguyen', async (req, res) => {
  const users = await User.find({ fullname: /nguyễn/i });
  const userIds = users.map(u => u._id);
  const tasks = await Task.find({ assignedUsers: { $in: userIds } })
    .populate('createdBy')
    .populate('assignedUsers');
  res.json(tasks);
});

// Admin phân quyền task cho user khác
app.post('/tasks/assign/:taskId', async (req, res) => {
  try {
    const { adminId, userId } = req.body;
    const admin = await User.findById(adminId);
    if (!admin || admin.role !== 'admin') {
      return res.status(403).send('Chỉ admin mới có quyền phân task');
    }

    const task = await Task.findById(req.params.taskId);
    if (!task) return res.status(404).send('Task không tồn tại');

    if (!task.assignedUsers.includes(userId)) {
      task.assignedUsers.push(userId);
      await task.save();
    }

    res.redirect('/');
  } catch (err) {
    res.status(400).send(err.message);
  }
});

// User đánh dấu task hoàn thành
app.post('/tasks/done/:taskId', async (req, res) => {
  try {
    const { userId } = req.body;
    const task = await Task.findById(req.params.taskId);
    if (!task) return res.status(404).send('Task không tồn tại');

    if (!task.doneBy.includes(userId)) {
      task.doneBy.push(userId);
    }

    if (task.assignedUsers.length > 0 &&
        task.assignedUsers.every(u => task.doneBy.includes(u))) {
      task.done = true;
      task.doneAt = new Date();
    }

    await task.save();
    res.redirect('/');
  } catch (err) {
    res.status(400).send(err.message);
  }
});

// Xóa task
app.post('/tasks/delete/:id', async (req, res) => {
  await Task.findByIdAndDelete(req.params.id);
  res.redirect('/');
});

app.listen(3000, () => console.log('Server running on port 3000'));
