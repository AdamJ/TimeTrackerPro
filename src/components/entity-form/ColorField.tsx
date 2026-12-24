import React, { useId, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Plus } from "lucide-react";
import * as RadioGroup from "@radix-ui/react-radio-group";
import { ENTITY_COLORS, findEntityColor } from "@/utils/entityColors";

interface ColorFieldProps {
  color: string;
  onChange: (color: string) => void;
  /** How the color is drawn in lists. */
  mark: React.FC<{ color: string }>;
}

const CUSTOM = "custom";

/** Named colors drawn as the marks they become, plus one of your own. */
export const ColorField: React.FC<ColorFieldProps> = ({ color, onChange, mark: Mark }) => {
  const labelId = useId();
  const pickerRef = useRef<HTMLInputElement>(null);
  const [wantsCustom, setWantsCustom] = useState(false);
  const named = wantsCustom ? undefined : findEntityColor(color);

  const openPicker = (e: React.MouseEvent) => {
    // Radix also clicks an option that the arrow keys reach. Only a real press opens the picker.
    if (e.detail === 0) return;
    flushSync(() => setWantsCustom(true));
    try {
      pickerRef.current?.showPicker();
    } catch {
      // Not supported here: the picker is still beside the label.
    }
  };

  return (
    <div data-slot="entity-field">
      <div data-slot="color-label">
        <span id={labelId} data-slot="entity-group-label">
          Color: <span className="font-normal">{named?.name ?? "Custom"}</span>
        </span>
        {!named && (
          <input
            ref={pickerRef}
            type="color"
            aria-label="Pick your own color"
            value={color}
            onChange={(e) => {
              setWantsCustom(true);
              onChange(e.target.value);
            }}
          />
        )}
      </div>
      <RadioGroup.Root
        data-slot="color-options"
        aria-labelledby={labelId}
        value={named?.value ?? CUSTOM}
        onValueChange={(value) => {
          setWantsCustom(value === CUSTOM);
          if (value !== CUSTOM) onChange(value);
        }}
      >
        {ENTITY_COLORS.map(({ name, value }) => (
          <RadioGroup.Item key={value} value={value} aria-label={name} title={name}>
            <Mark color={value} />
          </RadioGroup.Item>
        ))}
        <RadioGroup.Item value={CUSTOM} aria-label="Custom color" title="Custom color" onClick={openPicker}>
          {named ? <Plus aria-hidden="true" /> : <Mark color={color} />}
        </RadioGroup.Item>
      </RadioGroup.Root>
    </div>
  );
};
