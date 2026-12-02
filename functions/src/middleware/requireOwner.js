const { getApps, initializeApp } = require("firebase-admin/app");
const { getAuth } = require("firebase-admin/auth");

// Firebase Functions supplies application-default credentials and project ID.
if (!getApps().length) initializeApp();

const OWNER_UID = "H4pmMiCJHyVkqLU0RvPPd4blP4l1";

async function requireOwner(req, res, next) {
  const match = /^Bearer ([^\s]+)$/i.exec(req.get("authorization") || "");
  if (!match) return res.status(401).json({ message: "Sign in required" });

  try {
    const decoded = await getAuth().verifyIdToken(match[1], true);
    if (decoded.uid !== OWNER_UID) {
      return res.status(403).json({ message: "Not authorized" });
    }
    next();
  } catch (error) {
    console.warn("Owner token verification failed:", error.code || error.message);
    return res.status(401).json({ message: "Sign in required" });
  }
}

// For public reads that show more to the owner: true only with a valid owner
// token, false for anyone else (never an error response).
async function isOwner(req) {
  const match = /^Bearer ([^\s]+)$/i.exec(req.get("authorization") || "");
  if (!match) return false;
  try {
    const decoded = await getAuth().verifyIdToken(match[1], true);
    return decoded.uid === OWNER_UID;
  } catch {
    return false;
  }
}

module.exports = { requireOwner, isOwner };
