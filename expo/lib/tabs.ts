import type { AndroidSymbol } from "expo-symbols";
import type { SFSymbol } from "sf-symbols-typescript";

export type AppTab = {
  name: string;
  title: string;
  sf: { default: SFSymbol; selected: SFSymbol };
  md: AndroidSymbol;
  web: AndroidSymbol;
};

/** The tabs, defined once for the phone and Quick view layouts. */
export const tabs: AppTab[] = [
  { name: "index", title: "Hoje", sf: { default: "newspaper", selected: "newspaper.fill" }, md: "newspaper", web: "newspaper" },
  { name: "listas", title: "Listas", sf: { default: "list.number", selected: "list.number" }, md: "format_list_numbered", web: "format_list_numbered" },
  { name: "buscar", title: "Buscar", sf: { default: "magnifyingglass", selected: "magnifyingglass" }, md: "search", web: "search" },
  { name: "salvos", title: "Salvos", sf: { default: "bookmark", selected: "bookmark.fill" }, md: "bookmark", web: "bookmark" },
];
