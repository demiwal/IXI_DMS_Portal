import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ixi: {
          blue: "#0B3A75",
          saffron: "#FF9933",
          green: "#138808",
          ink: "#0B2545",
          mist: "#F4F7FB"
        }
      }
    }
  },
  plugins: []
};

export default config;
