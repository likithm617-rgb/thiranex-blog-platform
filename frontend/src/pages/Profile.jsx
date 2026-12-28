import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../api";
import { useAuth } from "../context/AuthContext";

export default function Profile() {
  const { user, loading } = useAuth();
  const [posts, setPosts] = useState([]);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!user) return;
    let active = true;
    api.get("/posts")
      .then(({ data }) => {
        if (!active) return;
        const list = Array.isArray(data) ? data : data.posts || [];
        const mine = list.filter((p) => {
          const aid = p.author?._id || p.author;
          return aid === user._id || aid === user.id;
        });
        setPosts(mine);
      })
      .catch((err) => {
        if (active) setError(err.response?.data?.error || "Failed to load your posts");
      });
    return () => { active = false; };
  }, [user]);

  if (loading) return <main style={{ maxWidth: 760, margin: "32px auto", padding: "0 16px" }}>Loading...</main>;
  if (!user) {
    return (
      <main style={{ maxWidth: 760, margin: "32px auto", padding: "0 16px" }}>
        <p>Please <Link to="/login">login</Link> to view your profile.</p>
      </main>
    );
  }

  return (
    <main style={{ maxWidth: 760, margin: "32px auto", padding: "0 16px" }}>
      <h1>@{user.username}</h1>
      <p style={{ opacity: 0.75 }}>{user.email}</p>
      <h2>Your Posts ({posts.length})</h2>
      {error && <p style={{ color: "#f87171" }}>{error}</p>}
      <div style={{ display: "grid", gap: 12 }}>
        {posts.map((p) => (
          <article key={p._id} style={{ padding: 14, border: "1px solid #444" }}>
            <Link to={`/posts/${p._id}`}><strong>{p.title}</strong></Link>
            <p style={{ margin: "6px 0 0", whiteSpace: "pre-wrap" }}>{p.body}</p>
          </article>
        ))}
      </div>
    </main>
  );
}
