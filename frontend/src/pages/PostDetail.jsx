import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import api from "../api";
import { useAuth } from "../context/AuthContext";

export default function PostDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [post, setPost] = useState(null);
  const [editingPost, setEditingPost] = useState(false);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [comments, setComments] = useState([]);
  const [content, setContent] = useState("");
  const [editingCommentId, setEditingCommentId] = useState(null);
  const [editingCommentText, setEditingCommentText] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError("");
      try {
        const [postRes, commentsRes] = await Promise.all([
          api.get(`/posts/${id}`),
          api.get(`/comments/post/${id}`).catch(() => ({ data: { comments: [] } })),
        ]);
        if (!active) return;
        const p = postRes.data.post ?? postRes.data;
        setPost(p);
        setTitle(p.title || "");
        setBody(p.body || "");
        setComments(Array.isArray(commentsRes.data) ? commentsRes.data : commentsRes.data.comments || []);
      } catch (err) {
        if (active) setError(err.response?.data?.error || "Failed to load post");
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => { active = false; };
  }, [id]);

  const ownerId = (author) => user && (user._id === author?._id || user.id === author?._id || user._id === author);

  async function handleUpdatePost(e) {
    e.preventDefault();
    setError("");
    try {
      const { data } = await api.patch(`/posts/${id}`, { title, body });
      setPost(data.post ?? data);
      setEditingPost(false);
    } catch (err) {
      setError(err.response?.data?.error || "Failed to update post");
    }
  }

  async function handleDeletePost() {
    try {
      await api.delete(`/posts/${id}`);
      navigate("/");
    } catch (err) {
      setError(err.response?.data?.error || "Failed to delete post");
    }
  }

  async function handleComment(e) {
    e.preventDefault();
    setError("");
    try {
      const { data } = await api.post(`/comments/post/${id}`, { content });
      const created = data.comment ?? data;
      setComments((prev) => [created, ...prev]);
      setContent("");
    } catch (err) {
      setError(err.response?.data?.error || "Failed to add comment");
    }
  }

  async function handleSaveComment(commentId) {
    setError("");
    try {
      const { data } = await api.patch(`/comments/${commentId}`, { content: editingCommentText });
      const updated = data.comment ?? data;
      setComments((prev) => prev.map((c) => (c._id === commentId ? updated : c)));
      setEditingCommentId(null);
    } catch (err) {
      setError(err.response?.data?.error || "Failed to update comment");
    }
  }

  async function handleDeleteComment(commentId) {
    setError("");
    try {
      await api.delete(`/comments/${commentId}`);
      setComments((prev) => prev.filter((c) => c._id !== commentId));
    } catch (err) {
      setError(err.response?.data?.error || "Failed to delete comment");
    }
  }

  if (loading) return <main style={{ maxWidth: 760, margin: "32px auto", padding: "0 16px" }}>Loading...</main>;
  if (!post) return <main style={{ maxWidth: 760, margin: "32px auto", padding: "0 16px" }}>{error || "Post not found"}</main>;

  return (
    <main style={{ maxWidth: 760, margin: "32px auto", padding: "0 16px" }}>
      <p><Link to="/">Back to feed</Link></p>
      <article style={{ padding: 16, border: "1px solid #444", marginBottom: 24 }}>
        {editingPost ? (
          <form onSubmit={handleUpdatePost} style={{ display: "grid", gap: 10 }}>
            <input value={title} onChange={(e) => setTitle(e.target.value)} required />
            <textarea rows={5} value={body} onChange={(e) => setBody(e.target.value)} required />
            <div style={{ display: "flex", gap: 8 }}>
              <button type="submit">Save</button>
              <button type="button" onClick={() => setEditingPost(false)}>Cancel</button>
            </div>
          </form>
        ) : (
          <>
            <h1>{post.title}</h1>
            <p style={{ opacity: 0.75 }}>by @{post.author?.username || "unknown"}</p>
            <p style={{ whiteSpace: "pre-wrap" }}>{post.body}</p>
            {ownerId(post.author) && (
              <div style={{ display: "flex", gap: 8 }}>
                <button type="button" onClick={() => setEditingPost(true)}>Edit Post</button>
                <button type="button" onClick={handleDeletePost}>Delete Post</button>
              </div>
            )}
          </>
        )}
      </article>

      <section>
        <h2>Comments ({comments.length})</h2>
        {user ? (
          <form onSubmit={handleComment} style={{ display: "grid", gap: 8, marginBottom: 16 }}>
            <textarea rows={3} placeholder="Add a comment..." value={content} onChange={(e) => setContent(e.target.value)} required />
            <button type="submit">Post Comment</button>
          </form>
        ) : (
          <p><Link to="/login">Login</Link> to comment.</p>
        )}
        {error && <p style={{ color: "#f87171" }}>{error}</p>}
        <div style={{ display: "grid", gap: 10 }}>
          {comments.map((c) => (
            <div key={c._id} style={{ padding: 12, border: "1px solid #333" }}>
              <strong>@{c.author?.username || "user"}</strong>
              {editingCommentId === c._id ? (
                <div style={{ display: "grid", gap: 8, marginTop: 8 }}>
                  <textarea rows={2} value={editingCommentText} onChange={(e) => setEditingCommentText(e.target.value)} />
                  <div style={{ display: "flex", gap: 8 }}>
                    <button type="button" onClick={() => handleSaveComment(c._id)}>Save</button>
                    <button type="button" onClick={() => setEditingCommentId(null)}>Cancel</button>
                  </div>
                </div>
              ) : (
                <>
                  <p style={{ margin: "6px 0 0", whiteSpace: "pre-wrap" }}>{c.content || c.body}</p>
                  {ownerId(c.author) && (
                    <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
                      <button type="button" onClick={() => { setEditingCommentId(c._id); setEditingCommentText(c.content || c.body || ""); }}>Edit</button>
                      <button type="button" onClick={() => handleDeleteComment(c._id)}>Delete</button>
                    </div>
                  )}
                </>
              )}
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
