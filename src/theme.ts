import { createTheme } from '@mui/material/styles';

export default createTheme({
  palette: {
    primary: { main: '#cc684b', dark: '#ad5038', contrastText: '#26140f' },
    success: { main: '#a5533d', light: '#cc927f', dark: '#744332' },
    text: { primary: '#3e302b', secondary: '#795e53' },
    background: { default: '#f9f4ef', paper: '#fffefa' },
  },
  typography: {
    fontFamily: '"Noto Sans TC", "Microsoft JhengHei", sans-serif',
    button: { textTransform: 'none' },
  },
  shape: { borderRadius: 12 },
});
