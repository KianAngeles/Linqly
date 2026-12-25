import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useAuth } from "../../../store/AuthContext";
import { friendsApi } from "../../../api/friends.api";
import { hangoutsApi } from "../../../api/hangouts.api";
import { usersApi } from "../api/users.api";
import { chatsApi } from "../../../api/chats.api";
import { socket } from "../../../shared/realtime/socket.js";
import EditProfileModal from "../components/EditProfileModal";
import UploadAvatarModal from "../components/UploadAvatarModal";
import BasicInfoModal from "../components/BasicInfoModal";
import EditInterestsModal from "../components/EditInterestsModal";
import editIcon from "../../../assets/icons/edit2.png";
import genderIcon from "../../../assets/icons/profile-icons/gender.png";
import ageIcon from "../../../assets/icons/profile-icons/age.png";
import birthdayIcon from "../../../assets/icons/profile-icons/birthday.png";
import locationIcon from "../../../assets/icons/profile-icons/location.png";
import editAvatarIcon from "../../../assets/icons/edit.png";
import calendarIcon from "../../../assets/icons/profile-icons/calendar.png";
import clockIcon from "../../../assets/icons/profile-icons/clock.png";
import attendeeIcon from "../../../assets/icons/profile-icons/attendee.png";
import checkedIcon from "../../../assets/icons/profile-icons/checked.png";
import sparklerIcon from "../../../assets/icons/profile-icons/sparkler.png";
import trashIcon from "../../../assets/icons/profile-icons/trash.png";
import whiteDropdownIcon from "../../../assets/icons/white-dropdown.png";

import { useDarkMode } from "../../../shared/ui/theme";
import { resolveAvatarUrl } from "../../notifications/hooks/useNotificationsDropdownData";
import NotificationAvatar from "../../notifications/components/NotificationAvatar";
import ProfileMapPreview from "../components/ProfileMapPreview";
import ProfileDialog from "../components/ProfileDialog";
import { INTEREST_OPTIONS, interestLabel } from "../components/interests";
const CLOSED_HANGOUT_STATUSES = new Set([
  "closed",
  "ended",
  "completed",
  "cancelled",
  "canceled",
  "done",
  "inactive",
]);

const card = "card rounded-4 bg-body shadow-none p-3 p-md-4 text-break";
const badge = "badge rounded-pill bg-body-secondary text-body";
function Icon({ src }) {
  return (
    <img
      src={src}
      className="rounded-circle p-1 bg-light object-fit-contain flex-shrink-0"
      alt=""
      width="28"
      height="28"
    />
  );
}
function Context({ title, items, empty }) {
  return (
    <section className={card}>
      <h2 className="h5 fw-semibold mb-3">{title}</h2>
      {items.length ? (
        <ul className="list-unstyled d-grid gap-2 mb-0">
          {items.map((item, index) => (
            <li className="d-flex align-items-center gap-2 small text-body" key={index}>
              {item.isActive ? (
                <span className="p-1 bg-secondary rounded-circle" />
              ) : (
                <Icon src={item.icon} />
              )}
              {item.label}
            </li>
          ))}
        </ul>
      ) : (
        <span className="text-body-secondary">{empty}</span>
      )}
    </section>
  );
}

function InfoRow({ label, value, icon, visibility }) {
  return (
    <div className="list-group-item d-flex px-0 py-3 align-items-center gap-2">
      <Icon src={icon} />
      <div className="flex-grow-1">
        <div className="text-body-secondary small">{label}</div>
        <div className="fw-semibold">{value || "Not set"}</div>
      </div>
      {visibility && <span className={badge}>{visibility}</span>}
    </div>
  );
}
function birthdayInfo(value) {
  if (!value) return {};
  const calendarDate = String(value).slice(0, 10);
  const date = new Date(calendarDate + "T00:00:00Z");
  if (Number.isNaN(date.getTime())) return {};
  const today = new Date();
  const beforeBirthday =
    today.getMonth() < date.getUTCMonth() ||
    (today.getMonth() === date.getUTCMonth() && today.getDate() < date.getUTCDate());
  return {
    birthday: date.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      timeZone: "UTC",
    }),
    age: String(Math.max(0, today.getFullYear() - date.getUTCFullYear() - Number(beforeBirthday))),
  };
}

export default function Profile() {
  const { username } = useParams();
  const [params] = useSearchParams();
  const audience =
    params.get("view") === "public" ? "public" : params.get("preview") === "1" ? "friends" : null;
  // Reset drafts, owner data and map state before rendering a different profile or audience.
  return (
    <ProfilePage
      key={username + ":" + audience}
      usernameParam={username}
      initialAudience={audience}
    />
  );
}

function ProfilePage({ usernameParam, initialAudience }) {
  const previewMode = !!initialAudience;
  const [previewPrivacy, setPreviewPrivacy] = useState(null);
  const { user: viewer, accessToken, setUser } = useAuth();
  const navigate = useNavigate();
  const dark = useDarkMode();
  const primary = dark ? "btn btn-light" : "btn btn-dark";
  const secondary = dark
    ? "btn btn-outline-light border-light"
    : "btn btn-outline-dark border-dark";
  const [dialog, setDialog] = useState(null);
  const actionPending = useRef(false);
  const [busy, setBusy] = useState(false);
  const menuTrigger = useRef(null);
  const close = () => setDialog(null);
  async function run(action) {
    if (actionPending.current) return;
    actionPending.current = true;
    setBusy(true);
    try {
      await action();
    } finally {
      actionPending.current = false;
      setBusy(false);
    }
  }
  const ABOUT_LIMIT = 480;
  const [activeTab, setActiveTab] = useState("about");
  const [toast, setToast] = useState("");
  const [friendHover, setFriendHover] = useState(false);
  const [previewAudience, setPreviewAudience] = useState(initialAudience || "friends");
  const [reportReason, setReportReason] = useState("spam");
  const [reportNotes, setReportNotes] = useState("");
  const [friendsCount, setFriendsCount] = useState(null);
  const [friendsList, setFriendsList] = useState([]);
  const [hangouts, setHangouts] = useState([]);
  const [hangoutsView, setHangoutsView] = useState("created");
  const [createdHangoutsPage, setCreatedHangoutsPage] = useState(1);
  const [joinedHangoutsPage, setJoinedHangoutsPage] = useState(1);
  const [createdHangoutsExpanded, setCreatedHangoutsExpanded] = useState(false);
  const [joinedHangoutsExpanded, setJoinedHangoutsExpanded] = useState(false);
  const [hangoutAction, setHangoutAction] = useState(null);
  const [draftAbout, setDraftAbout] = useState("");
  const [profileUser, setProfileUser] = useState(null);
  const [profileLoading, setProfileLoading] = useState(true);
  const [profileError, setProfileError] = useState("");
  const [profileNotFound, setProfileNotFound] = useState(false);
  const normalizedUsername = useMemo(() => {
    return String(usernameParam || "")
      .trim()
      .replace(/^@+/, "")
      .toLowerCase();
  }, [usernameParam]);

  useEffect(() => {
    if (!accessToken || !normalizedUsername) return;
    let cancelled = false;

    usersApi
      .getByUsername(accessToken, normalizedUsername)
      .then((data) => {
        if (cancelled) return;
        const nextUser = {
          ...(data?.user || {}),
          relationship: data?.relationship || "none",
          isBlockedByViewer: !!data?.isBlockedByViewer,
        };
        setProfileUser(nextUser);
      })
      .catch((e) => {
        if (cancelled) return;
        if (e.message === "User not found") {
          setProfileNotFound(true);
        } else {
          setProfileError(e.message || "Unable to load profile");
        }
        setProfileUser(null);
      })
      .finally(() => {
        if (!cancelled) setProfileLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [accessToken, normalizedUsername]);

  const hasPrivacy = Object.keys(viewer?.privacy || {}).length > 0;
  const isOwnProfile =
    !!viewer?.id && !!profileUser?.id && String(viewer.id) === String(profileUser.id);

  useEffect(() => {
    if (!accessToken || !isOwnProfile) return;
    friendsApi
      .list(accessToken)
      .then((data) => {
        const list = Array.isArray(data.friends) ? data.friends : [];
        setFriendsCount(list.length);
        setFriendsList(list);
      })
      .catch(() => {});
  }, [accessToken, isOwnProfile]);

  useEffect(() => {
    if (!accessToken || !isOwnProfile || (!previewMode && hasPrivacy)) return;
    let cancelled = false;
    usersApi
      .getPrivacy(accessToken)
      .then((data) => {
        if (cancelled) return;
        if (!data?.privacy) throw new Error("Unable to load privacy settings");
        if (previewMode) setPreviewPrivacy(data.privacy);
        setUser((prev) => ({ ...(prev || {}), privacy: data.privacy }));
      })
      .catch(() => {
        if (!cancelled && previewMode) setProfileError("Unable to load privacy settings.");
      });
    return () => {
      cancelled = true;
    };
  }, [accessToken, isOwnProfile, previewMode, hasPrivacy, setUser]);

  useEffect(() => {
    if (!accessToken || !isOwnProfile) return;
    hangoutsApi
      .mine(accessToken)
      .then((data) => setHangouts(data.hangouts || []))
      .catch(() => {});
  }, [accessToken, isOwnProfile]);

  const normalizeLocation = (value) => {
    if (!value) return null;
    if (typeof value === "string") {
      const trimmed = value.trim();
      if (!trimmed) return null;
      return { country: "", province: trimmed };
    }
    const country = String(value.country || "").trim();
    const province = String(value.province || "").trim();
    if (!country && !province) return null;
    return { country, province };
  };

  const formatLocation = (value) => {
    if (!value) return "";
    if (typeof value === "string") return value.trim();
    const province = String(value.province || "").trim();
    const country = String(value.country || "").trim();
    if (!province && !country) return "";
    if (province && country) return `${province}, ${country}`;
    return province || country;
  };

  const getLocationKey = (value) => {
    const normalized = normalizeLocation(value);
    if (!normalized) return "";
    return [normalized.country, normalized.province]
      .map((item) =>
        String(item || "")
          .trim()
          .toLowerCase(),
      )
      .filter((item) => item)
      .join("|");
  };

  const resolveHangoutCoords = (hangout) => {
    const coords =
      hangout?.location?.coordinates || hangout?.location?.coords || hangout?.coordinates || null;
    if (Array.isArray(coords) && coords.length >= 2) {
      const lng = Number(coords[0]);
      const lat = Number(coords[1]);
      if (Number.isFinite(lng) && Number.isFinite(lat)) return [lng, lat];
    }
    const lng = Number(
      hangout?.location?.lng ?? hangout?.location?.longitude ?? hangout?.lng ?? hangout?.longitude,
    );
    const lat = Number(
      hangout?.location?.lat ?? hangout?.location?.latitude ?? hangout?.lat ?? hangout?.latitude,
    );
    if (Number.isFinite(lng) && Number.isFinite(lat)) return [lng, lat];
    return null;
  };

  const isHangoutOngoing = (hangout) => {
    if (hangout?.ongoing === true) return true;
    if (String(hangout?.status || "").toLowerCase() === "ongoing") return true;
    const startsAt = hangout?.startsAt ? new Date(hangout.startsAt).getTime() : NaN;
    const endsAt = hangout?.endsAt ? new Date(hangout.endsAt).getTime() : NaN;
    const now = Date.now();
    if (!Number.isNaN(startsAt) && !Number.isNaN(endsAt)) {
      return now >= startsAt && now <= endsAt;
    }
    return false;
  };

  const isHangoutClosed = (hangout) => {
    if (!hangout || typeof hangout !== "object") return true;
    const status = String(hangout.status || "")
      .toLowerCase()
      .trim();
    if (CLOSED_HANGOUT_STATUSES.has(status)) return true;
    const endsAtMs = hangout?.endsAt ? new Date(hangout.endsAt).getTime() : NaN;
    if (Number.isFinite(endsAtMs) && endsAtMs < new Date().getTime()) return true;
    return false;
  };

  const profile = useMemo(() => {
    const displayName =
      profileUser?.displayName ||
      profileUser?.name ||
      (profileUser?.username ? profileUser.username.replace(/^@/, "") : "User");
    const usernameRaw = profileUser?.username ? String(profileUser.username) : "";
    const username = usernameRaw.replace(/^@+/, "");
    const usernameDisplay = username ? `@${username}` : "@user";
    return {
      id: profileUser?.id || profileUser?._id || "",
      displayName,
      username,
      usernameDisplay,
      bio: profileUser?.bio || "",
      location: normalizeLocation(profileUser?.location),
      gender: profileUser?.gender || "",
      age: profileUser?.birthday || "",
      friendsCount:
        friendsCount !== null
          ? friendsCount
          : (profileUser?.friendsCount ?? (isOwnProfile ? 0 : null)),
      hangoutsCount: Number.isFinite(profileUser?.hangoutsCount)
        ? profileUser.hangoutsCount
        : Array.isArray(profileUser?.hangouts)
          ? profileUser.hangouts.length
          : null,
      joined: profileUser?.createdAt || "",
      interests: Array.isArray(profileUser?.interests) ? profileUser.interests : [],
      about: profileUser?.about || "",
      avatarUrl: profileUser?.avatarUrl || "",
      hangouts: isOwnProfile ? hangouts : profileUser?.hangouts || [],
      friendsPreview: friendsList.length
        ? friendsList
        : Array.isArray(profileUser?.friends)
          ? profileUser.friends
          : Array.isArray(profileUser?.friendsPreview)
            ? profileUser.friendsPreview
            : [],
    };
  }, [profileUser, friendsCount, hangouts, friendsList, isOwnProfile]);

  const isProfileFieldEmpty = (value) => {
    if (Array.isArray(value)) return value.length === 0;
    if (value && typeof value === "object") {
      return !formatLocation(normalizeLocation(value));
    }
    return value === null || value === undefined || String(value).trim() === "";
  };
  const canEdit = isOwnProfile && !previewMode;
  const isViewingOther = !isOwnProfile;
  const isPreviewingOwn = isOwnProfile && previewMode;
  const isOwnerView = isOwnProfile && !isPreviewingOwn;
  const isPrivacyNoticeMode = isViewingOther || isPreviewingOwn;

  const isFriendViewer = profileUser?.relationship === "friends";
  const privacy = isOwnProfile
    ? { ...viewer?.privacy, ...profileUser?.privacy, ...previewPrivacy }
    : profileUser?.privacy || {};
  const getVisibility = (key, fallback = "Only me") => privacy?.[key] || fallback;
  const profileLink = profile.username
    ? `${window.location.origin}/app/profile/${profile.username}`
    : `${window.location.origin}/app/profile/user`;
  const avatarSrc = resolveAvatarUrl(profile.avatarUrl);
  const isOnline = typeof profileUser?.isOnline === "boolean" ? profileUser.isOnline : isOwnProfile;
  const normalizeVisibility = (value) => {
    const raw = String(value || "")
      .trim()
      .toLowerCase();
    if (raw === "friends") return "friends";
    if (raw === "only me" || raw === "onlyme" || raw === "only_me") return "only_me";
    return raw === "public" ? "public" : "only_me";
  };
  const canSee = (privacyValue, audience) => {
    const normalized = normalizeVisibility(privacyValue);
    if (audience === "friends") return normalized === "public" || normalized === "friends";
    if (audience === "public") return normalized === "public";
    return false;
  };
  const privacyLabels = {
    public: "Public",
    friends: "Friends",
    only_me: "Only me",
  };
  const getPrivacyValue = (key, fallback = "Public") =>
    normalizeVisibility(getVisibility(key, fallback));
  const canViewByPrivacy = (value) => {
    if (isOwnerView) return true;
    const normalized = normalizeVisibility(value);
    if (normalized === "public") return true;
    if (normalized === "friends") return isFriendViewer;
    return false;
  };
  const canAccess = (value) =>
    isOwnerView || (isPreviewingOwn ? canSee(value, previewAudience) : canViewByPrivacy(value));
  const hidden = (field, fallback = "Public") =>
    !isOwnerView && (profileUser?.[field] === null || !canAccess(getVisibility(field, fallback)));
  const genderHidden = hidden("gender");
  const birthdayHidden = hidden("birthday", "Friends");
  const locationHidden = hidden("location", "Friends");
  const interestsHidden = hidden("interests");
  const aboutHidden = hidden("about");
  const bioHidden = hidden("bio");
  const showGender = isOwnerView || (!genderHidden && !isProfileFieldEmpty(profile.gender));
  const showAge = isOwnerView || (!birthdayHidden && !isProfileFieldEmpty(profile.age));
  const showLocation = isOwnerView || (!locationHidden && !isProfileFieldEmpty(profile.location));
  const showInterests =
    isOwnerView || (!interestsHidden && !isProfileFieldEmpty(profile.interests));
  const showAbout = isOwnerView || (!aboutHidden && !isProfileFieldEmpty(profile.about));

  const friendsPrivacy = getPrivacyValue("friends", "Friends");
  const createdHangoutsPrivacy = getPrivacyValue("hangoutsCreated", "Friends");
  const joinedHangoutsPrivacy = getPrivacyValue("hangoutsJoined", "Only me");

  const basicInfoVisible = showGender || showAge || showLocation;
  const interestsVisible = showInterests;
  const aboutVisible = showAbout;
  const hasAnyVisibleSection = basicInfoVisible || interestsVisible || aboutVisible;
  const basicInfoHiddenSection = isPrivacyNoticeMode && !basicInfoVisible;
  const interestsHiddenSection = isPrivacyNoticeMode && !interestsVisible;
  const aboutHiddenSection = isPrivacyNoticeMode && !aboutVisible;
  const totalSectionCount = 3;
  const privateSectionCount =
    (basicInfoHiddenSection ? 1 : 0) +
    (interestsHiddenSection ? 1 : 0) +
    (aboutHiddenSection ? 1 : 0);
  const showPrivateProfileCard = isPrivacyNoticeMode && !hasAnyVisibleSection;
  const privacyNotice =
    isPrivacyNoticeMode && privateSectionCount > 0
      ? privateSectionCount === totalSectionCount
        ? {
            title: "Private Profile",
            body: "This user has chosen to keep their profile private.",
          }
        : {
            title: "Some info is private",
            body: "Some profile details are hidden due to privacy settings.",
          }
      : null;
  const privacyNoticeCard = privacyNotice && (
    <div className="alert alert-secondary mb-0">
      <h2 className="h5">{privacyNotice.title}</h2>
      {privacyNotice.body}
    </div>
  );
  const canListFriends = canAccess(friendsPrivacy);
  const canListCreated = canAccess(createdHangoutsPrivacy);
  const canListJoined = canAccess(joinedHangoutsPrivacy);
  const visibleHangouts = useMemo(
    () =>
      (Array.isArray(profile.hangouts) ? profile.hangouts : []).filter((h) => {
        if (isOwnerView) return true;
        if (!h.visibility) return !isPreviewingOwn || previewAudience === "friends";
        return (
          h.visibility === "public" ||
          (h.visibility === "friends" &&
            (isPreviewingOwn ? previewAudience === "friends" : isFriendViewer))
        );
      }),
    [profile.hangouts, isOwnerView, isPreviewingOwn, previewAudience, isFriendViewer],
  );
  const createdHangouts = useMemo(() => {
    const list = visibleHangouts;
    return list.filter((h) => {
      const creatorId = h?.creator?.id || h?.creator?._id || h?.creatorId || "";
      if (!creatorId && !isOwnProfile) return true;
      return String(creatorId) === String(profile.id);
    });
  }, [visibleHangouts, profile.id, isOwnProfile]);
  const joinedHangouts = useMemo(() => {
    const list = visibleHangouts;
    return list.filter((h) => {
      const creatorId = h?.creator?.id || h?.creator?._id || h?.creatorId || "";
      if (!creatorId && !isOwnProfile) return false;
      return String(creatorId) !== String(profile.id);
    });
  }, [visibleHangouts, profile.id, isOwnProfile]);
  const hangoutsPerPage = 3;
  const buildPagination = (list, page) => {
    const totalPages = Math.max(1, Math.ceil(list.length / hangoutsPerPage));
    const clampedPage = Math.min(page, totalPages);
    const start = (clampedPage - 1) * hangoutsPerPage;
    const paged = list.slice(start, start + hangoutsPerPage);
    const pages = [];
    if (totalPages <= 5) {
      for (let i = 1; i <= totalPages; i += 1) pages.push(i);
      return { totalPages, clampedPage, paged, pages };
    }
    const windowSize = 5;
    let startPage = Math.max(2, clampedPage - 2);
    let endPage = Math.min(totalPages - 1, clampedPage + 2);
    if (clampedPage <= 3) {
      startPage = 2;
      endPage = 5;
    } else if (clampedPage >= totalPages - 2) {
      startPage = totalPages - 4;
      endPage = totalPages - 1;
    } else if (endPage - startPage + 1 < windowSize) {
      endPage = Math.min(totalPages - 1, startPage + windowSize - 1);
    }
    pages.push(1);
    if (startPage > 2) pages.push("ellipsis-left");
    for (let i = startPage; i <= endPage; i += 1) pages.push(i);
    if (endPage < totalPages - 1) pages.push("ellipsis-right");
    pages.push(totalPages);
    return { totalPages, clampedPage, paged, pages };
  };

  const createdPagination = useMemo(
    () => buildPagination(createdHangouts, createdHangoutsPage),
    [createdHangouts, createdHangoutsPage],
  );
  const joinedPagination = useMemo(
    () => buildPagination(joinedHangouts, joinedHangoutsPage),
    [joinedHangouts, joinedHangoutsPage],
  );

  const activeHangouts = hangoutsView === "created" ? createdHangouts : joinedHangouts;
  const activePagination = hangoutsView === "created" ? createdPagination : joinedPagination;
  const activeExpanded =
    hangoutsView === "created" ? createdHangoutsExpanded : joinedHangoutsExpanded;
  const setActiveExpanded =
    hangoutsView === "created" ? setCreatedHangoutsExpanded : setJoinedHangoutsExpanded;
  const setActivePage = hangoutsView === "created" ? setCreatedHangoutsPage : setJoinedHangoutsPage;
  const activePrivacy = hangoutsView === "created" ? createdHangoutsPrivacy : joinedHangoutsPrivacy;
  const activePrivateLabel =
    hangoutsView === "created" ? "Created hangouts are private." : "Joined hangouts are private.";
  const activeEmptyLabel =
    hangoutsView === "created" ? "No created hangouts yet." : "No joined hangouts yet.";
  const canViewActiveHangouts = hangoutsView === "created" ? canListCreated : canListJoined;

  const mapPreviewPins = useMemo(() => {
    if (!canViewActiveHangouts || showPrivateProfileCard) return [];
    return activeHangouts
      .map((hangout) => {
        const point = resolveHangoutCoords(hangout);
        if (!point) return null;
        return {
          id: String(hangout?._id || ""),
          point,
          isClosed: isHangoutClosed(hangout),
          isLive: isHangoutOngoing(hangout),
        };
      })
      .filter(Boolean);
  }, [activeHangouts, canViewActiveHangouts, showPrivateProfileCard]);

  const openMapPreview = () => {
    const userId = profile.id || profileUser?.id || "";
    const params = new URLSearchParams();
    params.set("scope", "profile");
    if (userId) params.set("userId", userId);
    params.set("show", hangoutsView === "created" ? "created" : "joined");
    navigate(`/app/map?${params.toString()}`);
  };

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 2000);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    if (!accessToken) return;
    const handlePresence = ({ userId, isOnline }) => {
      if (!userId) return;
      setProfileUser((prev) => {
        if (!prev) return prev;
        const prevId = prev.id || prev._id;
        if (!prevId || String(prevId) !== String(userId)) return prev;
        return { ...prev, isOnline: !!isOnline };
      });
    };
    socket.on("presence:update", handlePresence);
    return () => {
      socket.off("presence:update", handlePresence);
    };
  }, [accessToken]);

  const handleProfileSaved = (nextUser) => {
    if (!nextUser) return;
    setUser(nextUser);
    setProfileUser((prev) => {
      if (!prev) return prev;
      const prevId = prev.id || prev._id;
      const nextId = nextUser.id || nextUser._id;
      if (!prevId || !nextId || String(prevId) !== String(nextId)) return prev;
      return { ...prev, ...nextUser, relationship: prev.relationship };
    });
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(profileLink);
      setToast("Profile link copied");
    } catch {
      setToast("Unable to copy link");
    }
  };

  const handleMessage = async () => {
    if (!accessToken || !profile.id) return;
    try {
      const data = await chatsApi.createDirect(accessToken, profile.id);
      const chatId = data?.chatId || data?.chat?._id || data?._id;
      if (chatId) navigate(`/app/chats/${chatId}`);
    } catch {
      setToast("Unable to start chat");
    }
  };

  async function handleBlock() {
    await friendsApi.block(accessToken, profile.id);
    setProfileUser((prev) => ({ ...prev, relationship: "blocked", isBlockedByViewer: true }));
    setToast("User blocked");
  }
  const relationship = profileUser?.relationship || "none";
  const isBlockedByViewer = !!profileUser?.isBlockedByViewer;
  const friendStatus = useMemo(() => {
    if (relationship === "friends") return "friends";
    if (relationship === "pending_incoming") return "pending_in";
    if (relationship === "pending_outgoing") return "pending_out";
    if (relationship === "blocked") return "blocked";
    return "none";
  }, [relationship]);
  const friendAction = useMemo(() => {
    if (friendStatus === "friends") return { label: "Friends", disabled: false };
    if (friendStatus === "pending_out") return { label: "Request sent", disabled: true };
    if (friendStatus === "pending_in") return { label: "Accept request", disabled: false };
    if (friendStatus === "blocked") {
      return isBlockedByViewer
        ? { label: "Unblock", disabled: false }
        : { label: "Blocked", disabled: true };
    }
    return { label: "Add friend", disabled: false };
  }, [friendStatus, isBlockedByViewer]);

  const handleFriendAction = async () => {
    if (!accessToken || !profile.id || friendAction.disabled) return;

    try {
      if (friendStatus === "blocked" && isBlockedByViewer) {
        await friendsApi.unblock(accessToken, profile.id);
        setProfileUser((prev) => ({ ...prev, relationship: "none", isBlockedByViewer: false }));
        setToast("User unblocked");
      } else {
        await friendsApi.request(accessToken, profile.id);
        setProfileUser((prev) => ({ ...prev, relationship: "pending_outgoing" }));
        setToast("Friend request sent");
      }
    } catch {
      setToast("Unable to update friend status");
    }
  };
  async function respond(accept) {
    if (!accessToken || !profile.id) return;
    try {
      if (accept) await friendsApi.accept(accessToken, profile.id);
      else await friendsApi.reject(accessToken, profile.id);
      setProfileUser((prev) => ({ ...prev, relationship: accept ? "friends" : "none" }));
      setToast(accept ? "Friend request accepted" : "Friend request declined");
    } catch {
      setToast("Unable to update friend status");
    }
  }
  const handleUnfriend = async () => {
    if (!accessToken || !profile.id) return;
    try {
      await friendsApi.remove(accessToken, profile.id);
      setProfileUser((prev) => {
        if (!prev) return prev;
        const nextCount =
          typeof prev.friendsCount === "number"
            ? Math.max(prev.friendsCount - 1, 0)
            : prev.friendsCount;
        return {
          ...prev,
          relationship: "none",
          isBlockedByViewer: false,
          friendsCount: nextCount,
        };
      });
      setToast("Friend removed");
    } catch {
      throw new Error("Unable to unfriend");
    }
  };

  const handleConfirmHangoutAction = async () => {
    if (!accessToken || !hangoutAction?.id) return;

    if (hangoutAction.mode === "delete") {
      await hangoutsApi.remove(accessToken, hangoutAction.id);
      setHangouts((prev) => prev.filter((h) => h._id !== hangoutAction.id));
      setProfileUser((prev) => {
        if (!prev) return prev;
        const nextCount =
          typeof prev.hangoutsCount === "number"
            ? Math.max(prev.hangoutsCount - 1, 0)
            : prev.hangoutsCount;
        return { ...prev, hangoutsCount: nextCount };
      });
      setToast("Hangout deleted");
    } else {
      await hangoutsApi.leave(accessToken, hangoutAction.id);
      setHangouts((prev) => prev.filter((h) => h._id !== hangoutAction.id));
      setToast("Left hangout");
    }
    setHangoutAction(null);
  };

  const formatRelativeActivity = (date) => {
    if (!date || Number.isNaN(date.getTime())) return "";
    const diffMs = Date.now() - date.getTime();
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
    if (diffDays <= 0) return "today";
    if (diffDays === 1) return "yesterday";
    if (diffDays < 7) return `${diffDays} days ago`;
    if (diffDays < 14) return "last week";
    if (diffDays < 45) return "earlier this month";
    if (diffDays < 90) return "last month";
    return "a while ago";
  };

  const recentActivityItems = useMemo(() => {
    const items = [];
    items.push(
      isOnline ? { label: "Active now", isActive: true } : { icon: clockIcon, label: "Offline" },
    );
    const hangoutsList = [
      ...(canListCreated ? createdHangouts : []),
      ...(canListJoined ? joinedHangouts : []),
    ];
    let latestHangout = null;
    hangoutsList.forEach((h) => {
      const rawDate =
        h?.startsAt || h?.datetime || h?.startTime || h?.createdAt || h?.updatedAt || null;
      const time = rawDate ? new Date(rawDate).getTime() : NaN;
      if (Number.isNaN(time)) return;
      if (!latestHangout || time > latestHangout.time) {
        latestHangout = { time, hangout: h };
      }
    });
    if (latestHangout) {
      const creatorId =
        latestHangout.hangout?.creator?.id ||
        latestHangout.hangout?.creator?._id ||
        latestHangout.hangout?.creatorId ||
        "";
      const isCreator = creatorId && String(creatorId) === String(profile.id);
      const relative = formatRelativeActivity(new Date(latestHangout.time));
      if (relative) {
        items.push({
          icon: locationIcon,
          label: `${isCreator ? "Created" : "Joined"} a hangout ${relative}`,
        });
      }
    }
    if (profile.joined) {
      const joinedDate = new Date(profile.joined);
      if (!Number.isNaN(joinedDate.getTime())) {
        const daysSinceJoin = Math.floor(
          (Date.now() - joinedDate.getTime()) / (1000 * 60 * 60 * 24),
        );
        if (daysSinceJoin >= 0 && daysSinceJoin <= 14) {
          items.push({ icon: checkedIcon, label: "New to Linqly" });
        }
      }
    }
    return items.slice(0, 3);
  }, [
    isOnline,
    createdHangouts,
    joinedHangouts,
    canListCreated,
    canListJoined,
    profile.id,
    profile.joined,
  ]);

  const getMutualContext = () => {
    if (!isViewingOther) return [];
    const items = [];
    const mutualCount = Number.isFinite(profileUser?.mutualFriendsCount)
      ? profileUser.mutualFriendsCount
      : null;
    if (mutualCount && mutualCount > 0) {
      items.push({
        icon: attendeeIcon,
        label: `${mutualCount} mutual friend${mutualCount === 1 ? "" : "s"}`,
      });
    }
    const viewerLocationKey = getLocationKey(viewer?.location);
    const profileLocationKey = getLocationKey(profile.location);
    if (!locationHidden && viewerLocationKey && profileLocationKey) {
      if (viewerLocationKey === profileLocationKey) {
        const locationLabel = formatLocation(profile.location);
        items.push({
          icon: locationIcon,
          label: locationLabel ? `Both in ${locationLabel}` : "Same location",
        });
      }
    }
    if (!interestsHidden) {
      const viewerInterests = Array.isArray(viewer?.interests) ? viewer.interests : [];
      const profileInterests = Array.isArray(profile.interests) ? profile.interests : [];
      const shared = profileInterests.filter((item) =>
        viewerInterests.some(
          (v) => String(v).trim().toLowerCase() === String(item).trim().toLowerCase(),
        ),
      );
      if (shared.length) {
        const uniqueShared = Array.from(
          new Map(
            shared.map((item) => [String(item).trim().toLowerCase(), String(item).trim()]),
          ).values(),
        );
        const display = uniqueShared.slice(0, 2).map(interestLabel);
        const extra = uniqueShared.length - display.length;
        const summary = extra > 0 ? `${display.join(", ")} +${extra}` : display.join(", ");
        items.push({
          icon: sparklerIcon,
          label: `Shared interests: ${summary}`,
        });
      }
    }
    return items.slice(0, 3);
  };
  const mutualContextItems = getMutualContext();

  const renderHangoutCards = (list) =>
    list.map((h) => {
      const now = new Date().getTime();
      const endsAt = h.endsAt ? new Date(h.endsAt).getTime() : null;
      const isClosed = endsAt !== null && !Number.isNaN(endsAt) && endsAt < now;
      const status = isClosed ? "Closed" : "Open";
      const start = h.startsAt || h.datetime || h.startTime || null;
      const startDate = start ? new Date(start) : null;
      const dateLabel = startDate
        ? startDate.toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
            year: "numeric",
          })
        : "Date TBD";
      const timeLabel = startDate
        ? startDate.toLocaleTimeString("en-US", {
            hour: "numeric",
            minute: "2-digit",
          })
        : "Time TBD";
      const locationLabel =
        h.locationName ||
        h.location?.name ||
        h.location?.address ||
        (typeof h.location === "string" ? h.location : "");
      const attendingCount = Number.isFinite(h.attendingCount)
        ? h.attendingCount
        : Array.isArray(h.attendees)
          ? h.attendees.length
          : null;
      const creatorId = h?.creator?.id || h?.creator?._id || h?.creatorId || "";
      const isCreator = isOwnProfile && creatorId && String(creatorId) === String(profile.id);
      const canManage = isOwnerView && isOwnProfile;
      return (
        <div key={h._id} className="list-group-item d-flex align-items-center px-0 gap-2">
          <button
            type="button"
            className="btn text-body text-start flex-grow-1 col-1 d-block p-1 focus-ring focus-ring-secondary"
            onClick={() =>
              isClosed ? setDialog("closed") : navigate("/app/map?hangoutId=" + h._id)
            }
          >
            <span className="d-flex align-items-center gap-2">
              <span className="text-truncate">{h.title || "Untitled"}</span>
              <span className={badge + " ms-auto"}>{status}</span>
            </span>
            <span className="d-flex flex-wrap gap-2 small text-body-secondary fw-normal mt-2 lh-sm">
              <span className="d-flex align-items-center gap-1">
                <Icon src={calendarIcon} />
                {dateLabel}
              </span>
              <span className="d-flex align-items-center gap-1">
                <Icon src={clockIcon} />
                {timeLabel}
              </span>
              {locationLabel && (
                <span className="d-flex align-items-center gap-1 text-break">
                  <Icon src={locationIcon} />
                  {locationLabel}
                </span>
              )}
              {attendingCount !== null && (
                <span className="d-flex align-items-center gap-1">
                  <Icon src={attendeeIcon} />
                  {attendingCount} attending
                </span>
              )}
            </span>
          </button>
          {canManage && (
            <button
              type="button"
              className="btn btn-light rounded-circle p-1"
              title={isCreator ? "Delete" : "Leave"}
              aria-label={isCreator ? "Delete hangout" : "Leave hangout"}
              onClick={() => setHangoutAction({ id: h._id, mode: isCreator ? "delete" : "leave" })}
            >
              <Icon src={trashIcon} />
            </button>
          )}
        </div>
      );
    });
  const { birthday, age } = birthdayInfo(profile.age);
  const editProps = { profile, accessToken, onSaved: handleProfileSaved, onClose: close };
  async function update(patch) {
    if (!accessToken) throw new Error("Missing access token.");
    const { user } = await usersApi.updateMe(accessToken, patch);
    if (user) handleProfileSaved(user);
  }

  function editButton(name, kind) {
    if (!canEdit) return null;
    return (
      <button
        type="button"
        aria-label={name}
        className="btn btn-light p-1 rounded-circle flex-shrink-0"
        onClick={() => {
          if (kind === "about") setDraftAbout(profile.about);
          setDialog(kind);
        }}
      >
        <img width="18" height="18" alt="" src={kind === "avatar" ? editAvatarIcon : editIcon} />
      </button>
    );
  }
  function menuItem(label, action, disabled = false) {
    return (
      <li>
        <button
          type="button"
          className="dropdown-item"
          disabled={busy || disabled}
          onClick={() => {
            menuTrigger.current?.focus();
            action();
          }}
        >
          {label}
        </button>
      </li>
    );
  }
  function choices(name, options, selected, select) {
    return (
      <div className="d-flex flex-wrap gap-1" role="group" aria-label={name}>
        {Object.entries(options).map(([key, label]) => (
          <button
            type="button"
            key={key}
            className={
              (key === selected ? primary : secondary) +
              " flex-grow-1 rounded-pill btn-sm px-2 py-2"
            }
            aria-pressed={key === selected}
            onClick={() => select(key)}
          >
            {label}
          </button>
        ))}
      </div>
    );
  }
  if (profileLoading || (isPreviewingOwn && !previewPrivacy && !profileError))
    return (
      <div role="status" className="text-center p-4">
        <span className="spinner-border spinner-border-sm me-2" aria-hidden="true" />
        Loading profile...
      </div>
    );
  if (profileError || profileNotFound || !profileUser)
    return (
      <div role="alert" className="alert alert-secondary m-3">
        <h1 className="h4">{profileNotFound ? "Profile not found" : "Unable to load profile"}</h1>
        <p>
          {profileError || "We couldn't find that user. Double-check the username and try again."}
        </p>
        <button type="button" className={primary} onClick={() => navigate("/app")}>
          Back to home
        </button>
      </div>
    );

  return (
    <div className="container-fluid px-2 px-sm-3 px-xl-4 pe-xxl-5 py-4 text-body text-break">
      <div className="d-flex flex-wrap justify-content-between gap-2 mb-3">
        <h1 className="h3 fw-bold mb-0">Profile</h1>
        {isPreviewingOwn &&
          choices(
            "Preview POV",
            { friends: "Friends POV", public: "Public POV" },
            previewAudience,
            setPreviewAudience,
          )}
      </div>
      {toast && (
        <div className="alert alert-secondary" role="status">
          {toast}
        </div>
      )}
      <div className="row g-3">
        <div className="col-12 col-lg-4">
          <div className="d-grid gap-3">
            <section className={card + " text-center"}>
              <div className="position-relative mx-auto">
                {avatarSrc ? (
                  <img
                    className="rounded-circle object-fit-cover"
                    width="112"
                    height="112"
                    src={avatarSrc}
                    alt={profile.displayName}
                  />
                ) : (
                  <svg
                    className="rounded-circle bg-body-secondary fw-semibold fs-2"
                    width="112"
                    height="112"
                    aria-hidden="true"
                  >
                    <text
                      x="50%"
                      y="50%"
                      dominantBaseline="central"
                      textAnchor="middle"
                      fill="currentColor"
                    >
                      {(profile.username || profile.displayName || "?").charAt(0).toUpperCase()}
                    </text>
                  </svg>
                )}
                {canEdit && (
                  <div className="position-absolute bottom-0 end-0">
                    {editButton("Edit profile photo", "avatar")}
                  </div>
                )}
                {isOnline && (
                  <span className="position-absolute bottom-0 start-0 p-2 bg-secondary border border-2 border-light rounded-circle">
                    <span className="visually-hidden">Online</span>
                  </span>
                )}
              </div>
              <h2 className="h4 fw-semibold mt-3 mb-1">{profile.displayName}</h2>
              <div className="small text-body-secondary">{profile.usernameDisplay}</div>
              {!bioHidden && (
                <p className="mt-2 mb-0">{profile.bio || (isOwnerView ? "Add a bio" : "")}</p>
              )}
              <dl className="d-flex justify-content-around flex-wrap gap-2 py-3 border-bottom mb-3">
                {Object.entries({
                  Friends: profile.friendsCount ?? "--",
                  Hangouts: profile.hangoutsCount ?? "--",
                  Joined: profile.joined
                    ? new Date(profile.joined).toLocaleString("en-US", {
                        month: "short",
                        year: "numeric",
                      })
                    : "\u2014",
                }).map(([label, value]) => (
                  <div key={label} className="d-flex flex-column-reverse">
                    <dt className="small fw-normal text-body-secondary">{label}</dt>
                    <dd className="fw-semibold mb-0">{value}</dd>
                  </div>
                ))}
              </dl>
              <div className="d-flex flex-wrap gap-2">
                {isOwnProfile ? (
                  <button
                    type="button"
                    className={primary + " flex-grow-1"}
                    disabled={!canEdit}
                    onClick={() => setDialog("edit")}
                  >
                    {previewMode ? "Add friend" : "Edit Profile"}
                  </button>
                ) : (
                  <>
                    {friendStatus === "pending_in" ? (
                      <div className="dropdown flex-grow-1">
                        <button
                          type="button"
                          data-bs-toggle="dropdown"
                          aria-expanded="false"
                          disabled={busy}
                          className="btn btn-dark border-secondary w-100 gap-2"
                        >
                          Pending
                          <img src={whiteDropdownIcon} width="14" height="14" alt="" />
                        </button>
                        <ul className="dropdown-menu">
                          {["Accept", "Decline"].map((label) => (
                            <li key={label}>
                              <button
                                className="dropdown-item"
                                disabled={busy}
                                type="button"
                                onClick={() => run(() => respond(label === "Accept"))}
                              >
                                {label}
                              </button>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ) : (
                      <button
                        type="button"
                        className={primary + " flex-grow-1"}
                        disabled={busy || friendAction.disabled}
                        onMouseEnter={() => setFriendHover(true)}
                        onMouseLeave={() => setFriendHover(false)}
                        onClick={() =>
                          friendStatus === "friends"
                            ? setDialog("unfriend")
                            : run(handleFriendAction)
                        }
                      >
                        {friendStatus === "friends" && friendHover
                          ? "Unfriend"
                          : friendAction.label}
                      </button>
                    )}
                    <button
                      type="button"
                      className={secondary + " flex-grow-1"}
                      disabled={busy}
                      onClick={() => run(handleMessage)}
                    >
                      Message
                    </button>
                  </>
                )}
                <div className="dropdown">
                  <button
                    type="button"
                    className={secondary}
                    ref={menuTrigger}
                    aria-label="Profile options"
                    data-bs-toggle="dropdown"
                    aria-expanded="false"
                  >
                    &#8942;
                  </button>
                  <ul className="dropdown-menu dropdown-menu-end">
                    {isOwnProfile ? (
                      <>
                        {menuItem("Account Settings", () => navigate("/app/settings"))}
                        {menuItem("Privacy Settings", () => navigate("/app/settings?tab=privacy"))}
                        {menuItem("Preview Public Profile", () =>
                          window.open(profileLink + "?preview=1", "_blank", "noopener"),
                        )}
                      </>
                    ) : (
                      <>
                        {menuItem("Message", () => run(handleMessage))}
                        {friendStatus === "friends" &&
                          menuItem("Unfriend", () => setDialog("unfriend"))}
                      </>
                    )}
                    {menuItem("Copy Profile Link", handleCopyLink)}
                    {!isOwnProfile && (
                      <>
                        {menuItem("Report user", () => setDialog("report"))}
                        {friendStatus === "blocked"
                          ? menuItem(
                              isBlockedByViewer ? "Unblock" : "Blocked",
                              () => run(handleFriendAction),
                              !isBlockedByViewer,
                            )
                          : menuItem("Block user", () => setDialog("block"))}
                      </>
                    )}
                  </ul>
                </div>
              </div>
            </section>
            <Context
              title="Recent Activity"
              items={recentActivityItems}
              empty="No recent activity yet"
            />
            {isViewingOther && (
              <Context
                title="Mutual Context"
                items={mutualContextItems}
                empty="No mutual connections yet"
              />
            )}
          </div>
        </div>

        <div className="col-12 col-lg-8">
          {choices(
            "Profile sections",
            { about: "About", friends: "Friends", hangouts: "Hangouts" },
            activeTab,
            setActiveTab,
          )}
          <div className="d-grid gap-3 mt-3">
            {showPrivateProfileCard ? (
              privacyNoticeCard
            ) : activeTab === "about" ? (
              <>
                {privacyNoticeCard}
                <section className={card}>
                  <div className="d-flex align-items-center justify-content-between">
                    <h2 className="h5 mb-0">Basic Info</h2>
                    {editButton("Edit basic info", "basic")}
                  </div>
                  {basicInfoHiddenSection ? (
                    <p className="mt-3 mb-0">This information is private.</p>
                  ) : (
                    <div className="list-group list-group-flush">
                      {showGender && (
                        <InfoRow
                          label="Gender"
                          icon={genderIcon}
                          value={profile.gender.charAt(0).toUpperCase() + profile.gender.slice(1)}
                          visibility={isOwnerView && getVisibility("gender")}
                        />
                      )}
                      {showAge && (
                        <>
                          <InfoRow
                            label="Age"
                            icon={ageIcon}
                            value={age}
                            visibility={isOwnerView && getVisibility("birthday")}
                          />
                          <InfoRow
                            label="Birthday"
                            icon={birthdayIcon}
                            value={birthday}
                            visibility={isOwnerView && getVisibility("birthday")}
                          />
                        </>
                      )}
                      {showLocation && (
                        <InfoRow
                          label="Location"
                          icon={locationIcon}
                          value={formatLocation(profile.location)}
                          visibility={isOwnerView && getVisibility("location")}
                        />
                      )}
                    </div>
                  )}
                </section>
                <section className={card}>
                  <div className="d-flex align-items-center gap-2 flex-wrap mb-3">
                    <h2 className="h5 mb-0 me-auto">Interests</h2>
                    {isOwnerView && <span className={badge}>{getVisibility("interests")}</span>}
                    {editButton("Edit interests", "interests")}
                  </div>
                  {interestsHidden ? (
                    "This information is private."
                  ) : profile.interests.length ? (
                    <div className="d-flex flex-wrap gap-2">
                      {profile.interests.map((tag) => (
                        <span
                          className="rounded-pill bg-body-secondary small text-body py-2 px-3 mw-100"
                          key={tag}
                        >
                          {interestLabel(tag)}
                        </span>
                      ))}
                    </div>
                  ) : isOwnerView ? (
                    "Add your interests"
                  ) : (
                    "No interests added yet."
                  )}
                </section>
                <section className={card}>
                  <div className="d-flex align-items-center gap-2 flex-wrap mb-3">
                    <h2 className="h5 mb-0 me-auto">About Me</h2>
                    {isOwnerView && <span className={badge}>{getVisibility("about")}</span>}
                    {editButton("Edit about", "about")}
                  </div>
                  <p className="mb-0">
                    {aboutHidden
                      ? "This information is private."
                      : profile.about ||
                        (isOwnerView
                          ? "Tell people a little about yourself"
                          : "No about info yet.")}
                  </p>
                </section>
              </>
            ) : activeTab === "friends" ? (
              <section className={card}>
                <div className="d-flex justify-content-between align-items-center mb-3">
                  <h2 className="h5 mb-0">Friends</h2>
                  {isOwnerView && <span className={badge}>{privacyLabels[friendsPrivacy]}</span>}
                </div>
                {!canListFriends ? (
                  "Friends list is private."
                ) : !profile.friendsPreview.length ? (
                  "No friends yet."
                ) : (
                  <div className="list-group list-group-flush">
                    {profile.friendsPreview.map((f) => {
                      const person = f.user || f;
                      const name = person.displayName || person.name || person.username || "User";
                      const uname = person.username?.replace(/^@/, "") || "";
                      return (
                        <button
                          type="button"
                          className="list-group-item list-group-item-action d-flex gap-2 align-items-center text-body px-1 focus-ring focus-ring-secondary"
                          disabled={!uname}
                          key={person.id || uname}
                          onClick={() => navigate("/app/profile/" + uname)}
                        >
                          <NotificationAvatar
                            name={uname || name}
                            src={resolveAvatarUrl(person.avatarUrl)}
                          />
                          <span className="text-truncate">
                            <span className="d-block fw-semibold text-truncate">{name}</span>
                            <span className="d-block small text-body-secondary text-truncate">
                              @{uname || "user"}
                            </span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </section>
            ) : (
              <>
                <section className={card}>
                  <h2 className="h5">Map Preview</h2>
                  <p className="text-body-secondary">Your Hangout Footprint</p>
                  {!canViewActiveHangouts ? (
                    activePrivateLabel
                  ) : (
                    <>
                      <ProfileMapPreview
                        key={previewAudience}
                        pins={mapPreviewPins}
                        view={hangoutsView}
                        onOpen={openMapPreview}
                      />
                      {!mapPreviewPins.length && (
                        <div className="mt-3 text-center">
                          <Icon src={locationIcon} />
                          <h3 className="h6 mt-1">No hangouts yet</h3>
                          <p>Hangouts you create or join will appear here.</p>
                          {isOwnerView && (
                            <button
                              type="button"
                              className={primary}
                              onClick={() => navigate("/app/map")}
                            >
                              Create a hangout
                            </button>
                          )}
                        </div>
                      )}
                    </>
                  )}
                </section>
                <section className={card}>
                  <div className="d-flex align-items-center flex-wrap gap-2 mb-3">
                    <h2 className="h5 me-auto mb-0">Recent Hangouts</h2>
                    {isOwnerView && <span className={badge}>{privacyLabels[activePrivacy]}</span>}
                  </div>
                  {choices(
                    "Hangouts view",
                    { created: "Created", joined: "Joined" },
                    hangoutsView,
                    setHangoutsView,
                  )}
                  <div className="mt-3">
                    {!canViewActiveHangouts ? (
                      activePrivateLabel
                    ) : !activeHangouts.length ? (
                      activeEmptyLabel
                    ) : (
                      <>
                        <div className="list-group list-group-flush">
                          {renderHangoutCards(
                            activeExpanded ? activeHangouts : activePagination.paged,
                          )}
                        </div>
                        {activePagination.totalPages > 1 && (
                          <div className="d-flex flex-wrap gap-1 align-items-center mt-3">
                            {!activeExpanded && (
                              <>
                                <button
                                  type="button"
                                  className={secondary + " btn-sm"}
                                  disabled={activePagination.clampedPage === 1}
                                  onClick={() => setActivePage(activePagination.clampedPage - 1)}
                                >
                                  Prev
                                </button>
                                {activePagination.pages.map((item) =>
                                  typeof item !== "number" ? (
                                    <span key={item}>&hellip;</span>
                                  ) : (
                                    <button
                                      type="button"
                                      key={item}
                                      className={
                                        (item === activePagination.clampedPage
                                          ? primary
                                          : secondary) + " btn-sm p-2"
                                      }
                                      aria-current={
                                        item === activePagination.clampedPage ? "page" : undefined
                                      }
                                      onClick={() => setActivePage(item)}
                                    >
                                      {item}
                                    </button>
                                  ),
                                )}
                                <button
                                  type="button"
                                  className={secondary + " btn-sm"}
                                  disabled={
                                    activePagination.clampedPage === activePagination.totalPages
                                  }
                                  onClick={() => setActivePage(activePagination.clampedPage + 1)}
                                >
                                  Next
                                </button>
                              </>
                            )}
                            <button
                              type="button"
                              className={secondary + " btn-sm ms-auto"}
                              onClick={() => setActiveExpanded(!activeExpanded)}
                            >
                              {activeExpanded ? "Collapse all" : "Show all"}
                            </button>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                </section>
              </>
            )}
          </div>
        </div>
      </div>
      {canEdit && (
        <>
          {dialog === "edit" && <EditProfileModal {...editProps} />}
          {dialog === "basic" && <BasicInfoModal {...editProps} />}
          {dialog === "avatar" && <UploadAvatarModal {...editProps} />}
          {dialog === "interests" && (
            <EditInterestsModal
              options={INTEREST_OPTIONS}
              selected={profile.interests}
              onClose={close}
              onSave={(interests) => update({ interests })}
            />
          )}
          {dialog === "about" && (
            <ProfileDialog
              title="Edit About Me"
              dirty={draftAbout !== profile.about}
              onClose={close}
              onSave={() => update({ about: draftAbout.trim().slice(0, ABOUT_LIMIT) })}
            >
              <label className="form-label" htmlFor="about">
                About Me
              </label>
              <textarea
                className="form-control"
                rows={4}
                id="about"
                value={draftAbout}
                maxLength={ABOUT_LIMIT}
                onChange={(e) => setDraftAbout(e.target.value)}
              />
              <div className="small text-body-secondary d-flex justify-content-between">
                Share a short intro{" "}
                <span>
                  {draftAbout.length}/{ABOUT_LIMIT}
                </span>
              </div>
            </ProfileDialog>
          )}
          {hangoutAction && (
            <ProfileDialog
              title={hangoutAction.mode === "delete" ? "Delete hangout?" : "Leave hangout?"}
              onClose={() => setHangoutAction(null)}
              onSave={handleConfirmHangoutAction}
              saveLabel={hangoutAction.mode === "delete" ? "Delete" : "Leave"}
            >
              {hangoutAction.mode === "delete"
                ? "This will permanently delete this hangout and remove it for all participants."
                : "You'll be removed from this hangout."}
            </ProfileDialog>
          )}
        </>
      )}
      {dialog === "closed" && (
        <ProfileDialog title="Hangout closed" onClose={close}>
          This hangout is already closed.
        </ProfileDialog>
      )}
      {dialog === "block" && (
        <ProfileDialog title="Block user" onClose={close} onSave={handleBlock} saveLabel="Block">
          Are you sure you want to block this user?
        </ProfileDialog>
      )}
      {dialog === "unfriend" && (
        <ProfileDialog
          title={"Unfriend " + profile.usernameDisplay + "?"}
          onClose={close}
          onSave={handleUnfriend}
          saveLabel="Unfriend"
        >
          You'll be removed from each other's friends list.
        </ProfileDialog>
      )}
      {dialog === "report" && (
        <ProfileDialog
          title="Report user"
          onClose={close}
          dirty={!!reportNotes || reportReason !== "spam"}
          saveLabel="Submit"
          onSave={() => {
            setReportNotes("");
            setReportReason("spam");
            setToast("Report submitted");
          }}
        >
          <label htmlFor="report-reason">Reason</label>
          <select
            id="report-reason"
            className="form-select"
            value={reportReason}
            onChange={(e) => setReportReason(e.target.value)}
          >
            <option value="spam">Spam</option>
            <option value="harassment">Harassment</option>
            <option value="impersonation">Impersonation</option>
            <option value="inappropriate">Inappropriate content</option>
            <option value="other">Other</option>
          </select>
          <label htmlFor="report-notes">Notes (optional)</label>
          <textarea
            id="report-notes"
            className="form-control"
            rows={3}
            value={reportNotes}
            onChange={(e) => setReportNotes(e.target.value)}
          />
        </ProfileDialog>
      )}
    </div>
  );
}
