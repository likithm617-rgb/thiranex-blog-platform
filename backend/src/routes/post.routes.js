const express = require("express");
const mongoose = require("mongoose");
const Post = require("../models/Post");
const Comment = require("../models/Comment");
const requireAuth = require("../middleware/auth");

const router = express.Router();

router.get("/", async (req, res) => {
  try {
    const posts = await Post.find()
      .populate("author", "username")
      .sort({ createdAt: -1 })
      .lean();
    return res.json({ posts });
  } catch (err) {
    return res.status(500).json({ error: "Failed to load posts" });
  }
});

router.get("/:id", async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ error: "Invalid post id" });
  }
  const post = await Post.findById(req.params.id).populate("author", "username").lean();
  if (!post) return res.status(404).json({ error: "Post not found" });
  return res.json({ post });
});

router.post("/", requireAuth, async (req, res) => {
  try {
    const { title, body } = req.body;
    if (!title || !body) {
      return res.status(400).json({ error: "title and body are required" });
    }
    const post = await Post.create({
      title: title.trim(),
      body: body.trim(),
      author: req.user.id
    });
    const populated = await post.populate("author", "username");
    return res.status(201).json({ post: populated });
  } catch (err) {
    return res.status(500).json({ error: "Failed to create post" });
  }
});

router.put("/:id", requireAuth, async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ error: "Invalid post id" });
  }
  const post = await Post.findById(req.params.id);
  if (!post) return res.status(404).json({ error: "Post not found" });
  if (post.author.toString() !== req.user.id) {
    return res.status(403).json({ error: "Not authorized to edit this post" });
  }

  if (typeof req.body.title === "string" && req.body.title.trim()) {
    post.title = req.body.title.trim();
  }
  if (typeof req.body.body === "string" && req.body.body.trim()) {
    post.body = req.body.body.trim();
  }
  await post.save();
  const populated = await post.populate("author", "username");
  return res.json({ post: populated });
});

router.delete("/:id", requireAuth, async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ error: "Invalid post id" });
  }
  const post = await Post.findById(req.params.id);
  if (!post) return res.status(404).json({ error: "Post not found" });
  if (post.author.toString() !== req.user.id) {
    return res.status(403).json({ error: "Not authorized to delete this post" });
  }

  await Comment.deleteMany({ post: post._id });
  await post.deleteOne();
  return res.json({ deleted: true, id: post._id });
});

module.exports = router;