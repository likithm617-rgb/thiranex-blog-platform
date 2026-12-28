const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const requireAuth = require("../middleware/auth");
const wrap = require("../middleware/asyncHandler");

const router = express.Router();

function cookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 7 * 24 * 60 * 60 * 1000
  };
}

router.post("/register", async (req, res) => {
  try {
    const { username, email, password } = req.body;
    if (!username || !email || !password || password.length < 6) {
      return res.status(400).json({ error: "username, email, and password (min 6 chars) are required" });
    }

    const exists = await User.findOne({
      $or: [{ email: email.toLowerCase().trim() }, { username: username.trim() }]
    });
    if (exists) {
      return res.status(409).json({ error: "Username or email already in use" });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({
      username: username.trim(),
      email: email.toLowerCase().trim(),
      passwordHash
    });

    const token = jwt.sign({ sub: user._id.toString(), username: user.username }, process.env.JWT_SECRET, {
      expiresIn: "7d"
    });

    res.cookie("token", token, cookieOptions());
    return res.status(201).json({
      user: { id: user._id, username: user.username, email: user.email },
      token
    });
  } catch (err) {
    return res.status(500).json({ error: "Registration failed" });
  }
});

router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: "email and password are required" });
    }

    const user = await User.findOne({ email: email.toLowerCase().trim() }).select("+passwordHash");
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      return res.status(401).json({ error: "Invalid credentials" });
    }

    const token = jwt.sign({ sub: user._id.toString(), username: user.username }, process.env.JWT_SECRET, {
      expiresIn: "7d"
    });

    res.cookie("token", token, cookieOptions());
    return res.json({
      user: { id: user._id, username: user.username, email: user.email },
      token
    });
  } catch (err) {
    return res.status(500).json({ error: "Login failed" });
  }
});

router.post("/logout", (req, res) => {
  res.clearCookie("token", { httpOnly: true, sameSite: "lax" });
  return res.json({ ok: true });
});

router.get("/me", requireAuth, wrap(async (req, res) => {
  const user = await User.findById(req.user.id).select("username email createdAt");
  if (!user) return res.status(404).json({ error: "User not found" });
  return res.json({ user });
}));

module.exports = router;