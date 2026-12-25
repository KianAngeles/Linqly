import mapIcon from "../../../assets/icons/landing-icons/map-icon.png";
import rightArrowIcon from "../../../assets/icons/landing-icons/right-arrow.png";

function TextLines() {
  return (
    <div className="flex-grow-1 d-flex flex-column gap-2">
      <span className="bg-secondary rounded-pill opacity-50 py-1" />
      <span className="bg-secondary rounded-pill opacity-25 py-1 w-75" />
    </div>
  );
}

function MapPin() {
  return (
    <span className="d-inline-flex bg-white rounded-circle p-2 shadow-sm">
      <img src={mapIcon} alt="" width="28" height="28" className="object-fit-contain" />
    </span>
  );
}

function People({ statuses }) {
  return (
    <div className="d-flex flex-column gap-3">
      {["bg-secondary", "bg-secondary opacity-75", "bg-secondary opacity-75", "bg-secondary opacity-50"].map((tone, i) => (
        <div key={i} className="d-flex align-items-center gap-3 rounded-3 p-2 bg-body">
          <span className={`rounded-circle p-3 ${tone}`} />
          <TextLines />
          {statuses ? (
            <span className={`badge rounded-pill ${i === 0 ? "text-bg-secondary" : "text-body bg-body-tertiary"}`}>
              {statuses[i]}
            </span>
          ) : (
            <span className="rounded-circle p-1 bg-secondary" />
          )}
        </div>
      ))}
    </div>
  );
}

export function FriendsPreview() {
  return <People />;
}

export function HangoutPreview() {
  return (
    <div className="py-3 text-center">
      <MapPin />
      <div className="card border-0 rounded-4 bg-body shadow-sm col-10 mx-auto mt-4 p-4 gap-3">
        <span className="w-50 bg-secondary rounded-pill py-1" />
        <TextLines />
        <div className="d-flex justify-content-between">
          {[1, 2, 3, 4].map((id) => (
            <span key={id} className="rounded-circle p-2 p-sm-3 bg-body-secondary" />
          ))}
        </div>
      </div>
    </div>
  );
}

export function ChatPreview() {
  return (
    <>
      <div className="d-flex align-items-center gap-3">
        <span className="rounded-circle p-3 bg-secondary" />
        <div className="w-75 bg-body p-3 rounded-4"><TextLines /></div>
      </div>
      <div className="small text-body-secondary my-2">2m ago</div>
      <div className="d-flex justify-content-end align-items-center gap-3">
        <div className="w-50 bg-body-secondary p-3 rounded-4"><TextLines /></div>
        <span className="rounded-circle p-3 bg-secondary" />
      </div>
      <div className="small text-body-secondary text-end mt-2">Just now</div>
      <div className="small text-body-secondary text-center my-3">Kian added Yao into the Group Chat</div>
      <div className="d-flex align-items-center gap-3">
        <span className="rounded-circle p-3 bg-secondary" />
        <div className="flex-grow-1 bg-body p-2 rounded-pill text-end">
          <img src={rightArrowIcon} alt="" width="24" height="24" className="d-inline-block bg-white rounded-circle p-1" />
        </div>
      </div>
    </>
  );
}

export function MeetupPreview() {
  return (
    <>
      <div className="text-center py-3 mb-3 bg-body-secondary rounded-3"><MapPin /></div>
      <People statuses={["Arrived", "On the way", "On the way", "Confirmed"]} />
    </>
  );
}

export function PlanPreview() {
  return (
    <div className="row g-3 align-items-center" aria-hidden="true">
      <div className="col-6">
        <div className="bg-body rounded-4 shadow-sm p-3">
          <div className="fw-semibold mb-3">Map</div>
          <div className="bg-body-secondary text-center rounded-3 py-5"><MapPin /></div>
        </div>
      </div>
      <div className="col-6">
        <div className="bg-body rounded-4 shadow-sm p-3 mb-3">
          <div className="fw-semibold mb-3">Chat</div>
          <TextLines />
        </div>
        <div className="bg-body rounded-4 shadow-sm p-3">
          <div className="fw-semibold mb-2">Hangout</div>
          <p className="text-body-secondary small mb-0">Friday 7:30 PM - City Center</p>
        </div>
      </div>
    </div>
  );
}
