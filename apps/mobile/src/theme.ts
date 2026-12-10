// Saare rang aur spacing ek jagah — design badalna ho to sirf yahan
export const colors = {
  primary: '#0B6E5F',
  primaryDark: '#075247',
  accent: '#25D366',
  headerText: '#FFFFFF',

  chatBackground: '#EFEAE2',
  bubbleMine: '#D9FDD3',
  bubbleTheirs: '#FFFFFF',

  text: '#111B21',
  textMuted: '#667781',
  tickRead: '#53BDEB',
  danger: '#D93025',

  border: '#E9EDEF',
  surface: '#FFFFFF',
  inputBackground: '#F0F2F5',
  daySeparator: '#E1F2FB',
  banner: '#FFF4C2',
} as const;

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 } as const;

export const radius = { bubble: 8, pill: 24, avatar: 999 } as const;
