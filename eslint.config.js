import js from "@eslint/js";
import globals from "globals";
import jsxA11y from "eslint-plugin-jsx-a11y";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";
import tseslint from "typescript-eslint";

export default tseslint.config(
  { ignores: [
      "dist",
      "dist-electron",
      "dist-electron-build",
      "src/components/ui",
      "node_modules",
      "dev-dist/",
      "src-tauri/target",
      ".claude/worktrees"
    ]
  },
  {
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    files: ["**/*.{ts,tsx}"],
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser,
    },
    plugins: {
      "react-hooks": reactHooks,
      "react-refresh": reactRefresh,
      // Rules run via `pnpm check:a11y`; registered so its disable comments resolve here.
      "jsx-a11y": jsxA11y,
    },
    rules: {
      // Only the two long-standing rules: v7's recommended preset also turns on
      // the React Compiler rules, and this project does not use the compiler.
      "react-hooks/rules-of-hooks": "error",
      "react-hooks/exhaustive-deps": "warn",
      "react-refresh/only-export-components": [
        "warn",
        { allowConstantExport: true },
      ],
      "@typescript-eslint/no-unused-vars": "off",
    },
  }
);
