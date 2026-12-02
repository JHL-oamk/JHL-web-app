// Logs the real error on the server and returns a generic 500 to the client,
// so Firestore paths, project ids or stack details never reach the browser.
const sendServerError = (res, error, context = 'Request failed') => {
  console.error(`${context}:`, error?.message || error);
  return res.status(500).json({ error: 'Internal server error' });
};

module.exports = { sendServerError };
