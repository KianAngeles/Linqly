import { Link, Navigate } from "react-router-dom";
import { useAuth } from "../../../store/AuthContext";
import { useDarkMode, toggleTheme } from "../../../shared/ui/theme";
import {
  FriendsPreview,
  HangoutPreview,
  ChatPreview,
  MeetupPreview,
  PlanPreview,
} from "../components/LandingPreviews";
import logo from "../../../assets/icons/linqly-favicon.png";
import landingPinIcon from "../../../assets/icons/landing-icons/landing-pin-icon.png";
import landingMessageIcon from "../../../assets/icons/landing-icons/landing-message-icon.png";
import realtimeIcon from "../../../assets/icons/landing-icons/realtime-icon.png";
import mapIcon from "../../../assets/icons/landing-icons/map-icon.png";
import messageIcon from "../../../assets/icons/landing-icons/message-icon.png";
import meetupIcon from "../../../assets/icons/landing-icons/meetup-icon.png";
import rightArrowIcon from "../../../assets/icons/landing-icons/right-arrow.png";
import whiteDropdownIcon from "../../../assets/icons/landing-icons/white-dropdown.png";
import sunIcon from "../../../assets/icons/Header-icons/sun.png";
import moonIcon from "../../../assets/icons/Header-icons/moon.png";

const features = [
  {
    icon: realtimeIcon,
    title: "Real-time coordination",
    body: "See updates as they happen and keep everyone aligned.",
  },
  {
    icon: mapIcon,
    title: "Map-based hangouts",
    body: "Pin meetup spots, set context, and invite people fast.",
  },
  {
    icon: messageIcon,
    title: "In-context messaging",
    body: "Chat directly around a plan without losing location context.",
  },
  {
    icon: meetupIcon,
    title: "From idea to meetup",
    body: "Move from we should hang out to see you there quickly.",
  },
];

const steps = [
  {
    title: "Connect with friends",
    body: "Build your network by adding friends, classmates, or community members. See who's active and available in real time, so you always know who's ready to hang out.",
    points: [
      "Add friends via username or dispay name",
      "See real-time availability status",
      "Organize contacts into custom groups",
    ],
    preview: <FriendsPreview />,
  },
  {
    title: "Create a hangout",
    body: "Drop a pin on the map, set the time, and invite friends in seconds. Keep plans clear by anchoring details to a real place.",
    points: [
      "Pin a location and set meetup details",
      "Invite friends or groups instantly",
      "Control visibility and who can join",
    ],
    preview: <HangoutPreview />,
  },
  {
    title: "Coordinate in real time",
    body: "Chat inside the hangout and keep everyone aligned as plans evolve. Updates stay connected to the meetup so nothing gets lost.",
    points: [
      "In-context hangout chat",
      "Live updates when people join or change plans",
      "Share quick info like ETA or location notes",
    ],
    preview: <ChatPreview />,
  },
  {
    title: "Meet offline",
    body: "Show up with confidence. With location-based planning and real-time coordination, meetups happen smoothly without endless back-and-forth.",
    points: [
      "See who's joining and when",
      "Reduce \"Where are you?\" messages",
      "Turn conversations into real plans",
    ],
    preview: <MeetupPreview />,
  },
];

const useCases = [
  {
    title: "Friends planning meetups",
    body: "Stop the endless \"where should we go?\" texts. Drop pins, vote, and coordinate in one place.",
  },
  {
    title: "Students coordinating hangouts",
    body: "Find people to study with, grab food, or explore campus. Make plans without the chaos.",
  },
  {
    title: "Local communities",
    body: "Organize neighborhood events, group activities, or spontaneous gatherings with ease.",
  },
  {
    title: "Anyone tired of messy group chats",
    body: "If you've ever lost track of plans in a 200-message thread, Linqly is for you.",
  },
];

function RegisterLink({ compact = false, children }) {
  const shape = compact ? "rounded-pill" : "rounded-3";
  const spacing = compact ? "px-2 px-sm-4 py-2" : "py-3 px-4";

  return (
    <Link to="/register" className={`d-inline-flex text-decoration-none focus-ring focus-ring-light ${shape}`}>
      <span className={`btn btn-light fw-semibold w-100 ${shape} ${spacing}`}>{children}</span>
    </Link>
  );
}

function LandingHeader() {
  const dark = useDarkMode();

  return (
    <header className="fixed-top pe-none px-2 py-2 py-sm-3">
      <nav
        aria-label="Main"
        className="container-lg d-flex align-items-center justify-content-between gap-1 bg-black text-white rounded-pill border border-white border-opacity-25 shadow-sm pe-auto py-2 ps-3 ps-sm-4 pe-2 pe-sm-3"
      >
        <Link to="/" className="d-flex align-items-center gap-2 text-white text-decoration-none fs-5 fw-bold">
          <img src={logo} width="32" height="32" className="d-none d-sm-block" alt="" />
          Linqly
        </Link>
        <button
          type="button"
          className={`d-inline-flex rounded-circle p-2 border border-secondary focus-ring focus-ring-light ${dark ? "bg-dark" : "bg-white"}`}
          aria-label="Toggle monochrome theme"
          title="Monochrome mode"
          aria-pressed={dark}
          onClick={toggleTheme}
        >
          <img src={dark ? moonIcon : sunIcon} width="20" height="20" alt="" />
        </button>
        <div className="d-flex align-items-center gap-2 gap-sm-3">
          <Link to="/login" className="link-light text-decoration-none fw-semibold py-2 px-1 px-sm-2">
            Login
          </Link>
          <RegisterLink compact>Get started</RegisterLink>
        </div>
      </nav>
    </header>
  );
}

function MessageIllustration({ extraLine = false }) {
  return (
    <div className="d-flex align-items-center gap-3 p-3 bg-white bg-opacity-10 rounded-4 border border-white border-opacity-10">
      <img src={landingMessageIcon} alt="" width="24" height="24" />
      <div className="flex-grow-1 d-grid gap-2">
        <span className="bg-white bg-opacity-50 rounded-pill py-1 w-75" />
        <span className="bg-white bg-opacity-25 rounded-pill py-1" />
        {extraLine && <span className="bg-white bg-opacity-25 rounded-pill py-1 w-50" />}
      </div>
    </div>
  );
}

function Hero() {
  return (
    <section className="min-vh-100 bg-black bg-gradient text-white d-flex flex-column pt-5" aria-labelledby="hero-heading">
      <div className="container flex-grow-1 d-flex align-items-center py-5">
        <div className="row g-0 w-100 align-items-stretch">
          <div className="col-lg-2 d-none d-lg-flex flex-column justify-content-between pb-4" aria-hidden="true">
            <MessageIllustration />
            <MessageIllustration extraLine />
          </div>
          <div className="col-12 col-lg-8 text-center px-lg-3">
            <h1 id="hero-heading" className="display-2 text-white lh-1 fw-bold mb-4">
              <span className="d-block">Connect online.</span>
              <span className="d-block">Meet offline.</span>
              <span className="d-block">In real time.</span>
            </h1>
            <p className="col-12 col-md-10 mx-auto fs-5 text-white text-opacity-75 mb-4">
              Linqly helps you discover people, plan hangouts on a map, and coordinate in real time all in <span className="text-nowrap">one place.</span>
            </p>
            <div className="d-grid d-sm-flex justify-content-sm-center gap-3 pt-2">
              <RegisterLink>
                Get started
                <img src={rightArrowIcon} width="18" height="18" alt="" className="d-inline-block ms-2" />
              </RegisterLink>
              <a href="#how-it-works" className="btn btn-outline-light rounded-3 border-light py-3 px-4 fw-semibold focus-ring focus-ring-light">
                See how it works
              </a>
            </div>
          </div>
          <div className="col-lg-2 d-none d-lg-flex flex-column justify-content-between pb-5" aria-hidden="true">
            <div className="align-self-center p-3 bg-white bg-opacity-10 rounded-circle border border-white border-opacity-25">
              <img src={landingPinIcon} alt="" width="32" height="32" />
            </div>
            <MessageIllustration />
          </div>
        </div>
      </div>
      <a href="#how-it-works" className="align-self-center p-3 rounded-circle mb-2 focus-ring focus-ring-light" aria-label="Scroll to next section">
        <img src={whiteDropdownIcon} alt="" width="24" height="24" />
      </a>
    </section>
  );
}

function HowItWorks() {
  return (
    <section id="how-it-works" aria-labelledby="flow-heading" className="container py-5">
      <div className="pt-5 text-center mb-5">
        <h2 id="flow-heading" className="display-5 fw-bold text-body mb-3">How it works</h2>
        <p className="col-md-9 col-xl-7 mx-auto fs-5 text-body-secondary">
          From first connection to final meetup, Linqly streamlines the entire coordination process.
        </p>
      </div>
      {steps.map(({ title, body, points, preview }, index) => (
        <article key={title} className="row align-items-center justify-content-evenly gy-4 py-4 py-lg-5">
          <div className="col-12 col-md-10 col-lg-5">
            <div className="d-flex align-items-center gap-3 mb-3">
              <span className="badge rounded-pill bg-body-secondary text-body fs-6 py-2 px-3">0{index + 1}</span>
              <h3 className="fw-bold text-body mb-0">{title}</h3>
            </div>
            <p className="text-body-secondary mb-3">{body}</p>
            <ul className="d-grid gap-2 ps-3 mb-0">
              {points.map((point) => <li key={point}>{point}</li>)}
            </ul>
          </div>
          <div
            className={`col-12 col-md-10 col-lg-5 ${index % 2 ? "order-lg-first" : ""}`}
            aria-hidden="true"
          >
            <div className="bg-body-tertiary rounded-4 p-3 p-sm-4">
              {preview}
            </div>
          </div>
        </article>
      ))}
    </section>
  );
}

export default function Landing() {
  const { user } = useAuth();
  if (user) return <Navigate to="/app" replace />;

  return (
    <div className="bg-body text-body">
      <LandingHeader />
      <main>
        <Hero />

        <section className="bg-body-tertiary py-5" aria-label="Core value proposition">
          <div className="container px-lg-4 py-lg-4">
            <div className="row row-cols-1 row-cols-md-2 row-cols-xl-4 g-4 g-lg-5 text-center">
              {features.map(({ icon, title, body }) => (
                <article className="col" key={title}>
                  <div className="d-inline-flex rounded-circle bg-white p-3 mb-3">
                    <img src={icon} alt="" width="26" height="26" className="object-fit-contain" />
                  </div>
                  <h2 className="fs-5 fw-semibold text-body mb-2">{title}</h2>
                  <p className="text-body-secondary mb-0">{body}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <HowItWorks />

        <section className="bg-body-tertiary py-5" aria-labelledby="highlights-heading">
          <div className="container py-lg-5">
            <div className="row align-items-center justify-content-evenly gy-4">
              <div className="col-12 col-md-10 col-lg-5"><PlanPreview /></div>
              <div className="col-12 col-md-10 col-lg-5">
                <h2 id="highlights-heading" className="display-6 text-body fw-bold mb-4">
                  Everything around a <span className="text-nowrap">single plan</span>
                </h2>
                <ul className="d-grid gap-3 ps-3 mb-0 text-body-secondary">
                  <li>Map and chat stay connected throughout the meetup lifecycle.</li>
                  <li>Threaded coordination avoids scattered group chat confusion.</li>
                  <li>Status updates make timing clearer without constant check-ins.</li>
                </ul>
              </div>
            </div>
          </div>
        </section>

        <section className="container py-5" aria-labelledby="usecases-heading">
          <div className="col-lg-10 mx-auto py-lg-5">
            <h2 id="usecases-heading" className="display-5 fw-bold text-body text-center mb-5">
              Built for real life
            </h2>
            <div className="row row-cols-1 row-cols-md-2 g-4 g-lg-5 mx-0">
              {useCases.map(({ title, body }) => (
                <article key={title} className="col">
                  <h3 className="fs-4 fw-semibold text-body mb-2">{title}</h3>
                  <p className="text-body-secondary mb-0">{body}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="bg-black bg-gradient py-5 text-center" aria-labelledby="final-cta-heading">
          <div className="container py-lg-5">
            <h2 id="final-cta-heading" className="display-5 fw-bold text-white mb-4">
              Turn conversations into plans.
            </h2>
            <RegisterLink>Join Linqly</RegisterLink>
          </div>
        </section>
      </main>
      <footer className="bg-black text-white text-opacity-75">
        <div className="container d-flex flex-column flex-sm-row align-items-center justify-content-between gap-3 py-4">
          <span>Linqly - {new Date().getFullYear()}</span>
          <nav aria-label="Footer" className="d-flex gap-4">
            <a className="link-light text-decoration-none py-2" href="#">Privacy</a>
            <a className="link-light text-decoration-none py-2" href="#">Terms</a>
            <a className="link-light text-decoration-none py-2" href="#">Contact</a>
          </nav>
        </div>
      </footer>
    </div>
  );
}
