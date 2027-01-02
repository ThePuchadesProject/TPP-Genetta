import type { DefaultChannelGroupId } from './types.js';

export type StarterChannelEntry = {
  channelId: string;
  title: string;
  groupId: DefaultChannelGroupId;
}

export const STARTER_CHANNELS: readonly StarterChannelEntry[] = [
  { channelId: 'UC9PBzalIcEQCsiIkq36PyUA', title: 'Digital Foundry', groupId: 'gaming' },
  { channelId: 'UCKy1dAqELo0zrOtPkf0eTMw', title: 'IGN', groupId: 'gaming' },
  { channelId: 'UCBJycsmduvYEL83R_U4JriQ', title: 'MKBHD', groupId: 'tech' },
  { channelId: 'UCXuqSBlHAE6Xw-yeJA0Tunw', title: 'Linus Tech Tips', groupId: 'tech' },
  { channelId: 'UCsBjURrPoezykLs9EqgamOA', title: 'Fireship', groupId: 'tech' },
  { channelId: 'UCsXVk37bltHxD1rDPwtNM8Q', title: 'Kurzgesagt', groupId: 'science' },
  { channelId: 'UCHnyfMqiRRG1u-2MsSQLbXA', title: 'Veritasium', groupId: 'science' },
  { channelId: 'UCB_qr75-ydFVKSF9Dmo6izg', title: 'Formula 1', groupId: 'sports' },
  { channelId: 'UCWJ2lWNubArHWmf3FIHbfcQ', title: 'NBA', groupId: 'sports' },
  { channelId: 'UC4eYXhJI4-7wSWc8UNRwD4A', title: 'NPR Music', groupId: 'music' },
  { channelId: 'UCSJ4gkVC6NrvII8umztf0Ow', title: 'Lofi Girl', groupId: 'music' },
  { channelId: 'UCuPivVjnfNo4mb3Oog_frZg', title: 'A24', groupId: 'cinema' },
  { channelId: 'UCSpFnDQr88xCZ80N-X7t0nQ', title: 'Corridor Crew', groupId: 'cinema' },
  { channelId: 'UC16niRr50-MSBwiO3YDb3RA', title: 'BBC News', groupId: 'news' },
  { channelId: 'UCSrZ3UV4jOidv8ppoVuvW9Q', title: 'Euronews', groupId: 'news' },
  { channelId: 'UCsooa4yRKGN_zEE8iknghZA', title: 'TED-Ed', groupId: 'comedy' },
];
