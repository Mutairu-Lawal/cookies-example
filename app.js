const express = require('express');
const path = require('path');
const cookieParser = require('cookie-parser');
const logger = require('morgan');
const session = require('express-session');
const bcrypt = require('bcrypt');
const crypto = require('crypto');
const fs = require('fs/promises');

const fileName = 'db.json';
let users = [];
const app = express();

app.use(logger('dev'));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.use(express.static(path.join(__dirname, 'public')));
app.use(
  session({
    secret: 'super-secret-key-for-now', //use a real secret key in the .env
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      secure: false, //change to true in production
      sameSite: 'lax',
    },
  }),
);

app.get('/', (req, res) => {
  return res.status(200).json({
    message: 'Welcome Home',
  });
});

app.post('/register', async (req, res) => {
  try {
    const { name, password } = req.body;

    const saltRounds = 10;

    // Validate input
    if (!name?.trim() || !password?.trim()) {
      return res.status(400).json({
        status: false,
        message: 'Name and password are required',
      });
    }

    // Read database
    let data;

    try {
      data = await fs.readFile('db.json', 'utf8');
    } catch {
      // Create db.json if it doesn't exist
      await fs.writeFile('db.json', JSON.stringify({ users: [] }, null, 2));

      data = JSON.stringify({ users: [] });
    }

    const parsedData = JSON.parse(data);

    const users = parsedData.users || [];

    // Check existing user
    const userExists = users.find((u) => u.name === name);

    if (userExists) {
      return res.status(400).json({
        status: false,
        message: 'User already exists',
      });
    }

    // Hash password
    const pwd_hash = await bcrypt.hash(password, saltRounds);

    const newUser = {
      id: crypto.randomUUID(),
      name,
      password: pwd_hash,
    };

    // Save user
    users.push(newUser);

    await fs.writeFile('db.json', JSON.stringify({ users }, null, 2));

    return res.status(201).json({
      status: true,
      message: 'Created',
    });
  } catch (error) {
    console.log(error);

    return res.status(500).json({
      status: false,
      message: 'Internal server error',
    });
  }
});

app.post('/login', async (req, res) => {
  const { name, password } = req.body;

  if (!name?.trim() || !password?.trim()) {
    return res.status(400).json({
      status: false,
      message: 'Name and password are required',
    });
  }

  const user = usrs.find((u) => u.name === name);

  if (!user) {
    return res.status(400).json({
      status: false,
      message: 'Invalid credentials',
    });
  }

  const isValid = await bcrypt.compare(password, user.password);

  if (!isValid) {
    return res.status(400).json({
      status: false,
      message: 'Invalid credentials',
    });
  }

  req.session.userId = user.id;

  return res.status(200).json({
    message: 'Logged in',
    status: true,
  });
});

app.get('/profile', (req, res) => {
  const userId = req.session.userId;

  if (!userId) {
    return res.status(401).json({
      status: false,
      message: 'Unauthorized',
    });
  }

  const usr = usrs.find((u) => u.id === userId);

  if (!usr) {
    return res.status(404).json({
      status: false,
      message: 'User not found',
    });
  }

  return res.send(`<h1>Welcome ${usr.name}</h1>`);
});

app.get('/users', async (req, res) => {
  return res.status(200).json({
    data: [...usrs],
  });
});

app.post('/logout', async (req, res) => {
  req.session.destroy((err) => {
    if (err) {
      return res.status(500).json("Couldn't logout");
    }

    res.clearCookie('connect.sid');
    res.json({
      status: true,
      message: 'Logout Sucessfully',
    });
  });
});

// catch 404 and forward to error handler
app.use(function (req, res, next) {
  res.status(400).json({
    message: 'Route not found',
    status: false,
  });
});

// error handler
app.use(function (err, req, res, next) {
  res.status(500).json({
    message: 'Internal server error',
    status: false,
  });
});

module.exports = app;
