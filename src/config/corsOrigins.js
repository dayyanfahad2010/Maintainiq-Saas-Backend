// Single source of truth for allowed origins, shared by the Express CORS
// config (app.js) and the Socket.IO CORS config (socket.js) so the two
// never drift apart when a new frontend URL is added.
const corsOrigins = [
  "http://localhost:5173",
  "https://hackathon-project-sigma-three.vercel.app",
];

export default corsOrigins;
