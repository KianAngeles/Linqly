import { useId } from "react";

export default function AccordionSection({ title, isOpen, onToggle, children }) {
  const id = useId();
  return (
    <section className="border-top py-1">
      <button
        type="button"
        className="focus-ring focus-ring-secondary btn btn-sm text-body w-100 d-flex justify-content-between align-items-center gap-2 text-start text-wrap px-1"
        onClick={onToggle}
        aria-expanded={isOpen}
        aria-controls={id}
      >
        <span className="fw-semibold">{title}</span>
        <span aria-hidden="true">{isOpen ? "−" : "+"}</span>
      </button>
      <div id={id} hidden={!isOpen} className="py-2">
        {isOpen && children}
      </div>
    </section>
  );
}
