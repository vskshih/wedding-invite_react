import { createTheme } from '@mui/material/styles';

export default createTheme({
  palette: {
    primary: { main: '#6f8069' },
    text: { primary: '#343b32', secondary: '#747c70' },
    background: { default: '#f7f5ef', paper: '#fffefa' },
  },
  typography: {
    fontFamily: '"Noto Sans TC", "Microsoft JhengHei", sans-serif',
    button: { textTransform: 'none' },
  },
  shape: { borderRadius: 12 },
});
