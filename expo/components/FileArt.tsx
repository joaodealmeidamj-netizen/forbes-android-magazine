import { SymbolView } from "expo-symbols";
import { Text, View } from "react-native";
import Svg, { Defs, Ellipse, LinearGradient, Path, Rect, Stop } from "react-native-svg";

import type { Glyph } from "@/lib/folders";

// Mixes a "#rrggbb" color with white (amount > 0) or black (amount < 0).
function shade(hex: string, amount: number) {
  const target = amount > 0 ? 255 : 0;
  const mix = (i: number) => {
    const v = parseInt(hex.slice(i, i + 2), 16);
    return Math.round(v + (target - v) * Math.abs(amount)).toString(16).padStart(2, "0");
  };
  return `#${mix(1)}${mix(3)}${mix(5)}`;
}

/** A folder with depth: back panel and tab, a sheet of paper peeking out, and a lit front flap. */
export function FolderArt({ color, size, symbol }: { color: string; size: number; symbol: Glyph }) {
  const id = color.slice(1);
  const height = size * 0.84;
  return (
    <View style={{ width: size, height }}>
      <Svg width={size} height={height} viewBox="0 0 100 84">
        <Defs>
          <LinearGradient id={`back${id}`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={shade(color, -0.08)} />
            <Stop offset="1" stopColor={shade(color, -0.32)} />
          </LinearGradient>
          <LinearGradient id={`front${id}`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={shade(color, 0.38)} />
            <Stop offset="1" stopColor={color} />
          </LinearGradient>
        </Defs>
        <Ellipse cx="50" cy="80" rx="44" ry="3.5" fill="#000000" opacity={0.12} />
        <Path d="M4 12Q4 4 12 4H34Q38 4 41 7L47 13H88Q96 13 96 21V70Q96 78 88 78H12Q4 78 4 70Z" fill={`url(#back${id})`} />
        <Rect x="11" y="19" width="78" height="30" rx="4" fill="#ffffff" />
        <Rect x="18" y="24" width="46" height="3" rx="1.5" fill="#d9dce2" />
        <Path d="M4 36Q4 29 11 29H89Q96 29 96 36V71Q96 79 88 79H12Q4 79 4 71Z" fill={`url(#front${id})`} />
        <Path d="M11 30H89Q94 30 95 34H5Q6 30 11 30Z" fill="#ffffff" opacity={0.35} />
      </Svg>
      <View style={{ position: "absolute", left: 0, right: 0, top: height * 0.36, height: height * 0.56, alignItems: "center", justifyContent: "center" }}>
        <SymbolView name={symbol} size={size * 0.34} tintColor="#ffffff" />
      </View>
    </View>
  );
}

/** A sheet with a folded corner and a colored band naming the file type. */
export function FileArt({ type, color, size }: { type: string; color: string; size: number }) {
  return (
    <View style={{ width: size * 0.82, height: size }}>
      <Svg width={size * 0.82} height={size} viewBox="0 0 82 100">
        <Path d="M6 10Q6 3 13 3H54L76 25V90Q76 97 69 97H13Q6 97 6 90Z" fill="#ffffff" stroke="#c9ced6" strokeWidth={2} />
        <Path d="M54 3V19Q54 25 60 25H76Z" fill="#dfe3e9" stroke="#c9ced6" strokeWidth={2} />
        <Rect x="18" y="34" width="44" height="4" rx="2" fill="#d5d9e0" />
        <Rect x="18" y="44" width="34" height="4" rx="2" fill="#d5d9e0" />
        <Rect x="0" y="58" width="66" height="28" rx="6" fill={color} />
      </Svg>
      <View style={{ position: "absolute", left: 0, top: size * 0.58, width: size * 0.66, height: size * 0.28, alignItems: "center", justifyContent: "center" }}>
        <Text allowFontScaling={false} style={{ fontSize: size * 0.2, fontWeight: "800", color: "#ffffff" }}>{type}</Text>
      </View>
    </View>
  );
}
