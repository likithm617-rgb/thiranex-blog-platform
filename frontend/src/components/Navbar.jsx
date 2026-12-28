import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  async function handleLogout() {
    await logout();
    navigate("/login");
  }

  return (
    <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "12px 20px", borderBottom: "1px solid #333" }}>
      <Link to="/" style={{ fontWeight: 700, textDecoration: "none", color: "inherit" }}>
        Thiranex Blog
      </Link>
      <nav style={{ display: "flex", gap: "12px", alignItems: "center" }}>
        <Link to="/">Home</Link>
        {user ? (
          <>
            <Link to="/profile">@{user.username}</Link>
            <button type="button" onClick={handleLogout}>Logout</button>
          </>
        ) : (
          <>
            <Link to="/login">Login</Link>
            <Link to="/register">Register</Link>
          </>
        )}
      </nav>
    </header>
  );
}
