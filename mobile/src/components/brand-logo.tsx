import { Image, View, useColorScheme } from "react-native";

const logo = require("../../assets/images/stat-workforce-logo.png");

export function BrandLogo({ width, height }: { width: number; height: number }) {
  const dark = useColorScheme() === "dark";
  const w = Math.min(width, height * 480 / 225);
  const h = w * 225 / 480;
  // Clip the tinted layer to the lettering between STAT and the underline.
  const top = h * 0.55;
  return (
    <View accessible accessibilityLabel="Stat Workforce" accessibilityRole="image"
      style={{ width, height, alignItems: "center", justifyContent: "center" }}>
      <View style={{ width: w, height: h }}>
        {dark && <View style={{ position: "absolute", inset: -4, backgroundColor: "#0c2238", borderRadius: 6 }} />}
        <Image source={logo} style={{ width: w, height: h }} />
        {dark && (
          <View style={{ position: "absolute", top, width: w, height: h * 0.28, overflow: "hidden" }}>
            <Image source={logo} tintColor="#ffffff" style={{ width: w, height: h, top: -top }} />
          </View>
        )}
      </View>
    </View>
  );
}
