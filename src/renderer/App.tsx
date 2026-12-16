import { CssBaseline, ThemeProvider, StyledEngineProvider } from "@mui/material";
import jssPreset from "@mui/styles/jssPreset";
import StylesProvider from "@mui/styles/StylesProvider";
import { create } from "jss";
import { SnackbarProvider } from "notistack";
import { FC, useEffect, useMemo } from "react";
import { HashRouter, Outlet, Route, Routes, useNavigate, Navigate } from "react-router-dom";

import { THEMES } from "../shared/constants";
import { ipcRenderer } from "../shared/electron";
import createCustomTheme from "../shared/theme";
import SnackbarCloseButton from "./components/SnackbarCloseButton";
import { useAppearance } from "./hooks/use-appearance";
import ConnectForm from "./pages/ConnectForm";
import ConnectionView from "./pages/ConnectionView";
import Layout from "./pages/Layout";
import LoadForm from "./pages/LoadForm";
import ManageConnections from "./pages/ManageConnections";

const RouteListener: FC = () => {
  const navigate = useNavigate();

  useEffect(() => {
    ipcRenderer.on("redirectTo", (_: any, arg: any) => {
      navigate(arg);
    });
    return function cleanup() {
      ipcRenderer.removeAllListeners("redirectTo");
    };
  }, [navigate]);

  return <Outlet />;
};

const jss = create({ plugins: [...jssPreset().plugins] });

const App: FC = () => {
  const { appearance, setMode } = useAppearance();
  const theme = useMemo(
    () =>
      createCustomTheme({
        responsiveFontSizes: true,
        theme: appearance.dark ? THEMES.DARK : THEMES.LIGHT,
        accent: appearance.accent,
      }),
    [appearance.dark, appearance.accent],
  );

  return (
    <StyledEngineProvider injectFirst>
      <ThemeProvider theme={theme}>
        <CssBaseline enableColorScheme />
        <StylesProvider jss={jss}>
          <SnackbarProvider
            anchorOrigin={{
              vertical: "bottom",
              horizontal: "center",
            }}
            transitionDuration={{ exit: 1000 }}
            maxSnack={1}
            action={(snackbarKey) => <SnackbarCloseButton snackbarKey={snackbarKey} />}
          >
            <HashRouter>
              <Routes>
                <Route element={<RouteListener />}>
                  <Route element={<Layout mode={appearance.mode} onThemeChange={setMode} />}>
                    <Route path="/" element={<Navigate to="/manage" replace />} />
                    <Route path="/manage" element={<ManageConnections />} />
                    <Route path="/loadForm" element={<LoadForm />} />
                    <Route path="/view_connection/:connectionID" element={<ConnectionView />} />
                    <Route path="/connectForm" element={<ConnectForm />} />
                    <Route path="/edit_connect/:connectionID" element={<ConnectForm />} />
                  </Route>
                </Route>
              </Routes>
            </HashRouter>
          </SnackbarProvider>
        </StylesProvider>
      </ThemeProvider>
    </StyledEngineProvider>
  );
};

export default App;
