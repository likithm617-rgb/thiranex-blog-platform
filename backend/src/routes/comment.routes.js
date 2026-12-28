const express = require("express");
const mongoose = require("mongoose");
const Post = require("../models/Post");
const Comment = require("../models/Comment");
const requireAuth = require("../middleware/auth");
const wrap = require("../middleware/asyncHandler");

const router = express.Router();

router.get("/posts/:postId/comments", wrap(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.postId)) {
    return res.status(400).json({ error: "Invalid post id" });
  }
  const comments = await Comment.find({ post: req.params.postId })
    .populate("author", "username")
    .sort({ createdAt: 1 })
    .lean();
  return res.json({ comments });
}));

router.post("/posts/:postId/comments", requireAuth, wrap(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.postId)) {
    return res.status(400).json({ error: "Invalid post id" });
  }
  const content = typeof req.body.content === "string" ? req.body.content.trim() : "";
  if (!content) {
    return res.status(400).json({ error: "content is required" });
  }

  const postExists = await Post.exists({ _id: req.params.postId });
  if (!postExists) return res.status(404).json({ error: "Post not found" });

  const comment = await Comment.create({
    post: req.params.postId,
    author: req.user.id,
    content
  });
  const populated = await comment.populate("author", "username");
  return res.status(201).json({ comment: populated });
}));

router.put("/comments/:commentId", requireAuth, wrap(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.commentId)) {
    return res.status(400).json({ error: "Invalid comment id" });
  }
  const content = typeof req.body.content === "string" ? req.body.content.trim() : "";
  if (!content) return res.status(400).json({ error: "content is required" });
  const comment = await Comment.findById(req.params.commentId);
  if (!comment) return res.status(404).json({ error: "Comment not found" });
  if (comment.author.toString() !== req.user.id) {
    return res.status(403).json({ error: "Not authorized to edit this comment" });
  }

  comment.content = content;
  await comment.save();
  return res.json({ comment: await comment.populate("author", "username") });
}));

router.delete("/comments/:commentId", requireAuth, wrap(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.commentId)) {
    return res.status(400).json({ error: "Invalid comment id" });
  }
  const comment = await Comment.findById(req.params.commentId);
  if (!comment) return res.status(404).json({ error: "Comment not found" });
  if (comment.author.toString() !== req.user.id) {
    return res.status(403).json({ error: "Not authorized to delete this comment" });
  }

  await comment.deleteOne();
  return res.json({ deleted: true, id: comment._id });
}));

module.exports = router;