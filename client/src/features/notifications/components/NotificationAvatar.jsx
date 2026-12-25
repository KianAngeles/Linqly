export default function NotificationAvatar({ name, src }) {
  return src ? (
    <img
      src={src}
      alt=""
      width="40"
      height="40"
      className="rounded-circle object-fit-cover flex-shrink-0"
    />
  ) : (
    <svg
      width="40"
      height="40"
      aria-hidden="true"
      className="rounded-circle flex-shrink-0 bg-body-secondary text-body fw-semibold"
    >
      <text x="50%" y="50%" textAnchor="middle" dominantBaseline="central" fill="currentColor">
        {String(name || "?").charAt(0).toUpperCase()}
      </text>
    </svg>
  );
}
