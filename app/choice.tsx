import { useState } from "react";
import { ChevronDown } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
} from "@/components/ui/dropdown-menu";
import "./choice.css";
type Props = {
  label: string;
  options: [string, string, string?][];
  value: string;
  onChange: (v: string) => void;
  className?: string;
};
export function Choice({
  label,
  options,
  value,
  onChange,
  className = "",
}: Props) {
  const [trigger, bind] = useState<HTMLButtonElement | null>(null);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        ref={bind}
        className={"choice " + className}
        aria-label={label}
        data-value={value}
      >
        <span>{options.find(([id]) => value === id)?.[1]}</span>
        <ChevronDown size={17} aria-hidden />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        container={trigger?.closest("dialog")}
        collisionPadding={12}
        align="start"
        className="choice-list"
        aria-label={label}
      >
        <DropdownMenuRadioGroup value={value} onValueChange={onChange}>
          {options.map(([id, title, badge]) => (
            <DropdownMenuRadioItem
              key={id}
              value={id}
              data-value={id}
              aria-label={badge ? title : undefined}
              aria-description={badge}
            >
              {title}
              {badge && <small className="difficulty">{badge}</small>}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
export function Pair({ label, options, value, onChange }: Props) {
  return (
    <div className="setting-field">
      <span>{label}</span>
      <div className="setting-pair" role="group" aria-label={label}>
        {options.map(([id, name]) => (
          <button
            key={id}
            type="button"
            aria-pressed={id === value}
            onClick={() => onChange(id)}
          >
            {name}
          </button>
        ))}
      </div>
    </div>
  );
}
