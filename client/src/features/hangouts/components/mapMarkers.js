import pinIcon from "../../../assets/icons/pin.png";

export function createPin({ title, active, draft = false }) {
  const pin = document.createElement(draft ? "div" : "button");
  pin.dataset.hangoutPin = draft ? "draft" : "event";
  pin.className = "p-1 rounded-circle shadow border border-2 " +
    (active || draft ? "bg-white border-black" : "bg-light border-secondary");
  if (!draft) {
    pin.type = "button";
    pin.setAttribute("role", "button");
    pin.setAttribute("aria-label", title || "Hangout");
    pin.setAttribute("aria-pressed", String(active));
  }
  const image = document.createElement("img");
  image.width = image.height = active || draft ? 32 : 24;
  image.src = pinIcon;
  image.alt = "";
  image.className = "d-block";
  pin.appendChild(image);
  return pin;
}

export function createLocationMarker(user, avatar, note) {
  const marker = document.createElement("div");
  marker.className = "bg-body text-body rounded-circle shadow border border-2 border-secondary";
  const name = user?.username || "Hangout";
  marker.title = name;
  function fallback() {
    const initial = document.createElement("span");
    initial.className = "badge text-body fs-6 rounded-circle";
    initial.textContent = name.trim().charAt(0).toUpperCase();
    marker.prepend(initial);
  }
  if (avatar) {
    const image = document.createElement("img");
    image.src = avatar;
    image.alt = name;
    image.width = image.height = 36;
    image.className = "rounded-circle object-fit-cover d-block";
    image.onerror = () => {
      image.remove();
      fallback();
    };
    marker.appendChild(image);
  } else fallback();
  if (note) {
    const bubble = document.createElement("span");
    bubble.className = "position-absolute bottom-100 start-50 translate-middle-x mb-1 badge text-bg-dark border border-secondary shadow-sm";
    bubble.textContent = note;
    marker.appendChild(bubble);
  }
  return marker;
}
