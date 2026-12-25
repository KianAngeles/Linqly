import { useMemo, useState } from "react";

export default function useMentionsAndEmoji({ selectedChatMembers }) {
  const [text, setText] = useState("");
  const [showMentions, setShowMentions] = useState(false);
  const [mentionQuery, setMentionQuery] = useState("");

  const mentionCandidates = useMemo(() => {
    const members = selectedChatMembers || [];
    const q = mentionQuery.toLowerCase();
    return members.filter((m) => {
      const name = String(m?.username || "").toLowerCase();
      return name && (!q || name.startsWith(q));
    });
  }, [selectedChatMembers, mentionQuery]);

  function onChangeText(value, cursor = value.length) {
    setText(value);

    const prefix = value.slice(0, cursor);
    const at = prefix.lastIndexOf("@");
    if (at === -1) {
      setShowMentions(false);
      setMentionQuery("");
      return;
    }

    const after = prefix.slice(at + 1);
    if (!/^[a-zA-Z0-9_]*$/.test(after)) {
      setShowMentions(false);
      setMentionQuery("");
      return;
    }

    setMentionQuery(after);
    setShowMentions(true);
  }

  function insertMention(username, cursor = text.length) {
    const prefix = text.slice(0, cursor);
    if (!/@\w*$/.test(prefix)) return;
    const next = prefix.replace(/@\w*$/, `@${username} `) + text.slice(cursor);
    setText(next);
    setShowMentions(false);
    setMentionQuery("");
  }
  return {
    text,
    setText,
    showMentions,
    setShowMentions,
    mentionQuery,
    setMentionQuery,
    mentionCandidates,
    onChangeText,
    insertMention,
  };
}
