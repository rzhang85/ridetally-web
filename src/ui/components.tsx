import { ComponentChildren } from 'preact';

export function SectionCard(props: { title: string; children: ComponentChildren }) {
  return (
    <div class="card">
      <div class="card-title">{props.title}</div>
      {props.children}
    </div>
  );
}

export function StatTile(props: { value: string; unit: string; caption: string }) {
  return (
    <div class="tile">
      <div>
        <span class="tile-value">{props.value}</span>
        {props.unit ? <span class="tile-unit">{props.unit}</span> : null}
      </div>
      <div class="tile-caption">{props.caption}</div>
    </div>
  );
}

export function LabeledRow(props: { label: string; value: string }) {
  return (
    <div class="lrow">
      <span class="label">{props.label}</span>
      <span class="value">{props.value}</span>
    </div>
  );
}

export function Divider() {
  return <hr class="divider" />;
}

export function Stepper(props: {
  value: number;
  min: number;
  max: number;
  onChange: (v: number) => void;
}) {
  return (
    <span class="stepper">
      <button
        type="button"
        aria-label="减少"
        disabled={props.value <= props.min}
        onClick={() => props.onChange(Math.max(props.min, props.value - 1))}
      >
        −
      </button>
      <button
        type="button"
        aria-label="增加"
        disabled={props.value >= props.max}
        onClick={() => props.onChange(Math.min(props.max, props.value + 1))}
      >
        ＋
      </button>
    </span>
  );
}

export function Segmented<T extends string>(props: {
  options: Array<{ value: T; label: string }>;
  selected: T;
  onChange: (v: T) => void;
}) {
  return (
    <div class="segmented">
      {props.options.map((o) => (
        <button
          key={o.value}
          type="button"
          class={o.value === props.selected ? 'active' : ''}
          onClick={() => props.onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
