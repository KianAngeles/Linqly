import { MessageAvatar } from "./MessageList";

export default function GroupSettingsPanel({
  groupSettings, isGroupAdmin, groupAvatarUploading, onUploadAvatar,
  onLeaveGroup, leaveLabel, headerActions, accordionSections, canLeave, resolveAvatarUrl,
}) {
  const name = groupSettings.name || "Group chat";
  return (
    <div className="d-flex flex-column gap-2">
      <div className="d-flex flex-column align-items-center gap-2 text-center">
        <MessageAvatar src={resolveAvatarUrl(groupSettings.avatarUrl)} name={name} size={64} />
        <h2 className="h5 text-break mb-0">{name}</h2>
        {isGroupAdmin && (
          <button className="btn btn-sm border border-secondary text-body focus-ring focus-ring-secondary" type="button" onClick={onUploadAvatar} disabled={groupAvatarUploading}>
            Update group avatar
          </button>
        )}
        {headerActions}
      </div>
      {accordionSections}
      {canLeave && (
        <button type="button" className="btn btn-outline-danger btn-sm w-100" onClick={onLeaveGroup} disabled={groupAvatarUploading}>
          {leaveLabel}
        </button>
      )}
    </div>
  );
}
