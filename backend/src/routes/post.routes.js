const express = require("express");
const mongoose = require("mongoose");
const Post = require("../models/Post");
const Comment = require("../models/Comment");
const requireAuth = require("../middleware/auth");
const wrap = require("../middleware/asyncHandler");

const router = express.Router();

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const cleanTags = (tags) =>
  [...new Set(tags.filter((t) => typeof t === "string").map((t) => t.trim().toLowerCase()).filter(Boolean))].slice(0, 10);

router.get("/", async (req, res) => {
  try {
    const { q, tag } = req.query;
    const filter = {};
    if (typeof q === "string" && q.trim()) {
      const re = new RegExp(escapeRegex(q.trim()), "i");
      filter.$or = [{ title: re }, { body: re }];
    }
    if (typeof tag === "string" && tag.trim()) filter.tags = tag.trim().toLowerCase();

    let query = Post.find(filter).populate("author", "username").sort({ createdAt: -1 });
    const limit = Math.min(Number.parseInt(req.query.limit, 10) || 0, 100);
    if (limit > 0) {
      const page = Math.max(Number.parseInt(req.query.page, 10) || 1, 1);
      query = query.skip((page - 1) * limit).limit(limit);
    }
    const posts = await query.lean();
    return res.json({ posts });
  } catch (err) {
    return res.status(500).json({ error: "Failed to load posts" });
  }
});

router.get("/:id", wrap(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ error: "Invalid post id" });
  }
  const post = await Post.findById(req.params.id).populate("author", "username").lean();
  if (!post) return res.status(404).json({ error: "Post not found" });
  return res.json({ post });
}));

router.post("/", requireAuth, async (req, res) => {
  try {
    const { title, body, tags } = req.body;
    if (!title || !body) {
      return res.status(400).json({ error: "title and body are required" });
    }
    const post = await Post.create({
      title: title.trim(),
      body: body.trim(),
      tags: Array.isArray(tags) ? cleanTags(tags) : [],
      author: req.user.id
    });
    const populated = await post.populate("author", "username");
    return res.status(201).json({ post: populated });
  } catch (err) {
    return res.status(500).json({ error: "Failed to create post" });
  }
});

router.put("/:id", requireAuth, wrap(async (req, res) => {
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
}));

router.delete("/:id", requireAuth, wrap(async (req, res) => {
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
}));

module.exports = router;