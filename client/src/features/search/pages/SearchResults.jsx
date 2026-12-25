import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../../../store/AuthContext";
import { usersApi } from "../../../api/users.api";
import { friendsApi } from "../../../api/friends.api";
import { chatsApi } from "../../../api/chats.api";
import { API_BASE } from "../../../shared/api/http.js";
import { useDarkMode } from "../../../shared/ui/theme";

function normalizeSearchResult(raw) {
  if (!raw) return null;
  const id = raw.id || raw._id;
  if (!id) return null;
  const username = String(raw.username || "").replace(/^@+/, "");
  if (!username) return null;
  const mutualFriendsCount = Number.isFinite(raw.mutualFriendsCount)
    ? raw.mutualFriendsCount
    : 0;
  return {
    _id: String(id),
    id: String(id),
    avatarUrl: raw.avatarUrl || "",
    displayName: raw.displayName || username,
    username,
    location: raw.location || "",
    mutualFriendsCount,
    friendStatus: raw.friendStatus || raw.relationship || "none",
  };
}

function resolveAvatarUrl(rawUrl) {
  if (!rawUrl) return "";
  if (rawUrl.startsWith("http://") || rawUrl.startsWith("https://")) return rawUrl;
  return `${API_BASE}${rawUrl}`;
}

function getActionState(userRow) {
  if (!userRow) return { label: "Add Friend", disabled: false, type: "add" };
  const status = String(userRow.friendStatus || "none");
  if (status === "friends") return { label: "Message", disabled: false, type: "message" };
  if (status === "pending_outgoing" || status === "pending_incoming") {
    return { label: "Pending", disabled: true, type: "pending" };
  }
  if (status === "blocked") return { label: "Pending", disabled: true, type: "blocked" };
  return { label: "Add Friend", disabled: false, type: "add" };
}

function formatMutualText(count) {
  if (!count) return "No mutual friends";
  if (count === 1) return "1 mutual friend";
  return `${count} mutual friends`;
}

function ResultSkeleton() {
  return (
    <div className="d-flex align-items-center gap-3 border rounded-3 p-3 mb-2 placeholder-glow" aria-hidden="true">
      <svg width="48" height="48" className="placeholder rounded-circle flex-shrink-0" />
      <div className="flex-grow-1">
        <span className="placeholder d-block col-6 mb-2" />
        <span className="placeholder d-block col-9 mb-2" />
        <span className="placeholder d-block col-4" />
      </div>
      <span className="placeholder rounded col-2 py-3" />
    </div>
  );
}

export default function SearchResults() {
  const isDark = useDarkMode();
  const outlineButton = isDark
    ? "btn flex-shrink-0 btn-outline-light border-light"
    : "btn flex-shrink-0 btn-outline-dark border-dark";
  const { accessToken } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const query = useMemo(() => String(searchParams.get("query") || "").trim(), [searchParams]);
  const PAGE_LIMIT = 15;

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [rows, setRows] = useState([]);
  const [messagingUserId, setMessagingUserId] = useState("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_LIMIT));
  const clampedPage = Math.min(page, totalPages);

  useEffect(() => {
    setPage(1);
  }, [query]);

  useEffect(() => {
    let cancelled = false;

    async function fetchResults() {
      if (!accessToken) return;
      if (!query) {
        setRows([]);
        setLoading(false);
        setError("");
        return;
      }
      setLoading(true);
      setError("");
      try {
        const data = await usersApi.search(accessToken, query, clampedPage, PAGE_LIMIT);
        if (cancelled) return;
        const users = Array.isArray(data?.users) ? data.users : [];
        setRows(users.map((u) => normalizeSearchResult(u)).filter(Boolean));
        setTotal(Number.isFinite(data?.total) ? data.total : users.length);
      } catch (e) {
        if (cancelled) return;
        setRows([]);
        setTotal(0);
        setError(e.message || "Failed to search users");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    fetchResults();
    return () => {
      cancelled = true;
    };
  }, [accessToken, query, clampedPage]);

  const handleBack = (e) => {
    e.preventDefault();
    const idx = window.history?.state?.idx;
    if (typeof idx === "number" && idx > 0) {
      navigate(-1);
      return;
    }
    navigate("/app/friends", { replace: true });
  };

  const handleOpenProfile = (username) => {
    if (!username) return;
    navigate(`/app/profile/${encodeURIComponent(String(username).replace(/^@+/, ""))}`);
  };

  const handleAddFriend = async (e, userRow) => {
    e.stopPropagation();
    if (!userRow?._id || !accessToken) return;
    try {
      await friendsApi.request(accessToken, userRow._id);
      setRows((prev) =>
        prev.map((item) =>
          String(item._id) === String(userRow._id)
            ? { ...item, friendStatus: "pending_outgoing" }
            : item
        )
      );
    } catch (err) {
      setError(err.message || "Failed to send request");
    }
  };

  const handleMessage = async (e, userRow) => {
    e.stopPropagation();
    if (!userRow?._id || !accessToken) return;
    try {
      setMessagingUserId(String(userRow._id));
      const data = await chatsApi.createDirect(accessToken, userRow._id);
      const chatId = data?.chatId || data?.chat?._id || data?._id;
      if (!chatId) throw new Error("Failed to open chat");
      navigate(`/app/chats/${chatId}`);
    } catch (err) {
      setError(err.message || "Failed to open chat");
    } finally {
      setMessagingUserId("");
    }
  };

  return (
    <div className="col-12 col-lg-10 col-xl-8 mx-auto px-2 px-sm-3 py-4 text-body text-break">
      <div className="mb-3">
        <h3 className="fw-bold mb-1">Search Results</h3>
        <div className="text-body-secondary small">
          {query ? `Results for "${query}"` : "Search for users"}
        </div>
        <Link
          to="/app/friends"
          className="link-body-emphasis text-decoration-underline d-inline-block py-2"
          onClick={handleBack}
        >
          Back
        </Link>
      </div>

      {error && <div role="alert" className="alert alert-secondary py-2">{error}</div>}

      {!query && <div className="text-body-secondary">Type something to search users.</div>}

      {query && loading && (
        <div role="status">
          <span className="visually-hidden">Loading results</span>
          <ResultSkeleton />
          <ResultSkeleton />
          <ResultSkeleton />
        </div>
      )}

      {query && !loading && rows.length === 0 && (
        <div className="text-body-secondary">No users found for "{query}"</div>
      )}

      {query && !loading && rows.length > 0 && (
        <>
          <div className="d-flex flex-column gap-2">
            {rows.map((userRow) => {
              const action = getActionState(userRow);
              const avatarUrl = resolveAvatarUrl(userRow.avatarUrl);
              return (
                <div
                  key={userRow._id}
                  className="list-group flex-sm-row align-items-sm-center gap-2 p-2 border rounded-3 bg-body"
                >
                  <button
                    type="button"
                    className="list-group-item list-group-item-action d-flex align-items-center gap-2 p-2 border-0 rounded overflow-hidden"
                    onClick={() => handleOpenProfile(userRow.username)}
                  >
                    {avatarUrl ? (
                      <img
                        src={avatarUrl}
                        alt=""
                        width="48"
                        height="48"
                        className="rounded-circle object-fit-cover flex-shrink-0"
                      />
                    ) : (
                      <svg
                        width="48"
                        height="48"
                        aria-hidden="true"
                        className="rounded-circle flex-shrink-0 bg-body-secondary text-body fw-semibold"
                      >
                        <text x="50%" y="50%" textAnchor="middle" dominantBaseline="central" fill="currentColor">
                          {userRow.displayName.charAt(0).toUpperCase()}
                        </text>
                      </svg>
                    )}
                    <span className="overflow-hidden text-start">
                      <span className="d-block text-body fw-semibold text-truncate">{userRow.displayName}</span>
                      <span className="d-block text-body-secondary small text-truncate">
                        @{userRow.username}
                        {userRow.location ? `  •  Lives in ${userRow.location}` : ""}
                      </span>
                      <span className="d-block text-body-secondary small">
                        {formatMutualText(userRow.mutualFriendsCount)}
                      </span>
                    </span>
                  </button>
                  {action.type === "message" ? (
                    <button
                      type="button"
                      className={isDark ? "btn flex-shrink-0 btn-light" : "btn flex-shrink-0 btn-dark"}
                      disabled={messagingUserId === userRow._id}
                      onClick={(e) => handleMessage(e, userRow)}
                    >
                      {messagingUserId === userRow._id ? "Opening..." : action.label}
                    </button>
                  ) : (
                    <button
                      type="button"
                      className={outlineButton}
                      disabled={action.disabled}
                      onClick={(e) => handleAddFriend(e, userRow)}
                    >
                      {action.label}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
          {totalPages > 1 && (
            <div className="d-flex flex-wrap align-items-center justify-content-center gap-2 mt-3">
              <button
                type="button"
                className={outlineButton}
                onClick={() => setPage((prev) => Math.max(1, prev - 1))}
                disabled={clampedPage === 1}
              >
                Prev
              </button>
              <span className="text-body-secondary small">
                Page {clampedPage} of {totalPages}
              </span>
              <button
                type="button"
                className={outlineButton}
                onClick={() => setPage((prev) => Math.min(totalPages, prev + 1))}
                disabled={clampedPage === totalPages}
              >
                Next
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
