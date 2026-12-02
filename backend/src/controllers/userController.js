const { upsertUser, getUser, deleteUser } = require('../services/userService.js');

const MAX_USERNAME = 100;
const MAX_ORGANISATION = 200;

// Users may only access their own profile: the uid always comes from the verified token.
const isOwnUid = (req, uid) => uid === req.user.uid;

const validateProfile = ({ username, organisation }) => {
  if (typeof username !== 'string' || !username.trim() || username.length > MAX_USERNAME) {
    return `username must be a non-empty string of at most ${MAX_USERNAME} characters`;
  }
  if (organisation !== null && organisation !== undefined
    && (typeof organisation !== 'string' || organisation.length > MAX_ORGANISATION)) {
    return `organisation must be null or a string of at most ${MAX_ORGANISATION} characters`;
  }
  return null;
};

const createUserController = async (req, res) => {
  try {
    const { uid, username, organisation } = req.body ?? {};
    if (uid !== undefined && !isOwnUid(req, uid)) {
      return res.status(403).json({ error: 'Forbidden' });
    }
    const validationError = validateProfile({ username, organisation });
    if (validationError) return res.status(400).json({ error: validationError });

    await upsertUser(req.user.uid, {
      email: req.user.email,
      username: username.trim(),
      organisation: organisation?.trim() || null,
    });
    res.status(201).json({ message: 'User saved' });
  } catch (error) {
    console.error('createUser failed:', error.message);
    res.status(500).json({ error: 'Failed to save user' });
  }
};

const getUserController = async (req, res) => {
  try {
    if (!isOwnUid(req, req.params.uid)) return res.status(403).json({ error: 'Forbidden' });
    const user = await getUser(req.user.uid);
    if (!user) return res.status(404).json({ error: 'User not found' });
    res.status(200).json(user);
  } catch (error) {
    console.error('getUser failed:', error.message);
    res.status(500).json({ error: 'Failed to fetch user' });
  }
};

const deleteUserController = async (req, res) => {
  try {
    if (!isOwnUid(req, req.params.uid)) return res.status(403).json({ error: 'Forbidden' });
    await deleteUser(req.user.uid);
    res.status(200).json({ message: 'User deleted successfully' });
  } catch (error) {
    console.error('deleteUser failed:', error.message);
    res.status(500).json({ error: 'Failed to delete user' });
  }
};

module.exports = { createUserController, getUserController, deleteUserController };
