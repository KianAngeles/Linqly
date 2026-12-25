import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { chatsApi } from "../../api/chats.api";

export default function useGroupManagement({ accessToken, selectedChatId, selectedChatType, loadChats }) {
  const scope = useMemo(() => ({ id: selectedChatId, accessToken }), [selectedChatId, accessToken]);
  const current = useRef(null);
  const [group, setGroup] = useState(null);
  const [action, setAction] = useState(null);
  const [loadError, setLoadError] = useState(null);
  const [reload, setReload] = useState(0);
  const groupSettings = group?.scope === scope ? group.value : null;

  useLayoutEffect(() => {
    current.current = scope;
    return () => { current.current = null; };
  }, [scope]);

  // Socket callbacks and delayed writes retain the scope of the room that started them.
  const setGroupSettings = useCallback((update) => {
    if (current.current !== scope) return;
    setGroup((prev) => {
      const value = prev?.scope === scope ? prev.value : null;
      return { scope, value: typeof update === "function" ? update(value) : update };
    });
  }, [scope]);

  useEffect(() => {
    if (!accessToken || !selectedChatId || !["group", "hangout"].includes(selectedChatType)) return;
    let active = true;
    chatsApi.getGroupSettings(accessToken, selectedChatId).then(
      ({ chat }) => { if (active) setGroupSettings(chat); },
      (error) => { if (active) setLoadError({ scope, message: error.message }); }
    );
    return () => { active = false; };
  }, [accessToken, selectedChatId, selectedChatType, scope, setGroupSettings, reload]);

  const pending = useRef(null);
  const runSettingsAction = useCallback(async (request, apply, refresh = false) => {
    if (!selectedChatId || !accessToken || current.current !== scope || pending.current === scope) return false;
    pending.current = scope;
    setAction({ scope, busy: true });
    try {
      const data = await request();
      if (current.current !== scope) return false;
      apply?.(data);
      if (refresh) await loadChats();
      return current.current === scope;
    } catch (error) {
      if (current.current === scope) setAction({ scope, error: error.message || "Unable to save changes." });
      return false;
    } finally {
      if (pending.current === scope) pending.current = null;
      if (current.current === scope) {
        setAction((prev) => prev?.scope === scope ? { ...prev, busy: false } : prev);
      }
    }
  }, [selectedChatId, accessToken, scope, loadChats]);

  function updateGroup(patch, apply, refresh = false) {
    return runSettingsAction(
      () => chatsApi.updateGroup(accessToken, selectedChatId, patch),
      () => {
        setGroupSettings((prev) => prev && { ...prev, ...patch });
        apply?.();
      },
      refresh
    );
  }

  function addMemberToGroup(friend) {
    return runSettingsAction(
      () => chatsApi.addMember(accessToken, selectedChatId, friend.id),
      (result) => {
        if (result?.pending) return;
        setGroupSettings((prev) => prev && {
          ...prev,
          members: [...(prev.members || []).filter((m) => String(m.id) !== String(friend.id)), friend],
        });
      },
      true
    );
  }

  function updateMember(userId, operation) {
    return runSettingsAction(
      () => chatsApi[operation](accessToken, selectedChatId, userId),
      () => setGroupSettings((prev) => {
        if (!prev) return prev;
        const matches = (member) => String(member?.id) === String(userId);
        const members = prev.members || [];
        const admins = prev.admins || [];
        const requests = prev.pendingJoinRequests || [];
        if (operation === "makeAdmin") {
          const member = members.find(matches);
          return member && !admins.some(matches) ? { ...prev, admins: [...admins, member] } : prev;
        }
        if (operation === "removeAdmin" || operation === "removeMember") {
          return {
            ...prev,
            admins: admins.filter((admin) => !matches(admin)),
            members: operation === "removeMember" ? members.filter((member) => !matches(member)) : members,
          };
        }
        const applicant = requests.find((request) => matches(request.user))?.user;
        return {
          ...prev,
          pendingJoinRequests: requests.filter((request) => !matches(request.user)),
          members: operation === "approveJoin" && applicant && !members.some(matches) ? [...members, applicant] : members,
        };
      }),
      operation !== "rejectJoin"
    );
  }

  return {
    groupSettings,
    setGroupSettings,
    settingsBusy: action?.scope === scope && Boolean(action.busy),
    settingsError: action?.scope === scope ? action.error : "",
    clearSettingsError: () => setAction(null),
    groupError: loadError?.scope === scope ? loadError.message : "",
    retryGroup: () => { setLoadError(null); setReload((value) => value + 1); },
    runSettingsAction,
    updateGroup,
    addMemberToGroup,
    updateMember,
  };
}
