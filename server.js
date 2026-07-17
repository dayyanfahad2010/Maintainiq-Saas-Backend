import http from "http";
import app from "./src/app.js";
import dotenv from "dotenv"
import connectDB from "./src/config/db.js";
import { initSocket } from "./src/socket.js";

dotenv.config();

const PORT =process.env.PORT || 8000;

// Wrap the Express app in a plain HTTP server so Socket.IO can attach to
// the same port instead of needing a second listener/port.
const server = http.createServer(app);
initSocket(server);

server.listen(PORT,()=>{
    console.log("Server is Listening on Port",PORT);
    connectDB();
})
