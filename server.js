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

  const tasks = await Task.find({ createdBy: user._id })
    .populate('assignedUsers')
    .populate('doneBy');
  res.render('index', { tasks, userId: user._id });
});

// API tạo user (chỉ test bằng Postman, không dùng form web)
app.post('/users', async (req, res) => {
  try {
    const user = new User(req.body);
    await user.save();
    res.json({ message: 'User created', user });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Thêm task từ form web
app.post('/tasks', async (req, res) => {
  try {
    const { title, userId } = req.body;
    const task = new Task({ title, createdBy: userId, assignedUsers: [userId] });
    await task.save();
    res.redirect('/'); // quay lại trang chính
  } catch (err) {
    res.status(400).send(err.message);
  }
});

// Admin phân quyền task cho user khác (test bằng Postman)
app.post('/tasks/assign/:taskId', async (req, res) => {
  try {
    const { adminId, userId } = req.body;

    const admin = await User.findById(adminId);
    if (!admin || admin.role !== 'admin') {
      return res.status(403).json({ error: 'Chỉ admin mới có quyền phân task' });
    }

    const task = await Task.findById(req.params.taskId);
    if (!task) return res.status(404).json({ error: 'Task không tồn tại' });

    if (!task.assignedUsers.includes(userId)) {
      task.assignedUsers.push(userId);
      await task.save();
    }

    res.json({ message: 'Task đã được phân quyền', task });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// User đánh dấu task hoàn thành (form web)
app.post('/tasks/done/:taskId', async (req, res) => {
  try {
    const { userId } = req.body;
    const task = await Task.findById(req.params.taskId);
    if (!task) return res.status(404).send('Task không tồn tại');

    if (!task.doneBy.includes(userId)) {
      task.doneBy.push(userId);
    }

    // kiểm tra nếu tất cả assignedUsers đã done
    if (task.assignedUsers.length > 0 &&
        task.assignedUsers.every(u => task.doneBy.includes(u))) {
      task.done = true;
      task.doneAt = new Date();
    }

    await task.save();
    res.redirect('/'); // quay lại trang chính
  } catch (err) {
    res.status(400).send(err.message);
  }
});

// Xóa task (form web)
app.post('/tasks/delete/:id', async (req, res) => {
  await Task.findByIdAndDelete(req.params.id);
  res.redirect('/');
});

app.listen(3000, () => console.log('Server running on port 3000'));
