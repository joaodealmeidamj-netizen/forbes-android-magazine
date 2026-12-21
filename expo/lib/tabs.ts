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
  { name: "index", title: "Início", sf: { default: "house", selected: "house.fill" }, md: "home", web: "home" },
  { name: "ficheiros", title: "Ficheiros", sf: { default: "folder", selected: "folder.fill" }, md: "folder", web: "folder" },
  { name: "nuvem", title: "Nuvem", sf: { default: "cloud", selected: "cloud.fill" }, md: "cloud", web: "cloud" },
  { name: "buscar", title: "Descobrir", sf: { default: "safari", selected: "safari.fill" }, md: "explore", web: "explore" },
  { name: "perfil", title: "Perfil", sf: { default: "person", selected: "person.fill" }, md: "person", web: "person" },
];
