import { alpha, styled, TextField } from "@mui/material";

const TextArea = styled(TextField)(({ theme }) => ({
  "& div.MuiFilledInput-root": {
    background: alpha(theme.palette.primary.main, 0.08),
    padding: `0px`,
    marginTop: `10px`,
    display: `flex`,
    flexFlow: `row nowrap`,
    boxShadow: `0 0 0 1px ${theme.palette.divider}`,

    "& div.MuiFilledInput-root": {
      margin: `2px 0px 0px 6px`,
      height: `100%`,
    },
    "& input.MuiInputBase-input": {
      padding: `6px`,
      margin: `6px`,
    },

    "& .MuiFilledInput-inputMultiline": {
      padding: `10px`,
    },
  },
  "& div.MuiFilledInput-underline:before": {
    borderBottom: `0px`,
  },
  "& div.MuiFilledInput-underline:after": {
    border: `0px`,
  },
}));
export default TextArea;
