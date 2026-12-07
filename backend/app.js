require('dotenv').config({ quiet: true });
const express = require('express');
const cors = require('cors');

const authMiddleware = require('./middleware/authMiddleware');
const authController = require('./controllers/authController');
const groupsController = require('./controllers/groupsController');
const meetingsController = require('./controllers/meetingsController');
const friendsController = require('./controllers/friendsController');

const app = express();

app.use(cors());
app.use(express.json());

app.get('/api/health', (req, res) => res.json({ status: 'ok' }));

// Autoryzacja (publiczne + sprawdzenie sesji)
app.post('/api/auth/register', authController.register);
app.post('/api/auth/login', authController.login);
app.get('/api/auth/me', authMiddleware, authController.getMe);

// Zasoby chronione tokenem JWT
app.get('/api/groups', authMiddleware, groupsController.getAllGroups);
app.post('/api/groups', authMiddleware, groupsController.createGroup);

app.get('/api/meetings', authMiddleware, meetingsController.getAllMeetings);
app.post('/api/meetings', authMiddleware, meetingsController.createMeetingVote);
app.post('/api/meetings/match-slots', authMiddleware, meetingsController.matchSlots);
app.post('/api/meetings/:id/vote', authMiddleware, meetingsController.voteForMeeting);

// Zmiana hasła
app.post('/api/auth/change-password', authMiddleware, authController.changePassword);

// Znajomi
app.get('/api/friends', authMiddleware, friendsController.getFriends);
app.post('/api/friends/request', authMiddleware, friendsController.sendFriendRequest);
app.patch('/api/friends/:id', authMiddleware, friendsController.respondToFriendRequest);

// Obsługa niepoprawnego JSON-a w body
app.use((err, req, res, next) => {
  if (err && err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Nieprawidłowy format JSON w treści żądania.' });
  }
  return next(err);
});

// Obsługa nieistniejących endpointów (404)
app.use((req, res) => {
  res.status(404).json({ error: `Endpoint ${req.method} ${req.originalUrl} nie istnieje.` });
});

module.exports = app;
