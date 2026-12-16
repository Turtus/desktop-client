import { IconButton, ListItemIcon, ListItemText, Menu, MenuItem, Tooltip } from "@mui/material";
import { useState } from "react";
import { Check, Monitor, Moon, Sun } from "react-feather";

import type { AppearanceMode } from "../../shared/appearance";

const choices = [
  { mode: "system", label: "System", Icon: Monitor },
  { mode: "light", label: "Light", Icon: Sun },
  { mode: "dark", label: "Dark", Icon: Moon },
] as const;

type ThemeMenuProps = {
  mode: AppearanceMode;
  onChange: (mode: AppearanceMode) => void;
};

export default function ThemeMenu({ mode, onChange }: ThemeMenuProps) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const current = choices.find((choice) => choice.mode === mode) ?? choices[0];
  const CurrentIcon = current.Icon;

  return (
    <>
      <Tooltip title={`Theme: ${current.label}`}>
        <IconButton
          color="inherit"
          aria-label={`Theme: ${current.label}`}
          aria-haspopup="menu"
          aria-expanded={Boolean(anchor)}
          aria-controls={anchor ? "appearance-menu" : undefined}
          onClick={(event) => setAnchor(event.currentTarget)}
        >
          <CurrentIcon size={20} />
        </IconButton>
      </Tooltip>
      <Menu
        id="appearance-menu"
        anchorEl={anchor}
        open={Boolean(anchor)}
        onClose={() => setAnchor(null)}
      >
        {choices.map(({ mode: choice, label, Icon }) => (
          <MenuItem
            key={choice}
            selected={mode === choice}
            role="menuitemradio"
            aria-checked={mode === choice}
            onClick={() => {
              onChange(choice);
              setAnchor(null);
            }}
          >
            <ListItemIcon>
              <Icon size={18} />
            </ListItemIcon>
            <ListItemText>{label}</ListItemText>
            {mode === choice && <Check size={16} />}
          </MenuItem>
        ))}
      </Menu>
    </>
  );
}
