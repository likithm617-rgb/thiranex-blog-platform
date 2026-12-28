import os
import re
from typing import Any
from urllib.parse import urlparse

import requests
import streamlit as st

st.set_page_config(
    page_title="Thiranex Blog Status",
    page_icon="📰",
    layout="wide",
)


def sanitize_api_base(raw: str | None) -> str:
    if not raw:
        return ""
    val = str(raw).strip()
    # Strip accidental Markdown link syntax: [label](url) -> url
    md_match = re.fullmatch(r"\[[^\]]*\]\(([^)]+)\)", val)
    if md_match:
        val = md_match.group(1).strip()
    val = val.strip("<>\"'").rstrip("/")
    if "<" in val or ">" in val or "your-public-backend" in val or "your-service" in val:
        return ""
    return val


def load_default_api_base() -> str:
    secret_val = ""
    try:
        if "API_BASE_URL" in st.secrets:
            secret_val = str(st.secrets["API_BASE_URL"])
    except Exception:
        secret_val = ""
    env_val = os.getenv("API_BASE_URL", "")
    return sanitize_api_base(secret_val or env_val)


def is_valid_http_url(url: str) -> bool:
    if not url:
        return False
    parsed = urlparse(url)
    return parsed.scheme in ("http", "https") and bool(parsed.netloc)


def fetch_json(url: str, timeout_sec: int, params: dict[str, Any] | None = None) -> tuple[int | None, Any, str | None]:
    try:
        resp = requests.get(url, params=params, timeout=timeout_sec)
        try:
            payload = resp.json()
        except ValueError:
            payload = resp.text
        return resp.status_code, payload, None
    except requests.RequestException as exc:
        return None, None, str(exc)


def extract_posts(payload: Any) -> list[dict[str, Any]]:
    if isinstance(payload, list):
        return [p for p in payload if isinstance(p, dict)]
    if isinstance(payload, dict):
        for key in ("posts", "data", "items"):
            val = payload.get(key)
            if isinstance(val, list):
                return [p for p in val if isinstance(p, dict)]
            if isinstance(val, dict) and isinstance(val.get("posts"), list):
                return [p for p in val["posts"] if isinstance(p, dict)]
    return []


default_base = load_default_api_base()

st.title("Thiranex Blog Platform — Reviewer Status")
st.caption("Health probe and recent post feed for likithm617-rgb/thiranex-blog-platform")

with st.sidebar:
    st.subheader("Connection")
    raw_input = st.text_input(
        "Backend API Base URL",
        value=default_base,
        placeholder="https://<your-backend-host>/api",
        help="Enter a live http(s) API base URL ending in /api. Leave blank until hosted.",
    )
    api_base = sanitize_api_base(raw_input)
    limit = st.slider("Posts to fetch", min_value=1, max_value=30, value=10)
    timeout = st.slider("Request timeout (sec)", min_value=2, max_value=30, value=8)
    refresh = st.button("Refresh now", type="primary")
    st.divider()
    st.caption("Local dev tip: run Express on http://127.0.0.1:5000/api and paste it above.")

if not is_valid_http_url(api_base):
    c1, c2, c3 = st.columns(3)
    c1.metric("Health Endpoint", "Not Configured")
    c2.metric("Posts Endpoint", "Not Configured")
    c3.metric("Posts Returned", 0)
    st.info(
        "No valid live backend URL is configured yet. "
        "Add a real API_BASE_URL in Streamlit Secrets (TOML, no Markdown links) "
        "or paste a live https://<host>/api URL in the sidebar."
    )
    st.stop()

health_status, health_data, health_err = fetch_json(f"{api_base}/health", timeout)
posts_status, posts_data, posts_err = fetch_json(
    f"{api_base}/posts",
    timeout,
    params={"page": 1, "limit": limit},
)

col1, col2, col3 = st.columns(3)
col1.metric("Health Endpoint", f"HTTP {health_status}" if health_status else "Unreachable")
col2.metric("Posts Endpoint", f"HTTP {posts_status}" if posts_status else "Unreachable")
posts = extract_posts(posts_data) if not posts_err else []
col3.metric("Posts Returned", len(posts))

st.divider()

st.subheader("Health Check")
if health_err:
    st.error(f"GET {api_base}/health failed: {health_err}")
elif health_status and 200 <= health_status < 300:
    st.success(f"Backend reachable ({health_status})")
    st.json(health_data)
else:
    st.warning(f"Unexpected status {health_status} from {api_base}/health")
    st.json(health_data)

st.subheader("Recent Posts")
if posts_err:
    st.error(f"GET {api_base}/posts failed: {posts_err}")
elif not posts:
    st.info("No posts returned yet.")
    if posts_data is not None:
        with st.expander("Raw response"):
            st.json(posts_data)
else:
    tag_filter = st.text_input("Filter by tag (optional)", value="").strip().lower()
    filtered = [
        p
        for p in posts
        if not tag_filter
        or any(tag_filter in str(t).lower() for t in (p.get("tags") or []))
    ]
    for post in filtered:
        title = post.get("title") or "(Untitled)"
        post_id = post.get("_id") or post.get("id") or ""
        author = post.get("author")
        author_name = (
            author.get("username") or author.get("name") or "unknown"
            if isinstance(author, dict)
            else (str(author) if author else "unknown")
        )
        tags = post.get("tags") or []
        tag_str = ", ".join(str(t) for t in tags) if tags else "none"
        body = post.get("body") or post.get("content") or ""
        with st.container(border=True):
            st.markdown(f"### {title}")
            st.caption(
                f"Author: @{author_name} · Tags: {tag_str}"
                + (f" · ID: `{post_id}`" if post_id else "")
            )
            if body:
                st.write(body[:400] + ("..." if len(body) > 400 else ""))

if refresh:
    st.toast("Refreshed from backend")
