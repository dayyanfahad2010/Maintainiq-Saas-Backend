import { Server } from "socket.io";
import jwt from "jsonwebtoken";
import corsOrigins from "./config/corsOrigins.js";

let io = null;

function parseCookies(cookieHeader = "") {
  return cookieHeader
    .split(";")
    .map((pair) => pair.trim())
    .filter(Boolean)
    .reduce((acc, pair) => {
      const idx = pair.indexOf("=");
      if (idx === -1) return acc;
      const key = decodeURIComponent(pair.slice(0, idx).trim());
      const value = decodeURIComponent(pair.slice(idx + 1).trim());
      acc[key] = value;
      return acc;
    }, {});
}

/**
 * Boots Socket.IO on top of the existing HTTP server and wires up
 * cookie-based JWT auth (the same "token" cookie authMiddleware.js checks
 * for REST requests).
 *
 * Room layout:
 *   - `user:<_id>`        — targeted delivery (e.g. "you were assigned issue X")
 *   - `staff:<orgId>`     — every logged-in admin/technician of ONE tenant,
 *                            for that tenant's dashboard-wide live updates.
 *                            Scoped per-organization — never a shared room
 *                            across tenants, or one org would see another's
 *                            live activity.
 *   - `platform`          — every connected super_admin, for platform-wide
 *                            events (organization created/suspended/deleted).
 */
export function initSocket(server) {
  io = new Server(server, {
    cors: {
      origin: ["https://maintainiq-saas-frontend.vercel.app","http://localhost:5173"],
      credentials: true,
    },
  });

  io.use((socket, next) => {
    try {
      const cookies = parseCookies(socket.handshake.headers.cookie);
      const token = cookies.token;

      if (!token) {
        return next(new Error("Unauthorized"));
      }

      const decoded = jwt.verify(token, process.env.JWT_SCRET_KEY);
      socket.data.user = decoded; // { _id, email, role, organization }
      next();
    } catch {
      next(new Error("Unauthorized"));
    }
  });

  io.on("connection", (socket) => {
    const { _id, role, organization } = socket.data.user;

    socket.join(`user:${_id}`);

    if (role === "super_admin") {
      socket.join("platform");
    } else if (organization) {
      socket.join(`staff:${organization}`);
    }
  });

  return io;
}

export function getIO() {
  if (!io) {
    throw new Error("Socket.IO has not been initialized yet. Call initSocket(server) first.");
  }
  return io;
}

export function emitToUser(userId, event, payload) {
  if (!io || !userId) return;
  io.to(`user:${userId}`).emit(event, payload);
}

export function emitToOrgStaff(organizationId, event, payload) {
  if (!io || !organizationId) return;
  io.to(`staff:${organizationId}`).emit(event, payload);
}

export function emitToPlatform(event, payload) {
  if (!io) return;
  io.to("platform").emit(event, payload);
}
