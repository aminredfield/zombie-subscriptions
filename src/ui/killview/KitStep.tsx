import { useState } from 'preact/hooks';
import type { ComponentChildren, JSX } from 'preact';

export interface KitStepProps {
  /** id of the step heading. */
  headingId: string;
  title: string;
  done: boolean;
  onDoneChange: (done: boolean) => void;
  /** Open at first. Only the first step of a kit is; the rest show just their titles. */
  defaultOpen?: boolean;
  children: ComponentChildren;
}

/**
 * One numbered step of the kill kit: a collapsible section the user can tick
 * off. The number comes from a CSS counter, so the heading keeps its own text.
 * Ticking a step collapses it; unticking opens it again. Ticks live in memory only.
 */
export function KitStep({ headingId, title, done, onDoneChange, defaultOpen = false, children }: KitStepProps) {
  const [open, setOpen] = useState(defaultOpen && !done);

  function onChange(event: JSX.TargetedEvent<HTMLInputElement, Event>): void {
    const checked = event.currentTarget.checked;
    setOpen(!checked);
    onDoneChange(checked);
  }

  return (
    <li class={`kit-step${done ? ' kit-step--done' : ''}`}>
      <details
        class="kit-step__details"
        open={open}
        onToggle={(e) => setOpen((e.currentTarget).open)}
      >
        <summary class="kit-step__summary">
          <h4 id={headingId} class="kit-step__title">
            {title}
          </h4>
        </summary>
        <div class="kit-step__body">{children}</div>
      </details>
      <label class="kit-step__done">
        <input type="checkbox" checked={done} onChange={onChange} />
        <span>
          Done<span class="sr-only">: {title}</span>
        </span>
      </label>
    </li>
  );
}
