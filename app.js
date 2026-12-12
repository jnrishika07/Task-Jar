const express = require('express');
const session = require('express-session');
const MongoStore = require('connect-mongo');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const path = require('path');
const { User, Task, CATEGORIES, PRIORITIES, STATUSES } = require('./models');

const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/taskjar';
const app = express();
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.use(express.static(path.join(__dirname, 'public')));
app.use(express.urlencoded({ extended: false }));
app.use(session({
  secret: process.env.SESSION_SECRET || require('crypto').randomBytes(32).toString('hex'),
  resave: false,
  saveUninitialized: false,
  store: MongoStore.create({ mongoUrl: MONGO_URI }),
  cookie: { httpOnly: true, sameSite: 'lax', maxAge: 7 * 24 * 60 * 60 * 1000 }
}));

app.use((req, res, next) => {
  res.locals.user = req.session.name || null;
  res.locals.flash = req.session.flash || null;
  delete req.session.flash;
  Object.assign(res.locals, { CATEGORIES, PRIORITIES, STATUSES });
  next();
});

const wrap = fn => (req, res, next) => fn(req, res, next).catch(next);
const auth = (req, res, next) => req.session.userId ? next() : res.redirect('/login');
const text = v => (typeof v === 'string' ? v.trim() : '');
const flash = (req, msg) => { req.session.flash = msg; };

// ---------- Authentication ----------
function signIn(req, res, next, user, msg) {
  req.session.regenerate(err => {
    if (err) return next(err);
    req.session.userId = user.id;
    req.session.name = user.name;
    req.session.flash = msg;
    res.redirect('/dashboard');
  });
}
const authPage = (res, mode, error = null, values = {}) =>
  res.render('auth', { mode, error, values });

app.get('/', (req, res) => res.redirect(req.session.userId ? '/dashboard' : '/login'));
app.get('/register', (req, res) => authPage(res, 'register'));
app.get('/login', (req, res) => authPage(res, 'login'));

app.post('/register', wrap(async (req, res, next) => {
  const name = text(req.body.name);
  const email = text(req.body.email).toLowerCase();
  const password = String(req.body.password || '');
  const fail = msg => authPage(res, 'register', msg, { name, email });
  if (!name || !email || password.length < 6)
    return fail('Fill in every field. Passwords need at least 6 characters.');
  if (await User.exists({ email })) return fail('That email already has an account. Try logging in.');
  const user = await User.create({ name, email, passwordHash: await bcrypt.hash(password, 10) });
  signIn(req, res, next, user, `Welcome, ${user.name}! Add your first task.`);
}));

app.post('/login', wrap(async (req, res, next) => {
  const email = text(req.body.email).toLowerCase();
  const user = await User.findOne({ email });
  if (!user || !(await bcrypt.compare(String(req.body.password || ''), user.passwordHash)))
    return authPage(res, 'login', 'Email or password does not match. Try again.', { email });
  signIn(req, res, next, user, `Good to see you, ${user.name}!`);
}));

app.post('/logout', (req, res) => req.session.destroy(() => res.redirect('/login')));

// ---------- Dashboard ----------
const today = () => {
  const d = new Date();
  return new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
};

app.get('/dashboard', auth, wrap(async (req, res) => {
  const owner = req.session.userId;
  const tasks = await Task.find({ owner }).sort({ dueDate: 1 });
  const count = s => tasks.filter(t => t.status === s).length;
  const open = tasks.filter(t => t.status !== 'Completed');
  res.render('dashboard', {
    stats: { total: tasks.length, pending: count('Pending'), progress: count('In Progress'), done: count('Completed') },
    upcoming: open.filter(t => t.dueDate >= today()).slice(0, 5),
    late: open.filter(t => t.dueDate < today()),
    marbles: tasks.filter(t => t.status === 'Completed'),
    today: today()
  });
}));

// ---------- Tasks, search and filter ----------
app.get('/tasks', auth, wrap(async (req, res) => {
  const q = text(req.query.q);
  const filter = { owner: req.session.userId };
  if (q) filter.title = { $regex: q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' };
  if (CATEGORIES.includes(req.query.category)) filter.category = req.query.category;
  if (PRIORITIES.includes(req.query.priority)) filter.priority = req.query.priority;
  if (STATUSES.includes(req.query.status)) filter.status = req.query.status;
  const tasks = await Task.find(filter).sort({ dueDate: 1 });
  res.render('tasks', { tasks, query: req.query, q, today: today() });
}));

const readTask = body => ({
  title: text(body.title),
  description: text(body.description),
  category: body.category,
  priority: body.priority,
  status: body.status,
  progress: body.status === 'Completed' ? 100
    : Math.min(99, Math.max(0, Number(body.progress) || 0)),
  dueDate: body.dueDate
});
const form = (res, task, error = null) => res.render('form', { task, error });
const mine = req => ({ _id: req.params.id, owner: req.session.userId });
const notFound = res => res.status(404).render('message', { title: 'Task not found', body: 'It may have been deleted.' });

app.param('id', (req, res, next, id) => mongoose.isValidObjectId(id) ? next() : notFound(res));

app.get('/tasks/new', auth, (req, res) => form(res, {}));

app.post('/tasks', auth, wrap(async (req, res) => {
  const data = readTask(req.body);
  try {
    await Task.create({ ...data, owner: req.session.userId });
  } catch (e) {
    if (e.name !== 'ValidationError') throw e;
    return form(res, data, 'Add a title and a due date, then save.');
  }
  flash(req, 'Task added. You’ve got this!');
  res.redirect('/tasks');
}));

app.get('/tasks/:id', auth, wrap(async (req, res) => {
  const task = await Task.findOne(mine(req));
  task ? res.render('view', { task }) : notFound(res);
}));

app.get('/tasks/:id/edit', auth, wrap(async (req, res) => {
  const task = await Task.findOne(mine(req));
  task ? form(res, task) : notFound(res);
}));

app.post('/tasks/:id', auth, wrap(async (req, res) => {
  const task = await Task.findOne(mine(req));
  if (!task) return notFound(res);
  task.set(readTask(req.body));
  try {
    await task.save();
  } catch (e) {
    if (e.name !== 'ValidationError') throw e;
    return form(res, task, 'Add a title and a due date, then save.');
  }
  flash(req, 'Changes saved.');
  res.redirect('/tasks/' + task.id);
}));

app.post('/tasks/:id/status', auth, wrap(async (req, res) => {
  const { status } = req.body;
  if (!STATUSES.includes(status)) return res.redirect('/tasks');
  const progress = { Pending: 0, 'In Progress': 50, Completed: 100 }[status];
  const task = await Task.findOneAndUpdate(mine(req), { status, progress });
  if (!task) return notFound(res);
  flash(req, status === 'Completed' ? 'Done! A new marble drops into your jar. 🎉' : `Moved to ${status}.`);
  res.redirect(req.body.back === 'dashboard' ? '/dashboard' : '/tasks');
}));

app.post('/tasks/:id/delete', auth, wrap(async (req, res) => {
  await Task.deleteOne(mine(req));
  flash(req, 'Task deleted.');
  res.redirect('/tasks');
}));

app.use((req, res) => res.status(404).render('message', { title: 'Page not found', body: 'That link goes nowhere.' }));
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).render('message', { title: 'Something broke', body: 'Go back and try again.' });
});

mongoose.connect(MONGO_URI)
  .then(() => app.listen(process.env.PORT || 3000, () => console.log('Open http://localhost:' + (process.env.PORT || 3000))))
  .catch(err => { console.error('Could not connect to MongoDB:', err.message); process.exit(1); });
