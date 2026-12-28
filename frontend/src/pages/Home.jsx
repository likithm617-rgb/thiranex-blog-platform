import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../api";
import { useAuth } from "../context/AuthContext";

export default function Home() {
  const { user } = useAuth();
  const [posts, setPosts] = useState([]);
  const [query, setQuery] = useState("");
  const [tag, setTag] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [title, setTitle] = useState("");
  const [tagsInput, setTagsInput] = useState("");
  const [body, setBody] = useState("");
  const [creating, setCreating] = useState(false);
  const [reload, setReload] = useState(0);

  async function loadPosts(nextPage = page) {
    setLoading(true);
    setError("");
    try {
      const { data } = await api.get("/posts", {
        params: {
          q: query.trim() || undefined,
          tag: tag.trim() || undefined,
          page: nextPage,
          limit: 10,
        },
      });
      setPosts(Array.isArray(data) ? data : data.posts || []);
    } catch (err) {
      setError(err.response?.data?.error || err.response?.data?.message || "Failed to load posts");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadPosts(page);
  }, [page, tag, reload]);

  async function handleSearch(e) {
    e.preventDefault();
    setPage(1);
    loadPosts(1);
  }

  async function handleCreatePost(e) {
    e.preventDefault();
    setCreating(true);
    setError("");
    try {
      const tags = tagsInput.split(",").map((t) => t.trim()).filter(Boolean);
      const { data } = await api.post("/posts", { title, body, tags });
      const created = data.post ?? data;
      setPosts((prev) => [created, ...prev]);
      setTitle("");
      setTagsInput("");
      setBody("");
    } catch (err) {
      setError(err.response?.data?.error || err.response?.data?.message || "Failed to create post");
    } finally {
      setCreating(false);
    }
  }

  return (
    <main style={{ maxWidth: 760, margin: "32px auto", padding: "0 16px" }}>
      <h1>Latest Posts</h1>

      <form onSubmit={handleSearch} style={{ display: "flex", gap: 8, marginBottom: 18, flexWrap: "wrap" }}>
        <input type="search" placeholder="Search posts..." value={query} onChange={(e) => setQuery(e.target.value)} style={{ flex: 1, minWidth: 180 }} />
        <input type="text" placeholder="Filter tag..." value={tag} onChange={(e) => setTag(e.target.value)} style={{ width: 150 }} />
        <button type="submit">Search</button>
        {(query || tag) && (
          <button type="button" onClick={() => { setQuery(""); setTag(""); setPage(1); setReload((n) => n + 1); }}>Clear</button>
        )}
      </form>

      {user ? (
        <form onSubmit={handleCreatePost} style={{ display: "grid", gap: 10, marginBottom: 28, padding: 16, border: "1px solid #444" }}>
          <strong>Write a new post</strong>
          <input type="text" placeholder="Title" value={title} onChange={(e) => setTitle(e.target.value)} required />
          <input type="text" placeholder="Tags (comma separated, e.g. mern, cloud)" value={tagsInput} onChange={(e) => setTagsInput(e.target.value)} />
          <textarea rows={4} placeholder="Write your post..." value={body} onChange={(e) => setBody(e.target.value)} required />
          <button type="submit" disabled={creating}>{creating ? "Publishing..." : "Publish Post"}</button>
        </form>
      ) : (
        <p style={{ marginBottom: 24 }}>
          <Link to="/login">Login</Link> or <Link to="/register">Register</Link> to publish posts.
        </p>
      )}

      {error && <p style={{ color: "#f87171" }}>{error}</p>}
      {loading ? (
        <p>Loading posts...</p>
      ) : posts.length === 0 ? (
        <p>No posts yet.</p>
      ) : (
        <div style={{ display: "grid", gap: 16 }}>
          {posts.map((post) => (
            <article key={post._id} style={{ padding: 16, border: "1px solid #444" }}>
              <h2 style={{ margin: "0 0 6px" }}>
                <Link to={`/posts/${post._id}`}>{post.title}</Link>
              </h2>
              <p style={{ margin: "0 0 10px", fontSize: 14, opacity: 0.75 }}>
                by @{post.author?.username || "unknown"}
                {Array.isArray(post.tags) && post.tags.length > 0 ? ` · ${post.tags.map((t) => `#${t}`).join(" ")}` : ""}
              </p>
              <p style={{ margin: 0, whiteSpace: "pre-wrap" }}>{post.body}</p>
            </article>
          ))}
        </div>
      )}

      <div style={{ display: "flex", gap: 10, marginTop: 20 }}>
        <button type="button" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>Previous</button>
        <span>Page {page}</span>
        <button type="button" disabled={posts.length < 10} onClick={() => setPage((p) => p + 1)}>Next</button>
      </div>
    </main>
  );
}
