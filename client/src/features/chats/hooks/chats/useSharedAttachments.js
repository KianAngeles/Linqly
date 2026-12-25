import { useCallback, useLayoutEffect, useMemo, useRef, useState } from "react";
import { messagesApi } from "../../api/messages.api";

export default function useSharedAttachments({
  accessToken,
  selectedChatId,
  setShowFindMessage,
}) {
  const empty = useMemo(() => ({
    media: { items: [], loaded: false, loading: false, error: "" },
    files: { items: [], loaded: false, loading: false, error: "" },
    links: { items: [], loaded: false, loading: false, error: "" },
  }), []);
  const [cache, setCache] = useState(null);
  const [panel, setPanel] = useState(null);
  const scope = useMemo(() => ({ selectedChatId, accessToken }), [selectedChatId, accessToken]);
  const attachmentsData = cache?.scope === scope ? cache.data : empty;
  const showSharedPanel = panel?.scope === scope ? panel.kind : "";
  const setShowSharedPanel = useCallback((kind) => setPanel({ scope, kind }), [scope]);
  const requests = useRef({});
  useLayoutEffect(() => {
    return () => { requests.current = {}; };
  }, [scope]);
  const formatMonthLabel = useCallback((date) => {
    const d = new Date(date);
    if (Number.isNaN(d.getTime())) return "Unknown";
    const month = d.toLocaleString(undefined, { month: "long" });
    const year = d.getFullYear();
    return `${month} ${year}`;
  }, []);

  const groupByMonth = useCallback(
    (items, getDate) => {
      const groups = new Map();
      items.forEach((item) => {
        const key = formatMonthLabel(getDate(item));
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(item);
      });
      return Array.from(groups.entries()).map(([label, groupItems]) => ({
        label,
        items: groupItems,
      }));
    },
    [formatMonthLabel]
  );

  const loadAttachments = useCallback(async (kind) => {
    const request = {};
    requests.current[kind] = request;
    const update = (entry) => {
      if (requests.current[kind] !== request) return;
      setCache((prev) => ({ scope, data: { ...(prev?.scope === scope ? prev.data : empty), [kind]: entry } }));
    };
    update({ items: [], loading: true, error: "" });
    try {
      const data = await messagesApi.listAttachments(accessToken, selectedChatId, kind, 50);
      update({ items: data.items || [], loading: false, error: "" });
    } catch (error) {
      update({ items: [], loading: false, error: error.message || "Failed to load" });
    }
  }, [accessToken, selectedChatId, scope, empty]);
  const openSharedPanel = useCallback(
    (kind) => {
      if (!selectedChatId || !accessToken) return;
      setShowSharedPanel(kind);
      setShowFindMessage(false);
      loadAttachments(kind);
    },
    [accessToken, loadAttachments, selectedChatId, setShowFindMessage, setShowSharedPanel]
  );

  const sharedMediaGroups = useMemo(() => {
    const sorted = [...(attachmentsData.media.items || [])].sort(
      (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
    );
    return groupByMonth(sorted, (item) => item.createdAt);
  }, [attachmentsData.media.items, groupByMonth]);

  const sharedFileGroups = useMemo(() => {
    const sorted = [...(attachmentsData.files.items || [])].sort(
      (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
    );
    return groupByMonth(sorted, (item) => item.createdAt);
  }, [attachmentsData.files.items, groupByMonth]);

  const sharedLinkGroups = useMemo(() => {
    const sorted = [...(attachmentsData.links.items || [])].sort(
      (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
    );
    return groupByMonth(sorted, (item) => item.createdAt);
  }, [attachmentsData.links.items, groupByMonth]);

  return {
    attachmentsData,
    showSharedPanel,
    setShowSharedPanel,
    openSharedPanel,
    sharedMediaGroups,
    sharedFileGroups,
    sharedLinkGroups,
  };
}
