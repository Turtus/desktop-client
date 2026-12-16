import { Box } from "@mui/material";
import { FC } from "react";
import { Outlet } from "react-router-dom";

import type { AppearanceMode } from "../../shared/appearance";
import TopBar from "../components/TopBar";

type LayoutProps = {
  mode: AppearanceMode;
  onThemeChange: (mode: AppearanceMode) => void;
};

const Layout: FC<LayoutProps> = ({ mode, onThemeChange }) => {
  return (
    <>
      <TopBar mode={mode} onThemeChange={onThemeChange} />
      <Outlet />
      <Box sx={{ mt: 3, flexGrow: 1 }} />
    </>
  );
};

export default Layout;
